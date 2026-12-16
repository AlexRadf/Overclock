# Playtest report

Run 2026-12-16 11:26:53 UTC on commit 25fe6d8 ("PvP: Conquest lanes, Assault, respawn waves, PvP taunt, alternating update order"), 6 seeds per mode. Produced by `npm run playtest` (scripts/playtest.mjs); every match is bots only, headless, with fixed seeds, so a rerun on the same code gives the same numbers.

## Findings

- **note** (Vault Chamber): No bot squad wiped, so the wipe-and-reset path is not exercised by bot runs.
- **note** (Vault Chamber): Medic bots never needed their mobility (blink).
- **note** (Coolant Works): No bot squad wiped, so the wipe-and-reset path is not exercised by bot runs.
- **note** (Coolant Works): Medic bots never needed their mobility (blink).
- **ai** (Helix Spire): Ranged and healer bots took 5 cleaves: they stand inside the boss's melee reach.
- **note** (Helix Spire): No bot squad wiped, so the wipe-and-reset path is not exercised by bot runs.
- **note** (Helix Spire): Medic bots never needed their mobility (blink).
- **note** (Open world): Bot kills do not count toward zone contracts (only players do), so bot-only zones never complete a contract.

Grades: **bug** something is broken; **balance** one side, class or wing is favoured; **pacing** matches too long or too short; **ai** a bot behaviour gap; **note** worth knowing.

## Trend

Compared with the previous run (2026-12-15 19:39, commit d5749a9, "dungeons and raid", 4 seeds):

| Measure | Before | Now | Change |
|---|---|---|---|
| Team Deathmatch: average length | 153.9s | 198.1s | ↑ |
| Team Deathmatch: time-limit endings | 0% | 0% | = |
| Team Deathmatch: stuck episodes | 0 | 0 | = |
| King of the Hill: average length | 334.3s | 336.4s | ↑ |
| King of the Hill: time-limit endings | 0% | 0% | = |
| King of the Hill: stuck episodes | 0 | 0 | = |
| Capture the Flag: average length | 357.8s | 222.8s | ↓ |
| Capture the Flag: time-limit endings | 0% | 0% | = |
| Capture the Flag: stuck episodes | 0 | 0 | = |
| Conquest: average length | 131s | 627s | ↑ |
| Conquest: time-limit endings | 0% | 0% | = |
| Conquest: stuck episodes | 0 | 0 | = |
| Vault Chamber: clear rate | 100% | 100% | = |
| Vault Chamber: average clear | 473.8s | 427.8s | ↓ |
| Vault Chamber: avoidable hits per cast | 0.1 | 0.1 | = |
| Vault Chamber: bot deaths per run | 1 | 0 | ↓ better |
| Vault Chamber: stuck episodes | 0 | 0 | = |
| Coolant Works: clear rate | 100% | 100% | = |
| Coolant Works: average clear | 510.2s | 478s | ↓ |
| Coolant Works: avoidable hits per cast | 0 | 0.1 | ↑ worse |
| Coolant Works: bot deaths per run | 3.3 | 0.3 | ↓ better |
| Coolant Works: stuck episodes | 0 | 0 | = |
| Helix Spire: clear rate | 100% | 100% | = |
| Helix Spire: average clear | 4740s | 4589.5s | ↓ |
| Helix Spire: avoidable hits per cast | 0.2 | 0.1 | ↓ better |
| Helix Spire: bot deaths per run | 25 | 4 | ↓ better |
| Helix Spire: stuck episodes | 0 | 0 | = |
| Race: west wing win rate | 50% | 50% | = |
| Open world: monsters killed | 78.3 | 78.3 | = |
| Open world: stuck episodes | 0 | 0 | = |
| Findings: bug | 0 | 0 | = |
| Findings: balance | 2 | 0 | ↓ better |
| Findings: pacing | 0 | 0 | = |
| Findings: ai | 1 | 1 | = |

## Results

### Team Deathmatch

