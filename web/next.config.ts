import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Which commit this build is: Vercel sets VERCEL_GIT_COMMIT_SHA when it builds. Shown on the
  // Library page, so "did my push go live?" is a glance. Not secret: the repo is public.
  env: {
    NEXT_PUBLIC_COMMIT: (process.env.VERCEL_GIT_COMMIT_SHA ?? "local").slice(0, 7),
  },
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    instantInsights: {
      // Pages here load their data in the browser, after the login session is read from it.
      // On the server the session is unknown, so AppShell shows only "Loading Code Vault…" and
      // never the page (nothing private is drawn before we know who you are). Next's default
      // instant-navigation check would flag every page as "dropped" in the dev overlay;
      // 'manual-warning' only checks pages that opt in with `export const instant`.
      validationLevel: "manual-warning",
    },
  },
};

export default nextConfig;
