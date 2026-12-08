import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getAvailableProviders } from "@/lib/llm";

export const dynamic = "force-dynamic";

export async function GET() {
  getDb();
  return NextResponse.json({
    ok: true,
    runtime: `Node ${process.version}`,
    providers: getAvailableProviders(),
  });
}
