import { NextRequest, NextResponse } from "next/server";
import { requireApiPermission } from "@/core/auth/serverRbac";
import { fetchR2StorageMetrics, deleteR2ObjectByKey } from "@/core/storage/r2-config";

export async function GET() {
  try {
    const { error } = await requireApiPermission("view:settings");
    if (error) return error;

    const metrics = await fetchR2StorageMetrics();
    return NextResponse.json({ success: true, metrics });
  } catch (err: unknown) {
    console.error("[API ERROR] GET /api/admin/storage/r2 ->", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load R2 storage metrics" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { error } = await requireApiPermission("manage:settings");
    if (error) return error;

    const body = await req.json().catch(() => ({}));
    const key = typeof body?.key === "string" ? body.key.trim() : "";

    if (!key) {
      return NextResponse.json({ error: "Object key is required." }, { status: 400 });
    }

    await deleteR2ObjectByKey(key);
    const metrics = await fetchR2StorageMetrics();
    return NextResponse.json({ success: true, deletedKey: key, metrics });
  } catch (err: unknown) {
    console.error("[API ERROR] DELETE /api/admin/storage/r2 ->", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to delete object from R2" },
      { status: 500 }
    );
  }
}
