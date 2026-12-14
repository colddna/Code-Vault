// "Today" for an entry sent without a date. An entry's date is a calendar day, stored as that
// day at midnight UTC. Which day it is depends on where you are: at 9 pm in Texas it's already
// tomorrow in UTC. So the day is read in APP_TIME_ZONE (on Render, whose servers run in UTC),
// or else in the server's own time zone (right when the API runs on your own computer).

/** The server's own time zone, e.g. "America/Chicago". */
const systemTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

/** Throws if `timeZone` isn't a real IANA name like "America/Chicago". */
export function checkTimeZone(timeZone: string): string {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone });
  } catch {
    throw new Error(`APP_TIME_ZONE "${timeZone}" is not a time zone. Use a name like America/Chicago.`);
  }
  return timeZone;
}

/** APP_TIME_ZONE, or the server's own time zone when it isn't set. */
export function appTimeZone(env: NodeJS.ProcessEnv = process.env): string {
  return env.APP_TIME_ZONE?.trim() || systemTimeZone();
}

/** The calendar date it is in `timeZone` at `now`, as that day at midnight UTC. */
export function todayIn(timeZone: string, now = new Date()): Date {
  // en-CA writes dates as YYYY-MM-DD.
  const day = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
  return new Date(`${day}T00:00:00.000Z`);
}

/** Today in the app's time zone. */
export const today = (now = new Date()) => todayIn(appTimeZone(), now);
