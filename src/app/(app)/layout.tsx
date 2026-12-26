import type { ReactNode } from "react";
import { requirePageAuth } from "@/lib/auth";
import { AppShell } from "@/components/app-shell";

export const dynamic = "force-dynamic";

export default async function AuthenticatedLayout({ children }: { children: ReactNode }) {
  const { user, school } = await requirePageAuth();
  return (
    <AppShell
      user={{ fullName: user.fullName, email: user.email }}
      school={{
        name: school?.name ?? "My School",
        term: school?.term ?? "First Term",
        session: school?.session ?? "2026/2027",
        category: school?.category ?? "secondary",
      }}
    >
      {children}
    </AppShell>
  );
}
