// Biomes. Dungeons and raids run on a tournament holodeck: each hallway and the arena after it is one
// simulation, so a single instance can cross a neon city, a glacier and a lava caldera and still make sense.
// The open world is real ground with a classic look (meadow, trees, daylight), not a simulation.
// Colours live in theme.css as --oc-biome-<id>-<part>; this file holds names, flavour and how each one is dressed.
//   props:     what stands beyond the walls (holo) or around the edge of the map (world)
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
  meadow: { id: 'meadow', name: 'Sump Yard Meadows', holo: false, props: 'forest', particles: 'motes', blurb: 'Grassland around the old coolant towers.' },
};

// The colour parts every biome defines in theme.css.
export const BIOME_PARTS = ['sky', 'fog', 'floor', 'accent', 'prop', 'prop2', 'light', 'particle'];

export const biomeName = (id) => (BIOMES[id] ? BIOMES[id].name : null);
