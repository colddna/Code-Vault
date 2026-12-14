import { Suspense } from "react";
import type { Metadata } from "next";
import { SessionProvider } from "@/lib/session";
import { QueryProvider } from "@/components/QueryProvider";
import { AppShell } from "@/components/AppShell";
import "./globals.css";

export const metadata: Metadata = {
  title: "Code Vault",
  description: "Save code you got from AI together with the prompt that produced it.",
};

// The root layout stays mounted across page changes, and so does AppShell with the sidebar.
// AppShell reads the URL (usePathname), so it sits inside <Suspense> for prerendering.
// Coming with the theme step: THEME_BOOT_SCRIPT in <head>, applying light / dark before the first paint.
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>
        <SessionProvider>
          <QueryProvider>
            <Suspense fallback={<div className="shell">Loading Code Vault…</div>}>
              <AppShell>{children}</AppShell>
            </Suspense>
          </QueryProvider>
        </SessionProvider>
      </body>
    </html>
  );
}
