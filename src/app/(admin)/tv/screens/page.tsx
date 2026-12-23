import { prisma } from "@/core/database/prisma";
import { PERMISSIONS } from "@/core/auth/rbac-definitions";
import { requirePagePermission } from "@/core/auth/serverRbac";
import ScreensClient, { SerializedTvScreen, SerializedTvScreenGroup } from "./ScreensClient";

export const dynamic = "force-dynamic";

export default async function TvScreensPage() {
  await requirePagePermission(PERMISSIONS.MANAGE_TV);

  const [screens, screenGroups] = await Promise.all([
    prisma.tvScreen.findMany({
      orderBy: { createdAt: "desc" },
      include: { screenGroup: true },
    }),
    prisma.tvScreenGroup.findMany({
      orderBy: { name: "asc" },
      include: {
        _count: {
          select: { screens: true, contentItems: true },
        },
      },
    }),
  ]);

  const serializedScreens: SerializedTvScreen[] = screens.map((s) => ({
    id: s.id,
    label: s.label,
    screenGroupId: s.screenGroupId,
    screenGroupName: s.screenGroup?.name || "Unassigned",
    pairingCode: s.pairingCode,
    pairingExpiresAt: s.pairingExpiresAt ? s.pairingExpiresAt.toISOString() : null,
    isPaired: Boolean(s.deviceToken),
    lastHeartbeatAt: s.lastHeartbeatAt ? s.lastHeartbeatAt.toISOString() : null,
    currentItemId: s.currentItemId,
    cacheUsedBytes: s.cacheUsedBytes !== null ? Number(s.cacheUsedBytes) : null,
    appVersion: s.appVersion,
    orientation: s.orientation || "landscape",
    createdAt: s.createdAt.toISOString(),
  }));

  const serializedGroups: SerializedTvScreenGroup[] = screenGroups.map((g) => ({
    id: g.id,
    name: g.name,
    screenCount: g._count.screens,
    contentCount: g._count.contentItems,
  }));

  return (
    <ScreensClient
      initialScreens={serializedScreens}
      screenGroups={serializedGroups}
    />
  );
}
