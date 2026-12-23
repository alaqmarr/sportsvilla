"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { useAlert } from "@/components/AlertProvider";

export default function LoginClient() {
  const router = useRouter();
  const { showAlert } = useAlert();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });

      if (res?.error) {
        showAlert("Login Failed", "Invalid email or password.", "error");
      } else {
        router.push("/");
        router.refresh();
      }
    } catch {
      showAlert("Login Error", "Something went wrong. Please try again.", "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh flex items-center justify-center bg-sv-bg p-4">
      <div className="bg-sv-surface border border-sv-border ring-1 ring-white/5 rounded-2xl p-8 w-full max-w-md shadow-sv-xl">
        <div className="text-center mb-8 flex flex-col items-center">
          <h1 className="mb-4">
            <Image
              src="/long-logo.png"
              alt="SportsVilla"
              width={200}
              height={50}
              unoptimized
              className="h-12 w-auto object-contain mx-auto"
            />
          </h1>
          <p className="text-sv-text-secondary text-sm">Sign in to admin dashboard</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label htmlFor="admin-login-email" className="block text-xs font-semibold text-sv-text-secondary mb-1.5">
              Email Address
            </label>
            <input
              id="admin-login-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-sv-bg border border-sv-border rounded-lg px-4 py-3 text-sv-text placeholder:text-sv-text-muted focus:border-sv-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sv-brand/60 text-sm transition-colors"
              placeholder="admin@sportsvilla.co.in"
            />
          </div>

          <div>
            <label htmlFor="admin-login-password" className="block text-xs font-semibold text-sv-text-secondary mb-1.5">
              Password
            </label>
            <input
              id="admin-login-password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full bg-sv-bg border border-sv-border rounded-lg px-4 py-3 text-sv-text placeholder:text-sv-text-muted focus:border-sv-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sv-brand/60 text-sm transition-colors"
              placeholder="Enter password"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-sv-brand hover:bg-sv-brand-hover text-white rounded-lg px-5 py-3 text-sm font-semibold transition-colors cursor-pointer border-none mt-2 flex justify-center items-center disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sv-brand focus-visible:ring-offset-2 focus-visible:ring-offset-sv-surface"
          >
            {loading ? "Signing in..." : "Sign In"}
          </button>
        </form>
      </div>
    </div>
  );
}
