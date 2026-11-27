// SOLSTICE WING — tuning, palettes and constants. All values hand-tuned for a
// forgiving, golden-hour arcade flight feel: auto-leveling on by default, a
// gentle stall that recovers itself, and generous ring/target sizes.
(function (global) {
  'use strict';
  var CFG = {
    WORLD_SIZE: 4200,          // metres across the archipelago
    SEA_LEVEL: 0,
    MAX_ALT: 620,
    MIN_SPEED: 26,             // m/s — below this the wing stalls
    CRUISE_SPEED: 62,
    MAX_SPEED: 118,
    BOOST_SPEED: 148,
    THRUST: 26,                // m/s^2 at full throttle
    DRAG: 0.16,
    LIFT: 0.55,
    GRAVITY: 9.8,
    ROLL_RATE: 1.9,
    PITCH_RATE: 1.15,
    YAW_RATE: 0.55,
    TURN_COORD: 0.85,          // banked turns pull the nose around
    AUTO_LEVEL: 0.55,          // how hard the wing levels itself
    SKIM_ALT: 12,              // within this height of the sea = water skim
    RING_RADIUS: 26,
    RING_COUNT: 12,
    DROP_TARGETS: 5,
    TIME_SLALOM: 300,
    TIME_DROP: 240,
    SEED_DEFAULT: 1337,
    PALETTE: {
      skyTop: 0x2d1b4d, skyMid: 0xb34a2e, skyLow: 0xffb347,
      sun: 0xffe9a8, seaDeep: 0x0e3a5c, seaShallow: 0x2e8fa3,
      sand: 0xe8c98a, grass: 0x5d8a3c, rock: 0x6b4a3a, volcano: 0x3a2a26,
      lava: 0xff5a1f, aircraft: 0xf2ead8, accent: 0xff8c42
    },
    PRESETS: {
      // sun = sun direction, fog = fog colour, amb/sunI = light levels,
      // sea = ocean tint, glint = sun-path colour on the water,
      // sunHex/dirHex = sun disc and directional light colours.
      golden: { sun: [0.55, 0.62, 0.35], fog: 0xdd7a4a, amb: 0.75, sunI: 1.35, sea: 0x1a5a7a, glint: [1.0, 0.72, 0.38], sunHex: 0xffe9a8, dirHex: 0xffc27a },
      monsoon: { sun: [0.15, 0.35, 0.9], fog: 0x5a6a7a, amb: 0.5, sunI: 0.7, sea: 0x14384a, glint: [0.7, 0.78, 0.85], sunHex: 0xdfe8ee, dirHex: 0x9ab0c0 },
      starlit: { sun: [0.9, 0.2, 0.55], fog: 0x1a1440, amb: 0.35, sunI: 0.45, sea: 0x0e2440, glint: [0.55, 0.65, 1.0], sunHex: 0xfff6d8, dirHex: 0x8a90c0 }
    }
  };
  // Seeded RNG (mulberry32) — deterministic worlds from ?seed=N.
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function makeNoise(rand) {
    var perm = new Uint8Array(512), p = [];
    for (var i = 0; i < 256; i++) p[i] = i;
    for (var i = 255; i > 0; i--) { var j = Math.floor(rand() * (i + 1)); var t = p[i]; p[i] = p[j]; p[j] = t; }
    for (var i = 0; i < 512; i++) perm[i] = p[i & 255];
    function fade(t) { return t * t * t * (t * (t * 6 - 15) + 10); }
    function grad(h, x, y) {
      switch (h & 3) { case 0: return x + y; case 1: return -x + y; case 2: return x - y; default: return -x - y; }
    }
    return function (x, y) {
      var X = Math.floor(x) & 255, Y = Math.floor(y) & 255;
      x -= Math.floor(x); y -= Math.floor(y);
      var u = fade(x), v = fade(y);
      var a = grad(perm[X + perm[Y]], x, y), b = grad(perm[X + 1 + perm[Y]], x - 1, y);
      var c = grad(perm[X + perm[Y + 1]], x, y - 1), d = grad(perm[X + 1 + perm[Y + 1]], x - 1, y - 1);
      return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
    };
  }
  global.SW = { CFG: CFG, mulberry32: mulberry32, makeNoise: makeNoise };
})(window);
