// Everything that can be tuned from outside is an environment variable; the defaults are what we recommend.
const E = process.env, n = (k, d, lo = -1e9, hi = 1e9) => { const v = Number(E[k]); return E[k] !== undefined && E[k] !== '' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };
export const CFG = {
  port: n('PORT', 8080, 0, 65535), host: E.HOST || '0.0.0.0', site: E.SITE_DIR || '', data: E.DATA_DIR || '',
  origins: (E.ALLOWED_ORIGINS || '').split(',').map(s => s.trim().replace(/\/$/, '')).filter(Boolean), // empty = any site may connect
  maxPlayers: n('MAX_PLAYERS', 8, 2, 8), minPlayers: n('MIN_PLAYERS', 2, 1, 8), maxRooms: n('MAX_ROOMS', 40, 1, 1000), maxPerIp: n('MAX_CONNECTIONS_PER_IP', 24, 1, 1000),
  reconnect: n('RECONNECT_SECONDS', 45, 3, 300),      // how long a dropped rider's place is kept during a race
  lobbyGrace: n('LOBBY_GRACE_SECONDS', 20, 1, 120),   // and in the lobby
  hostGrace: n('HOST_GRACE_SECONDS', 4, 0, 60),       // then the host badge moves to someone else
  loadTimeout: n('LOAD_TIMEOUT_SECONDS', 60, 5, 180), // slowest phone we wait for before the countdown
  finishWindow: n('FINISH_WINDOW_SECONDS', 90, 10, 600), // time the others get after the first human finishes
  raceLimit: n('RACE_LIMIT_SECONDS', 900, 60, 3600), idleRoom: n('IDLE_ROOM_SECONDS', 1800, 60, 86400),
};
export const PROTOCOL = 1, HZ = 60, SNAP_EVERY = 3, TRAFFIC_EVERY = 6; // 60 steps, 20 rider updates and 10 traffic updates a second
