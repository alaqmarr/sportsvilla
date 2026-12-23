import { NextRequest, NextResponse } from "next/server";
import { PERMISSIONS } from "@/core/auth/rbac-definitions";
import { requireApiPermission } from "@/core/auth/serverRbac";
import { prisma } from "@/core/database/prisma";

export async function POST(req: NextRequest) {
  try {
    const { error } = await requireApiPermission(PERMISSIONS.MANAGE_TV);
    if (error) return error;

    const body = await req.json().catch(() => ({}));
    const { screenId, resetToken } = body;

    if (!screenId || typeof screenId !== "string") {
      return NextResponse.json({ error: "screenId is required" }, { status: 400 });
    }

    const existing = await prisma.tvScreen.findUnique({
      where: { id: screenId },
    });

    if (!existing) {
      return NextResponse.json({ error: "Screen not found" }, { status: 404 });
    }

    // Generate unique 6-digit code
    const pairingCode = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 mins
    const shouldResetToken = resetToken !== false;

    const updated = await prisma.tvScreen.update({
      where: { id: screenId },
      data: {
        pairingCode,
        pairingExpiresAt: expiresAt,
        ...(shouldResetToken && existing.deviceToken ? { deviceToken: null } : {}),
      },
    });

    return NextResponse.json({
      success: true,
      pairingCode: updated.pairingCode,
      expiresAt: updated.pairingExpiresAt?.toISOString() ?? null,
      tokenReset: Boolean(shouldResetToken && existing.deviceToken),
    });
  } catch (error: unknown) {
    console.error(`[API ERROR] POST /api/admin/tv/pair/generate ->`, error);
    return NextResponse.json(
      { error: process.env.NODE_ENV === "production" ? "Internal server error" : (error instanceof Error ? error.message : String(error)) },
      { status: 500 }
    );
  }
}
