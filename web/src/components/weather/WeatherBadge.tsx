"use client";

import Link from "next/link";
import { placeName, useWeather, weatherIcon } from "@/lib/weather";
import styles from "./Weather.module.css";

/**
 * A one-line forecast above your name in the sidebar, for the city chosen in Settings.
 * Shows nothing before a city is chosen, or while the weather can't be loaded: it's a nice
 * extra, never something that gets in the way.
 */
export function WeatherBadge() {
  const { data: w } = useWeather();
  if (!w) return null;
  return (
    <Link href="/settings" className={styles.badge} title={`${placeName(w.location)}: ${w.description}`}>
      <span aria-hidden="true">{weatherIcon(w)}</span>
      <span className={styles.badgeTemp}>{w.tempF}°F</span>
      <span className={styles.badgePlace}>{w.location.name}</span>
    </Link>
  );
}
