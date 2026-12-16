# Ideas (outside v0.1 scope)

- Real art, animation and audio; every slot is already listed in assets/manifest.json.
- Smarter bots: class-aware positioning, focus fire, skill-based difficulty.
- Navmesh with dynamic obstacles if maps grow beyond axis-aligned walls (the v0.1 grid A* covers the current maps).
- Several squads racing inside one shared raid instance, as a spectator showcase.
- Persistent progression beyond local storage (needs accounts, which v0.1 excludes).
- Replay viewer built on the recorded event logs.

## Future simulations (user mood boards, 2026-12-15)
Saved for later; not built yet. Each would be a new biome in `src/shared/biomes.js` with a vista, an overhead and painted surfaces, like Chem Works or Blight Moor.
- **Sky Stack:** a vertical city seen from high up. Bridges between tower tops, glass lift shafts, a monorail pod running along a bridge, warm sunset light, billboards. Rooms could be bridges with long drops on both sides.
- **Bulkhead Bay:** clean white sci-fi rooms with orange bands, big numbered blast doors, lit door frames, polished reflective floors, lens flares. Close to Reactor Deck, but a room you are inside, not a hangar outside.
- **Drum Towers:** huge cylindrical towers with red bands and glass-roofed tops, standing over forest and mist, with walkways around the rims. An arena could be the top of one drum.
- **Sea Fortress:** a fortress on a stormy coast. Turquoise pools, ring-shaped pads and causeways over the water, waves breaking, a dark tower against the mountains. Bridges between pads would suit the Chairman's platform fight.
- **Junk Spire:** a ramshackle tower of stacked containers and cabins, with cranes, cables and scaffolds, against a pale sky. Could be a vista centrepiece, or a vertical arena built on its decks.
- **Loot (later):** a loot pedestal or crate you walk up to and open where the boss fell, instead of the reward arriving straight away; a preview of a cosmetic on your character in the collection; server-side profiles with accounts so progress follows you between browsers (v0.1 trusts the local profile); seasonal cosmetics; a weekly first-clear bonus per boss.
- **Scrip sinks (later):** once gear and the crate's pieces are owned, scrip has nothing left to buy. Options: recolour kits for owned cosmetics, a rotating vendor stock, buying a specific missing piece at a high price.
- **Lanes (later):** in-match levels and shop items (vertical power inside a match, so they need a design that keeps progression horizontal outside it), jungle camps with a buff, a second turret tier per lane, minion models instead of scaled contractors, lane fog of war.
- **Assault (later):** more maps with their own objective chains (escort a payload, carry a data core, hack two consoles at once), destructible gates that open new routes, defender-built barricades, a per-objective time bonus.
- **Breacher respawn deaths:** the fastest melee class reaches the fight ahead of its wave; bots could wait for the wave, or the Breacher's dash could have a short lockout after respawn.
- **Assets (later):** texture sets for walls and floors in place of the canvas-painted surfaces; an animated vendor (idle clip); a true-peak meter on the music bench (it measures sample peak); KTX2 and Draco support in the model loader; a hot reload of model files in the game itself.
