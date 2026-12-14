// Team ids and the enemy rule shared by every mode.
export const TEAM_NAMES = { 0: 'Helix Dynamics', 1: 'Vantage Ordnance', 2: 'Contract Party' };
export const TEAM_MOB = -1;
export const TEAM_BOSS = -2;
export const TEAM_DUMMY = -3;

// Two different entities on different teams are enemies. Mobs share one team, so they never attack each other.
export function isEnemy(a, b) {
  return !!a && !!b && a.id !== b.id && a.team !== b.team;
}
