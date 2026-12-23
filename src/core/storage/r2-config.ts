import {
  S3Client,
  HeadBucketCommand,
  ListObjectsV2Command,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import { prisma } from "@/core/database/prisma";

export const R2_FREE_TIER_BYTES = 10 * 1024 * 1024 * 1024; // 10 GB

export interface ResolvedR2Config {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucketName: string;
  publicUrl: string;
  endpoint: string;
  cloudflareApiToken: string;
  isConnectedFlag: boolean;
  connectedAt: string | null;
  source: "database" | "env" | "unconfigured";
  hasEnvCredentials: boolean;
  hasFullCredentials: boolean;
}

export interface R2CategoryMetric {
  key: string;
  label: string;
  count: number;
  bytes: number;
}

export interface R2RecentObject {
  key: string;
  size: number;
  lastModified: string | null;
  publicUrl: string | null;
}

export interface R2StorageMetrics {
  connected: boolean;
  status: "CONNECTED" | "DISCONNECTED" | "ERROR";
  latencyMs: number | null;
  error: string | null;
  bucketName: string;
  accountIdMasked: string;
  accessKeyMasked: string;
  endpoint: string;
  publicUrl: string;
  credentialSource: "database" | "env" | "unconfigured";
  hasEnvCredentials: boolean;
  hasCloudflareToken: boolean;
  connectedAt: string | null;
  totalObjects: number;
  totalBytes: number;
  freeTierLimitBytes: number;
  freeTierPercent: number;
  truncated: boolean;
  categories: R2CategoryMetric[];
  recentObjects: R2RecentObject[];
}

export function maskSecret(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (trimmed.length <= 8) return "••••";
  return `${trimmed.slice(0, 4)}••••${trimmed.slice(-4)}`;
}

function normalizeEndpoint(accountId: string, explicitEndpoint?: string): string {
  const trimmed = (explicitEndpoint || "").trim().replace(/\/+$/, "");
  if (trimmed) return trimmed;
  if (accountId.trim()) return `https://${accountId.trim()}.r2.cloudflarestorage.com`;
  return "";
}

function normalizePublicUrl(raw?: string): string {
  return (raw || "").trim().replace(/\/+$/, "");
}

export async function getResolvedR2Config(): Promise<ResolvedR2Config> {
  const rows = await prisma.setting.findMany({
    where: {
      key: {
        in: [
          "R2_ACCOUNT_ID",
          "R2_ACCESS_KEY_ID",
          "R2_SECRET_ACCESS_KEY",
          "R2_BUCKET_NAME",
          "R2_PUBLIC_URL",
          "R2_PUBLIC_DOMAIN",
          "R2_ENDPOINT",
          "R2_CLOUDFLARE_API_TOKEN",
          "R2_CONNECTED",
          "R2_CONNECTED_AT",
        ],
      },
    },
  });

  const db: Record<string, string> = {};
  for (const r of rows) {
    db[r.key] = r.value;
  }

  const envAccountId = (process.env.R2_ACCOUNT_ID || "").trim();
  const envAccessKey = (process.env.R2_ACCESS_KEY_ID || "").trim();
  const envSecretKey = (process.env.R2_SECRET_ACCESS_KEY || "").trim();
  const envBucket = (process.env.R2_BUCKET_NAME || "").trim();
  const envEndpoint = (process.env.R2_ENDPOINT || "").trim();
  const envPublicUrl = normalizePublicUrl(process.env.R2_PUBLIC_URL || process.env.R2_PUBLIC_DOMAIN);
  const envCfToken = (process.env.CLOUDFLARE_API_TOKEN || process.env.R2_CLOUDFLARE_API_TOKEN || "").trim();

  const hasEnvCredentials = Boolean(
    (envAccountId || envEndpoint) && envAccessKey && envSecretKey
  );

  const hasDbCredentials = Boolean(
    (db.R2_ACCOUNT_ID || db.R2_ENDPOINT) && db.R2_ACCESS_KEY_ID && db.R2_SECRET_ACCESS_KEY
  );

  const source: ResolvedR2Config["source"] = hasDbCredentials
    ? "database"
    : hasEnvCredentials
    ? "env"
    : "unconfigured";

  const accountId = (db.R2_ACCOUNT_ID || envAccountId).trim();
  const accessKeyId = (db.R2_ACCESS_KEY_ID || envAccessKey).trim();
  const secretAccessKey = (db.R2_SECRET_ACCESS_KEY || envSecretKey).trim();
  const bucketName = (db.R2_BUCKET_NAME || envBucket || "sportsvilla-assets").trim();
  const publicUrl = normalizePublicUrl(db.R2_PUBLIC_URL || db.R2_PUBLIC_DOMAIN || envPublicUrl);
  const endpoint = normalizeEndpoint(accountId, db.R2_ENDPOINT || envEndpoint);
  const cloudflareApiToken = (db.R2_CLOUDFLARE_API_TOKEN || envCfToken).trim();

  const hasFullCredentials = Boolean(endpoint && accessKeyId && secretAccessKey && bucketName);
  const isConnectedFlag = db.R2_CONNECTED === "false" ? false : db.R2_CONNECTED === "true" || hasEnvCredentials;

  return {
    accountId,
    accessKeyId,
    secretAccessKey,
    bucketName,
    publicUrl,
    endpoint,
    cloudflareApiToken,
    isConnectedFlag,
    connectedAt: db.R2_CONNECTED_AT || null,
    source,
    hasEnvCredentials,
    hasFullCredentials,
  };
}

export function createDynamicR2Client(cfg: {
  endpoint?: string;
  accountId?: string;
  accessKeyId: string;
  secretAccessKey: string;
}): S3Client {
  const endpoint = normalizeEndpoint(cfg.accountId || "", cfg.endpoint);
  return new S3Client({
    region: "auto",
    endpoint,
    credentials: {
      accessKeyId: cfg.accessKeyId,
      secretAccessKey: cfg.secretAccessKey,
    },
  });
}

export async function getDynamicS3Client(): Promise<{
  client: S3Client;
  config: ResolvedR2Config;
}> {
  const config = await getResolvedR2Config();
  const client = createDynamicR2Client({
    endpoint: config.endpoint,
    accountId: config.accountId,
    accessKeyId: config.accessKeyId,
    secretAccessKey: config.secretAccessKey,
  });
  return { client, config };
}

export async function verifyR2Connection(params: {
  endpoint?: string;
  accountId?: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucketName: string;
}): Promise<{ ok: boolean; latencyMs: number; error: string | null }> {
  const started = Date.now();
  try {
    const client = createDynamicR2Client(params);
    try {
      await client.send(new HeadBucketCommand({ Bucket: params.bucketName }));
    } catch {
      // Fallback: some scoped R2 tokens permit ListObjectsV2 without HeadBucket
      await client.send(
        new ListObjectsV2Command({ Bucket: params.bucketName, MaxKeys: 1 })
      );
    }
    return { ok: true, latencyMs: Date.now() - started, error: null };
  } catch (err: unknown) {
    return {
      ok: false,
      latencyMs: Date.now() - started,
      error: err instanceof Error ? err.message : "Failed to connect to Cloudflare R2",
    };
  }
}

export async function discoverCloudflareR2Buckets(apiToken: string): Promise<{
  accountId: string;
  accountName: string;
  buckets: Array<{ name: string; creationDate?: string }>;
}> {
  const token = apiToken.trim();
  if (!token) throw new Error("Cloudflare API token is required.");

  const headers = {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };

  const accountsRes = await fetch("https://api.cloudflare.com/client/v4/accounts", {
    headers,
    cache: "no-store",
  });
  const accountsData = await accountsRes.json().catch(() => null);
  if (!accountsRes.ok || !accountsData?.success || !Array.isArray(accountsData.result) || accountsData.result.length === 0) {
    const msg = accountsData?.errors?.[0]?.message || "Could not authenticate Cloudflare API token.";
    throw new Error(msg);
  }

  const account = accountsData.result[0];
  const accountId = String(account.id || "");
  const accountName = String(account.name || "Cloudflare Account");

  const bucketsRes = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/r2/buckets`,
    { headers, cache: "no-store" }
  );
  const bucketsData = await bucketsRes.json().catch(() => null);
  if (!bucketsRes.ok || !bucketsData?.success) {
    const msg = bucketsData?.errors?.[0]?.message || "Failed to list R2 buckets. Ensure token has R2 Read permission.";
    throw new Error(msg);
  }

  const rawBuckets = Array.isArray(bucketsData?.result?.buckets)
    ? bucketsData.result.buckets
    : Array.isArray(bucketsData?.result)
    ? bucketsData.result
    : [];

  return {
    accountId,
    accountName,
    buckets: rawBuckets.map((b: any) => ({
      name: String(b.name),
      creationDate: b.creation_date ? String(b.creation_date) : undefined,
    })),
  };
}

function classifyPrefix(key: string): { key: string; label: string } {
  const lower = key.toLowerCase();
  if (lower.startsWith("tv/media/")) return { key: "tv-media", label: "TV Signage Media" };
  if (lower.startsWith("tv/manifests/")) return { key: "tv-manifests", label: "TV Manifests" };
  if (lower.startsWith("qr/") || lower.startsWith("temp-qr/")) {
    return { key: "temp-qr", label: "Temp QR Tickets" };
  }
  if (lower.startsWith("banners/")) return { key: "banners", label: "Homepage Banners" };
  if (lower.startsWith("uploads/")) return { key: "uploads", label: "Uploads" };
  return { key: "other", label: "Other Assets" };
}

export async function fetchR2StorageMetrics(): Promise<R2StorageMetrics> {
  const config = await getResolvedR2Config();

  const base: R2StorageMetrics = {
    connected: false,
    status: "DISCONNECTED",
    latencyMs: null,
    error: null,
    bucketName: config.bucketName,
    accountIdMasked: maskSecret(config.accountId),
    accessKeyMasked: maskSecret(config.accessKeyId),
    endpoint: config.endpoint,
    publicUrl: config.publicUrl,
    credentialSource: config.source,
    hasEnvCredentials: config.hasEnvCredentials,
    hasCloudflareToken: Boolean(config.cloudflareApiToken),
    connectedAt: config.connectedAt,
    totalObjects: 0,
    totalBytes: 0,
    freeTierLimitBytes: R2_FREE_TIER_BYTES,
    freeTierPercent: 0,
    truncated: false,
    categories: [],
    recentObjects: [],
  };

  if (!config.isConnectedFlag || !config.hasFullCredentials) {
    return base;
  }

  const started = Date.now();
  try {
    const client = createDynamicR2Client({
      endpoint: config.endpoint,
      accountId: config.accountId,
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    });

    const categoryMap = new Map<string, R2CategoryMetric>();
    const allRecent: R2RecentObject[] = [];
    let continuationToken: string | undefined = undefined;
    let totalObjects = 0;
    let totalBytes = 0;
    let truncated = false;
    const MAX_PAGES = 10;

    for (let page = 0; page < MAX_PAGES; page++) {
      const response: any = await client.send(
        new ListObjectsV2Command({
          Bucket: config.bucketName,
          MaxKeys: 1000,
          ContinuationToken: continuationToken,
        })
      );

      const contents = response.Contents || [];
      for (const obj of contents) {
        const key = String(obj.Key || "");
        const size = Number(obj.Size || 0);
        totalObjects += 1;
        totalBytes += size;

        const cat = classifyPrefix(key);
        const existing = categoryMap.get(cat.key);
        if (existing) {
          existing.count += 1;
          existing.bytes += size;
        } else {
          categoryMap.set(cat.key, {
            key: cat.key,
            label: cat.label,
            count: 1,
            bytes: size,
          });
        }

        allRecent.push({
          key,
          size,
          lastModified: obj.LastModified ? new Date(obj.LastModified).toISOString() : null,
          publicUrl: config.publicUrl ? `${config.publicUrl}/${key}` : null,
        });
      }

      if (response.IsTruncated && response.NextContinuationToken) {
        continuationToken = response.NextContinuationToken;
        if (page === MAX_PAGES - 1) {
          truncated = true;
        }
      } else {
        break;
      }
    }

    const categories = Array.from(categoryMap.values()).sort((a, b) => b.bytes - a.bytes);
    const recentObjects = allRecent
      .sort((a, b) => {
        const ta = a.lastModified ? new Date(a.lastModified).getTime() : 0;
        const tb = b.lastModified ? new Date(b.lastModified).getTime() : 0;
        return tb - ta;
      })
      .slice(0, 15);

    return {
      ...base,
      connected: true,
      status: "CONNECTED",
      latencyMs: Date.now() - started,
      totalObjects,
      totalBytes,
      freeTierPercent: Math.min(100, Number(((totalBytes / R2_FREE_TIER_BYTES) * 100).toFixed(2))),
      truncated,
      categories,
      recentObjects,
    };
  } catch (err: unknown) {
    return {
      ...base,
      connected: false,
      status: "ERROR",
      latencyMs: Date.now() - started,
      error: err instanceof Error ? err.message : "Failed to load Cloudflare R2 storage metrics.",
    };
  }
}

export async function deleteR2ObjectByKey(key: string): Promise<void> {
  const trimmedKey = key.trim();
  if (!trimmedKey || trimmedKey.includes("..")) {
    throw new Error("Invalid object key.");
  }
  const { client, config } = await getDynamicS3Client();
  if (!config.hasFullCredentials) {
    throw new Error("Cloudflare R2 is not configured.");
  }
  await client.send(
    new DeleteObjectCommand({
      Bucket: config.bucketName,
      Key: trimmedKey,
    })
  );
}
