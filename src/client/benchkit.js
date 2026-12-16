// The kit pieces' code builders by id, for the model test bench (placeholders and the game's kit wrapper).
export { build as wall_straight } from '../art/kit/wall_straight.js';
export { build as pillar } from '../art/kit/pillar.js';
export { build as dungeon_gate } from '../art/kit/dungeon_gate.js';
export { build as terminal } from '../art/kit/terminal.js';
export { build as arena_ring } from '../art/kit/arena_ring.js';
export { build as control_point } from '../art/kit/control_point.js';
export { build as flag_base } from '../art/kit/flag_base.js';
export { build as spawn_pad } from '../art/kit/spawn_pad.js';
export { build as portal } from '../art/kit/portal.js';
export { build as sign_panel } from '../art/kit/sign_panel.js';
export { build as jumbotron } from '../art/kit/jumbotron.js';
export { build as robot_arm } from '../art/kit/robot_arm.js';
export { build as biome_prop } from '../art/kit/biome_prop.js';
import { build as stand } from '../art/kit/crowd_stand.js';
// The crowd figure's placeholder: a short stand with one row of the capsule crowd.
export const crowd_figure = (THREE, opts = {}) => stand(THREE, { ...opts, length: 3, tiers: 1 });
