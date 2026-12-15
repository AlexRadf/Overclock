# Playtest report

Run 2026-12-15 18:13:51 UTC on commit 142d8a8 ("after playtest fixes"), 6 seeds per mode. Produced by `npm run playtest` (scripts/playtest.mjs); every match is bots only, headless, with fixed seeds, so a rerun on the same code gives the same numbers.

## Findings

- **pacing** (Dungeon): A bot squad clears both bosses in 94.4s on average: the bosses may be too easy to watch a long fight.
- **note** (Dungeon): No bot squad ever wiped, so the wipe-and-reset path is not exercised by bot runs.
- **note** (Dungeon): Medic bots never needed their mobility (blink).
- **note** (Open world): Bot kills do not count toward zone contracts (only players do), so bot-only zones never complete a contract.

Grades: **bug** something is broken; **balance** one side, class or wing is favoured; **pacing** matches too long or too short; **ai** a bot behaviour gap; **note** worth knowing.

## Trend

Compared with the previous run (2026-12-15 18:08, commit 142d8a8, "before playtest fixes", 6 seeds):

| Measure | Before | Now | Change |
|---|---|---|---|
| Team Deathmatch: average length | 143.1s | 156s | ↑ |
| Team Deathmatch: time-limit endings | 0% | 0% | = |
| Team Deathmatch: stuck episodes | 0 | 0 | = |
| King of the Hill: average length | 264.8s | 279.4s | ↑ |
| King of the Hill: time-limit endings | 0% | 0% | = |
| King of the Hill: stuck episodes | 0 | 0 | = |
| Capture the Flag: average length | 493s | 403.8s | ↓ |
| Capture the Flag: time-limit endings | 33% | 0% | ↓ better |
| Capture the Flag: stuck episodes | 0 | 0 | = |
| Conquest: average length | 125.6s | 124.3s | ↓ |
| Conquest: time-limit endings | 0% | 0% | = |
| Conquest: stuck episodes | 1 | 0 | ↓ better |
| Dungeon: clear rate | 100% | 100% | = |
| Dungeon: average clear | 68.9s | 94.4s | ↑ |
| Dungeon: spill hit rate | 0% | 0% | = |
| Dungeon: cleaves on ranged bots | 44 | 0 | ↓ better |
| Dungeon: bot deaths per run | 2.5 | 0.7 | ↓ better |
| Dungeon: stuck episodes | 6 | 0 | ↓ better |
| Race: west wing win rate | 67% | 50% | ↓ |
| Open world: monsters killed | 78 | 78.5 | ↑ |
| Open world: stuck episodes | 0 | 0 | = |
| Findings: bug | 0 | 0 | = |
| Findings: balance | 1 | 0 | ↓ better |
| Findings: pacing | 1 | 1 | = |
| Findings: ai | 2 | 0 | ↓ better |

## Results

### Team Deathmatch

| Seed | Winner | Length | Score | Kills | Stuck | First kill |
|---|---|---|---|---|---|---|
| 1 | Helix Dynamics | 2:21 | 25-21 | 46 | 0 | 0:08 |
| 2 | Vantage Ordnance | 2:40 | 24-25 | 49 | 0 | 0:09 |
| 3 | Vantage Ordnance | 2:39 | 21-25 | 46 | 0 | 0:09 |
| 4 | Helix Dynamics | 2:31 | 25-24 | 49 | 0 | 0:10 |
| 5 | Helix Dynamics | 2:42 | 25-23 | 48 | 0 | 0:09 |
| 6 | Helix Dynamics | 2:43 | 25-24 | 49 | 0 | 0:12 |

### King of the Hill

| Seed | Winner | Length | Score | Kills | Stuck | First kill |
|---|---|---|---|---|---|---|
| 1 | Vantage Ordnance | 4:25 | 39-100 | 83 | 0 | 0:06 |
| 2 | Helix Dynamics | 4:06 | 100-32 | 74 | 0 | 0:08 |
| 3 | Vantage Ordnance | 5:44 | 68-100 | 109 | 0 | 0:06 |
| 4 | Vantage Ordnance | 5:05 | 63-100 | 89 | 0 | 0:06 |
| 5 | Vantage Ordnance | 5:58 | 92-100 | 113 | 0 | 0:06 |
| 6 | Helix Dynamics | 2:39 | 100-1 | 47 | 0 | 0:09 |

### Capture the Flag

| Seed | Winner | Length | Score | Kills | Captures / returns | Stuck | First kill |
|---|---|---|---|---|---|---|---|
| 1 | Vantage Ordnance | 5:17 | 1-3 | 93 | 4 / 2 | 0 | 0:09 |
| 2 | Helix Dynamics | 3:29 | 3-2 | 60 | 5 / 2 | 0 | 0:10 |
| 3 | Vantage Ordnance | 6:44 | 1-3 | 110 | 4 / 5 | 0 | 0:09 |
| 4 | Vantage Ordnance | 4:57 | 2-3 | 86 | 5 / 0 | 0 | 0:09 |
| 5 | Vantage Ordnance | 7:50 | 1-3 | 138 | 4 / 4 | 0 | 0:11 |
| 6 | Helix Dynamics | 12:06 | 3-2 | 216 | 5 / 7 | 0 | 0:09 |

