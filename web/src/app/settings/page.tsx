"use client";

import { useSession } from "@/lib/session";
import { AvatarSettings } from "@/components/profile/AvatarSettings";
import { WeatherSettings } from "@/components/weather/WeatherSettings";
import { ThemePicker } from "@/components/settings/ThemePicker";

// Settings: account details, profile picture, weather city, light / dark theme.
export default function SettingsPage() {
  const { session } = useSession();
  const name = session.mode === "user" ? session.user.name : "Guest";
  return (
    <section className="shell">
      <h1>Settings</h1>
      <code>app/settings/page.tsx · SettingsPage</code>
      {session.mode === "user" ? (
        <p>Logged in as <strong>{session.user.name}</strong> ({session.user.email})</p>
      ) : (
        <p>You&apos;re browsing as a guest.</p>
      )}
      <AvatarSettings name={name} />
      <WeatherSettings />
      <ThemePicker />
    </section>
  );
}
