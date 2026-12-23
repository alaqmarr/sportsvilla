import { getServerSession } from "next-auth";
import { authOptions } from "@/core/auth/auth";
import { redirect } from "next/navigation";
import { Navigation } from "@/components/Navigation";
import { prisma } from "@/core/database/prisma";
import React from "react";
import { Toaster } from "react-hot-toast";
import { NfcProvider } from "@/components/nfc/NfcProvider";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getServerSession(authOptions);

  if (!session || !session.user?.email) {
    redirect("/login");
  }

  const currentAdmin = await prisma.admin.findFirst({
    where: { email: session.user.email },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      permissions: true,
      isActive: true,
    },
  });

  if (!currentAdmin || currentAdmin.isActive === false) {
    redirect("/login");
  }

  return (
    <NfcProvider>
      <Navigation admin={currentAdmin}>{children}</Navigation>
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 3500,
          style: {
            background: "var(--sv-surface-raised)",
            color: "var(--sv-text-primary)",
            border: "1px solid var(--sv-border)",
            borderRadius: "var(--sv-radius-md)",
            boxShadow: "var(--sv-shadow-lg)",
            fontSize: "0.875rem",
          },
          success: {
            iconTheme: { primary: "#10b981", secondary: "#0b0d13" },
          },
          error: {
            iconTheme: { primary: "#ef4444", secondary: "#0b0d13" },
          },
        }}
      />
    </NfcProvider>
  );
}