### Conquest

| Seed | Winner | Length | Score | Kills | Stuck | First kill |
|---|---|---|---|---|---|---|
| 1 | Helix Dynamics | 2:09 | 200-157 | 41 | 0 | 0:08 |
| 2 | Vantage Ordnance | 1:50 | 101-200 | 34 | 0 | 0:08 |
| 3 | Helix Dynamics | 2:01 | 200-140 | 35 | 0 | 0:08 |
| 4 | Helix Dynamics | 2:07 | 200-159 | 37 | 0 | 0:08 |
| 5 | Helix Dynamics | 2:22 | 200-198 | 39 | 0 | 0:09 |
| 6 | Helix Dynamics | 1:58 | 200-125 | 34 | 0 | 0:08 |

### PvP classes (all modes)

| Class | Bots | Damage dealt per bot | Damage taken per bot | Healing per bot | Kills / deaths | Casts per ability |
|---|---|---|---|---|---|---|
| Juggernaut | 48 | 10619 | 26084 | 0 | 242 / 494 | bulwark_slam 1972, pulse_taunt 1102, iron_guard 831, bastion 530, charge 331 |
| Medic | 48 | 3777 | 8837 | 16098 | 88 / 174 | repair_beam 3941, nanite_cloud 1024, shock_dart 2690, mass_triage 256, blink 412 |
| Gunner | 48 | 27400 | 11715 | 0 | 635 / 384 | pulse_rifle 11075, frag_grenade 1448, overcharged_shot 1804, orbital_strike 428 |
| Breacher | 48 | 26657 | 21818 | 842 | 760 / 673 | plasma_cutter 6393, ripper_spin 1539, stim_strike 1700, berserk 705, assault_dash 614 |

### Dungeon (4-bot squad)

| Seed | Result | Clear time | Boss splits | Wipes | Bot deaths | Spills hit/total | Stuck |
|---|---|---|---|---|---|---|---|
| 1 | cleared | 1:23 | 0:51, 1:23 | 0 | 1 | 0/8 | 0 |
| 2 | cleared | 1:43 | 0:51, 1:43 | 0 | 0 | 0/10 | 0 |
| 3 | cleared | 1:39 | 0:48, 1:39 | 0 | 1 | 0/10 | 0 |
| 4 | cleared | 1:40 | 0:52, 1:40 | 0 | 1 | 0/10 | 0 |
| 5 | cleared | 1:37 | 0:44, 1:37 | 0 | 0 | 0/9 | 0 |
| 6 | cleared | 1:24 | 0:51, 1:24 | 0 | 1 | 0/8 | 0 |

What killed bots: Cleave 3, Arc Proc 1.

### Dungeon classes

| Class | Bots | Damage dealt per bot | Damage taken per bot | Healing per bot | Kills / deaths | Casts per ability |
|---|---|---|---|---|---|---|
| Juggernaut | 6 | 4042 | 7422 | 0 | 3 / 4 | bulwark_slam 127, pulse_taunt 62, iron_guard 47, bastion 12, charge 11 |
| Medic | 6 | 1633 | 646 | 5723 | 1 / 0 | repair_beam 189, nanite_cloud 21, shock_dart 141, mass_triage 7, blink 0 |
| Gunner | 6 | 10853 | 682 | 0 | 6 / 0 | pulse_rifle 691, frag_grenade 80, overcharged_shot 95, orbital_strike 7 |
| Breacher | 6 | 4578 | 2778 | 165 | 2 / 0 | plasma_cutter 155, ripper_spin 31, stim_strike 38, berserk 7, assault_dash 19 |

### Dungeon Race (4 bots per squad)

| Seed | Winner | Winning time | Loser was on | Squad-vs-squad hits | Stuck |
|---|---|---|---|---|---|
| 1 | West wing | 1:22 | boss 2 at 3% | 0 | 0 |
| 2 | East wing | 1:28 | boss 2 at 29% | 0 | 0 |
| 3 | East wing | 1:14 | boss 2 at 14% | 0 | 0 |
| 4 | West wing | 1:30 | boss 2 at 2% | 0 | 0 |
| 5 | West wing | 1:12 | boss 2 at 25% | 0 | 0 |
| 6 | East wing | 1:25 | boss 2 at 35% | 0 | 0 |

### Open world (3 bot contractors, 4 minutes)

| Seed | Monsters killed | By type | Bot deaths | Contract progress | Stuck (mobs) |
|---|---|---|---|---|---|
| 1 | 79 | grunt 46, strider 33 | 0 | 0 | 0 (0) |
| 2 | 79 | grunt 46, strider 33 | 0 | 0 | 0 (0) |
| 3 | 78 | grunt 45, strider 33 | 0 | 0 | 0 (0) |
| 4 | 78 | grunt 45, strider 33 | 0 | 0 | 0 (0) |
| 5 | 78 | grunt 45, strider 33 | 0 | 0 | 0 (0) |
| 6 | 79 | grunt 46, strider 33 | 0 | 0 | 0 (0) |
