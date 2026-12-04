import os
import time
from pathlib import Path

import boto3

client = boto3.client(
    "s3",
    endpoint_url=os.environ["S3_ENDPOINT_URL"],
    region_name=os.environ["S3_REGION"],
    aws_access_key_id=Path(os.environ["S3_ACCESS_KEY_ID_FILE"]).read_text().strip(),
    aws_secret_access_key=Path(os.environ["S3_SECRET_ACCESS_KEY_FILE"]).read_text().strip(),
)
for attempt in range(60):
    try:
        client.head_bucket(Bucket=os.environ["S3_BUCKET"])
        break
    except Exception:
        if attempt == 59:
            raise SystemExit("S3 bucket is not ready")
        time.sleep(2)
