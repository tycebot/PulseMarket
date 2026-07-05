import { GetObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { MarketData } from "@/lib/types";

const s3 = new S3Client({
  region: process.env.AWS_REGION ?? "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
  },
});

const BUCKET = process.env.S3_BUCKET_NAME ?? "pulsemarket-lake";
const KEY = "materialized/latest.json";

export async function getMarketData(): Promise<MarketData> {
  const command = new GetObjectCommand({ Bucket: BUCKET, Key: KEY });
  const response = await s3.send(command);
  const body = await response.Body!.transformToString();
  return JSON.parse(body) as MarketData;
}
