import { afterEach, describe, expect, it, vi } from 'vitest';
import { appTimeZone, checkTimeZone, today, todayIn } from '../src/lib/today.js';
import { loadConfig } from '../src/config.js';

// 9:30 PM on Dec 13 in Texas (Central time, UTC-6) is 3:30 AM on Dec 14 in UTC.
const EVENING_IN_TEXAS = new Date('2026-12-14T03:30:00.000Z');
const day = (d: Date) => d.toISOString();

describe('today for an entry sent without a date', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('is the calendar date in the given time zone, stored as that day at midnight UTC', () => {
    expect(day(todayIn('America/Chicago', EVENING_IN_TEXAS))).toBe('2026-12-13T00:00:00.000Z');
    expect(day(todayIn('UTC', EVENING_IN_TEXAS))).toBe('2026-12-14T00:00:00.000Z');
    expect(day(todayIn('Asia/Tokyo', new Date('2026-12-13T16:00:00.000Z')))).toBe('2026-12-14T00:00:00.000Z');
  });

  it('uses APP_TIME_ZONE when it is set, so a server running in UTC still gets the Texas date', () => {
    vi.stubEnv('APP_TIME_ZONE', 'America/Chicago');
    expect(appTimeZone()).toBe('America/Chicago');
    expect(day(today(EVENING_IN_TEXAS))).toBe('2026-12-13T00:00:00.000Z');
  });

  it("falls back to the server's own time zone when APP_TIME_ZONE is not set", () => {
    vi.stubEnv('APP_TIME_ZONE', '');
    expect(appTimeZone()).toBe(Intl.DateTimeFormat().resolvedOptions().timeZone);
  });

  it('refuses a time zone that does not exist, at startup', () => {
    expect(checkTimeZone('America/Chicago')).toBe('America/Chicago');
    expect(() => checkTimeZone('America/Austin')).toThrow('APP_TIME_ZONE "America/Austin" is not a time zone');
    expect(loadConfig({ APP_TIME_ZONE: 'UTC' }).timeZone).toBe('UTC');
    expect(() => loadConfig({ APP_TIME_ZONE: 'Texas' })).toThrow('is not a time zone');
  });
});
