// HUD: a 2D canvas overlay — airspeed, altitude, heading compass, artificial
// horizon, G-meter, boost gauge, mission panel, messages and the debrief card.
(function (global) {
  'use strict';
  var CFG = global.SW.CFG;
  function createHud(canvas) {
    var g = canvas.getContext('2d');
    function resize() { canvas.width = window.innerWidth; canvas.height = window.innerHeight; }
    window.addEventListener('resize', resize); resize();
    function roundRect(x, y, w, h, r) {
      g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
    }
    function panel(x, y, w, h) { g.fillStyle = 'rgba(16,10,28,0.62)'; roundRect(x, y, w, h, 10); g.fill(); g.strokeStyle = 'rgba(255,190,90,0.55)'; g.lineWidth = 1.5; g.stroke(); }
    function draw(f, missions, mode, time, screen, camMode) {
      var W = canvas.width, H = canvas.height;
      g.clearRect(0, 0, W, H);
      if (screen !== 'play' && screen !== 'paused') return;
      var st = missions.state;
      // Cockpit dash: a dark instrument strip along the bottom edge.
      if (camMode === 1) {
        var dg = g.createLinearGradient(0, H - 92, 0, H);
        dg.addColorStop(0, 'rgba(24,16,32,0)'); dg.addColorStop(0.35, 'rgba(24,16,32,0.92)'); dg.addColorStop(1, '#181020');
        g.fillStyle = dg; g.fillRect(0, H - 92, W, 92);
        g.strokeStyle = 'rgba(255,190,90,0.5)'; g.lineWidth = 2;
        g.beginPath(); g.moveTo(0, H - 92); g.lineTo(W, H - 92); g.stroke();
        g.fillStyle = '#ffd27a'; g.font = 'bold 15px Trebuchet MS, sans-serif'; g.textAlign = 'center';
        g.fillText('SW-04  ALBATROSS  •  COCKPIT', W / 2, H - 58);
        g.fillStyle = '#8affc1'; g.font = '14px Trebuchet MS, sans-serif';
        g.fillText('W/S pitch  •  A/D bank  •  Shift afterburner  •  Space airbrake  •  C camera', W / 2, H - 34);
        g.textAlign = 'left';
      }
      g.textBaseline = 'alphabetic';
      // Top-left: airspeed + altitude.
      panel(18, 16, 210, 108);
      g.fillStyle = '#ffd27a'; g.font = 'bold 30px Trebuchet MS, sans-serif';
      g.fillText(Math.round(f.speed * 3.6) + '', 34, 56);
      g.fillStyle = '#ffe9c9'; g.font = '15px Trebuchet MS, sans-serif';
      g.fillText('km/h  AIRSPEED', 34, 78);
      g.fillStyle = '#ffd27a'; g.font = 'bold 30px Trebuchet MS, sans-serif';
      g.fillText(Math.round(f.pos.y) + ' m', 34, 112);
      g.fillStyle = '#ffe9c9'; g.font = '15px Trebuchet MS, sans-serif';
      g.fillText('ALTITUDE', 138, 112);
      // Top-right: heading compass + score.
      panel(W - 228, 16, 210, 108);
      var deg = Math.round(((-f.heading * 180 / Math.PI) % 360 + 360) % 360);
      var dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
      g.fillStyle = '#ffd27a'; g.font = 'bold 30px Trebuchet MS, sans-serif';
      g.fillText(('00' + deg).slice(-3) + '° ' + dirs[Math.round(deg / 45) % 8], W - 212, 56);
      g.fillStyle = '#ffe9c9'; g.font = '15px Trebuchet MS, sans-serif';
      g.fillText('HEADING', W - 212, 78);
      g.fillStyle = '#ffd27a'; g.font = 'bold 24px Trebuchet MS, sans-serif';
      g.fillText('SCORE ' + st.score, W - 212, 112);
      // Bottom-left: artificial horizon + G.
      var cx = 120, cy = H - 110, R = 62;
      // Artificial horizon: tilts with bank, shifts with pitch.
      g.save(); g.beginPath(); g.arc(cx, cy, R, 0, 7); g.clip();
      g.translate(cx, cy); g.rotate(-f.roll); g.translate(-cx, -cy);
      g.fillStyle = '#2d5a8a'; g.fillRect(cx - R, cy - R, R * 2, R * 2);
      g.fillStyle = '#8a5a2e';
      var dy = Math.max(-R, Math.min(R, f.pitch * R * 1.4));
      g.fillRect(cx - R, cy + dy, R * 2, R * 2);
      g.restore();
      g.strokeStyle = '#ffd27a'; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.stroke();
      g.strokeStyle = '#fff'; g.beginPath(); g.moveTo(cx - 26, cy); g.lineTo(cx + 26, cy); g.stroke();
      g.fillStyle = '#ffe9c9'; g.font = '14px Trebuchet MS, sans-serif';
      // Live G (f.g); peak G is reported on the debrief card.
      g.fillText('G ' + (f.g !== undefined ? f.g : f.peakG).toFixed(1) + '  PEAK ' + f.peakG.toFixed(1), cx - 52, cy + R + 20);
      if (f.stall) { g.fillStyle = '#ff5040'; g.font = 'bold 20px Trebuchet MS, sans-serif'; g.fillText('STALL — NOSE DOWN', cx - 70, cy - R - 12); }
      // Bottom-right: boost gauge + mode.
      panel(W - 228, H - 128, 210, 110);
      g.fillStyle = '#ffe9c9'; g.font = '15px Trebuchet MS, sans-serif';
      g.fillText('AFTERBURNER  (SHIFT)', W - 212, H - 100);
      g.fillStyle = 'rgba(255,255,255,0.18)'; roundRect(W - 212, H - 90, 178, 16, 8); g.fill();
      g.fillStyle = f.boost > 0.25 ? '#ffb347' : '#ff5040'; roundRect(W - 212, H - 90, 178 * f.boost, 16, 8); g.fill();
      g.fillStyle = '#ffd27a'; g.font = 'bold 15px Trebuchet MS, sans-serif';
      g.fillText(mode === 'slalom' ? 'SLALOM  ' + st.ringsHit + '/12 RINGS' : mode === 'drop' ? 'SUPPLY DROP  ' + st.dropsHit + '/5  •  ' + st.crates + ' CRATES' : 'FREE FLIGHT', W - 212, H - 52);
      if (mode !== 'free') { g.fillStyle = '#ffe9c9'; g.font = '15px Trebuchet MS, sans-serif'; g.fillText('TIME ' + Math.max(0, Math.ceil(st.timeLeft)) + 's', W - 212, H - 32); }
      // Centre message.
      if (st.messageT > 0) {
        g.fillStyle = '#fff'; g.font = 'bold 26px Trebuchet MS, sans-serif'; g.textAlign = 'center';
        g.shadowColor = 'rgba(0,0,0,0.8)'; g.shadowBlur = 8;
        g.fillText(st.message, W / 2, 150); g.shadowBlur = 0; g.textAlign = 'left';
      }
      // Skim bonus flash (physics sets f.skimming: <= 12 m above open water).
      if (f.skimming) {
        g.fillStyle = '#7dffd4'; g.font = 'bold 20px Trebuchet MS, sans-serif'; g.textAlign = 'center';
        g.fillText('WATER SKIM +' + Math.round(f.skimTime) + 's', W / 2, 190); g.textAlign = 'left';
      }
      // Next-ring distance hint in slalom.
      if (mode === 'slalom' && st.ringIndex < st.rings.length) {
        var ring = st.rings[st.ringIndex];
        var d = Math.round(f.pos.distanceTo(ring.position));
        g.fillStyle = '#7dff9a'; g.font = 'bold 18px Trebuchet MS, sans-serif'; g.textAlign = 'center';
        g.fillText('NEXT RING ' + d + ' m', W / 2, H - 24); g.textAlign = 'left';
      }
      if (screen === 'paused') {
        g.fillStyle = 'rgba(10,6,20,0.55)'; g.fillRect(0, 0, W, H);
        g.fillStyle = '#ffd27a'; g.font = 'bold 44px Trebuchet MS, sans-serif'; g.textAlign = 'center';
        g.fillText('PAUSED', W / 2, H / 2); g.font = '18px Trebuchet MS, sans-serif'; g.fillStyle = '#ffe9c9';
        g.fillText('P / Esc to resume  •  R to restart  •  M to mute', W / 2, H / 2 + 36); g.textAlign = 'left';
      }
    }
    function drawDebrief(f, missions, mode, medal) {
      var W = canvas.width, H = canvas.height, st = missions.state;
      // Clear first: without this the translucent scrim repaints at 60 fps
      // and goes opaque within ~5 frames, blanking the 3D scene behind it.
      g.clearRect(0, 0, W, H);
      g.fillStyle = 'rgba(10,6,20,0.72)'; g.fillRect(0, 0, W, H);
      var w = 520, h = 420, x = (W - w) / 2, y = (H - h) / 2;
      panel(x, y, w, h);
      g.fillStyle = '#ffd27a'; g.font = 'bold 34px Trebuchet MS, sans-serif'; g.textAlign = 'center';
      g.fillText('FLIGHT DEBRIEF', W / 2, y + 52);
      g.fillStyle = '#ffe9c9'; g.font = '20px Trebuchet MS, sans-serif';
      var acc = mode === 'slalom' ? Math.round(st.ringsHit / 12 * 100) + '%' : mode === 'drop' ? Math.round(st.dropsHit / 5 * 100) + '%' : '—';
      var rows = [
        ['Final score', '' + st.score],
        ['Medal', medal],
        ['Accuracy', acc],
        [mode === 'slalom' ? 'Rings flown' : mode === 'drop' ? 'Supplies delivered' : 'Distance flown',
         mode === 'slalom' ? st.ringsHit + ' / 12' : mode === 'drop' ? st.dropsHit + ' / 5' : Math.round(f.distance) + ' m'],
        ['Best chain', 'x' + st.bestChain],
        ['Peak G', f.peakG.toFixed(1) + ' G'],
        ['Max airspeed', Math.round(f.maxSpeed * 3.6) + ' km/h'],
        ['Water skim time', f.skimTime.toFixed(1) + ' s']
      ];
      rows.forEach(function (r, i) {
        g.textAlign = 'left'; g.fillText(r[0], x + 40, y + 102 + i * 36);
        g.textAlign = 'right'; g.fillStyle = '#ffd27a'; g.fillText(r[1], x + w - 40, y + 102 + i * 36); g.fillStyle = '#ffe9c9';
      });
      g.textAlign = 'center'; g.font = 'bold 19px Trebuchet MS, sans-serif'; g.fillStyle = '#fff';
      g.fillText('Enter / R — fly again    •    1 / 2 / 3 — change mission', W / 2, y + h - 24);
      g.textAlign = 'left';
    }
    return { draw: draw, drawDebrief: drawDebrief, resize: resize };
  }
  global.SW.hud = { createHud: createHud };
})(window);
