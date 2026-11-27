// Procedural textures: every texture is drawn on a canvas at load time.
// Zero external images, zero network requests.
(function (global) {
  'use strict';
  var SW = global.SW;
  function canvasTex(w, h, draw) {
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    var t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
  }
  function skyTexture(preset) {
    // Each atmosphere preset repaints the whole sky gradient.
    var stops = {
      golden: [[0, '#241640'], [0.42, '#8a3a4a'], [0.62, '#e86a2e'], [0.78, '#ffb347'], [1, '#ffe9a8']],
      monsoon: [[0, '#10161f'], [0.42, '#2e3a4a'], [0.62, '#4a5a6a'], [0.78, '#7a8a9a'], [1, '#b8c4cc']],
      starlit: [[0, '#04040f'], [0.42, '#0e1030'], [0.62, '#1a1440'], [0.78, '#3a2a6a'], [1, '#6a4a8a']]
    }[preset] || null;
    if (!stops) stops = [[0, '#241640'], [0.42, '#8a3a4a'], [0.62, '#e86a2e'], [0.78, '#ffb347'], [1, '#ffe9a8']];
    return canvasTex(16, 512, function (g, w, h) {
      var gr = g.createLinearGradient(0, 0, 0, h);
      stops.forEach(function (s) { gr.addColorStop(s[0], s[1]); });
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    });
  }
  function terrainTexture() {
    // Sand -> grass -> rock -> dark volcanic, with speckle.
    return canvasTex(256, 256, function (g, w, h) {
      var gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, '#e8c98a'); gr.addColorStop(0.18, '#c9b06a');
      gr.addColorStop(0.38, '#5d8a3c'); gr.addColorStop(0.62, '#4a6e33');
      gr.addColorStop(0.82, '#6b4a3a'); gr.addColorStop(1, '#33241f');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      var r = SW.mulberry32(7);
      for (var i = 0; i < 2600; i++) {
        g.fillStyle = 'rgba(0,0,0,' + (r() * 0.12) + ')';
        g.fillRect(r() * w, r() * h, 2, 2);
      }
      for (var i = 0; i < 500; i++) {
        g.fillStyle = 'rgba(255,255,220,' + (r() * 0.10) + ')';
        g.fillRect(r() * w, r() * h, 2, 2);
      }
    });
  }
  function cloudTexture() {
    return canvasTex(128, 128, function (g, w, h) {
      var r = SW.mulberry32(21);
      g.clearRect(0, 0, w, h);
      for (var i = 0; i < 26; i++) {
        var x = 20 + r() * 88, y = 40 + r() * 48, rad = 12 + r() * 22;
        var gr = g.createRadialGradient(x, y, 0, x, y, rad);
        gr.addColorStop(0, 'rgba(255,240,225,0.85)'); gr.addColorStop(1, 'rgba(255,240,225,0)');
        g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill();
      }
    });
  }
  function panelTexture() {
    return canvasTex(512, 256, function (g, w, h) {
      g.fillStyle = '#14101c'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#3a2f4a'; g.lineWidth = 3; g.strokeRect(4, 4, w - 8, h - 8);
      g.fillStyle = '#ffd27a'; g.font = 'bold 20px Trebuchet MS, sans-serif';
      g.fillText('SW-04  ALBATROSS', 24, 34);
      g.fillStyle = '#8affc1'; g.font = '16px Trebuchet MS, sans-serif';
      g.fillText('GOLDEN HOUR  •  ARCHIPELAGO', 24, 58);
      g.strokeStyle = '#5a4a6a'; g.lineWidth = 2;
      for (var i = 0; i < 6; i++) { g.beginPath(); g.arc(70 + i * 72, 150, 34, 0, 7); g.stroke(); }
    });
  }
  SW.textures = { sky: skyTexture, terrain: terrainTexture, cloud: cloudTexture, panel: panelTexture };
})(window);
