// Every 3D model the game can use, with the technical rules and the design brief for each. One list feeds the
// model loader's documentation (ART_BRIEFS.md, written by scripts/art-briefs.mjs), the model test bench
// (models.html) and the tests that keep the manifest complete. Pure data: no Three.js here.
import { CLASSES } from '../../shared/classes.js';
import { MOBS } from '../../shared/archetypes.js';
import { BOSSES } from '../../shared/encounters.js';
import { INSTANCES } from '../../shared/instances.js';
import { VARIANTS, COSMETICS } from '../../shared/unlocks.js';
import { BIOMES } from '../../shared/biomes.js';

// Authored speeds for final characters' locomotion clips, in m/s (actors.js plays them faster or slower to match).
export const LOCO = { walk: 3, run: 6, switchAt: 4.5 };

export const CONTRACTOR_CLIPS = ['idle', 'walk', 'run', 'attack', 'cast', 'hit', 'die', 'mobility'];
export const MOB_CLIPS = ['idle', 'walk', 'run', 'attack', 'hit', 'die'];
export const BOSS_CLIPS = ['idle', 'walk', 'run', 'attack', 'cast', 'hit', 'die'];
export const SOCKETS = ['socket_weapon', 'socket_head', 'socket_chest'];
// Mechanic -> the optional clip a boss plays when it starts (game.js bossClip and the phase, adds, enrage events).
export const MECHANIC_CLIPS = { whirl: 'whirl', slam: 'slam', spill: 'spill', buster: 'buster', mark: 'mark', adds: 'summon', leap: 'leap' };
const MECHANIC_WORDS = {
  whirl: 'Whirl: spins with its weapon out, hitting everything close (2.5 s wind-up).',
  slam: 'Piston Slam: smashes the ground at the nearest player.',
  spill: 'Coolant Spill: throws or vents a pool of coolant under a random player.',
  buster: 'Tank Buster: a huge single blow at its current target (2.5 s wind-up).',
  mark: 'Detonating Mark: brands a player, who must run away from the squad before it blows (5 s).',
  adds: 'Calls adds that shield it until they die.',
};

const CLASS_DESIGN = {
  juggernaut: {
    height: 2.05, shape: 'Squares and slabs: wide, low, stable.',
    design: 'The tank. A walking bulkhead in heavy plate, shoulders as wide as a doorway, a tower shield or shield-gauntlet on one arm. Reads as "stand behind me". Big squared helmet with a slot visor.',
  },
  medic: {
    height: 1.8, shape: 'Circles and capsules: soft and rounded.',
    design: 'The healer. Lighter, rounded armour with medical canisters and a backpack nanite tank that glows. A beam projector on one forearm. Approachable, never frail: still a mercenary.',
  },
  gunner: {
    height: 1.85, shape: 'Long verticals and rectangles: rifle lines, upright stance.',
    design: 'Ranged damage. Tall and straight-backed with a long rifle that reads at any distance, an ammo drum or coil on the back, a targeting monocle in the helmet.',
  },
  breacher: {
    height: 1.85, shape: 'Triangles and wedges: forward lean, sharp, dangerous.',
    design: 'Melee assault. Leaning forward like a sprinter, angular pauldrons, a plasma cutter blade on the arm, a jump pack for the dash. The most aggressive silhouette in the game.',
  },
};

const MOB_DESIGN = {
  strider: { height: 1.4, design: 'A long-legged hard-light hunter on four legs, 2.4 m nose to tail; fast and skittish.' },
  grunt: { height: 1.8, design: 'The basic holodeck soldier: a faceless hard-light trooper with glowing seams. Cheap and many.' },
  enforcer: { height: 2.2, design: 'Corporate security in riot armour with a shock baton and a shield; a mini-tank.' },
  drone: { height: 1.0, design: 'A low patrol drone on four short legs (or hover pads) with a scanning eye.' },
  sentry: { height: 1.9, design: 'A walking gun turret: a cannon body on two short legs. Shoots from 9 m.' },
  intern: { height: 1.75, design: 'Corporate satire: a hard-light office worker in a lanyard and safety vest, called in by bosses as adds. Comic but readable.' },
  hound: { height: 1.1, design: 'A dog-shaped coolant machine with glowing tanks along its back; the Brood Matron and Chief Engineer call them.' },
  proxy: { height: 2.4, design: 'A board member as a towering hologram on a plinth, standing still. Appears during the Chairman fight; it does not move.' },
};

