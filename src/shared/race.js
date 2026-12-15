// Raid race mode. Squads that queue for the raid while a race round is open race each other in their
// own instances; the first squad to clear every boss wins the round. Once a round has a winner it is
// closed, and the next squad to queue opens a new round. Clear times still go to the leaderboard.
export class RaceTracker {
  constructor({ now = () => Date.now() } = {}) {
    this.now = now;
    this.current = 0;
    this.rounds = new Map(); // round -> { round, openedAt, teams: [], finishers: [] }
    this.listeners = new Set();
  }

  roundInfo(round) { return this.rounds.get(round) || null; }

  // A squad enters the open round, opening a new one if there is none or the open one is won.
  enter(team) {
    let r = this.rounds.get(this.current);
    if (!r || r.finishers.length) {
      this.current++;
      r = { round: this.current, openedAt: this.now(), teams: [], finishers: [] };
      this.rounds.set(this.current, r);
    }
    if (!r.teams.includes(team)) r.teams.push(team);
    return r.round;
  }

  // Records a full clear. Returns { round, team, clearTime, place, winner }. The first clear wins.
  clear(round, team, clearTime) {
    const r = this.rounds.get(round);
    if (!r) return null;
    const prior = r.finishers.find((f) => f.team === team);
    if (prior) return prior;
    const result = { round, team, clearTime, at: this.now(), place: r.finishers.length + 1, winner: r.finishers.length ? r.finishers[0].team : team };
    r.finishers.push(result);
    if (result.place === 1) for (const fn of this.listeners) fn(result);
    return result;
  }

  winnerOf(round) {
    const r = this.rounds.get(round);
    return r && r.finishers.length ? r.finishers[0].team : null;
  }

  onWin(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  describe(round = this.current) {
    const r = this.rounds.get(round);
    if (!r) return { round, open: false, teams: [], winner: null, finishers: [] };
    return { round, open: !r.finishers.length, teams: [...r.teams], winner: r.finishers.length ? r.finishers[0].team : null, finishers: r.finishers.map((f) => ({ team: f.team, place: f.place, clearTime: f.clearTime })) };
  }
}
