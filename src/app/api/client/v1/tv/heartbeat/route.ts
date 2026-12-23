import { NextRequest, NextResponse } from "next/server";
import { authenticateTvDevice } from "@/modules/tv/tv-auth.lib";
import { prisma } from "@/core/database/prisma";

const ALLOWED_ORIENTATIONS = ["landscape", "portrait", "landscape_180", "portrait_270"] as const;

function sanitizeOrientation(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  return ALLOWED_ORIENTATIONS.includes(value as (typeof ALLOWED_ORIENTATIONS)[number])
    ? value
    : undefined;
}

export async function POST(req: NextRequest) {
  try {
    const screen = await authenticateTvDevice(req);
    if (!screen) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const currentItemId =
      typeof body?.currentItemId === "string" && body.currentItemId.trim().length > 0
        ? body.currentItemId.trim()
        : null;
    const appVersion =
      typeof body?.appVersion === "string" && body.appVersion.trim().length > 0
        ? body.appVersion.trim().slice(0, 32)
        : undefined;
    const orientation = sanitizeOrientation(body?.orientation);

    let cacheUsedBytes: bigint | undefined = undefined;
    if (body?.cacheUsedBytes !== null && body?.cacheUsedBytes !== undefined) {
      const parsed = Number(body.cacheUsedBytes);
      if (Number.isFinite(parsed)) {
        cacheUsedBytes = BigInt(Math.max(0, Math.floor(parsed)));
      }
    }

    const updated = await prisma.tvScreen.update({
      where: { id: screen.id },
      data: {
        lastHeartbeatAt: new Date(),
        currentItemId,
        ...(cacheUsedBytes !== undefined ? { cacheUsedBytes } : {}),
        ...(appVersion ? { appVersion } : {}),
        ...(orientation ? { orientation } : {}),
      },
    });

    return NextResponse.json({
      success: true,
      screenLabel: updated.label,
      orientation: updated.orientation || "landscape",
    });
  } catch (error: unknown) {
    console.error(`[API ERROR] POST /api/client/v1/tv/heartbeat ->`, error);
    return NextResponse.json(
      { error: process.env.NODE_ENV === "production" ? "Internal server error" : (error instanceof Error ? error.message : String(error)) },
      { status: 500 }
    );
  }
}
