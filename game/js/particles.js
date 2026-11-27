// Particles: engine contrail puffs, ring-burst sparks, splash and drop smoke.
(function (global) {
  'use strict';
  function createParticles(scene, count) {
    count = count || 320;
    var geo = new THREE.BufferGeometry();
    var pos = new Float32Array(count * 3);
    var col = new Float32Array(count * 3);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    var mat = new THREE.PointsMaterial({ size: 2.4, vertexColors: true, transparent: true, opacity: 0.9, depthWrite: false });
    var points = new THREE.Points(geo, mat); points.frustumCulled = false; scene.add(points);
    var parts = [];
    for (var i = 0; i < count; i++) parts.push({ life: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, r: 1, g: 1, b: 1 });
    var cursor = 0;
    function spawn(x, y, z, vx, vy, vz, life, r, g, b) {
      var p = parts[cursor]; cursor = (cursor + 1) % count;
      p.life = life; p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.r = r; p.g = g; p.b = b;
    }
    function burst(x, y, z, n, color, speed) {
      for (var i = 0; i < n; i++) {
        var a = Math.random() * Math.PI * 2, e = (Math.random() - 0.5) * Math.PI;
        spawn(x, y, z, Math.cos(a) * Math.cos(e) * speed, Math.sin(e) * speed, Math.sin(a) * Math.cos(e) * speed, 0.5 + Math.random() * 0.6, color[0], color[1], color[2]);
      }
    }
    function update(dt) {
      for (var i = 0; i < count; i++) {
        var p = parts[i];
        if (p.life > 0) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vy -= dt * 1.5; }
        pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z;
        var f = p.life > 0 ? 1 : 0;
        col[i * 3] = p.r * f; col[i * 3 + 1] = p.g * f; col[i * 3 + 2] = p.b * f;
      }
      geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true;
    }
    return { spawn: spawn, burst: burst, update: update };
  }
  global.SW.particles = { createParticles: createParticles };
})(window);
