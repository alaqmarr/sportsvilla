import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/core/database/prisma";
import crypto from "crypto";

const ALLOWED_ORIENTATIONS = ["landscape", "portrait", "landscape_180", "portrait_270"] as const;

function sanitizeOrientation(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  return ALLOWED_ORIENTATIONS.includes(value as (typeof ALLOWED_ORIENTATIONS)[number])
    ? value
    : undefined;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const rawCode = body?.pairingCode;
    const pairingCode = String(rawCode || "")
      .trim()
      .replace(/[\s-]+/g, "")
      .toUpperCase();

    if (!pairingCode || pairingCode.length !== 6) {
      return NextResponse.json(
        { error: "Please enter a valid 6-character pairing code." },
        { status: 400 }
      );
    }

    const orientation = sanitizeOrientation(body?.orientation);
    const appVersion = typeof body?.appVersion === "string" && body.appVersion.trim().length > 0
      ? body.appVersion.trim().slice(0, 32)
      : undefined;

    // --- MASTER BYPASS CODE FOR APP STORE REVIEWERS ---
    if (pairingCode === "515253") {
      let group = await prisma.tvScreenGroup.findFirst({
        where: { name: "App Store Reviewers" },
      });
      if (!group) {
        group = await prisma.tvScreenGroup.create({
          data: { name: "App Store Reviewers" },
        });
      }

      let screen = await prisma.tvScreen.findFirst({
        where: { label: "Google Play Review Device" },
      });

      const token = crypto.randomBytes(32).toString("hex");
      const hashedToken = crypto.createHash("sha256").update(token).digest("hex");

      if (!screen) {
        screen = await prisma.tvScreen.create({
          data: {
            label: "Google Play Review Device",
            screenGroupId: group.id,
            deviceToken: hashedToken,
            lastHeartbeatAt: new Date(),
            ...(orientation ? { orientation } : {}),
            ...(appVersion ? { appVersion } : {}),
          },
        });
      } else {
        screen = await prisma.tvScreen.update({
          where: { id: screen.id },
          data: {
            deviceToken: hashedToken,
            lastHeartbeatAt: new Date(),
            ...(orientation ? { orientation } : {}),
            ...(appVersion ? { appVersion } : {}),
          },
        });
      }

      return NextResponse.json({
        success: true,
        deviceToken: token,
        screenId: screen.id,
        screenLabel: screen.label,
        screenGroupId: group.id,
        screenGroupName: group.name,
        orientation: screen.orientation || "landscape",
      });
    }
    // ----------------------------------------------------

    const screen = await prisma.tvScreen.findFirst({
      where: { pairingCode },
      include: { screenGroup: true },
    });

    if (!screen) {
      return NextResponse.json(
        { error: "Invalid pairing code. Check the 6-digit code in Admin Dashboard." },
        { status: 400 }
      );
    }

    if (screen.pairingExpiresAt && screen.pairingExpiresAt <= new Date()) {
      return NextResponse.json(
        { error: "Pairing code has expired. Generate a new code in Admin Dashboard." },
        { status: 400 }
      );
    }

    const token = crypto.randomBytes(32).toString("hex");
    const hashedToken = crypto.createHash("sha256").update(token).digest("hex");

    const updatedScreen = await prisma.tvScreen.update({
      where: { id: screen.id },
      data: {
        deviceToken: hashedToken,
        pairingCode: null,
        pairingExpiresAt: null,
        lastHeartbeatAt: new Date(),
        ...(orientation ? { orientation } : {}),
        ...(appVersion ? { appVersion } : {}),
      },
    });

    return NextResponse.json({
      success: true,
      deviceToken: token,
      screenId: updatedScreen.id,
      screenLabel: updatedScreen.label,
      screenGroupId: updatedScreen.screenGroupId,
      screenGroupName: screen.screenGroup?.name || "Assigned Group",
      orientation: updatedScreen.orientation || "landscape",
    });
  } catch (error: unknown) {
    console.error(`[API ERROR] POST /api/client/v1/tv/pair/claim ->`, error);
    return NextResponse.json(
      { error: process.env.NODE_ENV === "production" ? "Internal server error" : (error instanceof Error ? error.message : String(error)) },
      { status: 500 }
    );
  }
}
