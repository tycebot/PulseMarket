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