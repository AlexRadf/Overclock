// Biomes. Dungeons and raids run on a tournament holodeck: each hallway and the arena after it is one
// simulation, so a single instance can cross a neon city, a glacier and a lava caldera and still make sense.
// The open world is real ground with a classic look (meadow, trees, daylight), not a simulation.
// Colours live in theme.css as --oc-biome-<id>-<part>; this file holds names, flavour and how each one is dressed.
//   props:     what stands beyond the walls (holo) or around the edge of the map (world)
//   vista:     the huge landscape far out on the horizon that rises into view while you are in the room
//   overhead:  what hangs over the room (cave rock, bulkhead ribs, temple beams), or none
//   particles: what drifts in the air: snow, embers, rain, spores, bubbles, sand, stars, motes or none
export const BIOMES = {
  staging: { id: 'staging', name: 'Staging Deck', holo: true, props: 'none', particles: 'motes', blurb: 'The bare holodeck between simulations.' },
  neon_city: { id: 'neon_city', name: 'Neon Alley', holo: true, props: 'towers', particles: 'rain', blurb: 'Rain-slick streets under corporate towers.' },
  jungle: { id: 'jungle', name: 'Overgrowth', holo: true, props: 'trees', particles: 'spores', blurb: 'A drowned rainforest, thick with spores.' },
  glacier: { id: 'glacier', name: 'Frozen Reach', holo: true, props: 'spires', particles: 'snow', blurb: 'Ice shelves in a whiteout.' },
  dunes: { id: 'dunes', name: 'Glass Dunes', holo: true, props: 'dunes', particles: 'sand', blurb: 'Desert glass under a hard sun.' },
  magma: { id: 'magma', name: 'Caldera', holo: true, props: 'columns', particles: 'embers', blurb: 'Basalt over a live lava lake.' },
  reef: { id: 'reef', name: 'Sunken Reef', holo: true, props: 'coral', particles: 'bubbles', blurb: 'A coral shelf on the sea floor.' },
  storm: { id: 'storm', name: 'Storm Deck', holo: true, props: 'masts', particles: 'rain', blurb: 'An open deck in a lightning storm.' },
  orbital: { id: 'orbital', name: 'Low Orbit', holo: true, props: 'planet', particles: 'stars', blurb: 'A platform above the planet.' },
  boardroom: { id: 'boardroom', name: 'The Penthouse', holo: true, props: 'skyline', particles: 'motes', blurb: 'The Chairman\'s boardroom, high over the city.' },
  facility: { id: 'facility', name: 'Reactor Deck', holo: true, props: 'machinery', vista: 'hangar', overhead: 'ribs', particles: 'motes', blurb: 'White bulkhead halls and pipework around a reactor core.' },
  peaks: { id: 'peaks', name: 'Highland Peaks', holo: true, props: 'boulders', vista: 'mountains', overhead: 'none', particles: 'snow', blurb: 'A stone shelf high in a mountain range.' },
  cavern: { id: 'cavern', name: 'Deep Cavern', holo: true, props: 'stalagmites', vista: 'cave', overhead: 'stalactites', particles: 'motes', blurb: 'A crystal-lit cave far under the mountain.' },
  temple: { id: 'temple', name: 'Sun Temple', holo: true, props: 'temple_ruins', vista: 'ziggurats', overhead: 'none', particles: 'spores', blurb: 'Stepped stone temples in the jungle haze.' },
  tombs: { id: 'tombs', name: 'Valley of Kings', holo: true, props: 'obelisks', vista: 'pyramids', overhead: 'none', particles: 'sand', blurb: 'Obelisks and pyramids along a river of sand.' },
  citadel: { id: 'citadel', name: 'Frost Citadel', holo: true, props: 'arches', vista: 'castle', overhead: 'none', particles: 'snow', blurb: 'A gothic fortress in the snow, its windows burning red.' },
  toxic: { id: 'toxic', name: 'Chem Works', holo: true, props: 'vats', vista: 'refinery', overhead: 'pipes', particles: 'bubbles', blurb: 'Catwalks over vats of glowing green coolant.' },
  moor: { id: 'moor', name: 'Blight Moor', holo: true, props: 'deadtrees', vista: 'moor', overhead: 'none', particles: 'motes', blurb: 'Dead hills under storm cloud, an alien spire beaming red into the sky.' },
  meadow: { id: 'meadow', name: 'Sump Yard Meadows', holo: false, props: 'forest', particles: 'motes', blurb: 'Grassland around the old coolant towers.' },
};

// What a built room is made of: the floor pattern and the wall pattern (painted in the biome's colours).
const SURFACE = {
  neon_city: ['tile', 'plate'], jungle: ['moss', 'stone'], glacier: ['ice', 'ice'], dunes: ['sand', 'stone'], magma: ['basalt', 'rock'],
  reef: ['sand', 'rock'], storm: ['plate', 'plate'], orbital: ['plate', 'plate'], boardroom: ['tile', 'plate'], facility: ['plate', 'plate'],
  peaks: ['flag', 'rock'], toxic: ['plate', 'plate'], moor: ['moss', 'rock'], cavern: ['rock', 'rock'], temple: ['flag', 'stone'], tombs: ['sand', 'stone'], citadel: ['flag', 'stone'],
};
for (const b of Object.values(BIOMES)) { const sf = SURFACE[b.id]; b.floor = sf ? sf[0] : 'none'; b.wall = sf ? sf[1] : 'none'; }

// Older simulations without their own vista get one that fits.
const VISTA = { neon_city: 'city', jungle: 'mountains', glacier: 'mountains', dunes: 'pyramids', magma: 'volcano', reef: 'cave', storm: 'none', orbital: 'none', boardroom: 'city', staging: 'none', meadow: 'none' };
for (const b of Object.values(BIOMES)) { b.vista = b.vista || VISTA[b.id] || 'none'; b.overhead = b.overhead || 'none'; }

// The colour parts every biome defines in theme.css.
export const BIOME_PARTS = ['sky', 'fog', 'floor', 'accent', 'prop', 'prop2', 'light', 'particle'];

export const biomeName = (id) => (BIOMES[id] ? BIOMES[id].name : null);
