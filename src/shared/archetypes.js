// Monster archetypes: open-world monsters, instance trash and boss adds. Placeholder stats for v0.1.
// kind is the rig the client draws (humanoid or quadruped). Instance trash and adds never respawn: the
// instance spawns them with respawn 0, whatever the archetype says.
export const MOBS = {
  strider: { id: 'strider', name: 'Strider', kind: 'quadruped', hp: 320, speed: 4.2, damage: 45, attackRange: 2.0, attackInterval: 1.4, aggro: 12, leash: 25, respawn: 20, radius: 0.9 },
  grunt: { id: 'grunt', name: 'Grunt', kind: 'humanoid', hp: 240, speed: 3.4, damage: 30, attackRange: 1.8, attackInterval: 1.2, aggro: 10, leash: 22, respawn: 20, radius: 0.5 },
  // Instance trash.
  enforcer: { id: 'enforcer', name: 'Security Enforcer', kind: 'humanoid', hp: 900, speed: 3.2, damage: 55, attackRange: 2.0, attackInterval: 1.5, aggro: 11, leash: 40, respawn: 20, radius: 0.7 },
  drone: { id: 'drone', name: 'Patrol Drone', kind: 'quadruped', hp: 280, speed: 5.0, damage: 24, attackRange: 2.2, attackInterval: 0.9, aggro: 12, leash: 40, respawn: 20, radius: 0.6 },
  sentry: { id: 'sentry', name: 'Turret Sentry', kind: 'humanoid', hp: 600, speed: 2.2, damage: 40, attackRange: 9, attackInterval: 1.6, aggro: 14, leash: 40, respawn: 20, radius: 0.6 },
  // Boss adds.
  intern: { id: 'intern', name: 'Expendable Intern', kind: 'humanoid', hp: 420, speed: 4.0, damage: 30, attackRange: 1.8, attackInterval: 1.2, aggro: 60, leash: 80, respawn: 20, radius: 0.5 },
  hound: { id: 'hound', name: 'Coolant Hound', kind: 'quadruped', hp: 520, speed: 5.2, damage: 38, attackRange: 2.0, attackInterval: 1.1, aggro: 60, leash: 80, respawn: 20, radius: 0.8 },
  proxy: { id: 'proxy', name: 'Board Proxy', kind: 'humanoid', hp: 30000, speed: 0, damage: 70, attackRange: 3.5, attackInterval: 1.6, aggro: 30, leash: 80, respawn: 20, radius: 1.0 },
};
