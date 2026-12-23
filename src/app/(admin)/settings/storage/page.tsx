import { requirePagePermission } from "@/core/auth/serverRbac";
import { fetchR2StorageMetrics } from "@/core/storage/r2-config";
import R2StorageClient from "./R2StorageClient";

export const dynamic = "force-dynamic";

export default async function R2StoragePage() {
  await requirePagePermission("view:settings");
  const initialData = await fetchR2StorageMetrics();

  return <R2StorageClient initialData={initialData} />;
}