const BOSS_DESIGN = {
  dock_warden: { height: 3.4, design: 'A cargo-dock foreman fused to a loader frame, swinging a huge container hook. Feature: the hook.' },
  quartermaster_ilse: { height: 3.2, design: 'A quartermaster on a stilted supply mech with drawers and racks for arms, shouting for interns. Feature: the requisition racks.' },
  foreman_vex: { height: 3.6, design: 'A construction foreman in a hydraulic exo-frame with pistons for legs; gets angrier and faster in phase 3. Feature: the piston legs.' },
  pump_golem: { height: 3.8, design: 'A walking pump station: a round tank body with pipe arms and a pressure gauge face. Feature: the glowing tank.' },
  brood_matron: { height: 3.0, design: 'A huge quadruped coolant beast with tanks for a back, the mother of the Coolant Hounds. Feature: the brood tanks.' },
  chief_engineer_rusk: { height: 3.5, design: 'An engineer in a heavy hazard suit riding a tracked rig with a wrench-arm and a reactor backpack. Feature: the reactor pack.' },
  lobby_sentinel: { height: 4.2, design: 'The Helix Spire\'s lobby guardian: a marble-and-chrome security statue that walks. Feature: the shield halo.' },
  compliance_officer: { height: 3.6, design: 'Compliance Officer Hale: a tall, thin enforcer of rules with a scythe-like rule-blade and a clipboard drone. Feature: the blade.' },
  recruiter_vane: { height: 3.3, design: 'A smiling recruiter in a sharp suit over a mech chassis, with a megaphone and a cloud of hologram job adverts. Feature: the megaphone.' },
  freight_master: { height: 4.0, design: 'Freight Master Okoro: a crane-armed giant in hi-vis plate; slams with a container, spills coolant later. Feature: the crane arm.' },
  auditor_prime: { height: 3.8, design: 'A floating auditor AI: a ring of ledgers and lenses around a bright eye. Feature: the eye.' },
  liquidator: { height: 3.7, design: 'The company\'s demolition specialist: a wrecking-ball arm and a furnace chest. Feature: the wrecking ball.' },
  synergy_collective: { height: 3.4, design: 'Three middle managers merged into one hologram body with three heads and many arms. Feature: the three heads.' },
  coo_voss: { height: 3.6, design: 'COO Mara Voss: a sleek executive power suit, gold trim, a cane that becomes a lance. Feature: the lance.' },
  chairman: { height: 4.4, design: 'The final boss on three platforms (The Penthouse, the Caldera, Low Orbit): an old magnate in a throne-mech that unfolds into a war machine, gold and black. Feature: the throne that becomes armour. Gold leaf, a long coat, a glowing gilt crown.' },
};

