"use client";

import Link from "next/link";
import { useSession } from "@/lib/session";
import { AvatarSettings } from "@/components/profile/AvatarSettings";
import { WeatherSettings } from "@/components/weather/WeatherSettings";
import { ThemePicker } from "@/components/settings/ThemePicker";
import { DeleteAccount } from "@/components/settings/DeleteAccount";
import styles from "./settings.module.css";

/** Settings: opened by clicking your name at the bottom of the sidebar. Guests can use it too. */
export default function SettingsPage() {
  const { session } = useSession();
  const user = session.mode === "user" ? session.user : null;

  return (
    <>
      <header className={styles.header}>
        <p className={styles.eyebrow}>Settings</p>
        <h1 className={styles.title}>Your settings</h1>
      </header>

      <section className={styles.card} aria-labelledby="account-heading">
        <h2 id="account-heading" className={styles.cardTitle}>
          Account
        </h2>
        {user ? (
          <dl className={styles.details}>
            <dt>Name</dt>
            <dd>{user.name}</dd>
            <dt>Email</dt>
            <dd>{user.email}</dd>
          </dl>
        ) : (
          <p className={styles.muted}>
            You&apos;re browsing as a guest. <Link href="/signup">Sign up</Link> to build your own vault, or{" "}
            <Link href="/login">log in</Link>.
          </p>
        )}
      </section>

      {user && (
        <section className={styles.card} aria-labelledby="avatar-heading">
          <h2 id="avatar-heading" className={styles.cardTitle}>
            Profile picture
          </h2>
          <AvatarSettings name={user.name} />
        </section>
      )}

      <section className={styles.card} aria-labelledby="weather-heading">
        <h2 id="weather-heading" className={styles.cardTitle}>
          Weather
        </h2>
        <WeatherSettings />
      </section>

      <section className={styles.card} aria-labelledby="theme-heading">
        <h2 id="theme-heading" className={styles.cardTitle}>
          Appearance
        </h2>
        <ThemePicker labelledBy="theme-heading" />
      </section>

      {user && (
        <section className={`${styles.card} ${styles.dangerCard}`} aria-labelledby="delete-heading">
          <h2 id="delete-heading" className={styles.cardTitle}>
            Delete account
          </h2>
          <DeleteAccount />
        </section>
      )}
    </>
  );
}
