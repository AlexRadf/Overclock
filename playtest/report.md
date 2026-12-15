# Playtest report

Run 2026-12-15 19:39:44 UTC on commit d5749a9 ("dungeons and raid"), 4 seeds per mode. Produced by `npm run playtest` (scripts/playtest.mjs); every match is bots only, headless, with fixed seeds, so a rerun on the same code gives the same numbers.

## Findings

- **note** (Vault Chamber): No bot squad wiped, so the wipe-and-reset path is not exercised by bot runs.
- **note** (Vault Chamber): Medic bots never needed their mobility (blink).
- **note** (Coolant Works): No bot squad wiped, so the wipe-and-reset path is not exercised by bot runs.
- **balance** (Coolant Works): Juggernaut bots die 2.5x as often as the average class.
- **ai** (Helix Spire): Ranged and healer bots took 3 cleaves: they stand inside the boss's melee reach.
- **balance** (Helix Spire): Juggernaut bots die 1.8x as often as the average class.
- **note** (Open world): Bot kills do not count toward zone contracts (only players do), so bot-only zones never complete a contract.

Grades: **bug** something is broken; **balance** one side, class or wing is favoured; **pacing** matches too long or too short; **ai** a bot behaviour gap; **note** worth knowing.

## Trend

Compared with the previous run (2026-12-15 18:13, commit 142d8a8, "after playtest fixes", 6 seeds):

| Measure | Before | Now | Change |
|---|---|---|---|
| Team Deathmatch: average length | 156s | 153.9s | ↓ |
| Team Deathmatch: time-limit endings | 0% | 0% | = |
| Team Deathmatch: stuck episodes | 0 | 0 | = |
| King of the Hill: average length | 279.4s | 334.3s | ↑ |
| King of the Hill: time-limit endings | 0% | 0% | = |
| King of the Hill: stuck episodes | 0 | 0 | = |
| Capture the Flag: average length | 403.8s | 357.8s | ↓ |
| Capture the Flag: time-limit endings | 0% | 0% | = |
| Capture the Flag: stuck episodes | 0 | 0 | = |
| Conquest: average length | 124.3s | 131s | ↑ |
| Conquest: time-limit endings | 0% | 0% | = |
| Conquest: stuck episodes | 0 | 0 | = |
| Race: west wing win rate | 50% | 50% | = |
| Open world: monsters killed | 78.5 | 78.3 | ↓ |
| Open world: stuck episodes | 0 | 0 | = |
| Findings: bug | 0 | 0 | = |
| Findings: balance | 0 | 2 | ↑ worse |
| Findings: pacing | 1 | 0 | ↓ better |
| Findings: ai | 0 | 1 | ↑ worse |

## Results

### Team Deathmatch

| Seed | Winner | Length | Score | Kills | Stuck | First kill |
|---|---|---|---|---|---|---|
| 1 | Vantage Ordnance | 2:34 | 24-25 | 49 | 0 | 0:08 |
| 2 | Vantage Ordnance | 2:36 | 21-25 | 46 | 0 | 0:11 |
| 3 | Vantage Ordnance | 2:34 | 21-25 | 46 | 0 | 0:09 |
| 4 | Vantage Ordnance | 2:32 | 24-25 | 49 | 0 | 0:09 |

### King of the Hill

| Seed | Winner | Length | Score | Kills | Stuck | First kill |
|---|---|---|---|---|---|---|
| 1 | Vantage Ordnance | 4:31 | 29-100 | 86 | 0 | 0:06 |
| 2 | Vantage Ordnance | 5:09 | 59-100 | 98 | 0 | 0:12 |
| 3 | Helix Dynamics | 7:15 | 100-40 | 134 | 0 | 0:06 |
| 4 | Helix Dynamics | 5:21 | 100-50 | 104 | 0 | 0:10 |

### Capture the Flag

| Seed | Winner | Length | Score | Kills | Captures / returns | Stuck | First kill |
|---|---|---|---|---|---|---|---|
| 1 | Vantage Ordnance | 6:37 | 1-3 | 128 | 4 / 3 | 0 | 0:08 |
| 2 | Vantage Ordnance | 6:49 | 1-3 | 125 | 4 / 6 | 0 | 0:09 |
| 3 | Vantage Ordnance | 5:23 | 0-3 | 102 | 3 / 4 | 0 | 0:09 |
| 4 | Helix Dynamics | 5:01 | 3-2 | 92 | 5 / 1 | 0 | 0:08 |

### Conquest

| Seed | Winner | Length | Score | Kills | Stuck | First kill |
|---|---|---|---|---|---|---|
| 1 | Vantage Ordnance | 2:13 | 170-200 | 37 | 0 | 0:07 |
| 2 | Vantage Ordnance | 2:17 | 160-200 | 42 | 0 | 0:07 |
| 3 | Vantage Ordnance | 2:14 | 174-200 | 43 | 0 | 0:08 |
| 4 | Helix Dynamics | 2:00 | 200-140 | 40 | 0 | 0:07 |

### PvP classes (all modes)