const KIT = [
  { id: 'wall_straight', title: 'Arena wall', size: '4 x 3 x 0.6 m (length x height x thickness)', tris: '500-3k', pivot: 'bottom centre', stretch: true, materials: ['team (tinted with the wall colour)'], usedIn: 'PvP arenas, the concourse and the open world. Stretched to every wall\'s length, height and thickness.', design: 'An Unreal Tournament-style riveted panel with a trim band at the top and bottom. Keep detail even along its length (it stretches): trims and panels that repeat, no single centred feature.' },
  { id: 'pillar', title: 'Pillar', size: '1 x 4 x 1 m (radius 0.5)', tris: '300-2k', pivot: 'bottom centre', stretch: true, materials: ['team (tinted)'], usedIn: 'Cover pillars in the plain PvP arena.', design: 'A chunky tech-gothic column with a glowing ring near the top.' },
  { id: 'dungeon_gate', title: 'Boss gate', size: '6 x 4 x 0.5 m', tris: '1-4k', pivot: 'bottom centre', stretch: true, materials: ['team (tinted with the gate colour)', 'accent (glow)'], usedIn: 'Over each boss arena\'s door in dungeons and the raid.', design: 'A heavy blast door frame with warning chevrons and a lit header.' },
  { id: 'terminal', title: 'Class terminal', size: '1 x 1.4 x 0.6 m', tris: '500-2k', pivot: 'bottom centre', materials: ['accent (screen glow)'], usedIn: 'The Class station on the concourse.', design: 'A kiosk with an angled screen and a hand scanner.' },
  { id: 'arena_ring', title: 'Arena boundary ring', size: '60 m across (radius 30), flat', tris: '500-3k', pivot: 'centre, on the floor', materials: ['team (tinted)', 'accent (glow)'], usedIn: 'The edge of PvP arenas; scaled to the arena radius.', design: 'A low glowing curb in segments.' },
  { id: 'control_point', title: 'Control point', size: '9 m across (radius 4.5), flat', tris: '500-2k', pivot: 'centre, on the floor', materials: ['team (tinted with the owner\'s colour)'], usedIn: 'King of the Hill and capture points; scaled to the point radius.', design: 'A floor platform with segmented rings that will light up as it is captured.' },
  { id: 'flag_base', title: 'Flag base', size: 'about 3 m across', tris: '500-2k', pivot: 'centre, on the floor', materials: ['team (tinted with the team colour)'], usedIn: 'Capture the Flag home bases.', design: 'A pedestal with a holo-emitter for the flag.' },
  { id: 'spawn_pad', title: 'Spawn pad', size: 'about 2.2 m across', tris: '300-1k', pivot: 'centre, on the floor', materials: ['team (tinted)'], usedIn: 'Team spawn points.', design: 'A teleport pad with a ring of lights.' },
  { id: 'portal', title: 'Deploy portal', size: 'about 3.5 m across, standing', tris: '1-3k', pivot: 'centre', materials: ['team (tinted)', 'accent (glow)'], usedIn: 'The Deploy Portal and the Open World gate on the concourse.', design: 'A standing ring gate with a swirling energy face.' },
  { id: 'sign_panel', title: 'Sign panel', size: '3 x 1.6 m', tris: '100-1k', pivot: 'centre', stretch: true, materials: ['a mesh named "screen" (gets the sign\'s picture when the game has one)'], usedIn: 'The Queue Board and the Spectate sign on the concourse.', design: 'A thin screen in a bevelled frame.' },
  { id: 'jumbotron', title: 'Jumbotron', size: '12 x 4 m', tris: '1-3k', pivot: 'centre', stretch: true, materials: ['a mesh named "screen" (shows the live broadcast picture)', 'team (tinted with the frame colour)'], usedIn: 'Above the stands in holodeck rooms and arenas.', design: 'A floating broadcast screen with a chunky frame and lights.' },
  { id: 'robot_arm', title: 'Ceiling robot arm', size: 'upper arm and forearm 20 m each (the game scales it)', tris: '3-8k', pivot: 'the mount, at the top', materials: ['team (metal, tinted)', 'accent (glow)'], nodes: ['turret (turns around Y)', 'shoulder (bends around X)', 'elbow (bends around X)', 'wrist (the gripper)'], usedIn: 'Giant arms that build and strike in the holodeck and the arena.', design: 'An industrial arm hanging from a girder, with hydraulic lines and a three-finger gripper. Each node\'s pivot is at its joint; the arm points along +Z at rest.' },
  { id: 'crowd_figure', title: 'Crowd figure', size: 'about 0.8 m tall, standing on y = 0', tris: 'under 300', pivot: 'bottom centre', materials: ['one material; the game colours each copy'], usedIn: 'Every spectator in the stands (thousands, drawn as copies).', design: 'A very simple seated or standing spectator: a body and head, maybe raised arms. Only the shape matters.' },
];

