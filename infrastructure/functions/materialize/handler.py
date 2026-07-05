import json
import logging
import os
import time
from datetime import datetime

import boto3

logger = logging.getLogger()
logger.setLevel(logging.INFO)

BUCKET = os.environ["BUCKET_NAME"]
ATHENA_RESULTS_BUCKET = os.environ["ATHENA_RESULTS_BUCKET"]
GLUE_DATABASE = os.environ["GLUE_DATABASE"]
WORKGROUP = "pulsemarket"

SNAPSHOT_QUERY = """
WITH all_data AS (
  SELECT
    ticker,
    date,
    open,
    high,
    low,
    close,
    volume,
    LAG(close, 1)   OVER (PARTITION BY ticker ORDER BY date) AS prev_1d,
    LAG(close, 5)   OVER (PARTITION BY ticker ORDER BY date) AS prev_1w,
    LAG(close, 21)  OVER (PARTITION BY ticker ORDER BY date) AS prev_1m,
    LAG(close, 252) OVER (PARTITION BY ticker ORDER BY date) AS prev_1y,
    ROW_NUMBER()    OVER (PARTITION BY ticker ORDER BY date DESC) AS rn
  FROM pulsemarket_db.etf_ohlcv
),
latest AS (
  SELECT * FROM all_data WHERE rn = 1
)
SELECT
  ticker,
  date AS last_updated,
  close,
  open,
  high,
  low,
  volume,
  CASE WHEN prev_1d IS NOT NULL
    THEN ROUND((close - prev_1d) / prev_1d * 100.0, 2)
    ELSE NULL END AS pct_1d,
  CASE WHEN prev_1w IS NOT NULL
    THEN ROUND((close - prev_1w) / prev_1w * 100.0, 2)
    ELSE NULL END AS pct_1w,
  CASE WHEN prev_1m IS NOT NULL
    THEN ROUND((close - prev_1m) / prev_1m * 100.0, 2)
    ELSE NULL END AS pct_1m,
  CASE WHEN prev_1y IS NOT NULL
    THEN ROUND((close - prev_1y) / prev_1y * 100.0, 2)
    ELSE NULL END AS pct_1y
FROM latest
ORDER BY ticker
"""

HISTORY_QUERY = """
SELECT
  ticker,
  date,
  open,
  high,
  low,
  close,
  volume
FROM pulsemarket_db.etf_ohlcv
WHERE date >= date_format(date_add('day', -365, current_date), '%Y-%m-%d')
ORDER BY ticker, date
"""


def run_athena_query(client, sql: str) -> str:
    """Start an Athena query and return the execution ID."""
    resp = client.start_query_execution(
        QueryString=sql,
        QueryExecutionContext={"Database": GLUE_DATABASE},
        ResultConfiguration={
            "OutputLocation": f"s3://{ATHENA_RESULTS_BUCKET}/query-results/"
        },
        WorkGroup=WORKGROUP,
    )
    return resp["QueryExecutionId"]


def wait_for_query(client, execution_id: str, timeout: int = 240) -> None:
    """Poll until query succeeds or raises on failure."""
    deadline = time.time() + timeout
    while time.time() < deadline:
        resp = client.get_query_execution(QueryExecutionId=execution_id)
        state = resp["QueryExecution"]["Status"]["State"]
        if state == "SUCCEEDED":
            return
        if state in ("FAILED", "CANCELLED"):
            reason = resp["QueryExecution"]["Status"].get("StateChangeReason", "unknown")
            raise RuntimeError(f"Athena query {execution_id} {state}: {reason}")
        time.sleep(3)
    raise TimeoutError(f"Athena query {execution_id} timed out after {timeout}s")


def get_query_results(client, execution_id: str) -> list[dict]:
    """Fetch all rows from a completed Athena query as list of dicts."""
    rows = []
    paginator = client.get_paginator("get_query_results")
    columns = None

    for page in paginator.paginate(QueryExecutionId=execution_id):
        result_rows = page["ResultSet"]["Rows"]
        if columns is None:
            columns = [c["VarCharValue"] for c in result_rows[0]["Data"]]
            result_rows = result_rows[1:]

        for row in result_rows:
            values = [cell.get("VarCharValue", None) for cell in row["Data"]]
            rows.append(dict(zip(columns, values)))

    return rows


def cast_snapshot_row(row: dict) -> dict:
    def to_float(v):
        return float(v) if v not in (None, "") else None

    return {
        "ticker": row["ticker"],
        "last_updated": row["last_updated"],
        "close": to_float(row["close"]),
        "open": to_float(row["open"]),
        "high": to_float(row["high"]),
        "low": to_float(row["low"]),
        "volume": int(row["volume"]) if row.get("volume") else None,
        "pct_1d": to_float(row.get("pct_1d")),
        "pct_1w": to_float(row.get("pct_1w")),
        "pct_1m": to_float(row.get("pct_1m")),
        "pct_1y": to_float(row.get("pct_1y")),
    }


def cast_history_row(row: dict) -> dict:
    def to_float(v):
        return float(v) if v not in (None, "") else None

    return {
        "ticker": row["ticker"],
        "date": row["date"],
        "open": to_float(row["open"]),
        "high": to_float(row["high"]),
        "low": to_float(row["low"]),
        "close": to_float(row["close"]),
        "volume": int(row["volume"]) if row.get("volume") else None,
    }


def handler(event, context):
    athena = boto3.client("athena", region_name="us-east-1")
    s3 = boto3.client("s3")

    logger.info("Starting snapshot query...")
    snapshot_id = run_athena_query(athena, SNAPSHOT_QUERY)

    logger.info("Starting history query...")
    history_id = run_athena_query(athena, HISTORY_QUERY)

    logger.info("Waiting for snapshot query...")
    wait_for_query(athena, snapshot_id)

    logger.info("Waiting for history query...")
    wait_for_query(athena, history_id)

    snapshot_rows = get_query_results(athena, snapshot_id)
    history_rows = get_query_results(athena, history_id)

    snapshot_date = snapshot_rows[0]["last_updated"] if snapshot_rows else datetime.now().strftime("%Y-%m-%d")

    payload = {
        "updated_at": snapshot_date,
        "snapshot": [cast_snapshot_row(r) for r in snapshot_rows],
        "history": [cast_history_row(r) for r in history_rows],
    }

    s3.put_object(
        Bucket=BUCKET,
        Key="materialized/latest.json",
        Body=json.dumps(payload),
        ContentType="application/json",
    )

    logger.info(f"Wrote latest.json: {len(snapshot_rows)} snapshot rows, {len(history_rows)} history rows")
    return {
        "statusCode": 200,
        "snapshot_count": len(snapshot_rows),
        "history_count": len(history_rows),
        "updated_at": snapshot_date,
    }