// Entry point: node src/server/index.js  (PORT env var, default 2567)
import { createGameServer } from './app.js';

const port = Number(process.env.PORT) || 2567;
createGameServer({ port, quiet: false }).catch((err) => {
  console.error(err);
  process.exit(1);
});