const VISTAS = new Set(['mountains', 'cave', 'hangar', 'ziggurats', 'pyramids', 'castle', 'city', 'volcano', 'refinery', 'hills', 'spire', 'fortress']);
const PROP_WORDS = {
  towers: 'neon office towers with lit floor bands', skyline: 'tall city blocks seen from the penthouse', trees: 'broad jungle trees', forest: 'pine trees for the open world', spires: 'ice spires',
  dunes: 'sand dunes with a glass shard', columns: 'basalt columns over lava', coral: 'coral stems with glowing tips', masts: 'storm masts with a beacon', planet: 'floating rock chunks',
  machinery: 'reactor machinery blocks with lit bands', boulders: 'snowy boulders', stalagmites: 'stalagmites with crystals', temple_ruins: 'broken stepped temple ruins', obelisks: 'obelisks',
  arches: 'gothic arches', vats: 'chemical vats with glowing coolant', deadtrees: 'dead trees', rock: 'rocks for the open world',
  mountains: 'a mountain range', cave: 'cave walls around the room', hangar: 'hangar towers', ziggurats: 'ziggurats in the haze', pyramids: 'pyramids', castle: 'a castle keep',
  city: 'a city skyline', volcano: 'a volcano', refinery: 'a refinery with stacks', hills: 'dark rolling hills', spire: 'an alien spire beaming into the sky', fortress: 'a ring fortress on a mountain',
};
export const PROP_KINDS = Object.keys(PROP_WORDS);

function biomesUsing(kind) {
  const out = [];
  for (const b of Object.values(BIOMES)) {
    if (b.props === kind) out.push(`${b.name} (scenery)`);
    const v = b.vista === 'moor' ? ['spire', 'hills'] : b.vista === 'mountains' ? ['mountains', 'fortress'] : [b.vista];
    if (v.includes(kind)) out.push(`${b.name} (horizon)`);
  }
  if (kind === 'forest' || kind === 'rock') out.push('Sump Yard (open world)');
  return out;
}

const bossWhere = (id) => Object.values(INSTANCES).filter((i) => i.route.some((r) => r.boss === id)).map((i) => `${i.name} (${i.kind})`).join(', ');