| Class | Bots | Damage dealt per bot | Damage taken per bot | Healing per bot | Kills / deaths | Casts per ability |
|---|---|---|---|---|---|---|
| Juggernaut | 32 | 11762 | 27825 | 0 | 170 / 347 | bulwark_slam 1387, pulse_taunt 746, iron_guard 578, bastion 373, charge 208 |
| Medic | 32 | 3771 | 9363 | 17030 | 45 / 138 | repair_beam 2668, nanite_cloud 729, shock_dart 1790, mass_triage 186, blink 309 |
| Gunner | 32 | 28884 | 12888 | 0 | 419 / 282 | pulse_rifle 7359, frag_grenade 981, overcharged_shot 1216, orbital_strike 312 |
| Breacher | 32 | 28004 | 22344 | 835 | 587 / 454 | plasma_cutter 4415, ripper_spin 1032, stim_strike 1147, berserk 474, assault_dash 377 |

### Vault Chamber (4-bot squad, dungeon)

| Seed | Result | Clear time | Boss fights | Wipes | Bot deaths | Stuck |
|---|---|---|---|---|---|---|
| 1 | cleared | 8:00 | 2:43, 2:11, 2:28 | 0 | 1 | 0 |
| 2 | cleared | 7:50 | 2:14, 2:26, 2:30 | 0 | 1 | 0 |
| 3 | cleared | 7:27 | 2:03, 2:12, 2:32 | 0 | 0 | 0 |
| 4 | cleared | 8:18 | 2:36, 2:23, 2:36 | 0 | 2 | 0 |

| Boss | Archetype | Killed | Average fight | Range | Target |
|---|---|---|---|---|---|
| Dock Warden | cleave | 4/4 | 2:24 | 2:03-2:43 | 1:30-3:30 |
| Quartermaster Ilse | adds | 4/4 | 2:18 | 2:11-2:26 | 1:30-3:30 |
| Foreman Vex | phases | 4/4 | 2:32 | 2:28-2:36 | 1:30-3:30 |

Avoidable attacks: 18 hits from 249 casts. Marks: 0 extra allies caught by 0 marks. What killed bots: Turret Sentry 3, Suppressing Bolt 1.

### Vault Chamber classes

| Class | Bots | Damage dealt per bot | Damage taken per bot | Healing per bot | Kills / deaths | Casts per ability |
|---|---|---|---|---|---|---|
| Juggernaut | 4 | 19456 | 30262 | 0 | 23 / 2 | bulwark_slam 416, pulse_taunt 200, iron_guard 151, bastion 24, charge 68 |
| Medic | 4 | 7880 | 714 | 19009 | 2 / 0 | repair_beam 455, nanite_cloud 29, shock_dart 458, mass_triage 17, blink 0 |
| Gunner | 4 | 53417 | 1558 | 0 | 39 / 0 | pulse_rifle 2232, frag_grenade 259, overcharged_shot 309, orbital_strike 20 |
| Breacher | 4 | 50863 | 5624 | 1034 | 50 / 2 | plasma_cutter 1275, ripper_spin 250, stim_strike 297, berserk 23, assault_dash 82 |

### Coolant Works (4-bot squad, dungeon)

| Seed | Result | Clear time | Boss fights | Wipes | Bot deaths | Stuck |
|---|---|---|---|---|---|---|
| 1 | cleared | 8:03 | 1:54, 2:23, 3:11 | 0 | 3 | 0 |
| 2 | cleared | 8:05 | 1:56, 2:20, 3:11 | 0 | 2 | 0 |
| 3 | cleared | 8:23 | 1:54, 2:23, 3:26 | 0 | 4 | 0 |
| 4 | cleared | 9:30 | 2:32, 2:27, 3:53 | 0 | 4 | 0 |

| Boss | Archetype | Killed | Average fight | Range | Target |
|---|---|---|---|---|---|
| Pump Golem | single | 4/4 | 2:04 | 1:54-2:32 | 1:30-3:30 |
| Brood Matron | adds | 4/4 | 2:23 | 2:20-2:27 | 1:30-3:30 |
| Chief Engineer Rusk | phases | 4/4 | 3:25 | 3:11-3:53 | 1:30-3:30 |

Avoidable attacks: 1 hits from 96 casts. Marks: 0 extra allies caught by 82 marks. What killed bots: Tank Buster 4, Strike 3, Turret Sentry 3, Detonating Mark 2, Suppressing Bolt 1.

### Coolant Works classes

| Class | Bots | Damage dealt per bot | Damage taken per bot | Healing per bot | Kills / deaths | Casts per ability |
|---|---|---|---|---|---|---|
| Juggernaut | 4 | 19923 | 35122 | 0 | 27 / 8 | bulwark_slam 422, pulse_taunt 206, iron_guard 157, bastion 27, charge 50 |
| Medic | 4 | 8358 | 3421 | 24348 | 10 / 0 | repair_beam 545, nanite_cloud 76, shock_dart 488, mass_triage 20, blink 2 |
| Gunner | 4 | 54981 | 3470 | 0 | 47 / 1 | pulse_rifle 2339, frag_grenade 270, overcharged_shot 330, orbital_strike 22 |
| Breacher | 4 | 55836 | 5936 | 1397 | 50 / 4 | plasma_cutter 1389, ripper_spin 270, stim_strike 326, berserk 25, assault_dash 68 |

