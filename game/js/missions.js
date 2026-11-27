// Missions: Archipelago Slalom (12 beacon rings), Lighthouse Supply Drop
// (5 coastal targets), and Free Flight. Rings and targets are real 3D
// objects placed from the seeded world; passing a ring scores with a chain
// multiplier, dropping a crate on a target scores by accuracy.
(function (global) {
  'use strict';
  var CFG = global.SW.CFG;
  function ringMesh(color) {
    var m = new THREE.Mesh(new THREE.TorusGeometry(CFG.RING_RADIUS, 1.6, 10, 36),
      new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: 0.95 }));
    return m;
  }
  function createMissions(scene, world, seed) {
    var rand = global.SW.mulberry32(seed + 99);
    var state = {
      mode: 'slalom', ringIndex: 0, rings: [], targets: [], drops: [],
      score: 0, chain: 1, ringsHit: 0, dropsHit: 0, bestChain: 1,
      timeLeft: CFG.TIME_SLALOM, crates: 5, message: '', messageT: 0
    };
    // Slalom: a winding path through the arches and islands. Rings 2 and 9
    // sit inside sea-arch openings (arch tops ~48 m, opening centre ~26 m).
    var path = [
      [0, 120, 780], [-260, 140, 420], [-250, 26, -150], [-250, 150, -320],
      [120, 170, -620], [520, 150, -780], [820, 130, -420], [980, 120, -40],
      [760, 150, 380], [420, 26, 780], [60, 140, 980], [-320, 160, 1080]
    ];
    path.forEach(function (p, i) {
      var ring = ringMesh(i === 0 ? 0x7dff9a : 0xffb347);
      ring.position.set(p[0], p[1], p[2]);
      ring.rotation.y = rand() * Math.PI;
      scene.add(ring); state.rings.push(ring);
    });
    // Supply-drop targets: glowing rings flat on the ground near lighthouses.
    var targetSpots = [[700, -700], [950, 450], [-950, 650], [0, 200], [-250, 1050]];
    targetSpots.forEach(function (s) {
      var y = Math.max(2, world.heightAt(s[0], s[1]));
      var t = new THREE.Mesh(new THREE.RingGeometry(8, 16, 24),
        new THREE.MeshBasicMaterial({ color: 0x7dff9a, side: THREE.DoubleSide, transparent: true, opacity: 0.9 }));
      t.rotation.x = -Math.PI / 2; t.position.set(s[0], y + 1, s[1]);
      scene.add(t); state.targets.push({ mesh: t, x: s[0], z: s[1], hit: false });
      var beacon = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 60, 8),
        new THREE.MeshBasicMaterial({ color: 0x7dff9a, transparent: true, opacity: 0.22 }));
      beacon.position.set(s[0], y + 30, s[1]); scene.add(beacon);
    });
    function setMode(mode, flight) {
      state.mode = mode;
      state.ringIndex = 0; state.chain = 1; state.score = 0;
      state.ringsHit = 0; state.dropsHit = 0; state.crates = 5;
      state.bestChain = 1;
      // Remove any crates still falling from the previous run.
      state.drops.forEach(function (dr) { scene.remove(dr.mesh); });
      state.drops.length = 0;
      state.timeLeft = mode === 'slalom' ? CFG.TIME_SLALOM : mode === 'drop' ? CFG.TIME_DROP : 9999;
      state.targets.forEach(function (t) { t.hit = false; t.mesh.material.color.setHex(0x7dff9a); });
      state.rings.forEach(function (r, i) { r.material.color.setHex(i === 0 ? 0x7dff9a : 0xffb347); r.visible = true; });
      if (flight) {
        flight.pos.set(0, 120, 900); flight.heading = 0; flight.pitch = 0; flight.roll = 0; flight.speed = CFG.CRUISE_SPEED;
        // Full flight-state reset so restarts never inherit the last run.
        flight.boost = flight.boostMax; flight.stall = false; flight.skimTime = 0;
        flight.peakG = 1; flight.g = 1; flight.maxSpeed = 0; flight.distance = 0; flight.skimming = false;
      }
      state.message = mode === 'slalom' ? 'SLALOM — fly through the green ring!' : mode === 'drop' ? 'SUPPLY DROP — Space over a green target!' : 'FREE FLIGHT — explore the archipelago';
      state.messageT = 4;
    }
    function dropCrate(scene, flight) {
      if (state.crates <= 0 || state.mode !== 'drop') return false;
      state.crates--;
      var crate = new THREE.Mesh(new THREE.BoxGeometry(3, 3, 3),
        new THREE.MeshLambertMaterial({ color: 0x8a5a2a }));
      crate.position.copy(flight.pos); scene.add(crate);
      // Ballistic arc: the crate keeps ~70% of the aircraft's forward
      // velocity, then gravity takes over.
      var vx = -Math.sin(flight.heading) * Math.cos(flight.pitch) * flight.speed * 0.7;
      var vz = -Math.cos(flight.heading) * Math.cos(flight.pitch) * flight.speed * 0.7;
      state.drops.push({ mesh: crate, vy: 0, vx: vx, vz: vz });
      return true;
    }
    function update(dt, flight, fx) {
      state.timeLeft -= dt;
      if (state.messageT > 0) state.messageT -= dt;
      var pos = flight.pos;
      if (state.mode === 'slalom') {
        var ring = state.rings[state.ringIndex];
        if (ring) {
          ring.rotation.y += dt * 0.4;
          var d = pos.distanceTo(ring.position);
          if (d < CFG.RING_RADIUS) {
            var pts = 250 * state.chain;
            state.score += pts; state.ringsHit++; state.chain = Math.min(5, state.chain + 1);
            state.bestChain = Math.max(state.bestChain, state.chain);
            if (fx) { fx.ring(); fx.burst(ring.position, 26, [1, 0.8, 0.3], 40); }
            // Passed rings go dim green so they can never be confused
            // with the next (bright green) ring.
            ring.material.color.setHex(0x2e6b4f);
            state.ringIndex++;
            if (state.ringIndex >= state.rings.length) { state.message = 'COURSE COMPLETE!'; state.messageT = 5; return 'complete'; }
            state.rings[state.ringIndex].material.color.setHex(0x7dff9a);
            state.message = 'RING ' + state.ringsHit + ' / 12  +' + pts + '  (chain x' + state.chain + ')';
            state.messageT = 2.5;
          }
        }
      } else if (state.mode === 'drop') {
        for (var i = state.drops.length - 1; i >= 0; i--) {
          var dr = state.drops[i];
          dr.vy += 22 * dt; dr.mesh.position.y -= dr.vy * dt;
          dr.mesh.position.x += dr.vx * dt; dr.mesh.position.z += dr.vz * dt;
          var ground = world.heightAt(dr.mesh.position.x, dr.mesh.position.z);
          if (dr.mesh.position.y <= Math.max(2, ground) + 1.5) {
            var hit = null, best = 1e9;
            state.targets.forEach(function (t) {
              if (t.hit) return;
              var dd = Math.hypot(dr.mesh.position.x - t.x, dr.mesh.position.z - t.z);
              if (dd < best) { best = dd; hit = t; }
            });
            if (hit && best < 22) {
              hit.hit = true; hit.mesh.material.color.setHex(0xff5a1f); state.dropsHit++;
              var acc = Math.max(0.2, 1 - best / 22);
              var pts2 = Math.round(400 * acc);
              state.score += pts2;
              state.message = 'SUPPLY DELIVERED! +' + pts2 + ' (' + Math.round(acc * 100) + '% accurate)';
              if (fx) { fx.ring(); fx.burst(dr.mesh.position, 20, [0.5, 1, 0.5], 30); }
            } else {
              state.message = 'Crate missed the target.';
              if (fx) fx.drop();
            }
            state.messageT = 2.5;
            scene.remove(dr.mesh); state.drops.splice(i, 1);
            if (state.dropsHit >= state.targets.length) { state.message = 'ALL SUPPLIES DELIVERED!'; state.messageT = 5; return 'complete'; }
          }
        }
      }
      if (state.timeLeft <= 0 && state.mode !== 'free') return 'time';
      return null;
    }
    return { state: state, setMode: setMode, dropCrate: dropCrate, update: update };
  }
  global.SW.missions = { createMissions: createMissions };
})(window);
