# Cline Execution Doc 02: Ingest Lambda

## Project Context

PulseMarket is an ETF comparison dashboard backed by an AWS data lake. Doc 01 deployed the AWS infrastructure (S3, Glue, Athena, Step Functions, IAM roles). The `pulsemarket-ingest` Lambda currently has a placeholder handler.

**Project root:** `C:\Scripts\pulse-market\`
**This doc builds:** The real ingest Lambda that fetches OHLCV data for 15 ETFs via yfinance, writes Parquet files to S3, and a backfill script to populate historical data.

## Prerequisites

- Doc 01 completed: `aws s3 ls | grep pulsemarket` shows both buckets
- Docker Desktop running (needed for `sam build --use-container`)
- Python 3.12+ installed locally (for running the backfill script)

## Goal

After this doc:
1. `pulsemarket-ingest` Lambda fetches 15 ETFs daily and writes `raw/date=YYYY-MM-DD/etfs.parquet` to S3
2. Backfill script has populated 2 years of historical data into S3 (required for the 1Y return calculation in Doc 03)

## ETFs (15)

`SPY, QQQ, IWM, DIA, EFA, EEM, FXI, XLK, XLF, XLE, XLV, TLT, HYG, GLD, USO`

## Parquet Schema

The Parquet files contain these columns (date is the S3 partition key — NOT stored in the file):

| Column | Type |
|--------|------|
| ticker | string |
| open | float64 |
| high | float64 |
| low | float64 |
| close | float64 |
| volume | int64 |

---

## Steps

### Step 1: Write the Lambda handler

Replace `infrastructure/functions/ingest/handler.py` with:

```python
import io
import os
import logging
from datetime import datetime, date

import boto3
import pandas as pd
import yfinance as yf

logger = logging.getLogger()
logger.setLevel(logging.INFO)

BUCKET = os.environ["BUCKET_NAME"]
TICKERS = [
    "SPY", "QQQ", "IWM", "DIA",
    "EFA", "EEM", "FXI",
    "XLK", "XLF", "XLE", "XLV",
    "TLT", "HYG",
    "GLD", "USO",
]


def fetch_latest_ohlcv() -> pd.DataFrame:
    """Fetch the most recent trading day's OHLCV for all tickers."""
    raw = yf.download(
        tickers=" ".join(TICKERS),
        period="5d",
        interval="1d",
        group_by="ticker",
        auto_adjust=True,
        progress=False,
        threads=True,
    )

    records = []
    for ticker in TICKERS:
        try:
            df = raw[ticker].dropna()
            if df.empty:
                logger.warning(f"No data for {ticker}")
                continue
            latest = df.iloc[-1]
            records.append({
                "ticker": ticker,
                "open": float(latest["Open"]),
                "high": float(latest["High"]),
                "low": float(latest["Low"]),
                "close": float(latest["Close"]),
                "volume": int(latest["Volume"]),
                "_date": df.index[-1].strftime("%Y-%m-%d"),
            })
        except Exception as e:
            logger.error(f"Failed to process {ticker}: {e}")

    if not records:
        raise ValueError("No OHLCV data fetched — yfinance may be rate-limited")

    return pd.DataFrame(records)


def write_parquet_to_s3(df: pd.DataFrame, trading_date: str) -> None:
    """Write DataFrame as Parquet to s3://BUCKET/raw/date=YYYY-MM-DD/etfs.parquet"""
    columns = ["ticker", "open", "high", "low", "close", "volume"]
    df_out = df[columns].copy()

    buffer = io.BytesIO()
    df_out.to_parquet(buffer, index=False, engine="pyarrow")
    buffer.seek(0)

    key = f"raw/date={trading_date}/etfs.parquet"
    s3 = boto3.client("s3")
    s3.put_object(Bucket=BUCKET, Key=key, Body=buffer.getvalue(), ContentType="application/octet-stream")
    logger.info(f"Written {len(df_out)} records to s3://{BUCKET}/{key}")


def handler(event, context):
    df = fetch_latest_ohlcv()
    trading_date = df["_date"].iloc[0]
    write_parquet_to_s3(df, trading_date)
    return {
        "statusCode": 200,
        "date": trading_date,
        "tickers": len(df),
    }
```

---

### Step 2: Create the Lambda requirements.txt

**File: `infrastructure/functions/ingest/requirements.txt`**

```
yfinance==0.2.40
pandas==2.2.2
pyarrow==16.1.0
```

---

### Step 3: Update template.yaml to add the dependency layer

Open `infrastructure/template.yaml`. Find the `IngestFunction` resource and replace it with:

```yaml
  DataDepsLayer:
    Type: AWS::Serverless::LayerVersion
    Properties:
      LayerName: pulsemarket-data-deps
      Description: yfinance, pandas, pyarrow for PulseMarket ingest
      ContentUri: functions/ingest/
      CompatibleRuntimes:
        - python3.12
      RetentionPolicy: Delete
    Metadata:
      BuildMethod: python3.12

  IngestFunction:
    Type: AWS::Serverless::Function
    Properties:
      FunctionName: pulsemarket-ingest
      CodeUri: functions/ingest/
      Handler: handler.handler
      Role: !GetAtt IngestLambdaRole.Arn
      Layers:
        - !Ref DataDepsLayer
