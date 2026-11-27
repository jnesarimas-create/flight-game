// Procedural Web Audio: engine hum tied to airspeed, wind noise, ring chime,
// drop thud, and a soft golden-hour pad. All synthesis, no audio files.
(function (global) {
  'use strict';
  function createAudio() {
    var ctx = null, muted = false, engineOsc = null, engineGain = null, windSrc = null, windGain = null, padOsc = null;
    function ensure() {
      if (ctx) return true;
      try {
        var AC = window.AudioContext || window.webkitAudioContext;
        ctx = new AC();
        engineOsc = ctx.createOscillator(); engineOsc.type = 'sawtooth'; engineOsc.frequency.value = 55;
        var filt = ctx.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 420;
        engineGain = ctx.createGain(); engineGain.gain.value = 0.0;
        engineOsc.connect(filt); filt.connect(engineGain); engineGain.connect(ctx.destination);
        engineOsc.start();
        var len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
        for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        windSrc = ctx.createBufferSource(); windSrc.buffer = buf; windSrc.loop = true;
        var bf = ctx.createBiquadFilter(); bf.type = 'bandpass'; bf.frequency.value = 700; bf.Q.value = 0.6;
        windGain = ctx.createGain(); windGain.gain.value = 0.0;
        windSrc.connect(bf); bf.connect(windGain); windGain.connect(ctx.destination);
        windSrc.start();
        padOsc = ctx.createOscillator(); padOsc.type = 'triangle'; padOsc.frequency.value = 110;
        var pg = ctx.createGain(); pg.gain.value = 0.018;
        padOsc.connect(pg); pg.connect(ctx.destination); padOsc.start();
        return true;
      } catch (e) { ctx = null; return false; }
    }
    function blip(freq, dur, type, vol, slideTo) {
      if (!ctx || muted) return;
      try {
        var o = ctx.createOscillator(), g = ctx.createGain();
        o.type = type || 'sine'; o.frequency.setValueAtTime(freq, ctx.currentTime);
        if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
        g.gain.setValueAtTime(vol || 0.18, ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
        o.connect(g); g.connect(ctx.destination); o.start(); o.stop(ctx.currentTime + dur);
      } catch (e) {}
    }
    return {
      get muted() { return muted; },
      unlock: function () { if (ensure() && ctx.state === 'suspended') ctx.resume(); },
      setEngine: function (speed, boosting) {
        if (!ctx || muted) return;
        try {
          if (speed <= 0) { engineGain.gain.value = 0; windGain.gain.value = 0; return; }
          engineOsc.frequency.value = 42 + speed * 0.9 + (boosting ? 26 : 0);
          engineGain.gain.value = 0.05 + Math.min(0.09, speed / 1400);
          windGain.gain.value = Math.min(0.12, speed / 1100);
        } catch (e) {}
      },
      ring: function () { blip(660, 0.35, 'sine', 0.22, 990); blip(990, 0.3, 'sine', 0.14, 1320); },
      drop: function () { blip(180, 0.25, 'triangle', 0.22, 60); },
      hit: function () { blip(140, 0.4, 'square', 0.16, 50); },
      zone: function () { blip(523, 0.3, 'sine', 0.16); blip(784, 0.4, 'sine', 0.12); },
      toggleMute: function () { muted = !muted; if (ctx) { engineGain.gain.value = 0; windGain.gain.value = 0; } return muted; }
    };
  }
  global.SW.audio = { createAudio: createAudio };
})(window);
