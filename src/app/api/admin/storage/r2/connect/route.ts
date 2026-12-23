import { NextRequest, NextResponse } from "next/server";
import { requireApiPermission } from "@/core/auth/serverRbac";
import { updateSettingsCore } from "@/modules/settings/settings.lib";
import {
  getResolvedR2Config,
  verifyR2Connection,
  discoverCloudflareR2Buckets,
  fetchR2StorageMetrics,
} from "@/core/storage/r2-config";
import { r2StorageCleanupTask } from "@/automations/tasks/r2-storage-cleanup.task";

export async function POST(req: NextRequest) {
  try {
    const { error } = await requireApiPermission("manage:settings");
    if (error) return error;

    const body = await req.json().catch(() => ({}));
    const mode = String(body?.mode || "").trim();

    if (mode === "one-click") {
      const config = await getResolvedR2Config();
      if (!config.hasFullCredentials) {
        return NextResponse.json(
          {
            success: false,
            error:
              "No Sportsvilla R2 credentials found on the server yet. Paste your Cloudflare API Token or R2 S3 keys below to connect in one click.",
          },
          { status: 400 }
        );
      }

      const check = await verifyR2Connection({
        endpoint: config.endpoint,
        accountId: config.accountId,
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
        bucketName: config.bucketName,
      });

      if (!check.ok) {
        return NextResponse.json(
          { success: false, error: check.error || "Could not verify R2 connection." },
          { status: 400 }
        );
      }

      await updateSettingsCore({
        R2_CONNECTED: "true",
        R2_CONNECTED_AT: new Date().toISOString(),
      });

      const metrics = await fetchR2StorageMetrics();
      return NextResponse.json({
        success: true,
        message: `Connected to bucket "${config.bucketName}" (${check.latencyMs}ms).`,
        metrics,
      });
    }

    if (mode === "cloudflare-token") {
      const cloudflareApiToken = String(body?.cloudflareApiToken || "").trim();
      const discovered = await discoverCloudflareR2Buckets(cloudflareApiToken);

      const requestedBucket = String(body?.bucketName || "").trim();
      const selectedBucket =
        requestedBucket ||
        discovered.buckets[0]?.name ||
        "sportsvilla-assets";

      const updates: Record<string, string> = {
        R2_CLOUDFLARE_API_TOKEN: cloudflareApiToken,
        R2_ACCOUNT_ID: discovered.accountId,
        R2_BUCKET_NAME: selectedBucket,
        R2_ENDPOINT: `https://${discovered.accountId}.r2.cloudflarestorage.com`,
      };

      const accessKeyId = String(body?.accessKeyId || "").trim();
      const secretAccessKey = String(body?.secretAccessKey || "").trim();
      const publicUrl = String(body?.publicUrl || "").trim().replace(/\/+$/, "");

      if (accessKeyId) updates.R2_ACCESS_KEY_ID = accessKeyId;
      if (secretAccessKey) updates.R2_SECRET_ACCESS_KEY = secretAccessKey;
      if (publicUrl) updates.R2_PUBLIC_URL = publicUrl;

      await updateSettingsCore(updates);

      const resolved = await getResolvedR2Config();
      if (resolved.hasFullCredentials) {
        const check = await verifyR2Connection({
          endpoint: resolved.endpoint,
          accountId: resolved.accountId,
          accessKeyId: resolved.accessKeyId,
          secretAccessKey: resolved.secretAccessKey,
          bucketName: selectedBucket,
        });
        if (check.ok) {
          await updateSettingsCore({
            R2_CONNECTED: "true",
            R2_CONNECTED_AT: new Date().toISOString(),
          });
        }
      }

      const metrics = await fetchR2StorageMetrics();
      return NextResponse.json({
        success: true,
        accountName: discovered.accountName,
        accountId: discovered.accountId,
        buckets: discovered.buckets,
        selectedBucket,
        metrics,
        message: `Discovered ${discovered.buckets.length} bucket(s) in ${discovered.accountName}.`,
      });
    }

    if (mode === "credentials") {
      const accountId = String(body?.accountId || "").trim();
      const accessKeyId = String(body?.accessKeyId || "").trim();
      const secretAccessKey = String(body?.secretAccessKey || "").trim();
      const bucketName = String(body?.bucketName || "sportsvilla-assets").trim();
      const publicUrl = String(body?.publicUrl || "").trim().replace(/\/+$/, "");

      if (!accountId || !accessKeyId || !secretAccessKey || !bucketName) {
        return NextResponse.json(
          {
            success: false,
            error: "Account ID, Bucket Name, Access Key ID, and Secret Access Key are required.",
          },
          { status: 400 }
        );
      }

      const endpoint = `https://${accountId}.r2.cloudflarestorage.com`;
      const check = await verifyR2Connection({
        endpoint,
        accountId,
        accessKeyId,
        secretAccessKey,
        bucketName,
      });

      if (!check.ok) {
        return NextResponse.json(
          {
            success: false,
            error: `Connection test failed: ${check.error || "Invalid credentials or bucket name."}`,
          },
          { status: 400 }
        );
      }

      await updateSettingsCore({
        R2_ACCOUNT_ID: accountId,
        R2_ACCESS_KEY_ID: accessKeyId,
        R2_SECRET_ACCESS_KEY: secretAccessKey,
        R2_BUCKET_NAME: bucketName,
        R2_ENDPOINT: endpoint,
        ...(publicUrl ? { R2_PUBLIC_URL: publicUrl } : {}),
        R2_CONNECTED: "true",
        R2_CONNECTED_AT: new Date().toISOString(),
      });

      const metrics = await fetchR2StorageMetrics();
      return NextResponse.json({
        success: true,
        message: `Cloudflare R2 connected to "${bucketName}" (${check.latencyMs}ms).`,
        metrics,
      });
    }

    if (mode === "disconnect") {
      await updateSettingsCore({
        R2_CONNECTED: "false",
      });
      const metrics = await fetchR2StorageMetrics();
      return NextResponse.json({
        success: true,
        message: "Cloudflare R2 disconnected.",
        metrics,
      });
    }

    if (mode === "cleanup") {
      const result = await r2StorageCleanupTask.run();
      const metrics = await fetchR2StorageMetrics();
      const tempQrDeleted = result.details?.tempQrDeleted ?? 0;
      const uploadsDeleted = result.details?.uploadsDeleted ?? 0;
      return NextResponse.json({
        success: result.success,
        cleanup: result.details ?? { tempQrDeleted, uploadsDeleted, errors: [] },
        message: `Cleaned ${tempQrDeleted} temp QR file(s) and ${uploadsDeleted} stale upload(s).`,
        metrics,
      });
    }

    return NextResponse.json({ error: "Unsupported connection mode." }, { status: 400 });
  } catch (err: unknown) {
    console.error("[API ERROR] POST /api/admin/storage/r2/connect ->", err);
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 }
    );
  }
}
