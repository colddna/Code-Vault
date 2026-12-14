import { loadConfig } from './config.js';
import { connectDB } from './db.js';
import { createApp } from './app.js';

const config = loadConfig();

await connectDB(config.mongoUri, config.dbName);

createApp(config).listen(config.port, () => {
  console.log(`Code Vault API running at http://localhost:${config.port}`);
});
