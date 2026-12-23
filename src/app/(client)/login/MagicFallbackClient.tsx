"use client";

import Image from "next/image";

export default function MagicFallbackClient() {
  return (
    <div className="min-h-dvh bg-sv-bg flex flex-col justify-center items-center p-4">
      <div className="max-w-md w-full bg-sv-surface rounded-2xl p-8 border border-sv-border ring-1 ring-white/5 shadow-sv-xl">
        <div className="text-center mb-8">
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
          <p className="text-sv-text-secondary text-sm">Download the app to log in</p>
        </div>

        <div className="space-y-6 text-center">
          <div className="bg-sv-surface-raised p-4 rounded-xl border border-sv-border">
            <p className="text-sv-text text-sm mb-2">
              We tried to open the SportsVilla app, but it seems you don&apos;t have it installed yet.
            </p>
            <p className="text-sv-brand text-xs font-semibold">
              Please download the app to continue your login.
            </p>
          </div>

          <div className="flex flex-col gap-3">
            <a
              href="/android/download"
              className="w-full bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg px-5 py-3 text-sm font-semibold transition-colors flex justify-center items-center"
            >
              Download for Android
            </a>
            <a
              href="/ios/download"
              className="w-full bg-blue-600 hover:bg-blue-500 text-white rounded-lg px-5 py-3 text-sm font-semibold transition-colors flex justify-center items-center"
            >
              Download for iOS
            </a>
          </div>

          <a
            href="/onelogin"
            className="mt-4 block text-xs text-sv-text-secondary hover:text-sv-text transition-colors"
          >
            I&apos;m an admin
          </a>
        </div>
      </div>
    </div>
  );
}
