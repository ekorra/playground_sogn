import { NextResponse } from "next/server";
import { getLocalCameras, parseBboxParam } from "@/lib/cameras/local-cameras";
import type { LocalCamerasResponse } from "@/types/cameras";

const LOCAL_CAMERAS_CACHE_CONTROL =
  "public, max-age=300, stale-while-revalidate=1800";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const parsed = parseBboxParam(searchParams.get("bbox"));

  if (!parsed.ok) {
    return NextResponse.json(
      { error: parsed.error },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const cameras = getLocalCameras(parsed.bbox);
  const body: LocalCamerasResponse = {
    bbox: parsed.bbox,
    fetchedAt: new Date().toISOString(),
    count: cameras.length,
    cameras,
  };

  return NextResponse.json(body, {
    status: 200,
    headers: {
      "Cache-Control": LOCAL_CAMERAS_CACHE_CONTROL,
    },
  });
}
