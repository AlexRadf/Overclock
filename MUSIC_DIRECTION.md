# Music direction

The brief for Overclock's score, for whoever composes it (or picks licensed tracks). v0.1 ships no music; every cue below has a `music.*` or `sting.*` slot in `assets/manifest.json`, waiting for a file.

**In one line:** cold, pulsing corporate-espionage electronica that tightens into driving industrial combat music when a fight starts. It sounds like a megacorp's machine humming in the background until someone breaks it.

## References (user, 2026-12-16)

These set the mood, the instruments and how the music behaves. They are not material to copy. No melodies, motifs, chord progressions that read as quotes, or samples from them. The score must be original. Credits are as best known; check them before quoting in anything public.

| Reference | What to take | What to leave |
|---|---|---|
| **Michael McCann: Splinter Cell: Double Agent, multiplayer score** | The two-team cat-and-mouse tension. A low pulse under sparse synth figures, processed percussion that creeps in as the danger rises, and the sense that something is watching you. This is the core sound for PvP. | Long stretches of near silence: our matches are always on. |
| **McCann's later Deus Ex scores (Human Revolution, and Mankind Divided, which he co-scored)** | Analogue synth pads and arpeggios with sparse piano, strings and wordless choir. The black-and-gold corporate melancholy fits Overclock's megacorp world: the concourse, menus and results screens. | The "Renaissance" period colour; we are tournament-bright, not tragic. |
| **Deus Ex (2000): Alexander Brandon, Michiel van den Bos and others** | Tracker-era energy: breakbeats, catchy synth leads and a strong theme per location. Also the way each area's music has an ambient version and a combat version and switches between them as the situation changes. This is the model for our adaptive system. | The lo-fi tracker timbres as such. Modern production, same attitude. |
| **Anarchy Online (2001, Funcom), score by Bjørn Arve Lagim** | Wide, atmospheric sci-fi ambience and long evolving pads under a big sky. The music shifts with the area you are in and with combat, so the world feels alive between fights. This is the model for the open world and the holodeck biomes. | MMO-length loops that never resolve. Our loops are 1-3 minutes. |

Together they give one sound: **Deus Ex's adaptive structure and catchiness, Double Agent's tension for PvP, Human Revolution's corporate melancholy for menus, and Anarchy Online's atmosphere for exploring.**

## Sound palette

- **Synths:** warm analogue-style pads and basses (detuned saws, slow filter sweeps), glassy arpeggios at 1/16 notes, a gritty mono lead for the themes, bit-crushed textures and radio-transmission noise as corporate "comms".
- **Rhythm:** processed breakbeats and industrial percussion (metal hits, pistons, gated snares). A sub-heavy kick in combat layers only; the ambient layers stay beatless or carry only a ticking hi-hat or pulse.
- **Acoustic colour, used sparingly:** solo piano, low string ostinatos, wordless choir pads for bosses and the Chairman.
- **Diegetic flavour:** the tournament is broadcast, so arena music may carry stadium touches: crowd swells baked into stingers, an announcer-ready gap in the intro, a PA-style reverb on the hub theme.
- **Tempo:** ambient layers 80-100 BPM (or half-time feel), combat 120-140 BPM. Keep all stems of one cue at one tempo and length so layers can swap on the bar.
- **Keys:** minor and modal (Dorian, Phrygian) for tension; the victory stinger can lift to the relative major.
- **Themes:** write three short motifs (4-8 notes) and reuse them across cues:
  - **Overclock theme:** the game. Menu, hub, victory.
  - **Helix Dynamics and Vantage Ordnance:** one motif per corporation. Played on the winning side's stinger, and hinted at in each team's half of a PvP map.
  - **The Chairman:** the raid's final boss. First heard faintly in the raid's earlier bosses.

## Adaptive music

Like Deus Ex's ambient and combat switching, with layers in the style of modern games:

- **Vertical layers (stems):** each looping cue is delivered as aligned stems: `ambient`, `tension`, `combat`, and for bosses `climax`. The game fades stems in and out by intensity. Intensity is worked out from what the game already knows: an enemy within 22 m (tension), damage dealt or taken in the last 6 seconds or a boss fight (combat), the final minute, a planted charge, an exposed core or an enraged boss (climax).
- **Horizontal changes** (a new section or a different cue) wait for the next bar line, so changes land on the beat. Stingers play over the bed and duck it by 6 dB for their length.
- **Quiet is allowed:** intensity falls one level every 4 seconds once the trigger is gone, so a quiet stretch drops back to the ambient layer.

The player in `src/client/music.js` drives these cues from the simulation's event log. MUSIC_BRIEFS.md is the exact, per-file account of what it does; this table is the overview.

