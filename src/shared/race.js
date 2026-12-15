// Dungeon Race: two squads in one instance, each in its own wing with its own copy of the dungeon. After a
// countdown both squads start together; the first squad to clear the whole dungeon wins and the match ends.
// Each squad's run is an ordinary InstanceRun scoped to that squad's team and wing.
import { InstanceRun } from './instance.js';
import { round2 } from './geometry.js';

export const RACE_COUNTDOWN = 5;

export class DungeonRace {
  // squads: [{ team, teamName, stages }] (stages: that squad's wing from the race map)
  constructor({ instance, squads, leaderboard = null, countdown = RACE_COUNTDOWN, combatRespawn = 15 } = {}) {
    this.instance = instance;
    this.squadDefs = squads;
    this.leaderboard = leaderboard;
    this.countdownTotal = countdown;
    this.countdown = countdown;
    this.combatRespawn = combatRespawn;
    this.counting = false;
    this.started = false;
    this.winner = null; // { team, teamName, clearTime }
    this.raids = [];
  }

  onAttach(w) {
    this.w = w;
    w.matchState = 'waiting';
    for (const s of this.squadDefs) {
      const run = new InstanceRun({ instance: this.instance, stages: s.stages, team: s.team, teamName: s.teamName, leaderboard: this.leaderboard, ownsMatch: false, combatRespawn: this.combatRespawn });
      run.onClear = (r) => this.onSquadClear(w, r);
      w.teamNames[s.team] = s.teamName;
      this.raids.push(run);
    }
    for (const r of this.raids) w.addController(r);
  }

  raidFor(team) { return this.raids.find((r) => r.team === team) || null; }

  // Begins the countdown. The room calls this once the first contractor is in (or at once for a bot race).
  arm() {
    if (this.counting || this.started) return;
    this.counting = true;
    this.countdown = this.countdownTotal;
    this.w.log.add('race_countdown', this.w.time, { seconds: this.countdownTotal });
  }

  step(w, dt) {
    if (!this.counting) return;
    this.countdown -= dt;
    if (this.countdown > 0) return;
    this.counting = false;
    this.started = true;
    w.matchState = 'live';
    for (const r of this.raids) r.start(w);
    w.log.add('race_start', w.time, { squads: this.raids.map((r) => r.teamName) });
  }

  onSquadClear(w, run) {
    if (this.winner) return;
    this.winner = { team: run.team, teamName: run.teamName, clearTime: run.clearTime };
    w.winner = run.team;
    const others = this.raids.filter((r) => r !== run).map((r) => ({ team: r.teamName, bossesDown: r.bossTimes.length }));
    w.log.add('race_won', w.time, { squad: run.team, team: run.teamName, clearTime: round2(run.clearTime), others });
    w.matchState = 'ended';
  }

  describe() {
    return {
      kind: 'race',
      instance: this.instance.id, instanceName: this.instance.name,
      state: this.winner ? 'won' : this.started ? 'running' : this.counting ? 'countdown' : 'waiting',
      countdown: this.counting ? round2(Math.max(0, this.countdown)) : 0,
      squads: this.raids.map((r) => ({ squad: r.team, team: r.teamName })),
      winner: this.winner ? this.winner.teamName : null,
      winnerSquad: this.winner ? this.winner.team : null,
      clearTime: this.winner ? round2(this.winner.clearTime) : null,
    };
  }
}