| Seed | Winner | Length | Score | Kills | Stuck | First kill |
|---|---|---|---|---|---|---|
| 1 | Helix Dynamics | 3:05 | 25-22 | 47 | 0 | 0:14 |
| 2 | Vantage Ordnance | 3:32 | 22-25 | 47 | 0 | 0:12 |
| 3 | Vantage Ordnance | 3:29 | 24-25 | 49 | 0 | 0:11 |
| 4 | Helix Dynamics | 3:16 | 25-24 | 49 | 0 | 0:12 |
| 5 | Vantage Ordnance | 3:19 | 23-25 | 48 | 0 | 0:11 |
| 6 | Helix Dynamics | 3:08 | 25-20 | 45 | 0 | 0:16 |

### King of the Hill

| Seed | Winner | Length | Score | Kills | Stuck | First kill |
|---|---|---|---|---|---|---|
| 1 | Helix Dynamics | 3:51 | 100-6 | 58 | 0 | 0:10 |
| 2 | Vantage Ordnance | 6:58 | 98-100 | 105 | 0 | 0:15 |
| 3 | Vantage Ordnance | 6:15 | 71-100 | 98 | 0 | 0:06 |
| 4 | Vantage Ordnance | 4:36 | 69-100 | 67 | 0 | 0:06 |
| 5 | Vantage Ordnance | 6:40 | 51-100 | 103 | 0 | 0:09 |
| 6 | Vantage Ordnance | 5:18 | 64-100 | 78 | 0 | 0:13 |

### Capture the Flag

| Seed | Winner | Length | Score | Kills | Captures / returns | Stuck | First kill |
|---|---|---|---|---|---|---|---|
| 1 | Helix Dynamics | 2:48 | 3-1 | 38 | 4 / 1 | 0 | 0:14 |
| 2 | Helix Dynamics | 4:28 | 3-2 | 53 | 5 / 3 | 0 | 0:14 |
| 3 | Vantage Ordnance | 3:29 | 2-3 | 42 | 5 / 3 | 0 | 0:15 |
| 4 | Vantage Ordnance | 3:22 | 0-3 | 46 | 3 / 3 | 0 | 0:11 |
| 5 | Vantage Ordnance | 3:36 | 0-3 | 49 | 3 / 4 | 0 | 0:15 |
| 6 | Helix Dynamics | 4:34 | 3-2 | 57 | 5 / 4 | 0 | 0:14 |

### Conquest

| Seed | Winner | Length | Score | Kills | Stuck | First kill |
|---|---|---|---|---|---|---|
| 1 | Helix Dynamics | 9:30 | 3-0 | 94 | 0 | 0:14 |
| 2 | Helix Dynamics | 11:03 | 3-0 | 115 | 0 | 0:15 |
| 3 | Vantage Ordnance | 14:58 | 1-2 | 137 | 0 | 0:13 |
| 4 | Helix Dynamics | 9:53 | 3-1 | 101 | 0 | 0:15 |
| 5 | Helix Dynamics | 8:21 | 3-0 | 83 | 0 | 0:15 |
| 6 | Vantage Ordnance | 8:57 | 1-2 | 86 | 0 | 0:13 |

### Assault

| Seed | Winner | Length | Score | Kills | Stuck | First kill |
|---|---|---|---|---|---|---|
| 1 | Helix Dynamics | 10:09 | 2-1 | 134 | 0 | 0:08 |
| 2 | Helix Dynamics | 9:31 | 3-2 | 125 | 0 | 0:15 |
| 3 | Vantage Ordnance | 10:09 | 2-2 | 140 | 0 | 0:16 |
| 4 | Helix Dynamics | 5:57 | 3-1 | 73 | 0 | 0:10 |
| 5 | Vantage Ordnance | 10:09 | 2-2 | 129 | 0 | 0:18 |
| 6 | Helix Dynamics | 9:39 | 3-2 | 127 | 0 | 0:08 |

### Arena

