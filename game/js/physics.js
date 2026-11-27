// Arcade flight physics: lift/drag/angle-of-attack stall, thrust and boost,
// wind, thermals and water-skim. Forgiving by design — the wing auto-levels
// and a stall recovers itself when the nose drops.
(function (global) {
  'use strict';
  var CFG = global.SW.CFG;
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function createFlight(seed) {
    var rand = global.SW.mulberry32(seed);
    return {
      pos: new THREE.Vector3(0, 90, 900),
      vel: new THREE.Vector3(0, 0, -CFG.CRUISE_SPEED),
      heading: 0, pitch: 0, roll: 0,
      speed: CFG.CRUISE_SPEED, throttle: 0.7,
      boost: 1, boostMax: 1, // boost energy 0..1
      stall: false, skimTime: 0, peakG: 1, g: 1, maxSpeed: 0,
      distance: 0, skimming: false, // cumulative metres flown; true while skimming
      wind: new THREE.Vector3(2.5, 0, -1.5),
      // Thermals: seeded columns of rising air.
      thermals: (function () {
        var t = [];
        for (var i = 0; i < 14; i++) t.push({ x: (rand() - 0.5) * 3200, z: (rand() - 0.5) * 3200, r: 90 + rand() * 90, lift: 7 + rand() * 6 });
        return t;
      })()
    };
  }
  function stepFlight(f, input, dt, groundAt) {
    // input: {pitch, roll, yaw, throttle, boost, brake, autoLevel}
    var boosting = input.boost && f.boost > 0.05;
    if (boosting) f.boost = Math.max(0, f.boost - dt * 0.28);
    else f.boost = Math.min(1, f.boost + dt * 0.06);
    var targetSpeed = CFG.CRUISE_SPEED * (0.45 + input.throttle * 0.75) + (boosting ? 34 : 0) - (input.brake ? 26 : 0);
    targetSpeed = clamp(targetSpeed, 18, CFG.BOOST_SPEED);
    f.speed += (targetSpeed - f.speed) * Math.min(1, dt * 0.9);
    // Roll / pitch from stick, with auto-leveling pulling back to wings-level.
    f.roll += input.roll * CFG.ROLL_RATE * dt;
    f.roll = clamp(f.roll, -1.35, 1.35);
    f.pitch += input.pitch * CFG.PITCH_RATE * dt;
    f.pitch = clamp(f.pitch, -0.62, 0.62);
    if (input.autoLevel !== false) {
      f.roll -= f.roll * CFG.AUTO_LEVEL * dt;
      f.pitch -= f.pitch * CFG.AUTO_LEVEL * 0.5 * dt;
    }
    f.heading += input.yaw * CFG.YAW_RATE * dt - Math.sin(f.roll) * CFG.TURN_COORD * dt * (f.speed / CFG.CRUISE_SPEED);
    // Stall: too slow and nose-high -> sink, nose drops, speed rebuilds.
    var aoa = f.pitch + 0.12;
    f.stall = f.speed < CFG.MIN_SPEED + 6 && aoa > 0.18;
    var lift = CFG.LIFT * f.speed * f.speed / (CFG.CRUISE_SPEED * CFG.CRUISE_SPEED);
    var climb = Math.sin(f.pitch) * f.speed * (f.stall ? 0.25 : 1) + (lift - 0.55) * 9;
    // Thermals add lift inside a column.
    for (var i = 0; i < f.thermals.length; i++) {
      var th = f.thermals[i];
      var dx = f.pos.x - th.x, dz = f.pos.z - th.z;
      if (dx * dx + dz * dz < th.r * th.r && f.pos.y < 420) climb += th.lift;
    }
    // Forward direction from heading/pitch.
    var dir = new THREE.Vector3(-Math.sin(f.heading) * Math.cos(f.pitch), Math.sin(f.pitch), -Math.cos(f.heading) * Math.cos(f.pitch));
    f.pos.addScaledVector(dir, f.speed * dt);
    f.distance += f.speed * dt;
    f.pos.y += climb * dt * 0.55;
    f.pos.addScaledVector(f.wind, dt);
    // Bounds: soft ceiling, soft world edge (turn back), sea floor.
    if (f.pos.y > CFG.MAX_ALT) { f.pos.y = CFG.MAX_ALT; f.pitch = Math.min(f.pitch, 0); }
    var edge = CFG.WORLD_SIZE / 2;
    if (Math.abs(f.pos.x) > edge || Math.abs(f.pos.z) > edge) { f.heading += Math.PI * dt * 0.6; }
    var ground = groundAt ? groundAt(f.pos.x, f.pos.z) : 0;
    // Water skim: at most SKIM_ALT (12 m) above the sea, and actually over
    // water — ground below ~2 m means open sea, not a beach or island.
    var skimming = f.pos.y <= CFG.SKIM_ALT && f.pos.y > 0.5 && ground < 2;
    f.skimming = skimming;
    if (skimming) f.skimTime += dt;
    if (f.pos.y < ground + 2.5) { f.pos.y = ground + 2.5; return 'terrain'; }
    if (f.pos.y < 1.2) { f.pos.y = 1.2; return 'water'; }
    f.maxSpeed = Math.max(f.maxSpeed, f.speed);
    var g = 1 + Math.abs(f.roll) * 0.9 + (boosting ? 0.4 : 0);
    f.g = g; // live G for the HUD meter
    f.peakG = Math.max(f.peakG, g);
    return skimming ? 'skim' : null;
  }
  global.SW.physics = { createFlight: createFlight, stepFlight: stepFlight, clamp: clamp };
})(window);
