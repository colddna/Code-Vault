"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { citySchema, LIMITS } from "@code-vault/shared";
import { useSession } from "@/lib/session";
import { placeName, useWeather, useWeatherActions, useWeatherLocation, weatherIcon } from "@/lib/weather";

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
      <div className="shell">
        <h2>Weather</h2>
        <p>
          <Link href="/signup">Sign up</Link> to see the weather for your city here and in the sidebar.
        </p>
      </div>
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
    <div className="shell">
      <h2>Weather</h2>
      <code>components/weather/WeatherSettings.tsx</code>

      {weather.isPending && saved !== null && <p>Loading the weather…</p>}
      {weather.isError && (
        <p role="alert">
          {weather.error.message}{" "}
          <button type="button" onClick={() => weather.refetch()}>
            Try again
          </button>
        </p>
      )}
      {saved === null && <p>Choose a city to see its weather here and in the sidebar.</p>}
      {w && (
        <p>
          <span aria-hidden="true">{weatherIcon(w)}</span> <strong>{placeName(w.location)}</strong>: {w.tempF}°F / {w.tempC}°C,{" "}
          {w.description}, feels like {w.feelsLikeF}°F
          {w.humidity !== null && <> · {w.humidity}% humidity</>}
          {w.windMph !== null && <> · wind {w.windMph} mph</>}
        </p>
      )}
      {/* The weather service is down, but the city is still saved: say which one. */}
      {!w && saved && <p>Your city: {placeName(saved)}</p>}

      <form onSubmit={save} noValidate>
        <p>
          <label>
            {saved ? "Change city" : "Your city"}{" "}
            <input
              value={city}
              onChange={(e) => setCityText(e.target.value)}
              placeholder="e.g. Austin, TX, US"
              maxLength={LIMITS.cityMax}
              autoComplete="address-level2"
            />
          </label>{" "}
          <button type="submit" disabled={busy}>
            {setCity.isPending ? "Saving…" : "Save"}
          </button>{" "}
          {saved && (
            <button type="button" onClick={remove} disabled={busy}>
              {clearCity.isPending ? "Removing…" : "Remove"}
            </button>
          )}
        </p>
        <p>Add the state or country if there&apos;s more than one place with that name.</p>
        {actionError && <p role="alert">{actionError}</p>}
      </form>
      <p>Weather data from OpenWeather.</p>
    </div>
  );
}
