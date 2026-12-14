"use client";

// Weather for the city chosen in Settings. The website only ever talks to our own API:
// the weather service and its key stay on the server.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Weather, WeatherLocation } from "@code-vault/shared";
import { ApiError, apiFetch } from "./api";
import { useSession } from "./session";

/** The server keeps weather for 10 minutes, so asking more often only repeats the same answer. */
const TEN_MINUTES = 10 * 60 * 1000;

const ICONS: Record<string, string> = {
  Clear: "☀️",
  Clouds: "☁️",
  Rain: "🌧️",
  Drizzle: "🌦️",
  Thunderstorm: "⛈️",
  Snow: "❄️",
  Mist: "🌫️",
  Fog: "🌫️",
  Haze: "🌫️",
  Smoke: "🌫️",
  Dust: "🌪️",
  Sand: "🌪️",
  Tornado: "🌪️",
};

export function weatherIcon(w: Weather) {
  if (w.condition === "Clear" && !w.isDay) return "🌙";
  return ICONS[w.condition] ?? "🌡️";
}

export const placeName = (loc: WeatherLocation) => [loc.name, loc.region, loc.country].filter(Boolean).join(", ");

/** The logged-in user's token and id; guests and logged-out visitors have no weather. */
function useAccount() {
  const { session } = useSession();
  return session.mode === "user" ? { token: session.token, userId: session.user.id } : { token: null, userId: undefined };
}

/** The current weather, or null when no city is chosen yet (the API answers 404). */
export function useWeather() {
  const { token, userId } = useAccount();
  return useQuery({
    queryKey: ["weather", userId],
    enabled: token !== null,
    staleTime: TEN_MINUTES,
    queryFn: async ({ signal }) => {
      try {
        return await apiFetch<Weather>("/api/weather", { token, signal });
      } catch (err) {
        if (err instanceof ApiError && err.status === 404) return null;
        throw err;
      }
    },
  });
}

/** The saved city, even when the weather service is down. */
export function useWeatherLocation() {
  const { token, userId } = useAccount();
  return useQuery({
    queryKey: ["weatherLocation", userId],
    enabled: token !== null,
    queryFn: ({ signal }) =>
      apiFetch<{ location: WeatherLocation | null }>("/api/weather/location", { token, signal }).then((r) => r.location),
  });
}

/** Save or remove the city. Either way, the saved city and the weather are refreshed everywhere. */
export function useWeatherActions() {
  const { token, userId } = useAccount();
  const client = useQueryClient();

  const refresh = (location: WeatherLocation | null) => {
    client.setQueryData(["weatherLocation", userId], location);
    if (location) void client.invalidateQueries({ queryKey: ["weather", userId] });
    else client.setQueryData(["weather", userId], null);
  };

  const setCity = useMutation({
    mutationFn: (city: string) =>
      apiFetch<{ location: WeatherLocation }>("/api/weather/location", { method: "PUT", body: { city }, token }),
    onSuccess: ({ location }) => refresh(location),
  });

  const clearCity = useMutation({
    mutationFn: () => apiFetch("/api/weather/location", { method: "DELETE", token }),
    onSuccess: () => refresh(null),
  });

  return { setCity, clearCity };
}
