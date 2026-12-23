"use client";

import { useState } from "react";
import { createBanner, toggleBannerStatus, deleteBanner, getAdminPresignedUrl } from "@/modules/banners/banners.action";
import { useAlert } from "@/components/AlertProvider";

export default function BannersClient({ initialBanners, sports }: { initialBanners: any[], sports: any[] }) {
  const { showAlert, showConfirm } = useAlert();
  const [banners, setBanners] = useState(initialBanners);
  const [isUploading, setIsUploading] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [targetSportId, setTargetSportId] = useState("");

  const handleUpload = async () => {
    if (!file) return;
    setIsUploading(true);
    try {
      // 1. Get presigned URL via Server Action
      const ext = file.name.split('.').pop() || 'png';
      const data = await getAdminPresignedUrl(file.type, ext);
      if (!data.success) throw new Error("Failed to get presigned URL");

      // 2. Upload to R2 directly
      await fetch(data.signedUrl, {
        method: "PUT",
        headers: { "Content-Type": file.type },
        body: file,
      });

      // 3. Create banner in DB
      const newBanner = await createBanner({
        imageUrl: data.publicUrl,
        title,
        targetSportId: targetSportId || undefined
      }) as any;

      // Let's attach targetSport if available for instant UI update
      if (targetSportId) {
        newBanner.targetSport = sports.find(s => s.id === targetSportId);
      }
      setBanners([newBanner, ...banners]);
      
      // reset form
      setFile(null);
      setTitle("");
      setTargetSportId("");
    } catch (err: any) {
      showAlert("Error", "Failed to create banner: " + err.message, "error");
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto p-6 space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold">Homepage Banners</h1>
      </div>

      <div className="bg-sv-surface border border-sv-border p-6 rounded-sv-lg shadow-sv-sm space-y-4">
        <h2 className="text-lg font-semibold text-sv-text">Upload New Banner</h2>
        <div className="text-sm text-sv-text-secondary mb-2">
          Recommended resolution: 1080x450 (21:9) for optimal mobile viewing.
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <input 
            type="file" 
            accept="image/*"
            onChange={e => setFile(e.target.files?.[0] || null)}
            className="border border-sv-border p-2 rounded-sv-sm bg-sv-bg text-sv-text"
          />
          <input 
            type="text" 
            placeholder="Banner Title (Optional)" 
            value={title}
            onChange={e => setTitle(e.target.value)}
            className="border border-sv-border p-2 rounded-sv-sm bg-sv-bg text-sv-text placeholder:text-sv-text-muted"
          />
          <select 
            value={targetSportId}
            onChange={e => setTargetSportId(e.target.value)}
            className="border border-sv-border p-2 rounded-sv-sm bg-sv-bg text-sv-text [color-scheme:dark] cursor-pointer"
          >
            <option value="" className="bg-sv-surface text-sv-text">Global Banner (All Users)</option>
            {sports.map(s => (
              <option key={s.id} value={s.id} className="bg-sv-surface text-sv-text">Target: {s.name} players</option>
            ))}
          </select>
        </div>
        <button 
          disabled={!file || isUploading}
          onClick={handleUpload}
          className="bg-emerald-600 hover:bg-emerald-500 text-white font-semibold px-4 py-2 rounded-sv-sm disabled:opacity-50 cursor-pointer transition-colors"
        >
          {isUploading ? "Uploading..." : "Upload Banner"}
        </button>
      </div>

      <div className="space-y-4">
        {banners.map(b => (
          <div key={b.id} className="bg-sv-surface border border-sv-border p-4 rounded-sv-lg shadow-sv-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center space-x-4">
              <img src={b.imageUrl} alt={b.title || "Banner"} className="h-24 w-auto object-contain rounded-sv-sm" />
              <div>
                <h3 className="font-semibold text-sv-text">{b.title || "Untitled Banner"}</h3>
                <p className="text-sm text-sv-text-secondary">
                  Target: {b.targetSport ? b.targetSport.name : "Global"}
                </p>
                <span className={`inline-block px-2.5 py-0.5 text-xs font-semibold rounded-full border mt-1.5 ${b.isActive ? 'bg-sv-success-subtle text-sv-success-text border-sv-success-border' : 'bg-sv-error-subtle text-sv-error-text border-sv-error-border'}`}>
                  {b.isActive ? 'Active' : 'Inactive'}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button 
                onClick={async () => {
                  await toggleBannerStatus(b.id, !b.isActive);
                  setBanners(banners.map(banner => banner.id === b.id ? { ...banner, isActive: !b.isActive } : banner));
                }}
                className="px-3.5 py-2 text-sm font-medium bg-sv-bg border border-sv-border text-sv-text rounded-sv-sm hover:bg-sv-surface-hover cursor-pointer transition-colors"
              >
                {b.isActive ? 'Deactivate' : 'Activate'}
              </button>
              <button 
                onClick={async () => {
                  showConfirm(
                    "Confirm Deletion",
                    "Are you sure you want to delete this banner?",
                    async () => {
                      await deleteBanner(b.id);
                      setBanners(banners.filter(banner => banner.id !== b.id));
                    },
                    undefined,
                    "Delete",
                    "Cancel",
                    "error"
                  );
                }}
                className="px-3.5 py-2 text-sm font-medium bg-sv-error-subtle text-sv-error-text border border-sv-error-border rounded-sv-sm hover:bg-sv-status-error/25 cursor-pointer transition-colors"
              >
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
