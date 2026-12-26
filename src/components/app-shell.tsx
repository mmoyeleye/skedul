"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BookOpen,
  CalendarDays,
  CalendarRange,
  ChevronRight,
  Clock,
  DoorOpen,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  Palette,
  Settings2,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { apiRequest } from "@/lib/client-api";
import { cn } from "@/components/ui";

type NavItem = { href: string; label: string; icon: ReactNode; badge?: string };

const NAV_GROUPS: { title: string; items: NavItem[] }[] = [
  {
    title: "Workspace",
    items: [{ href: "/dashboard", label: "Overview", icon: <LayoutDashboard className="h-4 w-4" /> }],
  },
  {
    title: "School Data",
    items: [
      { href: "/school", label: "School Profile", icon: <Settings2 className="h-4 w-4" /> },
      { href: "/classes", label: "Classes & Subjects", icon: <GraduationCap className="h-4 w-4" /> },
      { href: "/teachers", label: "Teachers", icon: <Users className="h-4 w-4" /> },
      { href: "/subjects", label: "Subject Catalogue", icon: <BookOpen className="h-4 w-4" /> },
      { href: "/rooms", label: "Rooms & Facilities", icon: <DoorOpen className="h-4 w-4" /> },
      { href: "/constraints", label: "Rules & Constraints", icon: <ShieldCheck className="h-4 w-4" /> },
    ],
  },
  {
    title: "Scheduling",
    items: [
      { href: "/timetables", label: "Timetables", icon: <CalendarRange className="h-4 w-4" /> },
      { href: "/generate", label: "Generate Smart Schedule", icon: <Sparkles className="h-4 w-4" />, badge: "AI" },
    ],
  },
];

export function AppShell({
  user,
  school,
  children,
}: {
  user: { fullName: string; email: string };
  school: { name: string; term: string; session: string; category: string };
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const sessionToken = params.get("session");
    if (sessionToken) {
      localStorage.setItem("skedul_session", sessionToken);
      document.cookie = `skedul_session=${sessionToken}; path=/; max-age=${30 * 86400}; SameSite=None; Secure`;
      params.delete("session");
      const cleanUrl = window.location.pathname + (params.toString() ? `?${params.toString()}` : "");
      window.history.replaceState({}, "", cleanUrl);
    }
  }, []);

  const initials = user.fullName
    .split(" ")
    .slice(0, 2)
    .map((s) => s[0])
    .join("")
    .toUpperCase();

  const handleLogout = async () => {
    setLoggingOut(true);
    await apiRequest("/api/auth/logout", { method: "POST" }).catch(() => {});
    if (typeof window !== "undefined") {
      localStorage.removeItem("skedul_session");
      document.cookie = "skedul_session=; path=/; max-age=0";
      window.location.href = "/login";
    }
  };

  const sidebar = (
    <div className="flex h-full flex-col bg-forest-950 text-white">
      <Link href="/dashboard" className="flex items-center gap-3 border-b border-white/10 px-5 py-5">
        <div className="grid h-10 w-10 place-items-center rounded-xl bg-gold-500 text-forest-950 shadow-sm">
          <CalendarDays className="h-5 w-5" strokeWidth={2.4} />
        </div>
        <div>
          <div className="font-display text-xl font-semibold leading-none tracking-tight">Skedul</div>
          <div className="mt-1 text-[10px] font-medium uppercase tracking-[0.16em] text-forest-100/60">
            School Timetable Studio
          </div>
        </div>
      </Link>

      <div className="mx-4 mt-4 rounded-xl border border-white/10 bg-white/5 px-3.5 py-3">
        <p className="truncate text-xs font-semibold text-white">{school.name}</p>
        <p className="mt-0.5 text-[11px] capitalize text-forest-100/70">
          {school.category} · {school.term} {school.session}
        </p>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.title}>
            <p className="mb-1.5 px-2.5 text-[10px] font-bold uppercase tracking-[0.18em] text-forest-100/45">
              {group.title}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const active = pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(item.href + "/"));
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors",
                      active
                        ? "bg-forest-700 text-white shadow-sm"
                        : "text-forest-100/80 hover:bg-white/10 hover:text-white"
                    )}
                  >
                    {item.icon}
                    <span className="flex-1 truncate">{item.label}</span>
                    {item.badge ? (
                      <span className="rounded bg-gold-500/20 px-1.5 py-0.5 text-[9px] font-bold text-gold-500">
                        {item.badge}
                      </span>
                    ) : null}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-white/10 p-4">
        <div className="flex items-center gap-3">
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gold-500/20 text-xs font-bold text-gold-500">
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-white">{user.fullName}</p>
            <p className="truncate text-[10px] text-forest-100/60">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            title="Sign out"
            className="rounded-lg p-2 text-forest-100/70 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  const activeLabel =
    NAV_GROUPS.flatMap((g) => g.items).find((i) => pathname === i.href || pathname.startsWith(i.href + "/"))
      ?.label ?? "Overview";

  return (
    <div className="min-h-screen bg-cream-50 lg:flex">
      <aside className="hidden w-64 shrink-0 lg:block">
        {sidebar}
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-30 lg:hidden">
          <div className="absolute inset-0 bg-forest-950/60" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-10 h-full w-64">{sidebar}</aside>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-cream-200 bg-cream-50/90 px-4 backdrop-blur sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-forest-900 hover:bg-cream-100 lg:hidden cursor-pointer"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-1.5 text-xs text-ink-500">
              <span className="hidden sm:inline">Skedul</span>
              <ChevronRight className="hidden h-3.5 w-3.5 sm:inline" />
              <span className="font-semibold text-forest-950">{activeLabel}</span>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-1.5 rounded-full border border-cream-200 bg-white px-3 py-1.5 text-[11px] font-medium text-ink-700 sm:flex">
              <Clock className="h-3.5 w-3.5 text-forest-700" />
              {school.term} · {school.session}
            </div>
            <Link
              href="/generate"
              className="inline-flex items-center gap-1.5 rounded-lg bg-forest-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-forest-900"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Generate Timetable</span>
            </Link>
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-forest-900 hover:bg-cream-100 lg:hidden cursor-pointer"
              aria-label="Menu"
            >
              <X className="hidden h-5 w-5" />
            </button>
          </div>
        </header>
        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