| Moment | Event(s) | Music |
|---|---|---|
| Arena round prep and fight | `round_prep`, `round_fight`, `round_end` | fight: `sting.round_start`; match point: the final-minute track; round end: `sting.objective_won` or `sting.objective_lost` |
| Assault attack or defend | `assault_round`, `charge_planted`, `charge_defused`, `objective_done` | `sting.round_start`; a planted charge raises intensity to the maximum until it blows or is defused; objective stings |
| Conquest lanes | `wave`, `structure_down`, `core_exposed` | ambient while laning, combat in skirmishes; `sting.objective_won` or `sting.objective_lost` on a structure; an exposed core adds the climax layer for both sides |
| KOTH, CTF, TDM | `capture`, `flag_pickup`, `flag_drop`, `kill` | enemies near: tension; fighting: combat; the last 60 seconds or a close score: `music.pvp.final_minute` |
| Boss fights | `boss_engage`, `phase`, `adds`, `enrage`, `boss_down`, `wipe` | the boss cue; each `phase` moves to the next section; `enrage` brings in the climax layer; boss down: `sting.boss_down`; wipe: `sting.wipe` |
| Clears and match ends | `instance_clear`, `race_won`, `match_end` | `sting.victory` or `sting.defeat`, then `music.results` |

## Cue list

Lengths are for the loop body; every loop must loop seamlessly (see Delivery). The slot `music.pvp` is the file `assets/music/pvp.ogg`, and so on; MUSIC_BRIEFS.md has each file name and full brief.

| Slot | Where | Brief | Length |
|---|---|---|---|
| `music.menu` | Title and menus | The Overclock theme, Human Revolution colour: pads, sparse piano, a slow arpeggio. Confident, a little cold. | 2-3 min loop |
| `music.hub` | Concourse 7 | The theme, relaxed. A busy corporate lobby with a PA reverb, a soft pulse and no drums. Must not tire after 20 minutes of browsing vendors. | 3 min loop, no stems |
| `music.pvp` | All PvP maps | The core Double Agent sound. A low pulse plus creeping percussion, building to a driving industrial combat layer. One cue shared by every mode. | 2 min loop, stems: ambient, tension, combat, climax |
| `music.pvp.final_minute` | Last minute or a close score | Faster version of `music.pvp`'s combat layer with a rising bass line. | 60 s loop |
| `music.dungeon.tech` | Holodeck: staging, facility, neon city, orbital, boardroom | Clean synths and arpeggios; Deus Ex-style catchy lead in combat. | 2 min loop, stems: ambient, tension, combat |
| `music.dungeon.wild` | Holodeck: jungle, temple, tombs, peaks, glacier, dunes, reef | Anarchy Online-style wide pads, with organic percussion (frame drums, wood) in combat. | 2 min loop, stems: ambient, tension, combat |
| `music.dungeon.dark` | Holodeck: cavern, magma, citadel, toxic, moor, storm | Low drones, metallic scrapes, choir hints; heavy industrial drums in combat. | 2 min loop, stems: ambient, tension, combat |
| `music.boss` | Dungeon and raid bosses | Driving, 130-140 BPM; three sections for phases 1-3 that share a key and tempo. | 3 sections of 45-60 s, plus a climax stem |
| `music.raid.chairman` | The Chairman (raid final boss) | The Chairman's motif in full: choir, strings and synths; one section per platform (Penthouse, Caldera, Low Orbit). | 3 sections of 60-90 s, plus a climax stem |
| `music.world` | Sump Yard (open world) | Anarchy Online atmosphere under a daytime sky: long pads and distant melodies, with light percussion when monsters aggro. | 3-4 min loop, stems: ambient, tension, combat |
| `music.results` | Results screen | The theme, resolved. Victory and defeat share it; the stinger before it sets the mood. | 60 s loop |
| `sting.deploy` | Pressing Deploy, loading in | Rising whoosh and a hit on the downbeat. | 2-3 s |
| `sting.round_start` | "Fight!", "Attack!", "Defend!" | Short brass-synth stab plus drum fill; leaves a gap for the announcer. | 2 s |
| `sting.objective_won` / `sting.objective_lost` | Captures, structures, Assault objectives, rounds | Major and minor versions of the same figure. | 2-3 s each |
| `sting.boss_down` | A boss falls | Big hit and choir swell, then fades into the hallway ambience. | 4-6 s |
| `sting.wipe` | Squad wipe | Descending filtered tone, a heartbeat. | 3-4 s |
| `sting.victory` / `sting.defeat` | Match, race, clear | The Overclock theme, triumphant or broken; the winning corporation's motif on top for PvP. | 5-8 s each |

## Delivery

- **Format:** OGG Vorbis, 48 kHz, stereo, about 160-192 kbps. Masters are kept as 24-bit WAV outside the repo.
- **Loops:** sample-accurate. Give the loop start and end in seconds in the manifest slot (`loopStart`, `loopEnd`); intros and outros are allowed before and after them. Stems of one cue: identical length, tempo and loop points, saved as `assets/music/stems/<track>/<stem>.ogg`.
- **Loudness:** about -18 LUFS integrated for beds and -14 LUFS for stingers, peaks at or below -1 dBTP. Leave space in the upper mids (2-4 kHz) for hit sounds and callouts, and keep the low end mono.
- **Rights:** original work, or licensed for use in a game including streaming and broadcast (the game is built to be watched).

## Swapping in a cue

Save the file in `assets/music/` under its file name (MUSIC_BRIEFS.md lists them all); the game plays it as soon as it is there. Check it on the music test bench (`npm run dev`, then http://localhost:5173/music.html), add `loopStart`, `loopEnd` and `bpm` to its manifest slot, and set `status` to `"final"`.
