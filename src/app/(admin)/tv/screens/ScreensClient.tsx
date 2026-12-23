"use client";

import React, { useState } from "react";
import Link from "next/link";
import { FiPlus, FiMonitor, FiRefreshCw, FiTrash2, FiExternalLink, FiKey, FiFolder } from "react-icons/fi";
import { createScreenGroup, createScreen, deleteScreen } from "@/modules/tv/tv.action";
import { useAlert } from "@/components/AlertProvider";
import { PageHeader, Card, CardHeader, CardTitle, CardDescription, CardContent, Button, Badge } from "@/components/admin/ui";

export interface SerializedTvScreen {
  id: string;
  label: string;
  screenGroupId: string;
  screenGroupName: string;
  pairingCode: string | null;
  pairingExpiresAt: string | null;
  isPaired: boolean;
  lastHeartbeatAt: string | null;
  currentItemId: string | null;
  cacheUsedBytes: number | null;
  appVersion: string | null;
  orientation: string;
  createdAt: string;
}

export interface SerializedTvScreenGroup {
  id: string;
  name: string;
  screenCount: number;
  contentCount: number;
}

function formatOrientation(orientation: string): string {
  switch (orientation) {
    case "portrait":
      return "Portrait 90°";
    case "landscape_180":
      return "Landscape 180°";
    case "portrait_270":
      return "Portrait 270°";
    default:
      return "Landscape 0°";
  }
}

function formatBytes(bytes: number | null): string {
  if (bytes === null || !Number.isFinite(bytes) || bytes <= 0) return "—";
  const mb = bytes / (1024 * 1024);
  if (mb < 1) return `${Math.round(bytes / 1024)} KB`;
  return `${mb.toFixed(1)} MB`;
}

