// SKYBUS — the single timeline: shots, time-lapse speed, narration, feature badges.
// Every picture cue, subtitle, sound cue and music section reads from here.
export const BPM = 120, BEAT = 60 / BPM;

// [id, duration, timelapse factor, voice line, line offset in shot, feature badge]
const S = [
  ['ground', 6.5, 40, 'v01', .5, null],
  ['rise', 5.0, 40, 'v02', .8, 'SKY LANES'],
  ['track', 7.5, 24, 'v03', .4, 'SKY LANE SPEED LIMITS'],
  ['dock', 6.5, 8, 'v04', .4, 'BUILDING-SIDE DOCKS'],
  ['station', 7.0, 1, 'v05', .7, 'ARRIVAL COUNTDOWN · CROWD METER'],
  ['ramp', 5.6, 1, 'v07', .3, 'FOLDING RAMP · ACCESSIBLE MODE'],
  ['prio', 2.9, 1, null, 0, 'PRIORITY SEATING'],
  ['faceid', 7.5, 1, 'v06', .3, 'FACE ID: YOUR CARD AND TICKET'],
  ['seat', 3.5, 1, 'v08', .35, 'SMART SEAT GREETING'],
  ['liftoff', 5.5, 1, 'v09', 1.6, 'WHISPER-QUIET LIFT-OFF'],
  ['cabin', 6.5, 1, 'v10', .3, 'SELF-LEVELLING CABIN · LIVE ROUTE'],
  ['roof', 3.0, 6, null, 0, 'SOLAR SKIN'],
  ['laws', 7.0, 8, 'v11', .4, 'SKY LAWS'],
  ['toohigh', 6.5, 4, 'v12', 1.0, 'NEW SIGN: TOO HIGH'],
  ['bubble', 3.4, 8, 'v13', .3, 'SAFETY BUBBLE'],
  ['autoland', 3.6, 6, null, 0, 'EMERGENCY AUTO-LAND'],
  ['rain', 4.5, 4, 'v14', .5, 'WEATHER SHIELD'],
  ['lostseat', 2.0, 1, 'v15', .4, 'LOST-ITEM RETURN'],
  ['lostback', 2.5, 1, null, 0, 'LOST-ITEM RETURN'],
  ['final', 7.0, 40, 'v16', 1.5, null],
  ['end', 5.0, 1, null, 0, null],
];

export const SHOTS = [];
{ let t = 0; for (const [id, d, k, vo, vt, badge] of S) { SHOTS.push({ id, t0: t, t1: t + d, d, k, vo, vt, badge }); t += d; } }
export const DUR = SHOTS[SHOTS.length - 1].t1;
export const shot = id => SHOTS.find(s => s.id === id);
export const shotAt = t => SHOTS.find(s => t < s.t1) || SHOTS[SHOTS.length - 1];

// Narration (text for subtitles; numbers as digits)
export const LINES = {
  v01: "It's 2075. Morning rush hour in Aerolis.\nAnd down there, it's still a little slow.",
  v02: 'So we moved the traffic up.',
  v03: 'Meet Skybus. Public transport that flies,\non sky lanes painted in light, each with its own speed limit.',
  v04: 'Every tower can grow a station.\nThe dock simply unfolds, right where you live and work.',
  v05: 'The platform tells you when your bus arrives, and how full it is,\nso you can pick a less crowded ride.',
  v06: 'No card. No ticket. No phone. Just walk on.\nFace ID knows you, and your fare is paid.',
  v07: 'The ramp folds out to meet you. For wheelchairs and strollers,\nit widens and lowers. Priority seats light up, and make room.',
  v08: 'Your seat greets you by name, in your language.',
  v09: 'Lift-off is whisper quiet. Even the birds stay put.',
  v10: 'Inside, the cabin keeps itself level, so your coffee never spills.\nYour route floats right in front of you, and the solar roof runs on sunshine.',
  v11: 'And the sky has laws. Signals on every tower.\nStop. Slow down. And something new: Too High.',
  v12: 'Fly above 150 m, and the bus guides itself back into its lane.',
  v13: 'A safety bubble keeps every bus apart.\nAnd if anything goes wrong, it lands itself at the nearest dock.',
  v14: 'Sun shower? The weather shield closes before the first drop.',
  v15: 'Left something behind? Skybus remembers, and brings it back.',
  v16: 'Quiet. Safe. For everyone.\nThis is how a city moves.',
};
export const VO = SHOTS.filter(s => s.vo).map(s => ({ id: s.vo, t: +(s.t0 + s.vt).toFixed(3), text: LINES[s.vo] }));
export const voT = id => VO.find(v => v.id === id).t;

// Story beats in film seconds (single source for picture, sound and music)
const at = (id, dt) => +(shot(id).t0 + dt).toFixed(3);
export const T = {
  crane: at('ground', 3.6),             // the camera starts lifting off the ground street
  title: at('track', 1.2),               // SKYBUS lights up on the lane
  dockOpen: at('dock', 2.0),             // the balcony unfolds (×8)
  tapeStop: at('dock', 5.7),             // time collapses to ×1
  chime: at('station', 0.0),             // first real sound
  busIn: at('station', 6.4),             // Skybus 7 stops at the platform
  rampOut: at('ramp', 0.35), rampDown: at('ramp', 2.2),
  widen: at('ramp', voT('v07') - shot('ramp').t0 + 3.7),
  wheel: at('ramp', 4.1),
  prioGlow: at('prio', 0.3), prioFold: at('prio', 1.2),
  scan: [at('faceid', 2.0), at('faceid', 3.3), at('faceid', 4.6), at('faceid', 5.8)],
  greet: [at('seat', 0.45), at('seat', 1.15), at('seat', 1.85)],
  birdsHush: at('liftoff', 0.0), lift: at('liftoff', 1.9),
  bank: at('cabin', 1.2),
  stop: at('laws', .4 + 3.16), slow: at('laws', .4 + 3.9), tooHigh: at('laws', .4 + 5.2),
  breach: at('toohigh', 0.55), corrected: at('toohigh', 4.3),
  bump: at('bubble', 1.4), alert: at('autoland', 0.3), landed: at('autoland', 3.0),
  rainIn: at('rain', 0.6), shield: at('rain', 1.4),
  bagLeft: at('lostseat', 0.4), bagBack: at('lostback', 1.0),
  untilt: at('final', 3.2),
  card: at('end', 0.0),
};
