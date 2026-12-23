export interface BreadcrumbTrailItem {
  label: string;
  href?: string;
}

/**
 * Authoritative set of static admin routes that have a real page.tsx
 * under src/app/(admin)/. Intermediate folders without a page.tsx
 * (e.g. /reports, /tv, /tv/content, /admin/nfc, /whatsapp) are intentionally excluded
 * so breadcrumbs never link to 404 pages.
 */
export const VALID_ADMIN_STATIC_ROUTES = new Set<string>([
  "/",
  "/admin",
  "/admin/nfc/assign",
  "/admin/nfc/kiosk",
  "/admin/nfc/lookup",
  "/admin/nfc/transactions",
  "/admin/nfc/wallet",
  "/app-logs",
  "/app-versions",
  "/attendance",
  "/audit",
  "/backups",
  "/banners",
  "/bookings",
  "/calendar",
  "/checkin",
  "/coupons",
  "/loyalty",
  "/members",
  "/phonepe",
  "/plans",
  "/razorpay",
  "/reports/attendance",
  "/reports/member",
  "/reports/memberships",
  "/reports/revenue",
  "/server",
  "/settings",
  "/settings/phonepe",
  "/settings/storage",
  "/sports",
  "/tournaments",
  "/tournaments/new",
  "/turfs",
  "/tv/screens",
  "/unauthorized",
  "/wallets",
  "/whatsapp/dashboard",
  "/whatsapp-admin",
  "/whatsapp-admin/events",
  "/whatsapp-admin/health",
  "/whatsapp-admin/templates",
]);

const SEGMENT_LABELS: Record<string, string> = {
  admin: "Admin Users",
  nfc: "Cards & NFC",
  assign: "Card Assignment",
  lookup: "Member Lookup",
  transactions: "NFC Ledger",
  wallet: "Wallet POS",
  kiosk: "Check-in Kiosk",
  "app-logs": "System Logs",
  "app-versions": "App Versions",
  attendance: "Attendance Kiosk",
  audit: "Audit Logs",
  backups: "Automated Backups",
  banners: "Homepage Banners",
  bookings: "Sports Bookings",
  calendar: "Booking Calendar",
  checkin: "Entry Check-in",
  coupons: "Coupons",
  loyalty: "Loyalty Leaderboard",
  members: "Members Directory",
  phonepe: "PhonePe Transactions",
  plans: "Membership Plans",
  razorpay: "Razorpay Transactions",
  reports: "Reports",
  revenue: "Revenue Analytics",
  member: "Member Reports",
  memberships: "Membership Reports",
  server: "Server Health",
  settings: "Settings",
  storage: "Cloudflare R2 Storage",
  sports: "Sports Catalog",
  tournaments: "Tournaments",
  new: "New Tournament",
  turfs: "Grounds & Turfs",
  tv: "TV Signage",
  screens: "TV Screens",
  content: "Playlist Content",
  unauthorized: "Access Denied",
  wallets: "Member Wallets",
  whatsapp: "WhatsApp",
  dashboard: "Analytics Dashboard",
  "whatsapp-admin": "WhatsApp CRM",
  health: "Health & Config",
  templates: "Templates Tester",
  events: "Event Triggers",
};

function dedupeCrumbs(items: BreadcrumbTrailItem[]): BreadcrumbTrailItem[] {
  const result: BreadcrumbTrailItem[] = [];
  for (const item of items) {
    const prev = result[result.length - 1];
    if (prev && prev.label === item.label && prev.href === item.href) {
      continue;
    }
    result.push(item);
  }
  return result.map((item, idx) =>
    idx === result.length - 1 ? { label: item.label } : item
  );
}

/**
 * Resolves a single, 404-proof breadcrumb trail for any admin pathname.
 */
