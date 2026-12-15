// Team ids and the enemy rule shared by every mode.
// Teams 0 and 1 are the PvP corporations. Teams 2 and up are PvE squads: in a dungeon race two squads
// share one instance, and squads are never enemies of each other.
export const TEAM_NAMES = { 0: 'Helix Dynamics', 1: 'Vantage Ordnance', 2: 'Contract Party', 3: 'Rival Crew' };
export const SQUAD_TEAMS = [2, 3];
export const TEAM_MOB = -1;
export const TEAM_BOSS = -2;
export const TEAM_DUMMY = -3;

export const isSquadTeam = (t) => t >= 2;

// Two different entities on different teams are enemies, except two PvE squads. Mobs share one team,
// so they never attack each other.
export function isEnemy(a, b) {
  if (!a || !b || a.id === b.id || a.team === b.team) return false;
  return !(isSquadTeam(a.team) && isSquadTeam(b.team));
}