| Seed | Winner | Length | Score | Kills | Rounds (by time) | Stuck | First kill |
|---|---|---|---|---|---|---|---|
| 1 | Helix Dynamics | 3:15 | 3-0 | 9 | 3 (0) | 0 | 0:17 |
| 2 | Helix Dynamics | 4:14 | 3-2 | 15 | 5 (0) | 0 | 0:57 |
| 3 | Helix Dynamics | 1:46 | 3-1 | 15 | 4 (0) | 0 | 0:10 |
| 4 | Vantage Ordnance | 5:28 | 2-3 | 14 | 5 (1) | 0 | 0:33 |
| 5 | Vantage Ordnance | 2:16 | 2-3 | 21 | 5 (0) | 0 | 0:10 |
| 6 | Helix Dynamics | 5:07 | 3-2 | 15 | 5 (0) | 0 | 0:23 |

### PvP classes (all modes)

| Class | Bots | Damage dealt per bot | Damage taken per bot | Healing per bot | Kills / deaths | Casts per ability |
|---|---|---|---|---|---|---|
| Juggernaut | 72 | 15314 | 34861 | 0 | 466 / 698 | bulwark_slam 4240, pulse_taunt 2205, iron_guard 1661, bastion 768, charge 499 |
| Medic | 68 | 5488 | 13906 | 26188 | 98 / 250 | repair_beam 6578, nanite_cloud 1583, shock_dart 5651, mass_triage 403, blink 529 |
| Gunner | 66 | 38902 | 14669 | 0 | 1373 / 621 | pulse_rifle 17642, frag_grenade 2438, overcharged_shot 3048, orbital_strike 692 |
| Breacher | 70 | 37422 | 25292 | 2236 | 1428 / 943 | plasma_cutter 11857, ripper_spin 2743, stim_strike 3055, berserk 999, assault_dash 856 |

### Vault Chamber (4-bot squad, dungeon)

| Seed | Result | Clear time | Boss fights | Wipes | Bot deaths | Stuck |
|---|---|---|---|---|---|---|
| 1 | cleared | 7:06 | 1:51, 2:12, 2:28 | 0 | 0 | 0 |
| 2 | cleared | 7:07 | 1:49, 2:10, 2:32 | 0 | 0 | 0 |
| 3 | cleared | 7:20 | 1:51, 2:22, 2:32 | 0 | 0 | 0 |
| 4 | cleared | 7:07 | 1:50, 2:11, 2:29 | 0 | 0 | 0 |
| 5 | cleared | 7:03 | 1:51, 2:10, 2:28 | 0 | 0 | 0 |
| 6 | cleared | 7:04 | 1:51, 2:09, 2:27 | 0 | 0 | 0 |

| Boss | Archetype | Killed | Average fight | Range | Target |
|---|---|---|---|---|---|
| Dock Warden | cleave | 6/6 | 1:50 | 1:49-1:51 | 1:30-3:30 |
| Quartermaster Ilse | adds | 6/6 | 2:12 | 2:09-2:22 | 1:30-3:30 |
| Foreman Vex | phases | 6/6 | 2:29 | 2:27-2:32 | 1:30-3:30 |

Avoidable attacks: 41 hits from 337 casts. Marks: 0 extra allies caught by 0 marks. What killed bots: nothing.

### Vault Chamber classes

| Class | Bots | Damage dealt per bot | Damage taken per bot | Healing per bot | Kills / deaths | Casts per ability |
|---|---|---|---|---|---|---|
| Juggernaut | 6 | 18103 | 27257 | 0 | 24 / 0 | bulwark_slam 582, pulse_taunt 271, iron_guard 210, bastion 30, charge 94 |
| Medic | 6 | 7091 | 449 | 9261 | 6 / 0 | repair_beam 269, nanite_cloud 6, shock_dart 624, mass_triage 14, blink 0 |
| Gunner | 6 | 55209 | 702 | 0 | 60 / 0 | pulse_rifle 3023, frag_grenade 350, overcharged_shot 418, orbital_strike 30 |
| Breacher | 6 | 63863 | 6965 | 2070 | 75 / 0 | plasma_cutter 2109, ripper_spin 398, stim_strike 481, berserk 30, assault_dash 111 |

