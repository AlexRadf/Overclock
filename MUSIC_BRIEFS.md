# Music briefs: every track, and how the game plays it

This is the composer's guide: the file to deliver for each moment, how the game starts, loops, layers and changes it, and the technical rules. The style (Michael McCann's Splinter Cell: Double Agent multiplayer score, the Deus Ex games, Anarchy Online) is in MUSIC_DIRECTION.md.

**In short:** save each track as an OGG file with the exact name below in `assets/music/`, check it on the music test bench, then hear it in the game. Nothing else needs changing; tempo and loop points are optional extras in one settings file.

## Quick start

1. Export the track as **OGG Vorbis, 48 kHz, stereo** (quality 6, about 190 kbps).
2. Name it exactly as listed, for example `pvp.ogg`, and save it in `assets/music/`.
3. With the game's dev server running (`npm run dev`), open **http://localhost:5173/music.html**, the music test bench. It reloads when files change. Every track shows as found or missing, with its length, format, loudness (LUFS) and peak. Press **Play** to hear it the way the game starts it, **Loop seam** to hear the loop point, and the **Intensity** buttons to hear stems come in.
4. Type the loop points and tempo into the bench's boxes, listen, then copy the line it prints into `assets/manifest.json` (see "Loop points and tempo").
5. Play the game (`npm run server` as well, then http://localhost:5173) and go to the moment the track is for ("Where to hear it in the game", at the end). Music volume is in Settings.

A track can arrive on its own: anything missing is silent, or uses a stand-in (see "Fallbacks").

## How the game plays music

**One bed at a time.** A *bed* is a looping track: the menu, the concourse, a PvP match, a dungeon, a boss. The game picks the bed from where the player is, and loops it until the situation changes.

**Changes land on the bar line.** When the bed changes, the game waits for the next bar line of the playing track (if you have given its tempo; otherwise it changes at once, and never waits more than 4 seconds), then:
- **to a different piece** (for example the dungeon to the boss): the new track starts from its first sample and the old one fades out over 2 seconds;
- **to another section of the same piece** (a boss's phase 1 to phase 2): the new section starts from its first sample with a very short crossfade (0.15 s), so it should feel like the next bar of the same music. Keep sections at the same tempo and key, starting on a downbeat.

**Intros and loops.** A track plays from its first sample, then loops between its loop start and loop end for as long as it is needed. Anything before the loop start is an intro that plays once; anything after the loop end is never heard. Without loop points the whole file loops.

**Stingers.** A *stinger* is a short one-off piece over the bed: a round start, a captured objective, a boss kill. While it plays the bed drops by **6 dB**, and comes back over about a second after it ends. One stinger plays at a time; a more important one cuts a lesser one (victory and defeat beat boss down and wipe, which beat objectives and round starts, which beat deploy).

**Victory and defeat.** At the end of a match the bed fades out over about a second, the victory or defeat stinger plays, and the results track starts just before the stinger ends. The results screen stays up about 12 seconds before players return to the concourse.

**Intensity and stems (optional).** The game knows how tense the moment is, on four levels:

| Level | Name | When |
|---|---|---|
| 0 | ambient | nothing is happening near the player |
| 1 | tension | an enemy is within 22 m |
| 2 | combat | the player hit or was hit in the last 6 seconds, or a boss fight is on |
| 3 | climax | the last minute of a PvP match or a close score, a planted Assault charge, an exposed Conquest core, a boss that has enraged |

Intensity rises at once (on the next bar line) and falls one level at a time, after holding for 4 seconds at each level, so the music does not flicker.

A track delivered as one file sounds the same at every level. To make it react, deliver **stems** as well: separate layers that the game stacks up. Stems go in a folder named after the track: `assets/music/stems/<track>/<stem>.ogg`, with the stem names `ambient`, `tension`, `combat` and `climax`. A stem plays when the intensity reaches its level, and fades in or out over a bar (at least a second), starting on a bar line:
- intensity 0: ambient
- intensity 1: ambient + tension
- intensity 2: ambient + tension + combat
- intensity 3: all four

So write the stems to add up: ambient alone must work, and all four together are the full track. If a track has stems, the game plays the stems and ignores the single file (keep the single file anyway: it is the fallback and what the bench shows the loudness of). A stem you leave out is just silent at its level.

Every stem of a track must be **exactly the same length**, with the same tempo and loop points (the bench checks the length to the millisecond). Spectators hear the intensity of the contractor the camera follows.

**Fallbacks.** So a partial score still plays:

| Missing | Plays instead |
|---|---|
| `boss_phase3.ogg` | `boss_phase2.ogg`, then `boss.ogg` |
| `boss_phase2.ogg` | `boss.ogg` |
| `raid_chairman*.ogg` | the same phase of the boss track |
| `pvp_final_minute.ogg` | `pvp.ogg` |
| a dungeon track | another dungeon track |
| `hub.ogg`, `results.ogg` | `menu.ogg` |
| anything else | silence |

## Technical rules

- **Format:** OGG Vorbis, 48 kHz, stereo, quality 6 (about 190 kbps). Keep 24-bit WAV masters outside the game folder. WAV, MP3 and M4A also load, but MP3 and M4A add silence at the start that breaks seamless loops: use OGG. If a browser cannot play OGG, an M4A copy with the same name is tried next.
- **Loudness:** beds about **-18 LUFS** integrated, stingers about **-14 LUFS**; peaks at or below **-1 dBFS**. The bench measures both (its meter agrees with EBU R128 meters to about 0.5 LU; trust your mastering meter for the final number). For stems, measure the full mix; the stems add up to it.
- **Mix:** leave room in the upper mids (2-4 kHz) for hits and voice callouts; keep the low end mono; no hard-panned key elements (players turn the camera).
- **Seamless loops:** cut on sample-accurate points. Reverb and delay tails that cross the loop end must be printed onto the loop start (bounce two passes and take the second), or the loop will click or go dry.
- **Sections and stems:** start on a downbeat; same tempo and key as the rest of the piece.
- **Home key:** stingers play over any bed, so the score has a home key: **D minor** (Dorian or Aeolian colours). Write stingers in D, and beds in D or a close key (F major, A minor, G minor, B-flat major), so a stinger never clashes. Boss tracks can go darker (D Phrygian).
- **Rights:** original music, or licensed for a game that is streamed and broadcast (the game is built to be watched).

## Loop points and tempo

Each track has a slot in `assets/manifest.json` with these fields (find the slot whose `path` ends in the file name):

```json
{
  "id": "music.pvp",
  "path": "assets/music/pvp.ogg",
  "loopStart": 3.75,
  "loopEnd": 123.75,
  "bpm": 128,
  "beatsPerBar": 4,
  "gainDb": 0
}
```

- `loopStart`, `loopEnd`: in seconds from the start of the file (three decimals are plenty; the bench checks that the loop is a whole number of bars). `0` means the start and the end of the file.
- `bpm`, `beatsPerBar`: the tempo and metre; bar lines count from `loopStart`, so `loopStart` must be a downbeat. Without `bpm`, changes do not wait for a bar line.
- `gainDb`: a level trim in dB (for example `-1.5`), if a track sits too loud or quiet next to the others. Prefer fixing the master.

Leave the other fields as they are. The bench's boxes let you try values by ear and print the exact line to copy.

## The tracks

Tempo and key are suggestions; length is a guide. "Stems" are optional (see "Intensity and stems").

### `menu.ogg`: title screen and menus
- **When:** the title screen, Settings, Keybinds, the Spectate list. Also the stand-in for the concourse and results.
- **Length:** a 2-3 minute loop. **Tempo:** about 90 BPM. **Key:** D minor.
- **Brief:** the **Overclock theme** in full, Deus Ex: Human Revolution colour: warm pads, sparse piano, a slow arpeggio, a confident and slightly cold corporate sheen. Players sit here for seconds or minutes, so a gentle intro (4-8 bars before `loopStart`) and a loop that does not tire.

### `hub.ogg`: Concourse 7
- **When:** walking the concourse between matches, and while its station menus are open.
- **Length:** a 3 minute loop. **Tempo:** about 96 BPM. **Key:** F major or D minor.
- **Brief:** the theme, relaxed: a busy corporate lobby, PA-style reverb, a soft pulse, no drums. Must not wear on players browsing vendors for twenty minutes.

### `pvp.ogg`: every PvP match
- **When:** Team Deathmatch, King of the Hill, Capture the Flag, Conquest (lanes), Assault and Arena, for players and spectators.
- **Length:** a 2 minute loop. **Tempo:** about 128 BPM. **Key:** D minor (Dorian).
- **Stems (recommended):** `ambient` (a low pulse and atmosphere: the Double Agent "something is watching you" feeling), `tension` (creeping processed percussion, a bass ostinato), `combat` (the driving industrial kit and a lead figure), `climax` (a counter-melody or choir, the corporation motifs).
- **Brief:** the core Double Agent sound: cat and mouse between two teams. Players will hear this most of all, so the loop must survive hours; avoid a single memorable hook that grates, and vary the second half of the loop.
- Spectators and casters hear it too: leave space for voice.

### `pvp_final_minute.ogg`: the closing stretch
- **When:** the last 60 seconds of a timed match; a team one step from the score limit; an Arena match point; the last minute of an Assault attack; while a Conquest core is exposed.
- **Length:** a 60 second loop. **Tempo:** the same as `pvp.ogg` (128), double-time feel. **Key:** as `pvp.ogg`.
- **Brief:** `pvp.ogg`'s combat material with a rising bass line and more urgency; it should feel like the same match turning up, not a new piece.

### `dungeon_tech.ogg`: tech holodecks
- **When:** dungeon and raid hallways in the Staging Deck, Reactor Deck, Neon Alley, Low Orbit and The Penthouse simulations (and the start of every dungeon).
- **Length:** 2 minute loop. **Tempo:** about 110 BPM. **Key:** A minor.
- **Stems (recommended):** `ambient`, `tension`, `combat`.
- **Brief:** clean synths and arpeggios, Deus Ex (2000) attitude: a catchy lead arrives in the combat stem.

### `dungeon_wild.ogg`: nature holodecks
- **When:** Overgrowth (jungle), Sun Temple, Valley of Kings, Highland Peaks, Frozen Reach, Glass Dunes, Sunken Reef.
- **Length:** 2 minute loop. **Tempo:** about 100 BPM. **Key:** D Dorian.
- **Stems (recommended):** `ambient`, `tension`, `combat`.
- **Brief:** Anarchy Online-style wide pads under a big sky; organic percussion (frame drums, wood) in combat.

### `dungeon_dark.ogg`: dark holodecks
- **When:** Deep Cavern, Caldera (magma), Frost Citadel, Chem Works, Blight Moor, Storm Deck.
- **Length:** 2 minute loop. **Tempo:** about 90 BPM (combat in half-time against double-time hats). **Key:** D Phrygian.
- **Stems (recommended):** `ambient`, `tension`, `combat`.
- **Brief:** low drones, metallic scrapes, hints of choir; heavy industrial drums in combat.

### `boss.ogg`, `boss_phase2.ogg`, `boss_phase3.ogg`: boss fights
- **When:** from the moment a squad engages any dungeon or raid boss (14 bosses before the Chairman) until it dies or the squad wipes. Bosses change phase at about 66% and 33% health (some at 50%); each phase switches to the next file on the bar line.
- **Length:** each section a 45-60 second loop. **Tempo:** 130-140 BPM, the same in all three. **Key:** D minor or D Phrygian, the same in all three.
- **Stems (optional):** `combat` (the section itself) and `climax` (an extra layer for when the boss enrages after its time limit: brass-synth stabs, a choir, a faster hat pattern).
- **Brief:** driving and heroic, rising in density: phase 1 establishes, phase 2 adds a counter-line, phase 3 is the peak. The intensity never drops below combat during a fight.
- With only `boss.ogg`, every phase uses it.

### `raid_chairman.ogg`, `raid_chairman_phase2.ogg`, `raid_chairman_phase3.ogg`: The Chairman
- **When:** the final boss of the Helix Spire raid. Phase 1 on The Penthouse, phase 2 in the Caldera (from 70% health), phase 3 in Low Orbit (from 40%): the fight crosses three holodeck platforms, and each section starts as the raid reaches the next one.
- **Length:** each section 60-90 seconds. **Tempo:** about 120 BPM in all three. **Key:** D minor.
- **Stems (optional):** `combat`, `climax` (enrage).
- **Brief:** the **Chairman's motif** in full: choir, strings and synths; an old magnate's grandeur turning into a war machine. Hint at the motif earlier, quietly, in `dungeon_tech.ogg` (the Penthouse) or the boss track.
- Without these files the boss track plays.

### `world.ogg`: Sump Yard, the open world
- **When:** exploring the open world.
- **Length:** a 3-4 minute loop. **Tempo:** about 92 BPM. **Key:** F major / D minor.
- **Stems (recommended):** `ambient`, `tension`, `combat`.
- **Brief:** Anarchy Online atmosphere under a daytime sky: long pads, distant melodies, room to breathe; light percussion when monsters attack.

### `results.ogg`: the results screen
- **When:** after the victory or defeat stinger, for the 12 seconds the results stay up.
- **Length:** a 60 second loop (players hear the first 10-12 seconds). **Tempo:** about 90 BPM. **Key:** D minor resolving to F major.
- **Brief:** the theme, resolved and calm; it follows either stinger, so neither triumphant nor sad.

## The stingers

Short, punchy, no loop. Start with sound on the first sample (no silence before it); let the tail ring out naturally and end in silence.

| File | When | Length | Brief |
|---|---|---|---|
| `sting_deploy.ogg` | loading into a match, dungeon or the open world | 2-3 s | a rising whoosh and a hit on the downbeat; the theme's first two notes |
| `sting_round_start.ogg` | "Fight!" in Arena, "Attack!" / "Defend!" in Assault, a race start | about 2 s | a short brass-synth stab and drum fill; leave a gap for the announcer |
| `sting_objective_won.ogg` | your side takes a point, a turret, an Assault objective, a round, or defuses a charge | 2-3 s | the same figure as "lost", in major |
| `sting_objective_lost.ogg` | your side loses one | 2-3 s | the same figure in minor |
| `sting_boss_down.ogg` | a boss dies (your squad's) | 4-6 s | a big hit and a choir swell that fades out |
| `sting_wipe.ogg` | your whole squad dies | 3-4 s | a descending filtered tone and a heartbeat |
| `sting_victory.ogg` | a match, race or raid won | 5-8 s | the theme, triumphant; the winning corporation's motif on top |
| `sting_defeat.ogg` | a match or race lost, or a dungeon abandoned | 5-8 s | the theme, broken |

Observers (spectators not on a side) hear the "won" stinger for objectives and the victory stinger for the match.

## Where to hear it in the game

- **Menu:** the title screen.
- **Concourse:** "Enter the Concourse".
- **PvP, final minute, round start, objective stingers, victory or defeat:** walk to the Queue Board, pick a PvP mode (Arena is the quickest to a result, Conquest for structures, Assault for objectives), then the Deploy Portal.
- **Dungeons and bosses:** queue Dungeon (Vault Chamber or Coolant Works), or "Watch a bot dungeon run" from the Spectate screen to hear a whole dungeon, its bosses and phases without playing.
- **The Chairman:** queue the Raid (Helix Spire) or watch a bot raid; he is the ninth boss.
- **Open world:** the Open World gate on the concourse.
- **Deploy stinger:** any deploy.

## Checklist before you send a track

1. Named exactly as above, OGG, 48 kHz stereo, in `assets/music/` (stems in `assets/music/stems/<track>/`).
2. The bench shows it found, with no red marks: loudness near the aim, peak at or below -1 dBFS, stems the same length.
3. Loop seam clean on the bench; loop points and tempo in the manifest if the track has an intro or a tempo.
4. Heard in the game at its moment, at the default music volume, under combat sound effects.
