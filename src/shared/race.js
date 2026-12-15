// Dungeon Race: two squads in one instance, each in its own wing of the vault with its own copy of the
// boss chain. After a countdown both squads start together; the first squad to clear every boss wins
// and the match ends. Each squad's run is an ordinary RaidController scoped to that squad's team.
import { RaidController, RAID_BOSSES, RAID_RULES } from './raid.js';
import { round2 } from './geometry.js';

export const RACE_COUNTDOWN = 5;

export class DungeonRace {
  constructor({ squads, leaderboard = null, bosses = RAID_BOSSES, rules = RAID_RULES, countdown = RACE_COUNTDOWN } = {}) {
    this.squadDefs = squads; // [{ team, teamName, bossAt }]
    this.leaderboard = leaderboard;
    this.bosses = bosses;
    this.rules = rules;
    this.countdownTotal = countdown;
    this.countdown = countdown;
    this.counting = false;
    this.started = false;
    this.winner = null; // { team, teamName, clearTime }
    this.raids = [];
  }

  onAttach(w) {
    this.w = w;
    w.matchState = 'waiting';
    for (const s of this.squadDefs) {
      const raid = new RaidController({ bosses: this.bosses, rules: this.rules, team: s.team, teamName: s.teamName, bossAt: s.bossAt, leaderboard: this.leaderboard, ownsMatch: false });
      raid.onClear = (r) => this.onSquadClear(w, r);
      w.teamNames[s.team] = s.teamName;
      this.raids.push(raid);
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

  onSquadClear(w, raid) {
    if (this.winner) return;
    this.winner = { team: raid.team, teamName: raid.teamName, clearTime: raid.clearTime };
    w.winner = raid.team;
    const others = this.raids.filter((r) => r !== raid).map((r) => ({ team: r.teamName, bossesDown: r.bossIndex }));
    w.log.add('race_won', w.time, { squad: raid.team, team: raid.teamName, clearTime: round2(raid.clearTime), others });
    w.matchState = 'ended';
  }

  // Bots of every squad stay out of the fight until the start, then their own raid steers them.
  objectiveFor() { return null; }

  describe() {
    return {
      kind: 'race',
      state: this.winner ? 'won' : this.started ? 'running' : this.counting ? 'countdown' : 'waiting',
      countdown: this.counting ? round2(Math.max(0, this.countdown)) : 0,
      squads: this.raids.map((r) => ({ squad: r.team, team: r.teamName })),
      winner: this.winner ? this.winner.teamName : null,
      winnerSquad: this.winner ? this.winner.team : null,
      clearTime: this.winner ? round2(this.winner.clearTime) : null,
    };
  }
}
