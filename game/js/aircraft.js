// Aircraft: the SW-04 Albatross — twin-boom turbo-glider built from
// primitives, with a spinning propeller, navigation lights and a wake trail.
(function (global) {
  'use strict';
  function buildAircraft(scene) {
    var g = new THREE.Group();
    var bodyMat = new THREE.MeshPhongMaterial({ color: 0xf2ead8, shininess: 60 });
    var accentMat = new THREE.MeshPhongMaterial({ color: 0xff8c42, shininess: 60 });
    var darkMat = new THREE.MeshPhongMaterial({ color: 0x2a2a33, shininess: 30 });
    var glassMat = new THREE.MeshPhongMaterial({ color: 0x9fd8ff, shininess: 120, transparent: true, opacity: 0.85 });
    // Fuselage: nose cone + body.
    var nose = new THREE.Mesh(new THREE.ConeGeometry(1.1, 4.2, 12), accentMat);
    nose.rotation.x = -Math.PI / 2; nose.position.set(0, 0, -3.4); g.add(nose);
    var body = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 0.85, 5.2, 12), bodyMat);
    body.rotation.x = Math.PI / 2; body.position.set(0, 0, 0.4); g.add(body);
    var canopy = new THREE.Mesh(new THREE.SphereGeometry(0.85, 12, 10), glassMat);
    canopy.scale.set(1, 0.75, 1.7); canopy.position.set(0, 0.75, -1.2); g.add(canopy);
    // Main wing.
    var wing = new THREE.Mesh(new THREE.BoxGeometry(13.5, 0.22, 2.1), bodyMat);
    wing.position.set(0, 0.1, 0.2); g.add(wing);
    var tipL = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 2.1), accentMat);
    tipL.position.set(-6.8, 0.1, 0.2); g.add(tipL);
    var tipR = tipL.clone(); tipR.position.x = 6.8; g.add(tipR);
    // Twin booms + tailplane + twin fins.
    [-2.6, 2.6].forEach(function (x) {
      var boom = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.26, 5.4, 8), bodyMat);
      boom.rotation.x = Math.PI / 2; boom.position.set(x, 0.25, 2.6); g.add(boom);
      var fin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.9, 1.4), accentMat);
      fin.position.set(x, 1.1, 5.0); g.add(fin);
    });
    var tail = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.18, 1.3), bodyMat);
    tail.position.set(0, 0.35, 5.0); g.add(tail);
    // Propeller at the nose.
    var prop = new THREE.Group();
    var hub = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.0, 8), darkMat);
    hub.rotation.x = -Math.PI / 2; hub.position.z = -0.4; prop.add(hub);
    for (var i = 0; i < 3; i++) {
      var blade = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.4, 0.08), darkMat);
      blade.rotation.z = i * Math.PI * 2 / 3; prop.add(blade);
    }
    prop.position.set(0, 0, -5.6); g.add(prop);
    // Nav lights.
    var navL = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff2020 }));
    navL.position.set(-6.8, 0.1, 0.2); g.add(navL);
    var navR = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), new THREE.MeshBasicMaterial({ color: 0x20ff60 }));
    navR.position.set(6.8, 0.1, 0.2); g.add(navR);
    g.scale.setScalar(1.6);
    scene.add(g);
    return {
      group: g, prop: prop, wing: wing, tail: tail,
      update: function (f, dt, t) {
        g.position.copy(f.pos);
        // THREE yaw: heading 0 faces -Z; our heading is measured the same way.
        g.rotation.set(0, 0, 0);
        g.rotation.order = 'YXZ';
        g.rotation.y = f.heading;
        g.rotation.x = -f.pitch;
        g.rotation.z = f.roll;
        prop.rotation.z += dt * (6 + f.speed * 0.55);
        navL.material.color.setHex(Math.sin(t * 6) > 0 ? 0xff2020 : 0x551010);
        navR.material.color.setHex(Math.sin(t * 6) > 0 ? 0x20ff60 : 0x10551f);
      }
    };
  }
  global.SW.aircraft = { buildAircraft: buildAircraft };
})(window);
