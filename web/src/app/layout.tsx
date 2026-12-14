import { Suspense } from "react";
import type { Metadata } from "next";
import { SessionProvider } from "@/lib/session";
import { QueryProvider } from "@/components/QueryProvider";
import { AppShell } from "@/components/AppShell";
import { THEME_BOOT_SCRIPT } from "@/lib/theme";
import "./globals.css";

export const metadata: Metadata = {
  title: "Code Vault",
  description: "Save code you got from AI together with the prompt that produced it.",
};

// The root layout stays mounted across page changes, and so does AppShell with the sidebar.
// AppShell reads the URL (usePathname), so it sits inside <Suspense> for prerendering.
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: the theme script below may add data-theme to <html> before React loads.
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Applies a saved light / dark choice before the first paint, so the page never flashes the wrong theme. */}
        <script>{THEME_BOOT_SCRIPT}</script>
      </head>
      <body>
        <SessionProvider>
          <QueryProvider>
            <Suspense fallback={<div className="splash">Loading Code Vault…</div>}>
              <AppShell>{children}</AppShell>
            </Suspense>
          </QueryProvider>
        </SessionProvider>
      </body>
    </html>
  );
}
