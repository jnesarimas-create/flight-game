// SOLSTICE WING — boot, input, cameras, state machine and the one loop.
// Screens: TITLE (animated flyby) -> PLAYING -> PAUSED -> DEBRIEF.
// ?seed=N fixes the world. ?shot=cover|title|cockpit|debrief (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot. ?preset=golden|monsoon|starlit picks
// the atmosphere. ?mode=slalom|drop|free picks the mission.
(function (global) {
  'use strict';
  var CFG = global.SW.CFG;
  var params = new URLSearchParams(window.location.search);
  var shot = params.get('shot');
  var seed = parseInt(params.get('seed') || '', 10);
  if (!Number.isInteger(seed)) seed = CFG.SEED_DEFAULT;
  var mode = params.get('mode') || 'slalom';
  if (['slalom', 'drop', 'free'].indexOf(mode) < 0) mode = 'slalom';
  var presetName = params.get('preset') || 'golden';
  if (!CFG.PRESETS[presetName]) presetName = 'golden';

  var canvas = document.getElementById('gl');
  var hudCanvas = document.getElementById('hud');
  var menuEl = document.getElementById('menu');
  var statusEl = document.getElementById('status');
  var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.5, 12000);
  window.addEventListener('resize', function () {
    camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  var world = global.SW.world.buildWorld(scene, seed);
  var flight = global.SW.physics.createFlight(seed);
  var plane = global.SW.aircraft.buildAircraft(scene);
  var particles = global.SW.particles.createParticles(scene, 320);
  var audio = global.SW.audio.createAudio();
  var missions = global.SW.missions.createMissions(scene, world, seed);
  var hud = global.SW.hud.createHud(hudCanvas);
  window.__sw = { flight: flight, missions: missions, CFG: CFG };
  var fx = {
    ring: function () { audio.ring(); },
    drop: function () { audio.drop(); },
    burst: function (pos, n, color, speed) { particles.burst(pos.x, pos.y, pos.z, n, color, speed); }
  };

  var screen = 'title';
  var camMode = 0; // 0 chase, 1 cockpit, 2 wingtip
  var helpOpen = false;
  var keys = {};
  var mouse = { x: 0, y: 0, active: false, down: false };
  var rng = global.SW.mulberry32(seed);
  var time = 0, last = performance.now(), accumulator = 0;
  var STEP = 1 / 60, MAX_FRAME = 0.25;
  var titleAngle = 0;
  var medal = '—';
  var best = 0;
  try { best = parseInt(window.localStorage.getItem('solstice-wing-best') || '0', 10) || 0; } catch (e) {}
  function saveBest(v) { try { window.localStorage.setItem('solstice-wing-best', String(v)); } catch (e) {} }
  function announce(m) { statusEl.textContent = m; }

  // Atmosphere presets re-light the whole scene: fog, sky gradient, sun
  // disc + direction, hemisphere/directional light levels and colours,
  // and the ocean tint and sun-path colour — not just the fog.
  function applyPreset(name) {
    if (!scene.fog) return;
    var p = CFG.PRESETS[name];
    scene.fog.color.setHex(p.fog);
    scene.fog.near = 900; scene.fog.far = 4800;
    var dir = new THREE.Vector3(p.sun[0], p.sun[1], p.sun[2]).normalize();
    if (world.hemi) world.hemi.intensity = p.amb;
    if (world.dirL) {
      world.dirL.intensity = p.sunI;
      world.dirL.color.setHex(p.dirHex);
      world.dirL.position.copy(dir).multiplyScalar(1600);
    }
    if (world.sun) {
      world.sun.material.color.setHex(p.sunHex);
      world.sun.position.copy(dir).multiplyScalar(2800);
    }
    if (world.sky) {
      world.sky.material.map = global.SW.textures.sky(name);
      world.sky.material.needsUpdate = true;
    }
    if (world.oceanMat) {
      var u = world.oceanMat.uniforms;
      u.sunDir.value.copy(dir);
      var sea = new THREE.Color(p.sea);
      u.deep.value.set(sea.r * 0.25, sea.g * 0.55, sea.b * 0.9);
      u.shal.value.set(Math.min(1, sea.r * 1.4), Math.min(1, sea.g * 1.3), Math.min(1, sea.b * 1.2));
      u.sunCol.value.set(p.glint[0], p.glint[1], p.glint[2]);
    }
  }
  applyPreset(presetName);

  // ---- Input ----
  window.addEventListener('keydown', function (e) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].indexOf(e.key) >= 0) e.preventDefault();
    keys[e.key.toLowerCase()] = true;
    if (e.key === ' ') keys['space'] = true;
    if (e.key.toLowerCase() === 'c') camMode = (camMode + 1) % 3;
    if (e.key.toLowerCase() === 'm') { var m = audio.toggleMute(); announce(m ? 'Muted.' : 'Sound on.'); }
    if (e.key.toLowerCase() === 'h') {
      // Toggleable help overlay; never traps the title menu (title already lists the controls).
      if (screen === 'title') return;
      helpOpen = !helpOpen;
      if (helpOpen) showMenu(true); else hideMenu();
      return;
    }
    if (e.key.toLowerCase() === 'p' || e.key === 'Escape') togglePause();
    if (e.key.toLowerCase() === 'r') {
      // R restarts a run in any flight state.
      if (screen === 'playing' || screen === 'paused' || screen === 'debrief') startGame(missions.state.mode);
    }
    if (e.key === 'Enter') {
      // Enter only starts / resumes — it never restarts a paused run.
      if (screen === 'title' || screen === 'debrief') startGame(missions.state.mode);
      else if (screen === 'paused') togglePause();
    }
    if (e.key === '1') pickMission('slalom');
    if (e.key === '2') pickMission('drop');
    if (e.key === '3') pickMission('free');
  });
  window.addEventListener('keyup', function (e) { keys[e.key.toLowerCase()] = false; if (e.key === ' ') keys['space'] = false; });
  // Losing the window must never leave a key (or the mouse button) stuck down.
  window.addEventListener('blur', function () { keys = {}; mouse.down = false; mouse.active = false; });
  canvas.addEventListener('pointermove', function (e) {
    mouse.x = (e.clientX / window.innerWidth - 0.5) * 2;
    mouse.y = (e.clientY / window.innerHeight - 0.5) * 2;
    mouse.active = true;
  });
  canvas.addEventListener('pointerdown', function (e) {
    mouse.down = true; audio.unlock();
    if (screen === 'title') startGame(missions.state.mode);
    else if (screen === 'debrief') startGame(missions.state.mode);
    // No click-to-drop: a drop click would also pull up and skip the drop sound.
    // Space is the single crate-drop trigger (audio-synced in the main loop).
  });
  window.addEventListener('pointerup', function () { mouse.down = false; });

  function readInput() {
    var pitch = 0, roll = 0, yaw = 0;
    if (keys['w'] || keys['arrowup']) pitch += 1;
    if (keys['s'] || keys['arrowdown']) pitch -= 1;
    if (keys['a'] || keys['arrowleft']) roll -= 1;
    if (keys['d'] || keys['arrowright']) roll += 1;
    if (keys['q']) yaw += 1;
    if (keys['e']) yaw -= 1;
    // Keyboard flight keys deactivate the mouse yoke — it must never latch on
    // after the player switches back to the keyboard.
    if (keys['w'] || keys['s'] || keys['a'] || keys['d'] || keys['q'] || keys['e'] ||
        keys['arrowup'] || keys['arrowdown'] || keys['arrowleft'] || keys['arrowright']) mouse.active = false;
    // Mouse yoke: moving the mouse steers gently; holding the button pulls up.
    // ~0.08 centre deadzone so a resting mouse does not drift the aircraft.
    var mx = Math.abs(mouse.x) < 0.08 ? 0 : mouse.x;
    var my = Math.abs(mouse.y) < 0.08 ? 0 : mouse.y;
    if (mouse.active && !mouse.down) { roll += mx * 0.7; pitch -= my * 0.5; }
    if (mouse.down) pitch += 0.6;
    var throttle = 0.7;
    if ((keys['w'] || keys['arrowup']) && keys['shift']) throttle = 1;
    return {
      pitch: pitch, roll: roll, yaw: yaw, throttle: throttle,
      boost: !!(keys['shift']), brake: !!keys['space'] && missions.state.mode !== 'drop',
      autoLevel: true
    };
  }

  // ---- Screens / menu ----
  function showMenu(help) {
    if (help) {
      menuEl.innerHTML = '<div class="card"><h1>CONTROLS</h1><h2>Solstice Wing — how to fly</h2>' +
        '<p class="keys">W / ↑ pitch up &nbsp;•&nbsp; S / ↓ pitch down &nbsp;•&nbsp; A / ← bank left &nbsp;•&nbsp; D / → bank right<br>' +
        'Q / E rudder &nbsp;•&nbsp; Shift afterburner &nbsp;•&nbsp; Space airbrake / drop crate<br>' +
        'Mouse yoke — move to steer, hold to pull up &nbsp;•&nbsp; C camera &nbsp;•&nbsp; P pause<br>' +
        'R restart &nbsp;•&nbsp; M mute &nbsp;•&nbsp; H help &nbsp;•&nbsp; 1 / 2 / 3 mission</p>' +
        '<p class="cta">PRESS H TO CLOSE</p></div>';
      return;
    }
    var st = missions.state;
    menuEl.innerHTML = '<div class="card"><h1>SOLSTICE WING</h1><h2>Golden Hour over the Volcanic Archipelago</h2>' +
      '<p>Pilot the SW-04 <b>Albatross</b> twin-boom glider. Thread 12 beacon rings through sea arches, ' +
      'skim the ocean for bonus, ride thermals — or drop supplies to the lighthouses.</p>' +
      '<p class="keys">W/S pitch &nbsp;•&nbsp; A/D bank &nbsp;•&nbsp; Q/E rudder &nbsp;•&nbsp; Shift afterburner &nbsp;•&nbsp; Space airbrake / drop crate<br>' +
      'C camera &nbsp;•&nbsp; mouse yoke &nbsp;•&nbsp; P pause &nbsp;•&nbsp; R restart &nbsp;•&nbsp; M mute &nbsp;•&nbsp; H controls &nbsp;•&nbsp; 1/2/3 mission</p>' +
      '<p>Mission: <b>' + (st.mode === 'slalom' ? 'Archipelago Slalom' : st.mode === 'drop' ? 'Lighthouse Supply Drop' : 'Free Flight') + '</b> &nbsp;•&nbsp; Best score ' + best + '</p>' +
      '<p class="cta">CLICK OR PRESS ENTER TO FLY</p></div>';
  }
  function hideMenu() { menuEl.innerHTML = ''; }
  function pickMission(m) {
    // 1/2/3 cleanly restart into the chosen mission (never reset state in place).
    if (screen === 'title') { missions.setMode(m, flight); showMenu(); }
    else startGame(m);
  }
  function startGame(m) {
    helpOpen = false;
    missions.setMode(m || missions.state.mode, flight);
    hideMenu(); screen = 'playing'; accumulator = 0;
    audio.unlock(); audio.setEngine(flight.speed, false);
    announce('Flying. ' + (missions.state.mode === 'slalom' ? 'Fly through the green ring.' : missions.state.mode === 'drop' ? 'Drop crates on the green targets.' : 'Free flight.'));
  }
  function togglePause() {
    if (screen === 'playing') { screen = 'paused'; audio.setEngine(0, false); announce('Paused.'); }
    else if (screen === 'paused') { helpOpen = false; hideMenu(); screen = 'playing'; announce('Flying.'); }
  }
  function endRun(reason) {
    screen = 'debrief';
    helpOpen = false; hideMenu(); // a help card must never cover the debrief
    audio.setEngine(0, false);
    var st = missions.state;
    st.score += Math.round(flight.skimTime) * 25;
    var frac = reason === 'complete' ? 1 : (missions.state.mode === 'slalom' ? st.ringsHit / 12 : missions.state.mode === 'drop' ? st.dropsHit / 5 : 0.5);
    medal = st.score >= 3200 || frac >= 1 ? 'GOLD WING' : st.score >= 2000 || frac >= 0.6 ? 'SILVER WING' : st.score >= 900 || frac >= 0.3 ? 'BRONZE WING' : 'ROOKIE';
    if (st.score > best) { best = st.score; saveBest(best); }
    announce('Flight over. Score ' + st.score + '. ' + medal + '.');
  }

  // ---- Cameras ----
  function updateCamera(dt) {
    var f = flight;
    var back = new THREE.Vector3(Math.sin(f.heading), 0, Math.cos(f.heading));
    if (camMode !== 1) plane.prop.visible = true;
    if (camMode !== 1) { plane.wing.visible = true; plane.tail.visible = true; }
    if (camMode === 0) {
      var target = f.pos.clone().addScaledVector(back, 27).add(new THREE.Vector3(0, 11, 0));
      camera.position.lerp(target, Math.min(1, dt * 5));
      camera.lookAt(f.pos.clone().addScaledVector(back, -30).add(new THREE.Vector3(0, 2, 0)));
    } else if (camMode === 1) {
      plane.prop.visible = false; plane.wing.visible = false; plane.tail.visible = false;
      var fwd = new THREE.Vector3(-Math.sin(f.heading) * Math.cos(f.pitch), Math.sin(f.pitch), -Math.cos(f.heading) * Math.cos(f.pitch));
      camera.position.copy(f.pos).addScaledVector(fwd, 1.5).add(new THREE.Vector3(0, 2.6, 0));
      camera.up.set(0, 1, 0);
      camera.lookAt(f.pos.clone().addScaledVector(fwd, 60).add(new THREE.Vector3(0, 0.5, 0)));
      camera.rotation.z += f.roll * 0.7;
    } else {
      plane.prop.visible = true;
      var side = new THREE.Vector3(Math.cos(f.heading), 0, -Math.sin(f.heading));
      camera.position.copy(f.pos).addScaledVector(side, 12).add(new THREE.Vector3(0, 2.5, 0));
      camera.lookAt(f.pos);
    }
  }
  function titleCamera(dt) {
    var cx = Math.sin(titleAngle) * 320, cz = Math.cos(titleAngle) * 320;
    camera.position.set(cx, 150 + Math.sin(titleAngle * 0.7) * 30, cz + 300);
    camera.lookAt(0, 90, 200);
  }

  // ---- Shots (deterministic staged scenes) ----
  function stageShot(name) {
    missions.setMode(name === 'debrief' ? 'slalom' : 'slalom', flight);
    if (name === 'cover') {
      flight.pos.set(-180, 135, 420); flight.heading = Math.PI * 0.86; flight.pitch = 0.05; flight.roll = -0.12; flight.speed = 78;
      missions.state.ringIndex = 3; missions.state.ringsHit = 3; missions.state.score = 1750; missions.state.chain = 4;
      missions.state.message = 'RING 3 / 12  +750  (chain x4)'; missions.state.messageT = 99;
      camera.position.set(-180 + Math.sin(flight.heading) * 27, 146, 420 + Math.cos(flight.heading) * 27);
      camera.lookAt(flight.pos.x - Math.sin(flight.heading) * 30, 137, flight.pos.z - Math.cos(flight.heading) * 30);
    } else if (name === 'title') {
      flight.pos.set(0, 120, 600); flight.heading = Math.PI; flight.speed = 62;
      camera.position.set(240, 170, 900); camera.lookAt(0, 110, 500);
      showMenu();
    } else if (name === 'cockpit') {
      camMode = 1;
      flight.pos.set(0, 12, 1200); flight.heading = 0; flight.pitch = 0.02; flight.roll = 0.08; flight.speed = 84;
      missions.state.message = ''; missions.state.messageT = 0;
      flight.skimTime = 12; flight.skimming = true;
      updateCamera(1);
    } else if (name === 'debrief') {
      missions.state.score = 2870; missions.state.ringsHit = 9; missions.state.bestChain = 4;
      flight.peakG = 2.4; flight.maxSpeed = 96; flight.skimTime = 14.5;
      medal = 'SILVER WING';
      camera.position.set(200, 160, 800); camera.lookAt(0, 90, 400);
    }
    plane.update(flight, 0, 5);
    world.update(5, 0);
    renderer.render(scene, camera);
    if (name === 'debrief') hud.drawDebrief(flight, missions, 'slalom', medal);
    else if (name !== 'title') hud.draw(flight, missions, 'slalom', 5, 'play', camMode);
    renderer.render(scene, camera);
  }

  // ---- Main loop ----
  function frame(now) {
    requestAnimationFrame(frame);
    var dt = Math.min((now - last) / 1000, MAX_FRAME); last = now; time += dt;
    world.update(time, dt);
    if (screen === 'title') {
      titleAngle += dt * 0.02;
      flight.pos.set(Math.sin(titleAngle * 2) * 200, 120 + Math.sin(titleAngle) * 20, 500 + Math.cos(titleAngle * 2) * 150);
      flight.heading = Math.PI + Math.sin(titleAngle) * 0.4; flight.roll = Math.sin(titleAngle * 2) * 0.3;
      plane.update(flight, dt, time); titleCamera(dt);
      renderer.render(scene, camera);
      return;
    }
    if (screen === 'paused') { renderer.render(scene, camera); hud.draw(flight, missions, missions.state.mode, time, 'paused', camMode); return; }
    if (screen === 'debrief') { renderer.render(scene, camera); hud.drawDebrief(flight, missions, missions.state.mode, medal); return; }
    // playing
    accumulator += dt;
    var guard = 0, crash = null;
    while (accumulator >= STEP && guard < 8) {
      var input = readInput();
      if (keys['space'] && missions.state.mode === 'drop' && !frame._dropLatch) { if (missions.dropCrate(scene, flight)) audio.drop(); frame._dropLatch = true; }
      if (!keys['space']) frame._dropLatch = false;
      var ev = global.SW.physics.stepFlight(flight, input, STEP, world.heightAt);
      if (ev === 'terrain' || ev === 'water') { crash = ev; }
      var res = missions.update(STEP, flight, fx);
      if (res === 'complete' || res === 'time') { endRun(res); break; }
      accumulator -= STEP; guard += 1;
    }
    if (guard === 8) accumulator = 0;
    if (crash) {
      particles.burst(flight.pos.x, flight.pos.y, flight.pos.z, 40, [1, 0.5, 0.2], 30);
      audio.hit(); endRun('crash');
    }
    // endRun() (complete / time / crash) leaves 'playing': never fall
    // through to the engine sound and play HUD — render the debrief instead.
    if (screen !== 'playing') { renderer.render(scene, camera); hud.drawDebrief(flight, missions, missions.state.mode, medal); return; }
    // Contrail puffs behind the aircraft (seeded, so replays match).
    if (rng() < 0.5) {
      var back = new THREE.Vector3(Math.sin(flight.heading), 0, Math.cos(flight.heading));
      particles.spawn(flight.pos.x + back.x * 8, flight.pos.y, flight.pos.z + back.z * 8, 0, 0.4, 0, 1.1, 1, 0.95, 0.85);
    }
    particles.update(dt);
    plane.update(flight, dt, time);
    audio.setEngine(flight.speed, !!keys['shift']);
    updateCamera(dt);
    renderer.render(scene, camera);
    hud.draw(flight, missions, missions.state.mode, time, 'play', camMode);
  }

  if (shot) {
    stageShot(shot);
    var painted = 0;
    (function paint() {
      renderer.render(scene, camera);
      painted += 1;
      if (painted < 2) requestAnimationFrame(paint); else window.__shotReady = true;
    })();
  } else {
    missions.setMode(mode, flight);
    showMenu();
    requestAnimationFrame(frame);
  }
})(window);
