// World: seeded heightfield archipelago, animated ocean, sky dome, sun,
// sea arches, lighthouses, a smoking volcano, clouds and thermals markers.
(function (global) {
  'use strict';
  var CFG = global.SW.CFG;
  function buildWorld(scene, seed) {
    var rand = global.SW.mulberry32(seed);
    var noise = global.SW.makeNoise(rand);
    var S = CFG.WORLD_SIZE, HALF = S / 2;
    // Island centres: one big volcanic island + a ring of smaller ones.
    var islands = [
      { x: -650, z: -550, r: 620, h: 210, volcano: true },
      { x: 700, z: -700, r: 420, h: 120 },
      { x: 950, z: 450, r: 380, h: 95 },
      { x: -950, z: 650, r: 360, h: 85 },
      { x: 0, z: 200, r: 260, h: 55 },
      { x: -250, z: 1050, r: 220, h: 45 },
      { x: 1300, z: -100, r: 200, h: 60 },
      { x: -1400, z: -150, r: 240, h: 70 }
    ];
    function heightAt(x, z) {
      var h = -14 + noise(x * 0.0016, z * 0.0016) * 10;
      for (var i = 0; i < islands.length; i++) {
        var isl = islands[i];
        var dx = x - isl.x, dz = z - isl.z, d = Math.sqrt(dx * dx + dz * dz) / isl.r;
        if (d < 1) {
          var fall = Math.pow(Math.cos(d * Math.PI / 2), 1.4);
          h += isl.h * fall + noise(x * 0.01 + i * 7, z * 0.01) * 8 * fall;
        }
      }
      return h;
    }
    // Terrain mesh.
    var seg = 110;
    var geo = new THREE.PlaneGeometry(S, S, seg, seg);
    geo.rotateX(-Math.PI / 2);
    var pos = geo.attributes.position;
    var colors = new Float32Array(pos.count * 3);
    var cSand = new THREE.Color(0xe8c98a), cGrass = new THREE.Color(0x5d8a3c),
        cRock = new THREE.Color(0x6b4a3a), cDark = new THREE.Color(0x33241f),
        c = new THREE.Color();
    for (var i = 0; i < pos.count; i++) {
      var x = pos.getX(i), z = pos.getZ(i), y = heightAt(x, z);
      pos.setY(i, y);
      if (y < 2.5) c.copy(cSand); else if (y < 70) c.copy(cGrass).lerp(cSand, Math.max(0, 1 - (y - 2.5) / 8) * 0.6);
      else if (y < 140) c.copy(cRock).lerp(cGrass, Math.max(0, 1 - (y - 70) / 70));
      else c.copy(cDark).lerp(cRock, Math.max(0, 1 - (y - 140) / 70));
      colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    var terrain = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
    scene.add(terrain);
    // Ocean: big plane with a small vertex shader for rolling swell.
    // deep/shal/sunCol are uniforms so atmosphere presets can re-tint it.
    var oceanMat = new THREE.ShaderMaterial({
      uniforms: {
        time: { value: 0 },
        sunDir: { value: new THREE.Vector3(0.55, 0.62, 0.35).normalize() },
        deep: { value: new THREE.Vector3(0.04, 0.20, 0.32) },
        shal: { value: new THREE.Vector3(0.13, 0.45, 0.55) },
        sunCol: { value: new THREE.Vector3(1.0, 0.72, 0.38) }
      },
      vertexShader: 'uniform float time; varying vec3 vP; varying vec3 vN;\nvoid main(){ vec3 p = position;\n p.y += sin(p.x*0.02+time*0.9)*1.1 + cos(p.z*0.017+time*0.7)*1.1;\n vP = p; vN = normal;\n gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.0); }',
      fragmentShader: 'uniform vec3 sunDir; uniform vec3 deep; uniform vec3 shal; uniform vec3 sunCol; varying vec3 vP; varying vec3 vN;\nvoid main(){\n vec3 col = mix(deep, shal, 0.30 + 0.22*(sin(vP.x*0.006+vP.z*0.004)*0.5+0.5) + 0.08*(sin(vP.x*0.021-vP.z*0.017)*0.5+0.5));\n float glint = pow(max(dot(normalize(vec3(0.0,1.0,0.0)), sunDir),0.0), 6.0);\n float sunPath = exp(-abs(vP.x*0.0012)) * 0.5;\n col += sunCol*(glint*0.25 + sunPath*0.35);\n gl_FragColor = vec4(col, 0.96); }',
      transparent: true
    });
    var ocean = new THREE.Mesh(new THREE.PlaneGeometry(S * 1.6, S * 1.6, 48, 48), oceanMat);
    ocean.rotation.x = -Math.PI / 2; ocean.position.y = 0; scene.add(ocean);
    // Sky dome + sun disc.
    var sky = new THREE.Mesh(new THREE.SphereGeometry(5200, 24, 16),
      new THREE.MeshBasicMaterial({ map: global.SW.textures.sky(), side: THREE.BackSide, fog: false }));
    scene.add(sky);
    var sun = new THREE.Mesh(new THREE.CircleGeometry(190, 32),
      new THREE.MeshBasicMaterial({ color: 0xffe9a8, fog: false }));
    sun.position.set(2800, 1500, 1800); sun.lookAt(0, 0, 0); scene.add(sun);
    // Lights.
    var hemi = new THREE.HemisphereLight(0xffd9a0, 0x2a4a6a, 0.75); scene.add(hemi);
    var dirL = new THREE.DirectionalLight(0xffc27a, 1.35);
    dirL.position.set(1400, 1600, 900); scene.add(dirL);
    scene.fog = new THREE.Fog(0xdd7a4a, 900, 4800);
    // Sea arches: half-torus rock spans standing in the shallows.
    var archMat = new THREE.MeshLambertMaterial({ color: 0x7a5240 });
    var arches = [];
    var archSpots = [[-250, -150], [420, 780], [-820, 180], [150, -950], [1050, -350]];
    archSpots.forEach(function (s) {
      var arch = new THREE.Mesh(new THREE.TorusGeometry(46, 13, 10, 20, Math.PI), archMat);
      arch.position.set(s[0], 2, s[1]); arch.rotation.z = 0; arch.rotation.y = rand() * Math.PI;
      scene.add(arch); arches.push(arch);
    });
    // Lighthouses on three islands.
    var lights = [];
    [[700, -700], [950, 450], [-950, 650]].forEach(function (s) {
      var g = new THREE.Group();
      var base = new THREE.Mesh(new THREE.CylinderGeometry(9, 12, 52, 10),
        new THREE.MeshLambertMaterial({ color: 0xf2ead8 }));
      base.position.y = 26; g.add(base);
      var band = new THREE.Mesh(new THREE.CylinderGeometry(9.6, 9.6, 8, 10),
        new THREE.MeshLambertMaterial({ color: 0xc0392b }));
      band.position.y = 34; g.add(band);
      var lamp = new THREE.Mesh(new THREE.SphereGeometry(6, 12, 10),
        new THREE.MeshBasicMaterial({ color: 0xfff2b0 }));
      lamp.position.y = 56; g.add(lamp);
      var y = heightAt(s[0], s[1]); g.position.set(s[0], Math.max(2, y), s[1]);
      scene.add(g); lights.push({ group: g, lamp: lamp, x: s[0], z: s[1] });
    });
    // Volcano smoke + lava glow on the big island.
    var smoke = [];
    var smokeTex = global.SW.textures.cloud();
    for (var i = 0; i < 10; i++) {
      var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, color: 0x8a7a72, transparent: true, opacity: 0.55, depthWrite: false }));
      sp.position.set(-650 + (rand() - 0.5) * 60, 230 + i * 16, -550 + (rand() - 0.5) * 60);
      sp.scale.set(70 + i * 8, 40 + i * 5, 1); scene.add(sp); smoke.push(sp);
    }
    var lava = new THREE.Mesh(new THREE.CircleGeometry(26, 20),
      new THREE.MeshBasicMaterial({ color: 0xff5a1f }));
    lava.rotation.x = -Math.PI / 2; lava.position.set(-650, 208, -550); scene.add(lava);
    // Clouds: billboard sprites drifting slowly.
    var clouds = [];
    var cloudTex = global.SW.textures.cloud();
    for (var i = 0; i < 26; i++) {
      var cl = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex, transparent: true, opacity: 0.75, depthWrite: false }));
      cl.position.set((rand() - 0.5) * 3800, 260 + rand() * 220, (rand() - 0.5) * 3800);
      cl.scale.set(260 + rand() * 260, 90 + rand() * 70, 1); scene.add(cl); clouds.push(cl);
    }
    // Runway strip on the home island (takeoff / landing visual).
    var runway = new THREE.Mesh(new THREE.PlaneGeometry(34, 320),
      new THREE.MeshLambertMaterial({ color: 0x3a3a44 }));
    runway.rotation.x = -Math.PI / 2; runway.position.set(0, heightAt(0, 200) + 0.6, 200);
    scene.add(runway);
    return {
      heightAt: heightAt, arches: arches, lights: lights, smoke: smoke, clouds: clouds,
      oceanMat: oceanMat, lava: lava, islands: islands,
      sky: sky, sun: sun, hemi: hemi, dirL: dirL, // exposed so presets can re-light the scene
      update: function (t, dt) {
        oceanMat.uniforms.time.value = t;
        for (var i = 0; i < clouds.length; i++) { clouds[i].position.x += dt * 3; if (clouds[i].position.x > 2000) clouds[i].position.x = -2000; }
        for (var j = 0; j < smoke.length; j++) { smoke[j].position.y += dt * 2; smoke[j].material.opacity = 0.4 + 0.2 * Math.sin(t * 0.7 + j); if (smoke[j].position.y > 420) smoke[j].position.y = 230; }
        lava.material.color.setHSL(0.05, 1, 0.5 + 0.1 * Math.sin(t * 2.2));
      }
    };
  }
  global.SW.world = { buildWorld: buildWorld };
})(window);
