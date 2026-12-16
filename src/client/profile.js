// Local profile in localStorage: keybinds, settings, class loadouts, unlocks and loot, rank XP and scrip.
// No accounts in v0.1.
const KEY = 'overclock.profile.v1';

export const DEFAULT_BINDS = {
  forward: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD', jump: 'Space',
  target_next: 'Tab', target_clear: 'Escape', interact: 'KeyE',
  ability_1: 'Digit1', ability_2: 'Digit2', ability_3: 'Digit3',
  ability_4: 'Digit4', ability_5: 'Digit5', ability_6: 'Digit6',
  ability_mobility: 'KeyQ', scoreboard: 'KeyV', nameplates: 'KeyN',
  cam_free: 'Backquote', cam_follow_next: 'KeyF', cam_cycle_next: 'BracketRight', cam_cycle_prev: 'BracketLeft',
  leaderboard_view: 'KeyL', cam_director: 'KeyC', debug_overlay: 'KeyB', chat: 'Enter', pause: 'KeyP',
};

export const BIND_LABELS = {
  forward: 'Move forward', back: 'Move back', left: 'Strafe left', right: 'Strafe right', jump: 'Jump',
  target_next: 'Target next enemy', target_clear: 'Clear target', interact: 'Interact',
  ability_1: 'Hotbar 1', ability_2: 'Hotbar 2', ability_3: 'Hotbar 3', ability_4: 'Hotbar 4 (empty in v0.1)',
  ability_5: 'Hotbar 5 (empty in v0.1)', ability_6: 'Hotbar 6 (ultimate)', ability_mobility: 'Mobility (Q)',
  scoreboard: 'Scoreboard', nameplates: 'Toggle nameplates', cam_free: 'Spectator: free camera',
  cam_follow_next: 'Spectator: follow next player', cam_cycle_next: 'Spectator: cycle next', cam_cycle_prev: 'Spectator: cycle previous',
  leaderboard_view: 'Spectator: leaderboard view', cam_director: 'Spectator: auto-director camera', debug_overlay: 'Spectator: show what bots are doing',
  chat: 'Chat', pause: 'Pause menu',
};

function defaults() {
  return {
    version: 1,
    binds: { ...DEFAULT_BINDS },
    settings: { volume: 0.4, music: 0.5, nameplates: true, fov: 70, sensitivity: 1, name: 'Contractor', camera: 2, shake: 1, hitpause: true, numbers: true },
    loadouts: {},
    unlocked: [],
    xp: 0,
    scrip: 0,
    cosmetics: { trim: 'trim_none', crest: 'crest_none' },
    lastClass: 'juggernaut',
    lastMode: 'tdm',
  };
}

export function loadProfile(storage = globalThis.localStorage) {
  try {
    const raw = storage && storage.getItem(KEY);
    if (!raw) return defaults();
    const p = { ...defaults(), ...JSON.parse(raw) };
    p.binds = { ...DEFAULT_BINDS, ...(p.binds || {}) };
    const saved = p.settings || {};
    // Camera v2 (closer third-person view): a profile still on the old default FOV moves to the new one.
    if (!saved.camera && saved.fov === 60) saved.fov = 70;
    p.settings = { ...defaults().settings, ...saved, camera: 2 };
    return p;
  } catch (e) {
    return defaults();
  }
}

export function saveProfile(profile, storage = globalThis.localStorage) {
  storage.setItem(KEY, JSON.stringify(profile));
  return profile;
}

// Rebinds an action to a key code. A key already used by another action is swapped to the old binding.
export function rebind(profile, action, code) {
  const binds = { ...profile.binds };
  const old = binds[action];
  for (const k of Object.keys(binds)) if (binds[k] === code && k !== action) binds[k] = old;
  binds[action] = code;
  return { ...profile, binds };
}

export function resetBinds(profile) {
  return { ...profile, binds: { ...DEFAULT_BINDS } };
}
