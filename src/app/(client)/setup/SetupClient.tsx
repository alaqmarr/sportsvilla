"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { createInitialAdmin } from "./actions";

export default function SetupClient() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);

    const formData = new FormData(e.currentTarget);
    const res = await createInitialAdmin(formData);

    if (res.error) {
      toast.error(res.error);
      setLoading(false);
    } else {
      toast.success("Master Admin created successfully!");
      router.push("/login");
    }
  };

  return (
    <div className="min-h-dvh flex items-center justify-center bg-sv-bg p-4">
      <div className="bg-sv-surface border border-sv-border ring-1 ring-white/5 rounded-2xl p-8 w-full max-w-md shadow-sv-xl">
        <div className="text-center mb-8">
          <h1 className="text-2xl font-bold font-sans text-sv-success-text mb-2">
            Initial Setup
          </h1>
          <p className="text-sv-text-secondary text-sm">Create the first master administrator account to secure the portal.</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label htmlFor="setup-name" className="block text-xs font-semibold text-sv-text-secondary mb-1.5">
              Full Name
            </label>
            <input
              id="setup-name"
              type="text"
              name="name"
              required
              className="w-full bg-sv-bg border border-sv-border rounded-lg px-4 py-3 text-sv-text placeholder:text-sv-text-muted focus:border-sv-status-success focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sv-status-success/50 text-sm transition-colors"
              placeholder="John Doe"
            />
          </div>

          <div>
            <label htmlFor="setup-email" className="block text-xs font-semibold text-sv-text-secondary mb-1.5">
              Email Address
            </label>
            <input
              id="setup-email"
              type="email"
              name="email"
              required
              className="w-full bg-sv-bg border border-sv-border rounded-lg px-4 py-3 text-sv-text placeholder:text-sv-text-muted focus:border-sv-status-success focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sv-status-success/50 text-sm transition-colors"
              placeholder="admin@sportsvilla.co.in"
            />
          </div>

          <div>
            <label htmlFor="setup-password" className="block text-xs font-semibold text-sv-text-secondary mb-1.5">
              Master Password
            </label>
            <input
              id="setup-password"
              type="password"
              name="password"
              required
              className="w-full bg-sv-bg border border-sv-border rounded-lg px-4 py-3 text-sv-text placeholder:text-sv-text-muted focus:border-sv-status-success focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sv-status-success/50 text-sm transition-colors"
              placeholder="Enter master password"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg px-5 py-3 text-sm font-semibold transition-colors cursor-pointer border-none mt-2 flex justify-center items-center disabled:opacity-60"
          >
            {loading ? "Securing System..." : "Complete Setup"}
          </button>
        </form>
      </div>
    </div>
  );
}

