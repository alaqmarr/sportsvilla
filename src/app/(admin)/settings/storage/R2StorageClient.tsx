"use client";

import React, { useState } from "react";
import {
  FiCloud,
  FiHardDrive,
  FiRefreshCw,
  FiTrash2,
  FiExternalLink,
  FiZap,
  FiSettings,
  FiCheckCircle,
  FiAlertCircle,
  FiFolder,
  FiActivity,
  FiDatabase,
} from "react-icons/fi";
import type { R2StorageMetrics } from "@/core/storage/r2-config";
import { useAlert } from "@/components/AlertProvider";
import {
  PageHeader,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Stat,
  Button,
  Badge,
  Input,
} from "@/components/admin/ui";

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const idx = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const val = bytes / Math.pow(1024, idx);
  return `${val >= 100 || idx === 0 ? val.toFixed(0) : val.toFixed(2)} ${units[idx]}`;
}

export default function R2StorageClient({
  initialData,
}: {
  initialData: R2StorageMetrics;
}) {
  const { showAlert, showConfirm } = useAlert();
  const [metrics, setMetrics] = useState<R2StorageMetrics>(initialData);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [showConfig, setShowConfig] = useState(!initialData.connected && !initialData.hasEnvCredentials);

  // Cloudflare API token discovery form
  const [cfToken, setCfToken] = useState("");
  const [discoveredBuckets, setDiscoveredBuckets] = useState<Array<{ name: string; creationDate?: string }>>([]);

  // Direct S3 credentials form
  const [accountId, setAccountId] = useState("");
  const [bucketName, setBucketName] = useState(initialData.bucketName || "sportsvilla-assets");
  const [accessKeyId, setAccessKeyId] = useState("");
  const [secretAccessKey, setSecretAccessKey] = useState("");
  const [publicUrl, setPublicUrl] = useState(initialData.publicUrl || "");

  const handleRefresh = async () => {
    setBusyAction("refresh");
    try {
      const res = await fetch("/api/admin/storage/r2", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || "Failed to refresh metrics");
      setMetrics(data.metrics);
    } catch (err: unknown) {
      showAlert("Refresh Failed", err instanceof Error ? err.message : "Could not load metrics.", "error");
    } finally {
      setBusyAction(null);
    }
  };

  const handleOneClickConnect = async () => {
    setBusyAction("one-click");
    try {
      const res = await fetch("/api/admin/storage/r2/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "one-click" }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setShowConfig(true);
        throw new Error(data.error || "One-click connection failed.");
      }
      setMetrics(data.metrics);
      showAlert("R2 Connected", data.message || "Cloudflare R2 is now connected.", "success");
    } catch (err: unknown) {
      showAlert("Connection Failed", err instanceof Error ? err.message : "Could not connect to R2.", "error");
    } finally {
      setBusyAction(null);
    }
  };

  const handleTokenDiscover = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cfToken.trim()) return;
    setBusyAction("token");
    try {
      const res = await fetch("/api/admin/storage/r2/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "cloudflare-token",
          cloudflareApiToken: cfToken.trim(),
          accessKeyId: accessKeyId.trim() || undefined,
          secretAccessKey: secretAccessKey.trim() || undefined,
          bucketName: bucketName.trim() || undefined,
          publicUrl: publicUrl.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || "Token discovery failed.");
      if (data.accountId) setAccountId(data.accountId);
      if (Array.isArray(data.buckets)) setDiscoveredBuckets(data.buckets);
      if (data.selectedBucket) setBucketName(data.selectedBucket);
      if (data.metrics) setMetrics(data.metrics);
      setCfToken("");
      showAlert("Account Discovered", data.message || "Buckets discovered successfully.", "success");
    } catch (err: unknown) {
      showAlert("Discovery Failed", err instanceof Error ? err.message : "Invalid Cloudflare token.", "error");
    } finally {
      setBusyAction(null);
    }
  };

  const handleSaveCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyAction("credentials");
    try {
      const res = await fetch("/api/admin/storage/r2/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "credentials",
          accountId: accountId.trim(),
          accessKeyId: accessKeyId.trim(),
          secretAccessKey: secretAccessKey.trim(),
          bucketName: bucketName.trim(),
          publicUrl: publicUrl.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || "Failed to save R2 credentials.");
      setMetrics(data.metrics);
      setSecretAccessKey("");
      setShowConfig(false);
      showAlert("Connected", data.message || "Cloudflare R2 credentials verified and saved.", "success");
    } catch (err: unknown) {
      showAlert("Connection Failed", err instanceof Error ? err.message : "Could not verify credentials.", "error");
    } finally {
      setBusyAction(null);
    }
  };

  const handleDisconnect = () => {
    showConfirm(
      "Disconnect Cloudflare R2",
      "Disconnect Sportsvilla from Cloudflare R2 storage? Existing files in your bucket will NOT be deleted.",
      async () => {
        setBusyAction("disconnect");
        try {
          const res = await fetch("/api/admin/storage/r2/connect", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ mode: "disconnect" }),
          });
          const data = await res.json();
          if (!res.ok || !data.success) throw new Error(data.error || "Failed to disconnect.");
          setMetrics(data.metrics);
          showAlert("Disconnected", "Cloudflare R2 has been disconnected.", "success");
        } catch (err: unknown) {
          showAlert("Error", err instanceof Error ? err.message : "Disconnect failed.", "error");
        } finally {
          setBusyAction(null);
        }
      },
      undefined,
      "Disconnect",
      "Cancel",
      "warning"
    );
  };

  const handleCleanup = () => {
    showConfirm(
      "Run Temp QR & Uploads Cleanup",
      "Delete expired temp QR codes (>1h) and stale payment proof uploads (>14d) from R2?",
      async () => {
        setBusyAction("cleanup");
        try {
          const res = await fetch("/api/admin/storage/r2/connect", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ mode: "cleanup" }),
          });
          const data = await res.json();
          if (!res.ok || !data.success) throw new Error(data.error || "Cleanup failed.");
          if (data.metrics) setMetrics(data.metrics);
          showAlert("Cleanup Complete", data.message || "Storage cleanup completed.", "success");
        } catch (err: unknown) {
          showAlert("Cleanup Failed", err instanceof Error ? err.message : "Could not run cleanup.", "error");
        } finally {
          setBusyAction(null);
        }
      },
      undefined,
      "Run Cleanup",
      "Cancel",
      "warning"
    );
  };

  const handleDeleteObject = (key: string) => {
    showConfirm(
      "Delete Stored Object",
      `Permanently delete "${key}" from bucket "${metrics.bucketName}"?`,
      async () => {
        setBusyAction(`del:${key}`);
        try {
          const res = await fetch("/api/admin/storage/r2", {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ key }),
          });
          const data = await res.json();
          if (!res.ok || !data.success) throw new Error(data.error || "Delete failed.");
          setMetrics(data.metrics);
          showAlert("Deleted", `Removed ${key} from R2.`, "success");
        } catch (err: unknown) {
          showAlert("Delete Failed", err instanceof Error ? err.message : "Could not delete object.", "error");
        } finally {
          setBusyAction(null);
        }
      },
      undefined,
      "Delete",
      "Cancel",
      "error"
    );
  };

  const statusBadgeVariant =
    metrics.status === "CONNECTED"
      ? "success"
      : metrics.status === "ERROR"
      ? "error"
      : "neutral";

  return (
    <div className="space-y-6 pb-20 max-w-6xl">
      <PageHeader
        title="Cloudflare R2 Storage"
        subtitle="Connect Sportsvilla's Cloudflare R2 object storage in one click and inspect live bucket usage, prefixes, and objects."
        statusBadge={
          <Badge variant={statusBadgeVariant} size="md" dot pulseDot={metrics.connected}>
            {metrics.status === "CONNECTED"
              ? "Connected"
              : metrics.status === "ERROR"
              ? "Connection Error"
              : "Not Connected"}
          </Badge>
        }
        actions={
          <Button
            variant="outline"
            size="sm"
            isLoading={busyAction === "refresh"}
            onClick={handleRefresh}
            leftIcon={<FiRefreshCw size={14} />}
          >
            Refresh Metrics
          </Button>
        }
      />

      {/* Hero One-Click Connect Card */}
      <Card variant="default">
        <CardContent className="p-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="flex items-start gap-4">
              <div
                className={`w-12 h-12 rounded-sv-md flex items-center justify-center flex-shrink-0 ${
                  metrics.connected
                    ? "bg-sv-success-subtle text-sv-success-text"
                    : "bg-sv-brand-subtle text-sv-brand"
                }`}
              >
                <FiCloud size={24} />
              </div>
              <div className="space-y-1">
                <h2 className="text-lg font-bold text-sv-text flex items-center gap-2">
                  SportsVilla R2 Account
                  {metrics.connected && <FiCheckCircle className="text-sv-status-success" size={16} />}
                </h2>
                <p className="text-sm text-sv-text-muted">
                  Bucket: <span className="text-sv-text font-mono">{metrics.bucketName || "—"}</span>
                  {metrics.accountIdMasked ? ` · Account: ${metrics.accountIdMasked}` : ""}
                  {metrics.publicUrl ? ` · CDN: ${metrics.publicUrl}` : ""}
                </p>
                {metrics.error && (
                  <p className="text-xs text-sv-error-text flex items-center gap-1.5 pt-1">
                    <FiAlertCircle size={14} />
                    {metrics.error}
                  </p>
                )}
                <p className="text-xs text-sv-text-muted">
                  Credential source:{" "}
                  <span className="font-medium text-sv-text-secondary">
                    {metrics.credentialSource === "database"
                      ? "Connected via Dashboard"
                      : metrics.credentialSource === "env"
                      ? "Server Environment (.env)"
                      : "Not configured yet"}
                  </span>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 flex-shrink-0">
              {!metrics.connected ? (
                <Button
                  variant="primary"
                  isLoading={busyAction === "one-click"}
                  onClick={handleOneClickConnect}
                  leftIcon={<FiZap size={15} />}
                >
                  Connect SportsVilla R2
                </Button>
              ) : (
                <>
                  <Button
                    variant="secondary"
                    size="sm"
                    isLoading={busyAction === "cleanup"}
                    onClick={handleCleanup}
                    leftIcon={<FiTrash2 size={14} />}
                  >
                    Run Temp QR Cleanup
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    isLoading={busyAction === "disconnect"}
                    onClick={handleDisconnect}
                  >
                    Disconnect
                  </Button>
                </>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowConfig((v) => !v)}
                leftIcon={<FiSettings size={14} />}
              >
                {showConfig ? "Hide Account Setup" : "Configure Account"}
              </Button>
            </div>
          </div>

          {showConfig && (
            <div className="mt-6 pt-6 border-t border-sv-border-subtle grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Token Auto-Discovery */}
              <form
                onSubmit={handleTokenDiscover}
                className="p-4 rounded-sv-md bg-sv-bg border border-sv-border space-y-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-sv-text">
                      One-Click Cloudflare API Token
                    </h3>
                    <p className="text-xs text-sv-text-muted mt-0.5">
                      Auto-discovers your Account ID and R2 buckets via Cloudflare API.
                    </p>
                  </div>
                  <a
                    href="https://dash.cloudflare.com/?to=/:account/r2/api-tokens"
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs text-sv-brand hover:underline inline-flex items-center gap-1 whitespace-nowrap"
                  >
                    Get Token <FiExternalLink size={11} />
                  </a>
                </div>
                <Input
                  label="Cloudflare API Token"
                  type="password"
                  value={cfToken}
                  onChange={(e) => setCfToken(e.target.value)}
                  placeholder="Paste token with R2 Read permission..."
                  required
                />
                {discoveredBuckets.length > 0 && (
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-sv-text-secondary">
                      Discovered Buckets
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {discoveredBuckets.map((b) => (
                        <button
                          key={b.name}
                          type="button"
                          onClick={() => setBucketName(b.name)}
                          className={`px-2.5 py-1 rounded-sv-sm text-xs font-mono border cursor-pointer ${
                            bucketName === b.name
                              ? "bg-sv-brand-subtle border-sv-brand text-sv-brand"
                              : "bg-sv-surface border-sv-border text-sv-text-secondary"
                          }`}
                        >
                          {b.name}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                <Button
                  type="submit"
                  variant="secondary"
                  isLoading={busyAction === "token"}
                  className="w-full"
                  leftIcon={<FiZap size={14} />}
                >
                  Discover Buckets & Account
                </Button>
              </form>

              {/* Direct S3 Credentials Form */}
              <form
                onSubmit={handleSaveCredentials}
                className="p-4 rounded-sv-md bg-sv-bg border border-sv-border space-y-3"
              >
                <div>
                  <h3 className="text-sm font-bold text-sv-text">
                    Direct R2 S3 Credentials
                  </h3>
                  <p className="text-xs text-sv-text-muted mt-0.5">
                    Verified live against Cloudflare before saving. Secret keys are never exposed in responses.
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Input
                    label="Account ID"
                    type="text"
                    value={accountId}
                    onChange={(e) => setAccountId(e.target.value)}
                    placeholder="e.g. a1b2c3d4..."
                    required
                  />
                  <Input
                    label="Bucket Name"
                    type="text"
                    value={bucketName}
                    onChange={(e) => setBucketName(e.target.value)}
                    placeholder="sportsvilla-assets"
                    required
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Input
                    label="Access Key ID"
                    type="text"
                    value={accessKeyId}
                    onChange={(e) => setAccessKeyId(e.target.value)}
                    placeholder="R2 Access Key"
                    required
                  />
                  <Input
                    label="Secret Access Key"
                    type="password"
                    value={secretAccessKey}
                    onChange={(e) => setSecretAccessKey(e.target.value)}
                    placeholder="R2 Secret Key"
                    required
                  />
                </div>
                <Input
                  label="Public CDN URL (optional)"
                  type="url"
                  value={publicUrl}
                  onChange={(e) => setPublicUrl(e.target.value)}
                  placeholder="https://assets.sportsvilla.co.in"
                />
                <Button
                  type="submit"
                  variant="primary"
                  isLoading={busyAction === "credentials"}
                  className="w-full"
                  leftIcon={<FiCheckCircle size={14} />}
                >
                  Verify & Save Connection
                </Button>
              </form>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Live Storage Metrics Dashboard */}
      {metrics.connected && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <Stat
              label="Storage Used"
              value={formatBytes(metrics.totalBytes)}
              subtext={`${metrics.freeTierPercent}% of 10 GB free tier${metrics.truncated ? " (first 10k objects)" : ""}`}
              icon={<FiHardDrive />}
              variant="info"
            />
            <Stat
              label="Total Objects"
              value={metrics.totalObjects.toLocaleString()}
              subtext={metrics.truncated ? "Truncated at 10,000" : "Across all prefixes"}
              icon={<FiDatabase />}
              variant="default"
            />
            <Stat
              label="Connection Latency"
              value={metrics.latencyMs != null ? `${metrics.latencyMs} ms` : "—"}
              subtext="Live S3 API round-trip"
              icon={<FiActivity />}
              variant="success"
            />
            <Stat
              label="Active Bucket"
              value={metrics.bucketName}
              subtext={metrics.connectedAt ? `Since ${new Date(metrics.connectedAt).toLocaleDateString("en-IN")}` : "Active"}
              icon={<FiCloud />}
              variant="default"
            />
          </div>

          {/* Quota Progress & Prefix Breakdown */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <FiFolder className="text-sv-brand" />
                Storage Breakdown by Prefix
              </CardTitle>
              <CardDescription>
                Free tier reference: {formatBytes(metrics.totalBytes)} used out of 10 GB.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="w-full h-3 bg-sv-bg border border-sv-border rounded-full overflow-hidden">
                <div
                  className="h-full bg-sv-brand transition-all duration-500"
                  style={{ width: `${Math.min(100, Math.max(metrics.totalBytes > 0 ? 1 : 0, metrics.freeTierPercent))}%` }}
                />
              </div>

              {metrics.categories.length === 0 ? (
                <p className="text-sm text-sv-text-muted">Bucket is empty — no objects stored yet.</p>
              ) : (
                <div className="space-y-3">
                  {metrics.categories.map((cat) => {
                    const share = metrics.totalBytes > 0 ? (cat.bytes / metrics.totalBytes) * 100 : 0;
                    return (
                      <div key={cat.key} className="space-y-1.5">
                        <div className="flex items-center justify-between text-sm">
                          <span className="font-medium text-sv-text">{cat.label}</span>
                          <span className="text-xs text-sv-text-muted tabular-nums">
                            {cat.count.toLocaleString()} objects · {formatBytes(cat.bytes)} ({share.toFixed(1)}%)
                          </span>
                        </div>
                        <div className="w-full h-2 bg-sv-bg rounded-full overflow-hidden">
                          <div
                            className="h-full bg-sv-status-info rounded-full"
                            style={{ width: `${Math.min(100, Math.max(cat.bytes > 0 ? 1 : 0, share))}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Recent Objects Table */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Recent Objects ({metrics.recentObjects.length})</CardTitle>
              <CardDescription>
                Latest 15 modified objects in {metrics.bucketName}.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-sv-border-subtle text-xs text-sv-text-muted">
                      <th className="py-3 px-5 font-medium">Object Key</th>
                      <th className="py-3 px-4 font-medium">Size</th>
                      <th className="py-3 px-4 font-medium">Last Modified</th>
                      <th className="py-3 px-5 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {metrics.recentObjects.map((obj) => (
                      <tr
                        key={obj.key}
                        className="border-b border-sv-border-subtle last:border-b-0 hover:bg-sv-surface-raised/40 transition-colors"
                      >
                        <td className="py-3 px-5 font-mono text-xs text-sv-text max-w-[360px] truncate" title={obj.key}>
                          {obj.key}
                        </td>
                        <td className="py-3 px-4 text-xs text-sv-text-secondary tabular-nums whitespace-nowrap">
                          {formatBytes(obj.size)}
                        </td>
                        <td className="py-3 px-4 text-xs text-sv-text-muted whitespace-nowrap">
                          {obj.lastModified
                            ? new Date(obj.lastModified).toLocaleString("en-IN", {
                                day: "numeric",
                                month: "short",
                                year: "numeric",
                                hour: "2-digit",
                                minute: "2-digit",
                              })
                            : "—"}
                        </td>
                        <td className="py-3 px-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            {obj.publicUrl && (
                              <a
                                href={obj.publicUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="p-1.5 rounded-sv-sm border border-sv-border text-sv-text-secondary hover:text-sv-brand hover:border-sv-brand/50 transition-colors"
                                title="Open public URL"
                              >
                                <FiExternalLink size={13} />
                              </a>
                            )}
                            <Button
                              variant="danger"
                              size="icon"
                              isLoading={busyAction === `del:${obj.key}`}
                              onClick={() => handleDeleteObject(obj.key)}
                              title="Delete object"
                            >
                              <FiTrash2 size={13} />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {metrics.recentObjects.length === 0 && (
                      <tr>
                        <td colSpan={4} className="py-8 text-center text-sm text-sv-text-muted">
                          No objects found in bucket.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
