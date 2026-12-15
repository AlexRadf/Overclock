// Shared constants used by server, client prediction and tests.
export const TICK_RATE = 20;
export const TICK_DT = 1 / TICK_RATE;
export const RESPAWN_SECONDS = 3;
export const GRAVITY = 24;
export const JUMP_SPEED = 8;
export const MAX_INPUT_QUEUE = 12;
export const PICKUP_HEAL = 60;
export const PICKUP_RESPAWN = 20;
export const PICKUP_RADIUS = 1.4;
export const PVP_SLOTS = 8;
export const PVP_MIN_SLOTS = 2;
export const DUNGEON_FILL = 4; // dungeon squads are topped up with bots to this size
export const DUNGEON_MAX = 5;
export const RAID_SIZE = 10; // raid groups are topped up with bots to ten, and hold ten players at most
export const DUNGEON_COMBAT_RESPAWN = 15; // seconds the dead stay down during a boss fight
export const RAID_COMBAT_RESPAWN = 25;
export const EVENT_LOG_CAP = 20000; // a server room keeps this many recent events (long raids and the open world)
export const WORLD_MAX = 16;
export const HUB_MAX = 32;

// The class make-up of a ten-bot raid group: two tanks, three healers, five damage dealers.
export const RAID_COMP = ['juggernaut', 'medic', 'gunner', 'breacher', 'gunner', 'medic', 'breacher', 'gunner', 'juggernaut', 'medic'];
