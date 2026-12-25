import { NextResponse } from "next/server";
import { getBuildInfo } from "@/lib/version";

export async function GET() {
  const build = getBuildInfo();

  return NextResponse.json(
    {
      status: "ok",
      service: "playground-sogn",
      version: build.version,
      commitSha: build.commitSha,
      shortSha: build.shortSha,
      revision: build.revision,
      timestamp: new Date().toISOString(),
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
      },
    },
  );
}
