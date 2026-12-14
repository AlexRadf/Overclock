# Design

Pillars and scope for v0.1. Scope decisions are in DECISIONS.md.

1. **Readable combat.** Telegraphs for boss and mob attacks; a hotbar with visible cooldowns; the target frame always shows the current target.
2. **Four distinct classes.** Juggernaut (tank), Medic (healer), Gunner (ranged), Breacher (melee burst). Each has three talents; gear unlocks offer an alternate talent or a variant, never a stat change.
3. **Fair PvP.** Team Deathmatch, King of the Hill, Capture the Flag and Conquest. Bots fill to eight slots; a human takes a bot's slot on join. Respawn is 3 seconds.
4. **Cooperative raid.** Three to five players against two chained bosses (Foreman Vex with three phases at 66% and 33%, Dock Warden with one). Crit, proc, hazard and damage variance are seeded. Wipes reset the instance. Clear times go to a per-team leaderboard.
5. **Open world.** One zone with quadruped and humanoid spawns that aggro, leash and respawn.
6. **Spectating.** Free, follow and cycle cameras, a broadcast HUD and a leaderboard cut to the top team.
7. **Authoritative server.** Fixed 20 Hz tick; client prediction with input replay; reconnect within 20 seconds.
