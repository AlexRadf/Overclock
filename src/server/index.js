// Entry point: node src/server/index.js  (PORT env var, default 2567)
// OVERCLOCK_SHOWCASE=0 turns off the always-on bot dungeon run and bot race that spectators can watch.
import { createGameServer } from './app.js';

const port = Number(process.env.PORT) || 2567;
const showcase = process.env.OVERCLOCK_SHOWCASE !== '0';
createGameServer({ port, quiet: false, showcase }).catch((err) => {
  console.error(err);
  process.exit(1);
});