### Helix Spire (10-bot raid group, raid)

| Seed | Result | Clear time | Boss fights | Wipes | Bot deaths | Collapses / splits / cracks | Stuck |
|---|---|---|---|---|---|---|---|
| 1 | cleared | 78:06 | 8:16, 8:41, 8:08, 7:40, 8:12, 7:22, 8:02, 8:08, 11:49 | 0 | 32 | 2 / 1 / 58 | 0 |
| 2 | cleared | 78:11 | 8:24, 8:51, 8:17, 7:38, 8:02, 7:07, 8:10, 8:08, 11:47 | 0 | 26 | 2 / 1 / 60 | 0 |
| 3 | cleared | 80:03 | 8:27, 9:52, 8:17, 7:38, 7:34, 8:22, 8:18, 8:07, 11:39 | 0 | 16 | 2 / 1 / 56 | 0 |
| 4 | cleared | 79:40 | 8:12, 8:02, 8:04, 7:39, 7:44, 7:02, 8:08, 8:05, 11:39 | 1 | 26 | 3 / 1 / 56 | 0 |

| Boss | Archetype | Killed | Average fight | Range | Target |
|---|---|---|---|---|---|
| Lobby Sentinel | single | 4/4 | 8:20 | 8:12-8:27 | 6:30-10:00 |
| Compliance Officer Hale | cleave | 4/4 | 8:52 | 8:02-9:52 | 6:30-10:00 |
| Recruiter Vane | adds | 4/4 | 8:12 | 8:04-8:17 | 6:30-10:00 |
| Freight Master Okoro | phases | 4/4 | 7:39 | 7:38-7:40 | 6:30-10:00 |
| Auditor Prime | single | 4/4 | 7:53 | 7:34-8:12 | 6:30-10:00 |
| The Liquidator | cleave | 4/4 | 7:28 | 7:02-8:22 | 6:30-10:00 |
| The Synergy Collective | adds | 4/4 | 8:09 | 8:02-8:18 | 6:30-10:00 |
| COO Mara Voss | phases | 4/4 | 8:07 | 8:05-8:08 | 6:30-10:00 |
| The Chairman | final | 4/4 | 11:43 | 11:39-11:49 | 10:00-14:00 |

Avoidable attacks: 280 hits from 1767 casts. Marks: 11 extra allies caught by 512 marks. What killed bots: Tank Buster 30, Turret Sentry 13, Detonating Mark 9, Broken Floor 9, The Fall 9, Security Enforcer 8, Strike 8, Grunt 7, Patrol Drone 5, Cleave 1, Coolant Hound 1.

### Helix Spire classes

| Class | Bots | Damage dealt per bot | Damage taken per bot | Healing per bot | Kills / deaths | Casts per ability |
|---|---|---|---|---|---|---|
| Juggernaut | 8 | 197995 | 269064 | 0 | 116 / 41 | bulwark_slam 8440, pulse_taunt 3962, iron_guard 3016, bastion 435, charge 923 |
| Medic | 12 | 78851 | 20374 | 168160 | 76 / 14 | repair_beam 12088, nanite_cloud 1117, shock_dart 13749, mass_triage 494, blink 5 |
| Gunner | 12 | 530980 | 17185 | 0 | 431 / 12 | pulse_rifle 68314, frag_grenade 7780, overcharged_shot 9222, orbital_strike 576 |
| Breacher | 8 | 580918 | 73222 | 7512 | 269 / 33 | plasma_cutter 29419, ripper_spin 5357, stim_strike 6444, berserk 411, assault_dash 1137 |

### Dungeon Race: Vault Chamber (4 bots per squad)

| Seed | Winner | Winning time | Loser was on | Squad-vs-squad hits | Stuck |
|---|---|---|---|---|---|
| 1 | East wing | 7:23 | Foreman Vex (2/3 bosses down) | 0 | 0 |
| 2 | West wing | 7:39 | Foreman Vex (2/3 bosses down) | 0 | 0 |
| 3 | West wing | 8:00 | Foreman Vex (2/3 bosses down) | 0 | 0 |
| 4 | East wing | 7:21 | Foreman Vex (2/3 bosses down) | 0 | 0 |

### Open world (3 bot contractors, 4 minutes)

| Seed | Monsters killed | By type | Bot deaths | Contract progress | Stuck (mobs) |
|---|---|---|---|---|---|
| 1 | 79 | grunt 46, strider 33 | 0 | 0 | 0 (0) |
| 2 | 78 | grunt 45, strider 33 | 0 | 0 | 0 (0) |
| 3 | 78 | grunt 45, strider 33 | 0 | 0 | 0 (0) |
| 4 | 78 | grunt 45, strider 33 | 0 | 0 | 0 (0) |