// The full list. key: the loader key (models.js); file: where to put the .glb.
export function modelSlots() {
  const out = [];
  for (const c of Object.values(CLASSES)) {
    const d = CLASS_DESIGN[c.id];
    out.push({
      key: `characters/${c.id}`, file: `assets/characters/${c.id}.glb`, group: 'Contractors', title: c.name, kind: 'character',
      height: d.height, tris: '15-25k', textures: '2048 px: base colour, ORM, normal, emissive',
      clips: CONTRACTOR_CLIPS, sockets: SOCKETS,
      materials: ['team... (team colour panels, about 20-30% of the body)', 'trim... (the armour trim loot recolours)', 'anything else keeps its own colours'],
      design: `${d.design} Shape: ${d.shape} Abilities to pose for: ${Object.values(c.abilities).map((a) => a.name).join(', ')}.`,
      usedIn: 'Players and bots of this class everywhere.', speed: c.speed,
    });
  }
  for (const c of Object.values(CLASSES)) {
    out.push({
      key: `weapons/${c.id}`, file: `assets/models/weapons/${c.id}.glb`, group: 'Weapons', title: `${c.name} weapon`, kind: 'attachment',
      tris: '3-6k', textures: '1024 px', socket: 'socket_weapon (held in the right hand; the grip at the origin, the barrel along +Z)',
      materials: ['finish... (recoloured by the equipped variant: ' + Object.values(VARIANTS).map((v) => v.name).join(', ') + ')', 'accent... (the glowing core)'],
      design: `The ${c.name}'s signature weapon, oversized in the Ratchet & Clank way, with a glowing core and one moving part. ${c.id === 'juggernaut' ? 'A shield-gauntlet and slam hammer.' : c.id === 'medic' ? 'A beam projector on the forearm.' : c.id === 'gunner' ? 'A long pulse rifle.' : 'A plasma cutter blade.'}`,
      usedIn: 'In the hands of every contractor of this class.',
    });
  }
  for (const v of Object.values(VARIANTS)) {
    out.push({
      key: `weapons/{class}_${v.id}`, file: `assets/models/weapons/<class>_${v.id}.glb`, group: 'Weapons', title: `${v.name} (optional unique model)`, kind: 'attachment', optional: true,
      tris: '3-6k', socket: 'socket_weapon',
      design: `Optional. Without it, the class weapon's "finish" material takes the ${v.name} colour (${v.color})${v.rarity ? `, ${v.rarity}` : ''}${v.rarity === 'epic' || v.rarity === 'legendary' ? ' and glows' : ''}. Make one only when the variant should change the shape (for example gunner_sawblade.glb).`,
      usedIn: 'Contractors with this variant equipped.',
    });
  }
  for (const c of Object.values(COSMETICS)) {
    if (c.id === 'trim_none' || c.id === 'crest_none') continue;
    const trim = c.slot === 'trim';
    out.push({
      key: `cosmetics/${c.id}`, file: `assets/models/cosmetics/${c.id}.glb`, group: trim ? 'Armour trims' : 'Helmet crests', title: c.name, kind: 'attachment', optional: trim,
      tris: trim ? 'under 2k' : '300-2k', socket: trim ? 'socket_chest' : 'socket_head (the top of the helmet; the crest sits on y = 0)',
      design: trim
        ? `Usually no model: this trim recolours every character's "trim" material to ${c.color}${c.rarity ? ` (${c.rarity})` : ''}. A model here is an extra shaped piece on the chest.`
        : `A ${c.shape} on the helmet, ${c.color}${c.rarity ? `, ${c.rarity}` : ''}${c.rarity === 'epic' || c.rarity === 'legendary' ? ', glowing' : ''}. Must fit all four classes' helmets.`,
      usedIn: 'Contractors wearing it.',
    });
  }
  for (const m of Object.values(MOBS)) {
    const d = MOB_DESIGN[m.id] || { height: 1.8, design: '' };
    out.push({
      key: `characters/mobs/${m.id}`, file: `assets/characters/mobs/${m.id}.glb`, group: 'Monsters', title: m.name, kind: 'character',
      height: d.height, tris: m.id === 'proxy' ? '5-15k' : '3-10k', textures: '1024 px', clips: m.speed ? MOB_CLIPS : ['idle', 'attack', 'hit', 'die'],
      materials: ['team... (takes the monster colour; hard-light seams glow)'],
      design: `${d.design} ${m.kind === 'quadruped' ? 'Four-legged.' : 'Two-legged.'} Attacks from ${m.attackRange} m${m.speed ? `, moves at ${m.speed} m/s` : ', never moves'}.`,
      usedIn: 'Dungeon trash, boss adds and the open world.', speed: m.speed,
    });
  }
  for (const b of Object.values(BOSSES)) {
    const d = BOSS_DESIGN[b.id] || { height: 3.5, design: '' };
    const mechs = [...new Set((b.mechs || []).map((x) => x.type))];
    const extra = mechs.map((t) => MECHANIC_CLIPS[t]).filter(Boolean);
    // Phase changes in sectioned fights and the final boss's platform changes are a leap to a new spot.
    if (b.sections || b.final) extra.push('leap');
    if (b.final) extra.push('slam'); // the Floor Crack
    if (b.phaseAt) extra.push('phase');
    if (b.enrage) extra.push('enrage');
    out.push({
      key: `characters/bosses/${b.id}`, file: `assets/characters/bosses/${b.id}.glb`, group: 'Bosses', title: b.name, kind: 'character',
      height: d.height, tris: '30-50k', textures: '2048 px', clips: BOSS_CLIPS, optionalClips: [...new Set(extra)],
      materials: ['team... (the boss colour)', 'accent... (its glowing feature)'],
      design: `${d.design} Fights in ${bossWhere(b.id)}. Mechanics: ${mechs.map((t) => MECHANIC_WORDS[t] || t).join(' ')}${b.phaseAt ? ` Changes phase at ${b.phaseAt.map((f) => `${Math.round(f * 100)}%`).join(' and ')} health.` : ''}`,
      usedIn: bossWhere(b.id),
    });
  }
  for (const [id, d] of Object.entries({ lancer: 'A small drone-soldier with a lance, in team colour; 3 per wave.', spotter: 'A smaller drone with a long-range eye-gun; 1 per wave, stays behind the lancers.' })) {
    out.push({
      key: `characters/minions/${id}`, file: `assets/characters/minions/${id}.glb`, group: 'Conquest lanes', title: `${id[0].toUpperCase()}${id.slice(1)} minion`, kind: 'character',
      height: id === 'lancer' ? 1.25 : 1.1, tris: '3-5k (up to 48 on screen)', textures: '512 px', clips: MOB_CLIPS,
      materials: ['team... (team colour)'], design: `${d} Plainly less important than a contractor.`, usedIn: 'Conquest lane waves.',
    });
  }
  out.push({
    key: 'lanes/turret', file: 'assets/models/lanes/turret.glb', group: 'Conquest lanes', title: 'Lane turret', kind: 'static',
    height: 5, tris: '5-10k', textures: '1024 px', nodes: ['head (turns to aim; its pivot on the turning axis, aiming along +Z)', 'intact and destroyed (optional: the game shows "destroyed" when it falls)'],
    materials: ['team... (team colour)', 'accent... (glows; turns shield-blue while it cannot be damaged)'],
    design: 'A team-coloured monument with a turning gun head at about 4 m. Must read as "do not stand here" from across the lane.', usedIn: 'Conquest: three per team per lane line.',
  });
  out.push({
    key: 'lanes/core', file: 'assets/models/lanes/core.glb', group: 'Conquest lanes', title: 'Team core (also the Assault power core)', kind: 'static',
    height: 5.5, tris: '5-10k', textures: '1024 px', nodes: ['head (the crystal; turns slowly)', 'intact and destroyed (optional)'],
    materials: ['team... (team colour)', 'accent... (glows shield-blue while shielded)'],
    design: 'The heart of a team\'s base: a reactor pedestal with a floating crystal at about 4.4 m. Its shield is a bright shell while its turrets stand.', usedIn: 'Conquest cores and the Assault power core.',
  });
  out.push({
    key: 'characters/npcs/vendor', file: 'assets/characters/npcs/vendor.glb', group: 'Concourse', title: 'Requisitions vendor', kind: 'static',
    height: 1.9, tris: '5-15k', textures: '1024 px', materials: ['any'], design: 'The quartermaster behind the Requisitions counter: a cheerful corporate android in a branded apron. Static pose for now.', usedIn: 'The concourse.',
  });
  out.push({
    key: 'characters/npcs/training_dummy', file: 'assets/characters/npcs/training_dummy.glb', group: 'Concourse', title: 'Training dummy', kind: 'character',
    height: 1.8, tris: '1-4k', textures: '512 px', clips: ['idle', 'hit', 'die'], materials: ['team...'], design: 'A target dummy on a spring base, covered in hazard stripes.', usedIn: 'Training targets.',
  });
  for (const k of KIT) {
    out.push({ key: `kit/${k.id}`, file: `assets/models/kit/${k.id}.glb`, group: 'Kit pieces', title: k.title, kind: 'kit', size: k.size, tris: k.tris, pivot: k.pivot, stretch: !!k.stretch, materials: k.materials, nodes: k.nodes, design: k.design, usedIn: k.usedIn });
  }
  for (const kind of PROP_KINDS) {
    const vista = VISTAS.has(kind);
    out.push({
      key: `kit/biome_prop/${kind}`, file: `assets/models/kit/biome_prop/${kind}.glb`, group: vista ? 'Horizon landmarks' : 'Biome scenery', title: kind.replace(/_/g, ' '), kind: 'kit',
      size: vista ? 'size 1 is 40-60 m tall (the game scales it 0.8-1.6x)' : 'size 1 is 3-10 m tall (the game scales it 0.9-1.8x)', tris: vista ? 'under 10k' : '500-5k', pivot: 'bottom centre',
      materials: ['prop... (the biome\'s prop colour)', 'prop2... (its second colour)', 'accent... (its glow)'],
      design: `${PROP_WORDS[kind][0].toUpperCase()}${PROP_WORDS[kind].slice(1)}. ${vista ? 'A big, simple silhouette against the sky, seen from far away.' : 'Hero scenery placed around rooms; must not look like cover (it is not solid).'}`,
      usedIn: biomesUsing(kind).join(', ') || 'Not placed yet.',
    });
  }
  return out;
}
