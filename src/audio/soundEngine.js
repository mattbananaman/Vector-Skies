'use strict';

// Single Responsibility & Interface Segregation: Procedural Web Audio SFX, engine audio & menu synth music.
(function (root) {
  const VS = (root.VectorSkies = root.VectorSkies || {});
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

  VS.createSoundEngine = (getSettings) => {
    let audioCtx = null, noiseBuf = null;
    let engineNodes = null, musicTimer = 0, musicStep = 0, rwrTimer = 0, lockToneTimer = 0;

    const ensureAudio = () => {
      try {
        const AC = root.AudioContext || root.webkitAudioContext;
        if (!AC) return null;
        if (!audioCtx) {
          audioCtx = new AC();
          const len = Math.floor(audioCtx.sampleRate * 1.5);
          noiseBuf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
          const d = noiseBuf.getChannelData(0);
          for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        }
        if (audioCtx.state === 'suspended') {
          audioCtx.resume().then(() => {
            if (audioCtx && audioCtx.state === 'running') musicTimer = 0;
          }).catch(() => {});
        }
        return audioCtx;
      } catch { return null; }
    };

    const playSonicBoom = () => {
      if (!getSettings().sfx) return;
      const ac = ensureAudio();
      if (!ac) return;
      try {
        const t = ac.currentTime;
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(115, t);
        osc.frequency.exponentialRampToValueAtTime(24, t + 0.42);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.55, t + 0.018);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
        osc.connect(gain); gain.connect(ac.destination);
        osc.start(t); osc.stop(t + 0.58);

        const noise = ac.createBufferSource();
        noise.buffer = noiseBuf;
        const filter = ac.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(950, t);
        filter.frequency.exponentialRampToValueAtTime(120, t + 0.30);
        const nGain = ac.createGain();
        nGain.gain.setValueAtTime(0.45, t);
        nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
        noise.connect(filter); filter.connect(nGain); nGain.connect(ac.destination);
        noise.start(t); noise.stop(t + 0.34);
      } catch { /* ignore */ }
    };

    const playGunshot = gun => {
      if (!getSettings().sfx) return;
      const ac = ensureAudio();
      if (!ac || !noiseBuf) return;
      try {
        const t = ac.currentTime;
        if (gun?.brrrt) {
          // A-10 Warthog GAU-8 Avenger 30mm rotary cannon: loud, deep, bassy BRRRRRRT!
          const dur = 0.085;
          const noise = ac.createBufferSource();
          noise.buffer = noiseBuf;
          const filter = ac.createBiquadFilter();
          filter.type = 'bandpass';
          filter.frequency.setValueAtTime(640, t);
          filter.Q.value = 0.9;
          const g = ac.createGain();
          g.gain.setValueAtTime(0.36, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + dur);
          noise.connect(filter); filter.connect(g); g.connect(ac.destination);
          noise.start(t, Math.random() * 0.5, dur + 0.01);

          const osc = ac.createOscillator();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(118 + (Math.random() - 0.5) * 14, t);
          osc.frequency.exponentialRampToValueAtTime(54, t + dur);
          const og = ac.createGain();
          og.gain.setValueAtTime(0.38, t);
          og.gain.exponentialRampToValueAtTime(0.001, t + dur);
          osc.connect(og); og.connect(ac.destination);
          osc.start(t); osc.stop(t + dur + 0.01);
          return;
        }
        const heavy = (gun?.damage ?? 1) >= 3;
        const mid = (gun?.damage ?? 1) === 2;
        const dur = heavy ? 0.14 : mid ? 0.095 : 0.055;
        const noise = ac.createBufferSource();
        noise.buffer = noiseBuf;
        const filter = ac.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(heavy ? 480 : mid ? 820 : 1250, t);
        filter.Q.value = 1.2;
        const g = ac.createGain();
        g.gain.setValueAtTime(heavy ? 0.24 : mid ? 0.18 : 0.13, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        noise.connect(filter); filter.connect(g); g.connect(ac.destination);
        noise.start(t, Math.random() * 0.5, dur + 0.01);

        const osc = ac.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(heavy ? 150 : mid ? 220 : 320, t);
        osc.frequency.exponentialRampToValueAtTime(52, t + dur);
        const og = ac.createGain();
        og.gain.setValueAtTime(heavy ? 0.22 : 0.11, t);
        og.gain.exponentialRampToValueAtTime(0.001, t + dur);
        osc.connect(og); og.connect(ac.destination);
        osc.start(t); osc.stop(t + dur + 0.01);
      } catch { /* ignore */ }
    };

    const playMissileLaunch = () => {
      if (!getSettings().sfx) return;
      const ac = ensureAudio();
      if (!ac || !noiseBuf) return;
      try {
        const t = ac.currentTime;
        const noise = ac.createBufferSource();
        noise.buffer = noiseBuf;
        const filter = ac.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(340, t);
        filter.frequency.exponentialRampToValueAtTime(1600, t + 0.22);
        filter.frequency.exponentialRampToValueAtTime(420, t + 0.72);
        filter.Q.value = 1.5;
        const g = ac.createGain();
        g.gain.setValueAtTime(0.01, t);
        g.gain.linearRampToValueAtTime(0.32, t + 0.05);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.74);
        noise.connect(filter); filter.connect(g); g.connect(ac.destination);
        noise.start(t, 0, 0.76);
      } catch { /* ignore */ }
    };

    const playFlarePop = () => {
      if (!getSettings().sfx) return;
      const ac = ensureAudio();
      if (!ac || !noiseBuf) return;
      try {
        const t = ac.currentTime;
        const noise = ac.createBufferSource();
        noise.buffer = noiseBuf;
        const filter = ac.createBiquadFilter();
        filter.type = 'highpass';
        filter.frequency.setValueAtTime(1400, t);
        const g = ac.createGain();
        g.gain.setValueAtTime(0.22, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
        noise.connect(filter); filter.connect(g); g.connect(ac.destination);
        noise.start(t, Math.random() * 0.4, 0.18);
      } catch { /* ignore */ }
    };

    const playWaterSplash = () => {
      if (!getSettings().sfx) return;
      const ac = ensureAudio();
      if (!ac || !noiseBuf) return;
      try {
        const t = ac.currentTime;
        const noise = ac.createBufferSource();
        noise.buffer = noiseBuf;
        const filter = ac.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(1100, t);
        filter.frequency.exponentialRampToValueAtTime(240, t + 0.95);
        filter.Q.value = 0.7;
        const g = ac.createGain();
        g.gain.setValueAtTime(0.01, t);
        g.gain.linearRampToValueAtTime(0.42, t + 0.04);
        g.gain.exponentialRampToValueAtTime(0.001, t + 1.0);
        noise.connect(filter); filter.connect(g); g.connect(ac.destination);
        noise.start(t, 0, 1.05);
      } catch { /* ignore */ }
    };

    const playExplosion = (big = true) => {
      if (!getSettings().sfx) return;
      const ac = ensureAudio();
      if (!ac || !noiseBuf) return;
      try {
        const t = ac.currentTime;
        const dur = big ? 0.72 : 0.34;
        const noise = ac.createBufferSource();
        noise.buffer = noiseBuf;
        const filter = ac.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(big ? 580 : 900, t);
        filter.frequency.exponentialRampToValueAtTime(75, t + dur);
        const g = ac.createGain();
        g.gain.setValueAtTime(big ? 0.42 : 0.22, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        noise.connect(filter); filter.connect(g); g.connect(ac.destination);
        noise.start(t, Math.random() * 0.2, dur + 0.02);

        const sub = ac.createOscillator();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(big ? 92 : 130, t);
        sub.frequency.exponentialRampToValueAtTime(24, t + dur * 0.85);
        const sg = ac.createGain();
        sg.gain.setValueAtTime(big ? 0.38 : 0.18, t);
        sg.gain.exponentialRampToValueAtTime(0.001, t + dur * 0.85);
        sub.connect(sg); sg.connect(ac.destination);
        sub.start(t); sub.stop(t + dur);
      } catch { /* ignore */ }
    };

    const playHit = (isPlayer = false) => {
      if (!getSettings().sfx) return;
      const ac = ensureAudio();
      if (!ac) return;
      try {
        const t = ac.currentTime;
        const osc = ac.createOscillator();
        osc.type = isPlayer ? 'sawtooth' : 'triangle';
        osc.frequency.setValueAtTime(isPlayer ? 170 : 620, t);
        osc.frequency.exponentialRampToValueAtTime(isPlayer ? 55 : 280, t + 0.085);
        const g = ac.createGain();
        g.gain.setValueAtTime(isPlayer ? 0.22 : 0.12, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
        osc.connect(g); g.connect(ac.destination);
        osc.start(t); osc.stop(t + 0.095);
      } catch { /* ignore */ }
    };

    const playOverheat = () => {
      if (!getSettings().sfx) return;
      const ac = ensureAudio();
      if (!ac || !noiseBuf) return;
      try {
        const t = ac.currentTime;
        const noise = ac.createBufferSource();
        noise.buffer = noiseBuf;
        const filter = ac.createBiquadFilter();
        filter.type = 'highpass';
        filter.frequency.setValueAtTime(2400, t);
        const g = ac.createGain();
        g.gain.setValueAtTime(0.18, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
        noise.connect(filter); filter.connect(g); g.connect(ac.destination);
        noise.start(t, 0, 0.4);
      } catch { /* ignore */ }
    };

    const playUiBeep = (freq = 880, dur = 0.08, vol = 0.10, type = 'sine') => {
      if (!getSettings().sfx) return;
      const ac = ensureAudio();
      if (!ac) return;
      try {
        const t = ac.currentTime;
        const osc = ac.createOscillator();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, t);
        const g = ac.createGain();
        g.gain.setValueAtTime(vol, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        osc.connect(g); g.connect(ac.destination);
        osc.start(t); osc.stop(t + dur + 0.01);
      } catch { /* ignore */ }
    };

    const ensureEngineNodes = () => {
      const ac = audioCtx;
      if (!ac || ac.state !== 'running' || !noiseBuf || engineNodes) return engineNodes;
      try {
        const master = ac.createGain();
        master.gain.value = 0;
        master.connect(ac.destination);
        const noise = ac.createBufferSource();
        noise.buffer = noiseBuf;
        noise.loop = true;
        const nFilter = ac.createBiquadFilter();
        nFilter.type = 'bandpass';
        nFilter.frequency.value = 320;
        nFilter.Q.value = 0.9;
        const nGain = ac.createGain();
        nGain.gain.value = 0;
        noise.connect(nFilter); nFilter.connect(nGain); nGain.connect(master);
        noise.start();
        const osc = ac.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.value = 95;
        const oFilter = ac.createBiquadFilter();
        oFilter.type = 'lowpass';
        oFilter.frequency.value = 260;
        const oGain = ac.createGain();
        oGain.gain.value = 0;
        osc.connect(oFilter); oFilter.connect(oGain); oGain.connect(master);
        osc.start();
        engineNodes = { master, nFilter, nGain, osc, oFilter, oGain };
      } catch { /* ignore */ }
      return engineNodes;
    };

    const update = (dt, state) => {
      const settings = getSettings();
      const inMenu = (state.mode === 'menu' || state.mode === 'difficulty' || state.mode === 'hangar' || state.mode === 'settings') && settings.music;
      if (!audioCtx && inMenu) ensureAudio();
      if (!audioCtx || audioCtx.state !== 'running') return;
      const t = audioCtx.currentTime;

      const nodes = ensureEngineNodes();
      if (nodes) {
        const flying = state.mode === 'playing' && settings.sfx && state.player && state.player.hp > 0 && !state.propBroken;
        if (flying) {
          const thr = clamp(state.player.throttle, 0, 1);
          const wep = state.player.wep ? 1 : 0;
          nodes.master.gain.setTargetAtTime(0.16, t, 0.08);
          if (state.isProp) {
            nodes.osc.type = 'sawtooth';
            nodes.osc.frequency.setTargetAtTime(36 + thr * 42 + wep * 12 + Math.sin(state.elapsed * 22) * 1.5, t, 0.06);
            nodes.oFilter.frequency.setTargetAtTime(140 + thr * 190, t, 0.06);
            nodes.oGain.gain.setTargetAtTime(0.42 + thr * 0.28, t, 0.06);
            nodes.nFilter.frequency.setTargetAtTime(180 + thr * 220, t, 0.06);
            nodes.nGain.gain.setTargetAtTime(0.16 + thr * 0.14, t, 0.06);
          } else {
            nodes.osc.type = 'triangle';
            nodes.osc.frequency.setTargetAtTime(145 + thr * 240 + wep * 75, t, 0.07);
            nodes.oFilter.frequency.setTargetAtTime(520 + thr * 680, t, 0.07);
            nodes.oGain.gain.setTargetAtTime(0.14 + thr * 0.12, t, 0.07);
            nodes.nFilter.frequency.setTargetAtTime(240 + thr * 520 + wep * 420, t, 0.07);
            nodes.nGain.gain.setTargetAtTime(0.28 + thr * 0.36 + wep * 0.34, t, 0.06);
          }
        } else {
          nodes.master.gain.setTargetAtTime(0, t, 0.08);
        }
      }

      if (state.mode === 'playing' && settings.sfx && state.player && state.player.hp > 0) {
        if (state.incomingMissile) {
          rwrTimer -= dt;
          if (rwrTimer <= 0) {
            playUiBeep(1480, 0.065, 0.12, 'square');
            rwrTimer = 0.24;
          }
        } else rwrTimer = 0;

        if (state.lockedTarget && state.player.missiles > 0 && state.lockProgress > 0.12) {
          lockToneTimer -= dt;
          if (lockToneTimer <= 0) {
            if (state.lockProgress >= 1) {
              playUiBeep(1040, 0.09, 0.08, 'sine');
              lockToneTimer = 0.13;
            } else {
              playUiBeep(420 + state.lockProgress * 260, 0.06, 0.055, 'triangle');
              lockToneTimer = 0.26;
            }
          }
        } else lockToneTimer = 0;
      }

      if (inMenu) {
        musicTimer -= dt;
        if (musicTimer <= 0) {
          musicTimer = 0.34;
          const chords = [
            [220.00, 261.63, 329.63],
            [174.61, 220.00, 261.63],
            [196.00, 246.94, 293.66],
            [164.81, 207.65, 246.94],
          ];
          const melody = [
            440, 0, 523.25, 659.25, 587.33, 523.25, 493.88, 0,
            349.23, 0, 440, 523.25, 659.25, 0, 587.33, 523.25,
            392, 0, 493.88, 587.33, 659.25, 587.33, 523.25, 493.88,
            329.63, 0, 440, 493.88, 523.25, 0, 493.88, 0,
          ];
          const step = musicStep % 32;
          const chord = chords[Math.floor(step / 8)];
          try {
            if (step % 8 === 0) {
              for (const freq of chord) {
                const osc = audioCtx.createOscillator();
                osc.type = 'sawtooth';
                osc.frequency.setValueAtTime(freq, t);
                const flt = audioCtx.createBiquadFilter();
                flt.type = 'lowpass';
                flt.frequency.setValueAtTime(680, t);
                flt.frequency.linearRampToValueAtTime(1100, t + 1.2);
                flt.frequency.linearRampToValueAtTime(520, t + 2.65);
                const g = audioCtx.createGain();
                g.gain.setValueAtTime(0.001, t);
                g.gain.linearRampToValueAtTime(0.052, t + 0.32);
                g.gain.exponentialRampToValueAtTime(0.001, t + 2.68);
                osc.connect(flt); flt.connect(g); g.connect(audioCtx.destination);
                osc.start(t); osc.stop(t + 2.72);
              }
            }
            if (step % 2 === 0) {
              const bass = audioCtx.createOscillator();
              bass.type = 'triangle';
              bass.frequency.setValueAtTime(chord[0] * 0.5, t);
              const bg = audioCtx.createGain();
              bg.gain.setValueAtTime(0.095, t);
              bg.gain.exponentialRampToValueAtTime(0.001, t + 0.30);
              bass.connect(bg); bg.connect(audioCtx.destination);
              bass.start(t); bass.stop(t + 0.32);
            }
            const note = melody[step];
            if (note > 0) {
              const lead = audioCtx.createOscillator();
              lead.type = 'triangle';
              lead.frequency.setValueAtTime(note, t);
              const lg = audioCtx.createGain();
              lg.gain.setValueAtTime(0.001, t);
              lg.gain.linearRampToValueAtTime(0.082, t + 0.03);
              lg.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
              lead.connect(lg); lg.connect(audioCtx.destination);
              lead.start(t); lead.stop(t + 0.34);
            }
          } catch { /* ignore */ }
          musicStep++;
        }
      } else {
        musicTimer = 0.05;
      }
    };

    return {
      ensureAudio,
      playSonicBoom,
      playGunshot,
      playMissileLaunch,
      playFlarePop,
      playWaterSplash,
      playExplosion,
      playHit,
      playOverheat,
      playUiBeep,
      update,
    };
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
