'use strict';

// Single Responsibility & Dependency Inversion: War Thunder Mobile-style touch input & HUD controller.
(function (root) {
  const VS = (root.VectorSkies = root.VectorSkies || {});
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

  VS.createMobileController = ({
    ui,
    getMode,
    getSettings,
    getPlayer,
    getLockState,
    isZoomed,
    ensureAudio,
    aim,
    setSteering,
    clearSteering,
    fireMissile,
    dropBomb,
    fireRocket,
    toggleZoom,
    toggleGear,
    cycleFlaps,
    deployFlares,
    beginEject,
    togglePause,
    showNotice,
  }) => {
    let detectedTouch = false;
    let firing = false;
    let steerTouchId = null;
    let stickTouchId = null;
    let throttleTouchId = null;
    let throttleTarget = null;
    let wepActive = false;

    const isTouchDevice = () =>
      detectedTouch ||
      ('ontouchstart' in root) ||
      ((root.navigator?.maxTouchPoints ?? 0) > 0) ||
      Boolean(root.matchMedia?.('(pointer: coarse)')?.matches) ||
      /Android|iPhone|iPad|iPod|Mobile/i.test(root.navigator?.userAgent || '');

    const isEnabled = () => {
      const pref = getSettings().mobileControls;
      return pref === 'on' || (pref === 'auto' && isTouchDevice());
    };

    const resetStickVisual = () => {
      ui.mobStick?.classList.remove('active');
      if (ui.mobStickKnob) ui.mobStickKnob.style.transform = 'translate(0px, 0px)';
    };

    const syncHud = () => {
      if (!ui.mobileHud) return;
      const show = getMode() === 'playing' && isEnabled();
      ui.mobileHud.hidden = !show;
      ui.main?.classList?.toggle('mobile-active', show);
      const player = getPlayer();
      if (!show || !player) return;

      const pct = player.wep || wepActive ? 100 : Math.round(player.throttle * 100);
      if (ui.mobThrottleFill) {
        ui.mobThrottleFill.style.height = `${pct}%`;
        ui.mobThrottleFill.classList.toggle('wep', Boolean(player.wep || wepActive));
      }
      if (ui.mobThrottleKnob) {
        ui.mobThrottleKnob.style.bottom = `calc(${pct}% - 7px)`;
      }
      if (ui.mobThrottle) ui.mobThrottle.setAttribute('aria-valuenow', String(player.wep || wepActive ? 105 : pct));
      if (ui.mobThrottleVal) {
        ui.mobThrottleVal.textContent = (player.wep || wepActive) ? 'WEP' : `${pct}%`;
      }
      if (ui.mobGear) ui.mobGear.classList.toggle('active', player.gearDown || player.gearDeploy > 0.05);
      if (ui.mobFlaps) ui.mobFlaps.classList.toggle('active', player.flapIndex > 0);
      if (ui.mobZoom) ui.mobZoom.classList.toggle('active', Boolean(isZoomed?.()));
      if (ui.mobAttack) ui.mobAttack.classList.toggle('active', firing);
      if (ui.mobBomb) {
        const hasBombs = (player.maxBombs ?? 0) > 0;
        ui.mobBomb.hidden = !hasBombs;
        if (hasBombs) {
          ui.mobBomb.textContent = player.stats.isNuke ? `NUKE\n(${player.bombs ?? 0})` : `BOMB\n(${player.bombs ?? 0})`;
          if (ui.mobMissile) ui.mobMissile.hidden = player.maxMissiles <= 0;
        } else if (ui.mobMissile) {
          ui.mobMissile.hidden = false;
        }
      }
      if (ui.mobRocket) {
        const hasRkts = (player.maxRockets ?? 0) > 0;
        ui.mobRocket.hidden = !hasRkts;
        if (hasRkts) ui.mobRocket.textContent = `RKT\n${player.rockets ?? 0}`;
      }
      if (ui.mobMissile) {
        const { lockedTarget, lockProgress } = getLockState();
        const armed = player.weapon === 'missile';
        const locked = armed && Boolean(lockedTarget) && lockProgress >= 1;
        ui.mobMissile.classList.toggle('armed', armed && !locked);
        ui.mobMissile.classList.toggle('locked', locked);
        ui.mobMissile.textContent = !player.maxMissiles
          ? 'NO MSL'
          : locked ? `LOCK!\n(${player.missiles})`
          : armed ? `FIRE\nMSL (${player.missiles})`
          : `MSL\n(${player.missiles})`;
      }
    };

    const resetTransient = () => {
      firing = false;
      steerTouchId = null;
      stickTouchId = null;
      throttleTouchId = null;
      resetStickVisual();
    };

    const clearThrottleOverride = () => {
      throttleTarget = null;
      wepActive = false;
    };

    const setThrottleFromClientY = clientY => {
      if (!ui.mobThrottle) return;
      const rect = ui.mobThrottle.getBoundingClientRect();
      const frac = clamp((rect.bottom - clientY) / Math.max(1, rect.height), 0, 1);
      const v = Math.round(frac * 105);
      wepActive = v >= 100;
      throttleTarget = Math.min(1, v / 100);
      const player = getPlayer();
      if (player) player.throttle = throttleTarget;
      syncHud();
    };

    const updateStickFromPoint = (clientX, clientY) => {
      if (!ui.mobStick) return;
      const rect = ui.mobStick.getBoundingClientRect();
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;
      const maxR = Math.max(18, rect.width * 0.36);
      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxR) {
        dx = (dx / dist) * maxR;
        dy = (dy / dist) * maxR;
      }
      if (ui.mobStickKnob) {
        ui.mobStickKnob.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
      }
      const nx = clamp(dx / maxR, -1, 1);
      const rawY = clamp(-dy / maxR, -1, 1);
      const ny = getSettings().invertY ? -rawY : rawY;
      setSteering?.(nx, ny);
    };

    const bindEvents = () => {
      root.document.addEventListener('touchstart', () => {
        if (!detectedTouch) { detectedTouch = true; syncHud(); }
        ensureAudio();
      }, { passive: true });

      if (ui.flight) {
        ui.flight.addEventListener('touchstart', e => { if (getMode() === 'playing') e.preventDefault(); }, { passive: false });
        ui.flight.addEventListener('touchmove', e => { if (getMode() === 'playing') e.preventDefault(); }, { passive: false });
      }

      if (ui.mobStick) {
        ui.mobStick.addEventListener('pointerdown', e => {
          e.preventDefault(); e.stopPropagation();
          ensureAudio();
          if (getMode() !== 'playing') return;
          stickTouchId = e.pointerId;
          ui.mobStick.classList.add('active');
          try { ui.mobStick.setPointerCapture(e.pointerId); } catch { /* iOS Safari fallback */ }
          updateStickFromPoint(e.clientX, e.clientY);
        });
        ui.mobStick.addEventListener('pointermove', e => {
          if (e.pointerId !== stickTouchId) return;
          e.preventDefault(); e.stopPropagation();
          updateStickFromPoint(e.clientX, e.clientY);
        });
        const releaseStick = e => {
          if (e.pointerId !== stickTouchId) return;
          stickTouchId = null;
          resetStickVisual();
          clearSteering();
        };
        for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) {
          ui.mobStick.addEventListener(ev, releaseStick);
        }
      }

      if (ui.mobThrottle) {
        ui.mobThrottle.addEventListener('pointerdown', e => {
          e.preventDefault(); e.stopPropagation();
          ensureAudio();
          throttleTouchId = e.pointerId;
          try { ui.mobThrottle.setPointerCapture(e.pointerId); } catch { /* iOS Safari fallback */ }
          setThrottleFromClientY(e.clientY);
        });
        ui.mobThrottle.addEventListener('pointermove', e => {
          if (e.pointerId !== throttleTouchId) return;
          e.preventDefault(); e.stopPropagation();
          setThrottleFromClientY(e.clientY);
        });
        for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) {
          ui.mobThrottle.addEventListener(ev, e => {
            if (e.pointerId === throttleTouchId) throttleTouchId = null;
          });
        }
        ui.mobThrottle.addEventListener('touchstart', e => {
          e.preventDefault(); e.stopPropagation();
          if (e.touches[0]) setThrottleFromClientY(e.touches[0].clientY);
        }, { passive: false });
        ui.mobThrottle.addEventListener('touchmove', e => {
          e.preventDefault(); e.stopPropagation();
          if (e.touches[0]) setThrottleFromClientY(e.touches[0].clientY);
        }, { passive: false });
      }

      if (ui.mobAttack) {
        const startAttack = e => {
          e.preventDefault(); e.stopPropagation();
          ensureAudio();
          if (getMode() !== 'playing') return;
          const player = getPlayer();
          if (player && player.weapon !== 'gun') player.weapon = 'gun';
          firing = true;
          syncHud();
        };
        const stopAttack = e => {
          e.stopPropagation();
          firing = false;
          syncHud();
        };
        ui.mobAttack.addEventListener('pointerdown', startAttack);
        for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) ui.mobAttack.addEventListener(ev, stopAttack);
      }

      if (ui.mobMissile) {
        ui.mobMissile.addEventListener('pointerdown', e => {
          e.preventDefault(); e.stopPropagation();
          ensureAudio();
          const player = getPlayer();
          if (getMode() !== 'playing' || !player) return;
          if (player.maxMissiles <= 0) { showNotice('NO MISSILES ON THIS AIRCRAFT', 1.4, '#f7b496'); return; }
          if (player.weapon !== 'missile') {
            player.weapon = 'missile';
            showNotice('WEAPON: MISSILE SELECTED — TAP AGAIN TO FIRE', 1.8, '#ffe08a');
          } else {
            fireMissile();
          }
          syncHud();
        });
      }

      if (ui.mobBomb) {
        ui.mobBomb.addEventListener('pointerdown', e => {
          e.preventDefault(); e.stopPropagation();
          ensureAudio();
          if (getMode() === 'playing') dropBomb?.();
          syncHud();
        });
      }
      if (ui.mobRocket) {
        ui.mobRocket.addEventListener('pointerdown', e => {
          e.preventDefault(); e.stopPropagation();
          ensureAudio();
          if (getMode() === 'playing') fireRocket?.();
          syncHud();
        });
      }
      if (ui.mobZoom) {
        ui.mobZoom.addEventListener('pointerdown', e => {
          e.preventDefault(); e.stopPropagation();
          ensureAudio();
          if (getMode() === 'playing') toggleZoom?.();
          syncHud();
        });
      }
      if (ui.mobGear) {
        ui.mobGear.addEventListener('pointerdown', e => {
          e.preventDefault(); e.stopPropagation();
          if (getMode() === 'playing') toggleGear();
          syncHud();
        });
      }
      if (ui.mobFlaps) {
        ui.mobFlaps.addEventListener('pointerdown', e => {
          e.preventDefault(); e.stopPropagation();
          if (getMode() === 'playing') cycleFlaps();
          syncHud();
        });
      }
      if (ui.mobFlares) {
        ui.mobFlares.addEventListener('pointerdown', e => {
          e.preventDefault(); e.stopPropagation();
          if (getMode() === 'playing') deployFlares();
        });
      }
      if (ui.mobEject) {
        ui.mobEject.addEventListener('pointerdown', e => {
          e.preventDefault(); e.stopPropagation();
          if (getMode() === 'playing') beginEject();
        });
      }
      if (ui.mobPause) {
        ui.mobPause.addEventListener('pointerdown', e => {
          e.preventDefault(); e.stopPropagation();
          togglePause();
        });
      }
    };

    const handleFlightPointerDown = event => {
      if (event.pointerType === 'touch') { detectedTouch = true; syncHud(); }
      if (event.pointerType !== 'touch' && !isEnabled()) return false;
      if (stickTouchId !== null || steerTouchId !== null) return true;
      steerTouchId = event.pointerId;
      try { ui.flight.setPointerCapture(event.pointerId); } catch { /* ignore */ }
      aim(event);
      return true;
    };

    const handleFlightPointerMove = event => {
      if (event.pointerId !== steerTouchId) return false;
      aim(event);
      return true;
    };

    const handleFlightPointerUp = event => {
      if (event.pointerId !== steerTouchId) return false;
      steerTouchId = null;
      clearSteering();
      return true;
    };

    bindEvents();

    return {
      isEnabled,
      isFiring: () => firing,
      getThrottleTarget: () => throttleTarget,
      isWepActive: () => wepActive,
      clearThrottleOverride,
      resetTransient,
      syncHud,
      handleFlightPointerDown,
      handleFlightPointerMove,
      handleFlightPointerUp,
    };
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
