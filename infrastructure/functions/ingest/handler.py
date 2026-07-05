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