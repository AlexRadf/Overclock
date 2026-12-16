# Design

Pillars and scope for v0.1. Scope decisions are in DECISIONS.md.

1. **Readable combat.** Telegraphs for boss and mob attacks; a hotbar with visible cooldowns; the target frame always shows the current target.
2. **Four distinct classes.** Juggernaut (tank), Medic (healer), Gunner (ranged), Breacher (melee burst). Each has three talents; gear unlocks offer an alternate talent or a variant, never a stat change.
3. **Fair PvP.** Team Deathmatch, King of the Hill, Capture the Flag, Conquest (three lanes with minion waves, turrets and cores, MOBA style), Assault (attack a chain of objectives, then defend) and Arena (one life per round). Bots fill the slots; a human takes a bot's slot on join. The class is locked for the match. Respawns come in team waves.
4. **Dungeons and a raid.** Dungeons are trash hallways and three boss arenas (four contractors, bots fill; 1.5-3.5 minute boss fights, about 8 minutes a clear). The Helix Spire raid is ten contractors against nine bosses: eight 8-minute fights in four archetypes (single target, cleave, add focus, multi-phase with arena sections) and a 12-minute final boss fought across three platforms that collapse behind the raid, with a split-raid phase and cracking floor. Crit, proc, hazard and damage variance are seeded. A wipe resets the current boss only. Boss kills and clears go to a per-team leaderboard.
5. **Open world.** One zone with quadruped and humanoid spawns that aggro, leash and respawn, with a classic MMO look (daylight, grass, trees, paths). Dungeons and raids, by contrast, are tournament events on a holodeck: each room is a biome simulation that assembles as the squad arrives (see README).
6. **Spectating.** Free, follow and cycle cameras, a broadcast HUD and a leaderboard cut to the top team.
7. **Authoritative server.** Fixed 20 Hz tick; client prediction with input replay; reconnect within 20 seconds.