function formatRelativeHeartbeat(iso: string | null): string {
  if (!iso) return "Never";
  const ts = new Date(iso).getTime();
  if (!Number.isFinite(ts)) return "—";
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

export default function ScreensClient({
  initialScreens,
  screenGroups,
}: {
  initialScreens: SerializedTvScreen[];
  screenGroups: SerializedTvScreenGroup[];
}) {
  const { showAlert, showConfirm } = useAlert();
  const [screens, setScreens] = useState<SerializedTvScreen[]>(initialScreens);
  const [groups, setGroups] = useState<SerializedTvScreenGroup[]>(screenGroups);

  const [newGroupName, setNewGroupName] = useState("");
  const [newScreenLabel, setNewScreenLabel] = useState("");
  const [selectedGroupId, setSelectedGroupId] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [busyScreenId, setBusyScreenId] = useState<string | null>(null);

  const handleCreateGroup = async () => {
    const trimmed = newGroupName.trim();
    if (!trimmed) return;
    setIsSubmitting(true);
    try {
      const group = await createScreenGroup(trimmed);
      setGroups((prev) => [
        ...prev,
        { id: group.id, name: group.name, screenCount: 0, contentCount: 0 },
      ]);
      setSelectedGroupId(group.id);
      setNewGroupName("");
      showAlert("Group Created", `Screen group "${group.name}" is ready.`, "success");
    } catch (e: unknown) {
      showAlert("Error", e instanceof Error ? e.message : "Failed to create group", "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreateScreen = async () => {
    const trimmedLabel = newScreenLabel.trim();
    if (!trimmedLabel || !selectedGroupId) return;
    setIsSubmitting(true);
    try {
      const screen = await createScreen(trimmedLabel, selectedGroupId);
      const groupName = groups.find((g) => g.id === selectedGroupId)?.name || "Unassigned";
      const serialized: SerializedTvScreen = {
        id: screen.id,
        label: screen.label,
        screenGroupId: screen.screenGroupId,
        screenGroupName: groupName,
        pairingCode: screen.pairingCode,
        pairingExpiresAt: screen.pairingExpiresAt ? new Date(screen.pairingExpiresAt).toISOString() : null,
        isPaired: Boolean(screen.deviceToken),
        lastHeartbeatAt: null,
        currentItemId: null,
        cacheUsedBytes: null,
        appVersion: null,
        orientation: screen.orientation || "landscape",
        createdAt: new Date(screen.createdAt).toISOString(),
      };
      setScreens((prev) => [serialized, ...prev]);
      setGroups((prev) =>
        prev.map((g) => (g.id === selectedGroupId ? { ...g, screenCount: g.screenCount + 1 } : g))
      );
      setNewScreenLabel("");
      showAlert("Screen Registered", `"${trimmedLabel}" added. Generate a pairing code to link your TV.`, "success");
    } catch (e: unknown) {
      showAlert("Error", e instanceof Error ? e.message : "Failed to create screen", "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteScreen = async (id: string, label: string) => {
    showConfirm(
      "Delete Screen",
      `Delete "${label}"? Any paired TV using this slot will be disconnected.`,
      async () => {
        setBusyScreenId(id);
        try {
          await deleteScreen(id);
          setScreens((prev) => prev.filter((s) => s.id !== id));
          showAlert("Deleted", `"${label}" has been removed.`, "success");
        } catch (e: unknown) {
          showAlert("Error", e instanceof Error ? e.message : "Failed to delete screen", "error");
        } finally {
          setBusyScreenId(null);
        }
      },
      undefined,
      "Delete",
      "Cancel",
      "error"
    );
  };

  const requestPairCode = async (screenId: string, resetToken: boolean) => {
    setBusyScreenId(screenId);
    try {
      const res = await fetch("/api/admin/tv/pair/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ screenId, resetToken }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || "Failed to generate code");

      setScreens((prev) =>
        prev.map((s) =>
          s.id === screenId
            ? {
                ...s,
                pairingCode: data.pairingCode,
                pairingExpiresAt: data.expiresAt,
                isPaired: resetToken ? false : s.isPaired,
              }
            : s
        )
      );
      showAlert(
        resetToken ? "Unpaired & Code Ready" : "Pairing Code Generated",
        `Enter code ${data.pairingCode} on the TV display (valid for 15 minutes).`,
        "success"
      );
    } catch (e: unknown) {
      showAlert("Error", e instanceof Error ? e.message : "Failed to generate pairing code", "error");
    } finally {
      setBusyScreenId(null);
    }
  };

  const handleUnpairRepair = (screen: SerializedTvScreen) => {
    showConfirm(
      "Unpair / Re-pair Display",
      `Disconnect the currently paired TV from "${screen.label}" and generate a new 6-digit pairing code?`,
      () => requestPairCode(screen.id, true),
      undefined,
      "Unpair & Generate Code",
      "Cancel",
      "warning"
    );
  };

  const pairedCount = screens.filter((s) => s.isPaired).length;
  const onlineCount = screens.filter((s) => {
    if (!s.lastHeartbeatAt) return false;
    return Date.now() - new Date(s.lastHeartbeatAt).getTime() <= 20 * 60 * 1000;
  }).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="TV Displays"
        subtitle="Manage signage groups, register facility TVs, issue pairing codes, and monitor live heartbeat health."
        statusBadge={
          <Badge variant={onlineCount > 0 ? "success" : "neutral"} size="md">
            {onlineCount} online · {pairedCount} paired
          </Badge>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <FiFolder className="text-sv-brand" />
              Create Screen Group
            </CardTitle>
            <CardDescription>
              Groups share the same published media playlist across one or more displays.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                placeholder="e.g. Lobby Displays"
                className="flex-1 bg-sv-bg border border-sv-border rounded-sv-sm px-3.5 py-2 text-sm text-sv-text placeholder:text-sv-text-muted focus:border-sv-brand focus:ring-1 focus:ring-sv-brand outline-none"
                value={newGroupName}
                onChange={(e) => setNewGroupName(e.target.value)}
              />
              <Button
                onClick={handleCreateGroup}
                disabled={isSubmitting || !newGroupName.trim()}
                leftIcon={<FiPlus size={15} />}
              >
                Add Group
              </Button>
            </div>

            {groups.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {groups.map((g) => (
                  <Link
                    key={g.id}
                    href={`/tv/content/${g.id}`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sv-sm bg-sv-bg border border-sv-border hover:border-sv-brand/50 text-xs text-sv-text transition-colors"
                  >
                    <span className="font-medium">{g.name}</span>
                    <span className="text-sv-text-muted">({g.contentCount} items)</span>
                    <FiExternalLink size={12} className="text-sv-text-muted" />
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <FiMonitor className="text-sv-brand" />
              Register New Screen
            </CardTitle>
            <CardDescription>
              Add a physical TV or kiosk slot and assign it to a playlist group.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <select
              className="w-full bg-sv-bg border border-sv-border rounded-sv-sm px-3.5 py-2 text-sm text-sv-text focus:border-sv-brand focus:ring-1 focus:ring-sv-brand outline-none"
              value={selectedGroupId}
              onChange={(e) => setSelectedGroupId(e.target.value)}
            >
              <option value="">Select screen group...</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                placeholder="e.g. Reception TV 1"
                className="flex-1 bg-sv-bg border border-sv-border rounded-sv-sm px-3.5 py-2 text-sm text-sv-text placeholder:text-sv-text-muted focus:border-sv-brand focus:ring-1 focus:ring-sv-brand outline-none"
                value={newScreenLabel}
                onChange={(e) => setNewScreenLabel(e.target.value)}
              />
              <Button
                onClick={handleCreateScreen}
                disabled={isSubmitting || !newScreenLabel.trim() || !selectedGroupId}
                leftIcon={<FiPlus size={15} />}
              >
                Register Screen
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Registered Displays ({screens.length})</CardTitle>
          <CardDescription>
            Codes expire after 15 minutes. Use Unpair / Re-pair to link a freshly installed TV without losing group assignment.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-sv-border-subtle text-xs text-sv-text-muted">
                  <th className="py-3 px-5 font-medium">Display</th>
                  <th className="py-3 px-4 font-medium">Group</th>
                  <th className="py-3 px-4 font-medium">Orientation</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium">Telemetry</th>
                  <th className="py-3 px-4 font-medium">Pairing</th>
                  <th className="py-3 px-5 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {screens.map((s) => {
                  const lastBeatMs = s.lastHeartbeatAt ? new Date(s.lastHeartbeatAt).getTime() : null;
                  const isStale = lastBeatMs !== null && Date.now() - lastBeatMs > 20 * 60 * 1000;
                  const isCodeExpired = Boolean(
                    s.pairingCode &&
                      s.pairingExpiresAt &&
                      new Date(s.pairingExpiresAt).getTime() <= Date.now()
                  );
                  const isBusy = busyScreenId === s.id;

                  return (
                    <tr
                      key={s.id}
                      className="border-b border-sv-border-subtle last:border-b-0 hover:bg-sv-surface-raised/40 transition-colors"
                    >
                      <td className="py-3.5 px-5 font-semibold text-sv-text whitespace-nowrap">
                        {s.label}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <Link
                          href={`/tv/content/${s.screenGroupId}`}
                          className="text-sv-brand hover:underline font-medium"
                        >
                          {s.screenGroupName}
                        </Link>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <Badge variant="neutral" size="sm">
                          {formatOrientation(s.orientation)}
                        </Badge>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {s.lastHeartbeatAt ? (
                          <Badge variant={isStale ? "error" : "success"} size="sm">
                            {isStale ? "Stale" : "Online"}
                          </Badge>
                        ) : (
                          <Badge variant="neutral" size="sm">
                            Offline
                          </Badge>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap text-xs text-sv-text-muted tabular-nums">
                        <div>Beat: {formatRelativeHeartbeat(s.lastHeartbeatAt)}</div>
                        <div>
                          {s.appVersion ? `v${s.appVersion}` : "—"} · Cache {formatBytes(s.cacheUsedBytes)}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {s.isPaired ? (
                          <Badge variant="success" size="sm">
                            Paired
                          </Badge>
                        ) : s.pairingCode && !isCodeExpired ? (
                          <span className="font-mono text-sm font-bold tracking-widest bg-sv-bg text-sv-brand px-2.5 py-1 rounded-sv-sm border border-sv-border">
                            {s.pairingCode}
                          </span>
                        ) : (
                          <Button
                            variant={isCodeExpired ? "secondary" : "outline"}
                            size="sm"
                            isLoading={isBusy}
                            onClick={() => requestPairCode(s.id, false)}
                            leftIcon={<FiKey size={13} />}
                          >
                            {isCodeExpired ? "Expired — Regenerate" : "Generate Code"}
                          </Button>
                        )}
                      </td>
                      <td className="py-3.5 px-5 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-2">
                          {s.isPaired && (
                            <Button
                              variant="outline"
                              size="sm"
                              isLoading={isBusy}
                              onClick={() => handleUnpairRepair(s)}
                              leftIcon={<FiRefreshCw size={13} />}
                            >
                              Unpair / Re-pair
                            </Button>
                          )}
                          <Button
                            variant="danger"
                            size="icon"
                            disabled={isBusy}
                            onClick={() => handleDeleteScreen(s.id, s.label)}
                            title="Delete screen"
                          >
                            <FiTrash2 size={14} />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {screens.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-sm text-sv-text-muted">
                      No screens registered yet. Create a group and register your first TV above.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