### Coolant Works (4-bot squad, dungeon)

| Seed | Result | Clear time | Boss fights | Wipes | Bot deaths | Stuck |
|---|---|---|---|---|---|---|
| 1 | cleared | 7:39 | 1:45, 2:18, 3:01 | 0 | 0 | 0 |
| 2 | cleared | 7:50 | 1:48, 2:17, 3:10 | 0 | 0 | 0 |
| 3 | cleared | 8:01 | 1:45, 2:18, 3:24 | 0 | 0 | 0 |
| 4 | cleared | 8:06 | 1:45, 2:18, 3:30 | 0 | 0 | 0 |
| 5 | cleared | 8:10 | 1:54, 2:15, 3:25 | 0 | 1 | 0 |
| 6 | cleared | 8:01 | 1:52, 2:18, 3:14 | 0 | 1 | 0 |

| Boss | Archetype | Killed | Average fight | Range | Target |
|---|---|---|---|---|---|
| Pump Golem | single | 6/6 | 1:48 | 1:45-1:54 | 1:30-3:30 |
| Brood Matron | adds | 6/6 | 2:17 | 2:15-2:18 | 1:30-3:30 |
| Chief Engineer Rusk | phases | 6/6 | 3:17 | 3:01-3:30 | 1:30-3:30 |

Avoidable attacks: 7 hits from 129 casts. Marks: 2 extra allies caught by 112 marks. What killed bots: Turret Sentry 2.

### Coolant Works classes

| Class | Bots | Damage dealt per bot | Damage taken per bot | Healing per bot | Kills / deaths | Casts per ability |
|---|---|---|---|---|---|---|
| Juggernaut | 6 | 19936 | 33215 | 0 | 30 / 0 | bulwark_slam 639, pulse_taunt 304, iron_guard 233, bastion 36, charge 73 |
| Medic | 6 | 7833 | 2463 | 13355 | 7 / 0 | repair_beam 366, nanite_cloud 25, shock_dart 692, mass_triage 18, blink 0 |
| Gunner | 6 | 58419 | 3369 | 0 | 70 / 0 | pulse_rifle 3301, frag_grenade 383, overcharged_shot 466, orbital_strike 30 |
| Breacher | 6 | 65540 | 3768 | 1796 | 91 / 2 | plasma_cutter 2169, ripper_spin 417, stim_strike 507, berserk 36, assault_dash 107 |

### Helix Spire (10-bot raid group, raid)

| Seed | Result | Clear time | Boss fights | Wipes | Bot deaths | Collapses / splits / cracks | Stuck |
|---|---|---|---|---|---|---|---|
| 1 | cleared | 76:03 | 8:09, 8:08, 8:11, 7:50, 7:29, 6:48, 7:49, 8:10, 11:51 | 0 | 4 | 2 / 1 / 58 | 0 |
| 2 | cleared | 76:53 | 8:10, 8:07, 8:09, 7:46, 7:39, 7:09, 8:05, 8:19, 11:43 | 0 | 5 | 2 / 1 / 58 | 0 |
| 3 | cleared | 76:51 | 8:11, 8:07, 8:17, 7:45, 7:54, 6:48, 8:12, 8:21, 11:38 | 0 | 4 | 2 / 1 / 58 | 0 |
| 4 | cleared | 76:32 | 8:12, 8:06, 8:06, 7:47, 7:38, 6:49, 8:04, 8:18, 11:49 | 0 | 4 | 2 / 1 / 60 | 0 |
| 5 | cleared | 76:35 | 8:12, 8:06, 8:07, 7:50, 7:40, 6:47, 8:01, 8:22, 11:43 | 0 | 3 | 2 / 1 / 58 | 0 |
| 6 | cleared | 76:03 | 8:11, 8:09, 8:10, 7:48, 7:44, 6:50, 7:44, 8:15, 11:33 | 0 | 4 | 2 / 1 / 58 | 0 |

