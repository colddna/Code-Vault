// Settings read from the environment (the .env file locally, the dashboard on Render).
// Nothing secret is ever written in the code.
import { appTimeZone, checkTimeZone } from './lib/today.js';

export type Config = {
  port: number;
  mongoUri: string | undefined;
  /** The database inside the cluster. Overrides any name in MONGODB_URI. */
  dbName: string;
  /** Websites allowed to call this API from a browser. */
  clientUrls: string[];
  /** How many proxies in front of the API to trust for the visitor's address (0: none). */
  trustProxyHops: number;
  /** Decides which day "today" is for an entry sent without a date. */
  timeZone: string;
};

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  return {
    port: Number(env.PORT) || 4000,
    mongoUri: env.MONGODB_URI,
    dbName: env.DB_NAME ?? 'code-vault-w7',
    // CLIENT_URL can list several, separated by commas (e.g. localhost and the live site).
    clientUrls: (env.CLIENT_URL ?? 'http://localhost:3000')
      .split(',')
      .map((url) => url.trim())
      .filter(Boolean),
    // On Render a request passes 3 proxies: visitor → Cloudflare → Render's load balancer →
    // a local proxy → the API. Render sets RENDER=true on its servers. None locally.
    trustProxyHops: Number(env.TRUST_PROXY_HOPS) || (env.RENDER ? 3 : 0),
    // Checked here, at startup, so a misspelled zone stops the API instead of failing later.
    timeZone: checkTimeZone(appTimeZone(env)),
  };
}
