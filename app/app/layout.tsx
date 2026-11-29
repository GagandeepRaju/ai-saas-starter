import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import AppShell from "@/components/Account";
import { currentUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function Layout({ children }: { children: ReactNode }) {
  // Checked on the server, so a signed-out visitor never receives the workspace pages.
  if (!(await currentUser())) redirect("/signin");
  return <AppShell>{children}</AppShell>;
}
