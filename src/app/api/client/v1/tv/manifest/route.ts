import { NextRequest, NextResponse } from "next/server";
import { authenticateTvDevice } from "@/modules/tv/tv-auth.lib";
import { prisma } from "@/core/database/prisma";

const getPublicUrlBase = () => (process.env.R2_PUBLIC_URL || "").replace(/\/+$/, "");

export async function GET(req: NextRequest) {
  try {
    const screen = await authenticateTvDevice(req);
    if (!screen) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const group = await prisma.tvScreenGroup.findUnique({
      where: { id: screen.screenGroupId },
      include: {
        contentItems: {
          orderBy: { sortOrder: "asc" },
        },
      },
    });

    const publicUrlBase = getPublicUrlBase();
    const r2Key = `tv/manifests/${screen.screenGroupId}.json`;
    const manifestUrl = publicUrlBase ? `${publicUrlBase}/${r2Key}` : null;

    const items = (group?.contentItems || []).map((item) => ({
      id: item.id,
      type: item.type,
      url: publicUrlBase ? `${publicUrlBase}/${item.r2Key}` : item.r2Key,
      checksum: item.checksum,
      durationSeconds: item.durationSeconds,
      validFrom: item.validFrom ? item.validFrom.toISOString() : null,
      validTo: item.validTo ? item.validTo.toISOString() : null,
    }));

    return NextResponse.json({
      success: true,
      manifestUrl,
      screen: {
        id: screen.id,
        label: screen.label,
        screenGroupId: screen.screenGroupId,
        screenGroupName: group?.name || "Assigned Group",
        orientation: screen.orientation || "landscape",
      },
      manifest: {
        screenGroupId: screen.screenGroupId,
        generatedAt: new Date().toISOString(),
        items,
      },
    });
  } catch (error: unknown) {
    console.error(`[API ERROR] GET /api/client/v1/tv/manifest ->`, error);
    return NextResponse.json(
      { error: process.env.NODE_ENV === "production" ? "Internal server error" : (error instanceof Error ? error.message : String(error)) },
      { status: 500 }
    );
  }
}
