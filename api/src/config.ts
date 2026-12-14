// Settings read from the environment (the .env file locally, the dashboard on Render).
// Nothing secret is ever written in the code.

export type Config = {
  port: number;
  mongoUri: string | undefined;
  /** The database inside the cluster. Overrides any name in MONGODB_URI. */
  dbName: string;
  /** Websites allowed to call this API from a browser. */
  clientUrls: string[];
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
  };
}