| Boss | Archetype | Killed | Average fight | Range | Target |
|---|---|---|---|---|---|
| Lobby Sentinel | single | 6/6 | 8:11 | 8:09-8:12 | 6:30-10:00 |
| Compliance Officer Hale | cleave | 6/6 | 8:07 | 8:06-8:09 | 6:30-10:00 |
| Recruiter Vane | adds | 6/6 | 8:10 | 8:06-8:17 | 6:30-10:00 |
| Freight Master Okoro | phases | 6/6 | 7:48 | 7:45-7:50 | 6:30-10:00 |
| Auditor Prime | single | 6/6 | 7:41 | 7:29-7:54 | 6:30-10:00 |
| The Liquidator | cleave | 6/6 | 6:52 | 6:47-7:09 | 6:30-10:00 |
| The Synergy Collective | adds | 6/6 | 7:59 | 7:44-8:12 | 6:30-10:00 |
| COO Mara Voss | phases | 6/6 | 8:18 | 8:10-8:22 | 6:30-10:00 |
| The Chairman | final | 6/6 | 11:43 | 11:33-11:51 | 10:00-14:00 |

Avoidable attacks: 362 hits from 2551 casts. Marks: 12 extra allies caught by 763 marks. What killed bots: Broken Floor 6, Detonating Mark 5, Strike 4, Grunt 4, Turret Sentry 3, Security Enforcer 1, Whirl 1.

### Helix Spire classes

| Class | Bots | Damage dealt per bot | Damage taken per bot | Healing per bot | Kills / deaths | Casts per ability |
|---|---|---|---|---|---|---|
| Juggernaut | 12 | 193527 | 247881 | 0 | 146 / 5 | bulwark_slam 12526, pulse_taunt 5887, iron_guard 4493, bastion 618, charge 1366 |
| Medic | 18 | 77073 | 17059 | 97774 | 75 / 6 | repair_beam 10298, nanite_cloud 378, shock_dart 20116, mass_triage 432, blink 0 |
| Gunner | 18 | 598552 | 15156 | 0 | 631 / 2 | pulse_rifle 99528, frag_grenade 11320, overcharged_shot 13446, orbital_strike 829 |
| Breacher | 12 | 696756 | 74338 | 9959 | 466 / 11 | plasma_cutter 46457, ripper_spin 8433, stim_strike 10122, berserk 620, assault_dash 1694 |

### Dungeon Race: Vault Chamber (4 bots per squad)

| Seed | Winner | Winning time | Loser was on | Squad-vs-squad hits | Stuck |
|---|---|---|---|---|---|
| 1 | East wing | 7:05 | Foreman Vex (2/3 bosses down) | 0 | 0 |
| 2 | West wing | 7:07 | Foreman Vex (2/3 bosses down) | 0 | 0 |
| 3 | East wing | 7:11 | Foreman Vex (2/3 bosses down) | 0 | 0 |
| 4 | West wing | 7:05 | Foreman Vex (2/3 bosses down) | 0 | 0 |
| 5 | East wing | 7:13 | Foreman Vex (2/3 bosses down) | 0 | 0 |
| 6 | West wing | 7:06 | Foreman Vex (2/3 bosses down) | 0 | 0 |

### Open world (3 bot contractors, 4 minutes)

| Seed | Monsters killed | By type | Bot deaths | Contract progress | Stuck (mobs) |
|---|---|---|---|---|---|
| 1 | 78 | grunt 45, strider 33 | 0 | 0 | 0 (0) |
| 2 | 78 | grunt 45, strider 33 | 0 | 0 | 0 (0) |
| 3 | 79 | grunt 46, strider 33 | 0 | 0 | 0 (0) |
| 4 | 79 | grunt 46, strider 33 | 0 | 0 | 0 (0) |
| 5 | 78 | grunt 45, strider 33 | 0 | 0 | 0 (0) |
| 6 | 78 | grunt 45, strider 33 | 0 | 0 | 0 (0) |