export function buildAdminBreadcrumbs(rawPathname: string): BreadcrumbTrailItem[] {
  const pathname = (rawPathname || "/").replace(/\/+$/, "") || "/";
  if (pathname === "/") {
    return [{ label: "Dashboard" }];
  }

  // Exact structural mappings for grouped / dynamic routes
  if (pathname.startsWith("/reports/memberships/")) {
    return dedupeCrumbs([
      { label: "Dashboard", href: "/" },
      { label: "Reports" },
      { label: "Membership Reports", href: "/reports/memberships" },
      { label: "Membership Details" },
    ]);
  }

  if (pathname.startsWith("/reports/")) {
    const seg = pathname.split("/")[2] || "";
    return dedupeCrumbs([
      { label: "Dashboard", href: "/" },
      { label: "Reports" },
      { label: SEGMENT_LABELS[seg] || formatSegment(seg) },
    ]);
  }

  if (pathname === "/tv/screens") {
    return dedupeCrumbs([
      { label: "Dashboard", href: "/" },
      { label: "TV Signage" },
      { label: "TV Screens" },
    ]);
  }

  if (pathname.startsWith("/tv/content/")) {
    return dedupeCrumbs([
      { label: "Dashboard", href: "/" },
      { label: "TV Screens", href: "/tv/screens" },
      { label: "Playlist Content" },
    ]);
  }

  if (pathname.startsWith("/admin/nfc/")) {
    const seg = pathname.split("/")[3] || "";
    const leafLabel = SEGMENT_LABELS[seg] || formatSegment(seg);
    return dedupeCrumbs([
      { label: "Dashboard", href: "/" },
      { label: "Cards & NFC", href: seg === "kiosk" ? undefined : "/admin/nfc/kiosk" },
      { label: leafLabel },
    ]);
  }

  if (pathname === "/whatsapp/dashboard") {
    return dedupeCrumbs([
      { label: "Dashboard", href: "/" },
      { label: "WhatsApp CRM", href: "/whatsapp-admin" },
      { label: "Analytics Dashboard" },
    ]);
  }

  if (pathname.startsWith("/whatsapp-admin/")) {
    const seg = pathname.split("/")[2] || "";
    return dedupeCrumbs([
      { label: "Dashboard", href: "/" },
      { label: "WhatsApp CRM", href: "/whatsapp-admin" },
      { label: SEGMENT_LABELS[seg] || formatSegment(seg) },
    ]);
  }

  if (pathname === "/settings/phonepe") {
    return dedupeCrumbs([
      { label: "Dashboard", href: "/" },
      { label: "Settings", href: "/settings" },
      { label: "PhonePe Config" },
    ]);
  }

  if (pathname === "/settings/storage") {
    return dedupeCrumbs([
      { label: "Dashboard", href: "/" },
      { label: "Settings", href: "/settings" },
      { label: "Cloudflare R2 Storage" },
    ]);
  }

  if (pathname.startsWith("/plans/")) {
    return dedupeCrumbs([
      { label: "Dashboard", href: "/" },
      { label: "Membership Plans", href: "/plans" },
      { label: "Plan Details" },
    ]);
  }

  if (pathname.startsWith("/coupons/")) {
    return dedupeCrumbs([
      { label: "Dashboard", href: "/" },
      { label: "Coupons", href: "/coupons" },
      { label: "Coupon Details" },
    ]);
  }

  if (pathname === "/tournaments/new") {
    return dedupeCrumbs([
      { label: "Dashboard", href: "/" },
      { label: "Tournaments", href: "/tournaments" },
      { label: "New Tournament" },
    ]);
  }

  if (pathname.startsWith("/tournaments/")) {
    return dedupeCrumbs([
      { label: "Dashboard", href: "/" },
      { label: "Tournaments", href: "/tournaments" },
      { label: "Tournament Details" },
    ]);
  }

  // Generic safe fallback: only emit href when the route actually exists
  const segments = pathname.split("/").filter(Boolean);
  const crumbs: BreadcrumbTrailItem[] = [{ label: "Dashboard", href: "/" }];
  let accHref = "";

  segments.forEach((seg, idx) => {
    accHref += `/${seg}`;
    const isLast = idx === segments.length - 1;
    crumbs.push({
      label: SEGMENT_LABELS[seg] || formatSegment(seg),
      href: !isLast && VALID_ADMIN_STATIC_ROUTES.has(accHref) ? accHref : undefined,
    });
  });

  return dedupeCrumbs(crumbs);
}

function formatSegment(seg: string): string {
  if (!seg) return "";
  return seg
    .split("-")
    .map((part) => (part ? part.charAt(0).toUpperCase() + part.slice(1) : ""))
    .join(" ");
}
