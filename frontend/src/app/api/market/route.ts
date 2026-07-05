import { NextResponse } from "next/server";
import { getMarketData } from "@/lib/market-data";

export async function GET() {
  try {
    const data = await getMarketData();
    return NextResponse.json(data, {
      headers: {
        "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
      },
    });
  } catch (error) {
    console.error("Failed to fetch market data from S3:", error);
    return NextResponse.json(
      { error: "Failed to load market data" },
      { status: 500 }
    );
  }
}
