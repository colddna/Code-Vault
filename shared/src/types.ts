// The shapes the API sends back, as the website receives them (dates arrive as ISO strings).
import type { Language, Role } from './limits.js';

/** The safe user fields: never the password hash. */
export type User = { id: string; email: string; name: string; role: Role };

/** Login and signup both answer with a token and the user. */
export type AuthResponse = { token: string; user: User };

export type Topic = {
  _id: string;
  name: string;
  description: string;
  order: number;
  userId: string;
  /** Counted when topics are listed; not stored. */
  entryCount: number;
  createdAt: string;
  updatedAt: string;
};

/** An entry's topic, filled in with its name. null if the topic no longer exists. */
export type TopicRef = { _id: string; name: string } | null;

/** The whole entry. */
export type Entry = {
  _id: string;
  title: string;
  code: string;
  language: Language;
  prompt: string;
  notes: string;
  tags: string[];
  /** The calendar date, as an ISO string. */
  date: string;
  topicId: TopicRef;
  userId: string;
  createdAt: string;
  updatedAt: string;
};

/** A short version of an entry, for lists and search results. */
export type EntryCard = Omit<Entry, 'code' | 'prompt' | 'notes' | 'userId'> & {
  /** The code's first 4 lines, 300 characters at most. */
  preview: string;
};

export type SearchResult = {
  query: string;
  /** "ranked": whole-word text search, best first. "partial": the "contains" fallback. */
  mode: 'ranked' | 'partial';
  results: EntryCard[];
};

/** The city chosen in Settings, as the weather service matched it. */
export type WeatherLocation = { name: string; region: string | null; country: string | null };

export type Weather = {
  location: WeatherLocation;
  tempF: number;
  tempC: number;
  feelsLikeF: number;
  feelsLikeC: number;
  condition: string;
  description: string;
  isDay: boolean;
  humidity: number | null;
  windMph: number | null;
  observedAt: string | null;
};

/** Every error the API sends has this shape. */
export type ApiErrorBody = { error: string };