```

**Note:** The `DataDepsLayer` builds the `requirements.txt` dependencies into a Lambda layer using the same `functions/ingest/` directory. SAM handles separating the layer code from the function code during `sam build`.

---

### Step 4: Rebuild and redeploy

Run from `infrastructure/` directory:

```bash
cd infrastructure
sam build --use-container
sam deploy
```

`sam build --use-container` uses Docker to build dependencies in a Linux environment matching Lambda runtime. This is required on Windows to get the correct binary wheels for `pyarrow`.

Expected output:
```
Build Succeeded
...
Successfully created/updated stack - pulsemarket in us-east-1
```

---

### Step 5: Test the Lambda manually

```bash
aws lambda invoke \
  --function-name pulsemarket-ingest \
  --payload '{}' \
  --cli-binary-format raw-in-base64-out \
  response.json

cat response.json
```

Expected output:
```json
{"statusCode": 200, "date": "2026-06-27", "tickers": 15}
```

Check S3:
```bash
aws s3 ls s3://pulsemarket-lake/raw/ --recursive | head -5
```

Expected:
```
2026-06-29 ... raw/date=2026-06-27/etfs.parquet
```

---

### Step 6: Create the backfill script

The backfill script populates 2 years of historical data. The Materialize Lambda needs at least 252 rows per ticker (1 trading year) to compute 1Y returns. Run this locally, not in Lambda.

**File: `infrastructure/scripts/backfill.py`**

```python
"""
Backfill 2 years of historical OHLCV data into S3.
Run locally: python infrastructure/scripts/backfill.py

Requires:
  pip install yfinance pandas pyarrow boto3
  AWS credentials configured (aws configure)
"""

import io
import os
import sys
import logging
from datetime import date, timedelta

import boto3
import pandas as pd
import yfinance as yf

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
logger = logging.getLogger()

BUCKET = os.environ.get("BUCKET_NAME", "pulsemarket-lake")
TICKERS = [
    "SPY", "QQQ", "IWM", "DIA",
    "EFA", "EEM", "FXI",
    "XLK", "XLF", "XLE", "XLV",
    "TLT", "HYG",
    "GLD", "USO",
]


def fetch_history() -> pd.DataFrame:
    logger.info(f"Fetching 2 years of OHLCV for {len(TICKERS)} tickers...")
    raw = yf.download(
        tickers=" ".join(TICKERS),
        period="2y",
        interval="1d",
        group_by="ticker",
        auto_adjust=True,
        progress=True,
        threads=True,
    )

    records = []
    for ticker in TICKERS:
        try:
            df = raw[ticker].dropna()
            for idx, row in df.iterrows():
                records.append({
                    "ticker": ticker,
                    "date": idx.strftime("%Y-%m-%d"),
                    "open": float(row["Open"]),
                    "high": float(row["High"]),
                    "low": float(row["Low"]),
                    "close": float(row["Close"]),
                    "volume": int(row["Volume"]),
                })
        except Exception as e:
            logger.error(f"Failed to process {ticker}: {e}")

    return pd.DataFrame(records)


def upload_by_date(df: pd.DataFrame) -> None:
    s3 = boto3.client("s3")
    dates = df["date"].unique()
    logger.info(f"Uploading {len(dates)} date partitions to s3://{BUCKET}/raw/")

    for trading_date in sorted(dates):
        day_df = df[df["date"] == trading_date][["ticker", "open", "high", "low", "close", "volume"]].copy()

        # Skip if already exists
        key = f"raw/date={trading_date}/etfs.parquet"
        try:
            s3.head_object(Bucket=BUCKET, Key=key)
            logger.info(f"  Skipping {trading_date} (already exists)")
            continue
        except s3.exceptions.ClientError:
            pass

        buffer = io.BytesIO()
        day_df.to_parquet(buffer, index=False, engine="pyarrow")
        buffer.seek(0)
        s3.put_object(Bucket=BUCKET, Key=key, Body=buffer.getvalue())
        logger.info(f"  Uploaded {trading_date} ({len(day_df)} tickers)")


if __name__ == "__main__":
    df = fetch_history()
    logger.info(f"Fetched {len(df)} total rows across {df['date'].nunique()} trading days")
    upload_by_date(df)
    logger.info("Backfill complete.")
```

---

### Step 7: Run the backfill

Install dependencies locally (if not already):

```bash
pip install yfinance pandas pyarrow boto3
```

Run from the project root:

```bash
BUCKET_NAME=pulsemarket-lake python infrastructure/scripts/backfill.py
```

On Windows PowerShell:

```powershell
$env:BUCKET_NAME="pulsemarket-lake"; python infrastructure/scripts/backfill.py
```

Expected output: ~500 lines of upload logs, ending with `Backfill complete.`

---

### Step 8: Verify backfill

```bash
aws s3 ls s3://pulsemarket-lake/raw/ | wc -l
```

Expected: ~500 (approximately 500 trading days over 2 years)

---

## Done

The Ingest Lambda is deployed and 2 years of historical data is in S3. Proceed to `03-materialize-lambda.md`.
