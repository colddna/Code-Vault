"use client";

import Link from "next/link";
import { placeName, useWeather, weatherIcon } from "@/lib/weather";

/**
 * One line of weather in the sidebar, for the city chosen in Settings. Shows nothing for
 * guests, before a city is chosen, or while the weather can't be loaded: it's a nice extra,
 * never something that gets in the way.
 */
export function WeatherBadge() {
  const { data: w } = useWeather();
  if (!w) return null;
  return (
    <p>
      <Link href="/settings" title={`${placeName(w.location)}: ${w.description}`}>
        <span aria-hidden="true">{weatherIcon(w)}</span> {w.tempF}°F · {w.location.name}
      </Link>
    </p>
  );
}
