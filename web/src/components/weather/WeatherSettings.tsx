"use client";

import { useState } from "react";

/**
 * The Weather section of Settings: choose a city, see its weather.
 * Coming: useWeatherLocation() · useSetCity() · useClearCity() · useWeather()
 */
export function WeatherSettings() {
  const [city, setCity] = useState("");
  return (
    <div className="shell">
      <strong>WeatherSettings</strong> <code>components/weather/WeatherSettings.tsx</code>
      <p><input value={city} onChange={(e) => setCity(e.target.value)} placeholder='City, like "Austin, TX, US"' /></p>
    </div>
  );
}
