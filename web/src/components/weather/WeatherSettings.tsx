"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { citySchema, LIMITS } from "@code-vault/shared";
import { useSession } from "@/lib/session";
import { placeName, useWeather, useWeatherActions, useWeatherLocation, weatherIcon } from "@/lib/weather";
import styles from "./Weather.module.css";

/** The Weather section of Settings: today's weather, and the form to choose your city. */
export function WeatherSettings() {
  const { canEdit } = useSession();
  const weather = useWeather();
  const location = useWeatherLocation();
  const { setCity, clearCity } = useWeatherActions();
  const [city, setCityText] = useState("");
  const [formError, setFormError] = useState("");
  const busy = setCity.isPending || clearCity.isPending;
  const saved = location.data;
  const w = weather.data;

  if (!canEdit) {
    return (
      <p className={styles.muted}>
        <Link href="/signup">Sign up</Link> to see the weather for your city here and in the sidebar.
      </p>
    );
  }

  function save(e: FormEvent) {
    e.preventDefault();
    setFormError("");
    clearCity.reset();
    // The same rules as the API, so a bad city never leaves the browser.
    const checked = citySchema.safeParse({ city });
    if (!checked.success) {
      setFormError(checked.error.issues[0]?.message ?? "Check the city");
      return;
    }
    setCity.mutate(checked.data.city, { onSuccess: () => setCityText("") });
  }

  function remove() {
    setFormError("");
    setCity.reset();
    clearCity.mutate();
  }

  const actionError = formError || setCity.error?.message || clearCity.error?.message;

  return (
    <>
      {weather.isPending && saved !== null && <p className={styles.muted}>Loading the weather…</p>}
      {weather.isError && (
        <p className={styles.error} role="alert">
          {weather.error.message}{" "}
          <button type="button" className="btn btn-small" onClick={() => weather.refetch()}>
            Try again
          </button>
        </p>
      )}
      {saved === null && <p className={styles.muted}>Choose a city to see its weather here and in the sidebar.</p>}
      {w && (
        <div className={styles.now}>
          <span className={styles.bigIcon} aria-hidden="true">
            {weatherIcon(w)}
          </span>
          <div>
            <p className={styles.place}>{placeName(w.location)}</p>
            <p className={styles.temp}>
              {w.tempF}°F <span className={styles.tempC}>/ {w.tempC}°C</span>
            </p>
            <p className={styles.muted}>
              <span className={styles.capitalize}>{w.description}</span> · feels like {w.feelsLikeF}°F
              {w.humidity !== null && <> · {w.humidity}% humidity</>}
              {w.windMph !== null && <> · wind {w.windMph} mph</>}
            </p>
          </div>
        </div>
      )}
      {/* The weather service is down, but the city is still saved: say which one. */}
      {!w && saved && <p className={styles.muted}>Your city: {placeName(saved)}</p>}

      <form className={styles.form} onSubmit={save} noValidate>
        <label htmlFor="weather-city">{saved ? "Change city" : "Your city"}</label>
        <div className={styles.row}>
          <input
            id="weather-city"
            value={city}
            onChange={(e) => setCityText(e.target.value)}
            placeholder="e.g. Austin, TX, US"
            maxLength={LIMITS.cityMax}
            autoComplete="address-level2"
          />
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {setCity.isPending ? "Saving…" : "Save"}
          </button>
          {saved && (
            <button type="button" className="btn" onClick={remove} disabled={busy}>
              {clearCity.isPending ? "Removing…" : "Remove"}
            </button>
          )}
        </div>
        <p className={styles.hint}>Add the state or country if there&apos;s more than one place with that name.</p>
        {actionError && (
          <p className={styles.error} role="alert">
            {actionError}
          </p>
        )}
      </form>
      <p className={styles.credit}>Weather data from OpenWeather.</p>
    </>
  );
}
