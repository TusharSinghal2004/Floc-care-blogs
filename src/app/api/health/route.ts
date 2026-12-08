import { NextResponse } from "next/server";
import { getStorageMode } from "@/lib/db";
import { getAvailableProviders } from "@/lib/llm";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({
    ok: true,
    runtime: `Node ${process.version}`,
    storage: getStorageMode(),
    providers: getAvailableProviders(),
  });
}
