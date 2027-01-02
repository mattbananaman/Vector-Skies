'use strict';

const ui = Object.fromEntries(['main', 'flight', 'panel', 'heading', 'message', 'action', 'specialModeBtn', 'specialModePanel', 'gafPlaneGrid', 'gafLoadoutBar', 'gafLoadoutTitle', 'gafLoadoutOpts', 'gafLaunch', 'gafBack', 'mainMenuBtn', 'map', 'score', 'best', 'wave', 'throttle', 'altitude', 'airspeed', 'flaps', 'gear', 'damage', 'pause', 'fullscreenBtn', 'menuFullscreen', 'menuHangarCanvas', 'menuPbrCanvas', 'menuPlaneName', 'menuPlaneSub', 'difficultyPanel', 'diffEasy', 'diffNormal', 'diffHard', 'diffInsane', 'diffFlight', 'diffBack', 'hangar', 'hangarPanel', 'hangarPreviewWrap', 'airframe', 'preview', 'hangarPbrCanvas', 'equip', 'back', 'nation', 'nationTabs', 'techTree', 'livery', 'accent', 'stickerChips', 'stickerColor', 'partChips', 'partColor', 'clearPartColor', 'savePaint', 'resetPaint', 'saveStatus', 'settingsBtn', 'settingsPanel', 'settingsTabGeneral', 'settingsTabControls', 'settingsGeneralPane', 'settingsControlsPane', 'setQuality', 'setFov', 'setFovVal', 'setBrightness', 'setBrightnessVal', 'setShadows', 'setWeatherFx', 'setMobileControls', 'setSens', 'setSensVal', 'setInvertY', 'setSfx', 'setMusic', 'settingsReset', 'settingsBack', 'mobileHud', 'mobThrottle', 'mobThrottleFill', 'mobThrottleKnob', 'mobThrottleVal', 'mobStick', 'mobStickKnob', 'mobZoom', 'mobRocket', 'mobBomb', 'mobGear', 'mobFlaps', 'mobFlares', 'mobEject', 'mobPause', 'mobMissile', 'mobAttack'].map(id => [id, document.getElementById(id)]));
const ctx = ui.flight.getContext('2d');
const preview = ui.preview.getContext('2d');
const menuHangarCtx = ui.menuHangarCanvas?.getContext('2d');
let width = ui.flight.width, height = ui.flight.height;
const keys = new Set();
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const range = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const wrapAngle = angle => Math.atan2(Math.sin(angle), Math.cos(angle));
const wepCapacity = 60;
const wepRecovery = 30;
const enemyLimit = 2;
const VS = window.VectorSkies || {};
const difficulties = VS.DIFFICULTIES;
let selectedDifficulty = 'normal';
const diffCfg = () => VS.getDifficultyConfig(selectedDifficulty);
const maxEnemies = () => {
  if (diffCfg().freeFlight) return 0;
  const base = aircraftInfo[selectedJet]?.tier === 1 ? Math.min(5, 3 + Math.floor(wave / 2)) : enemyLimit;
  return Math.max(1, base + diffCfg().enemyCapAdd);
};
const radarRange = 5200;
const partNames = { leftWing: 'Left wing', rightWing: 'Right wing', engine: 'Engine', propeller: 'Propeller', rudder: 'Rudder', flaps: 'Flaps' };
const wingSweepModes = [
  { name: 'STRAIGHT', sweep: 0.0, desc: 'FULLY STRAIGHT (20° · MAX TURN)' },
  { name: 'SLIGHT SWEEP', sweep: 0.48, desc: 'SLIGHT SWEEP (42° · BALANCED)' },
  { name: 'FULL SWEEP', sweep: 1.0, desc: 'FULL SWEEP (68° · MAX SPEED)' },
];
const flapModes = [
  { name: 'RAISED', deploy: 0, drag: 0, lift: 0, stallDrop: 0 },
  { name: 'COMBAT', deploy: 0.3, drag: 7, lift: 0.14, stallDrop: 8 },
  { name: 'TAKEOFF', deploy: 0.62, drag: 16, lift: 0.28, stallDrop: 16 },
  { name: 'LANDING', deploy: 1, drag: 30, lift: 0.42, stallDrop: 24 },
];
const maps = VS.MAPS;
const mapIds = Object.keys(maps);
const weathers = VS.WEATHERS;
const weatherIds = Object.keys(weathers);
let currentWeather = weathers.sunny;
let lightningTimer = 5, lightningFlash = 0, lightningBolt = null;

let currentMap = maps.temperate;
let lastMapId = null;
let mapSeed = 101;
let homeBase = null;
let destroyedObjects = new Set();
let objectHealth = new Map();
let destroyedBases = new Set();
let buildingDebris = [];
let groundTargets = [];
let groundTargetSpawn = 0;
let bombs = [];
let bombCooldown = 0;
let rockets = [];
let rocketCooldown = 0;
let nukeClouds = [];
let nukeFlash = 0;
let gafMission = null;
let gafSelectedJet = 'a10';
const gafLoadoutSelection = { a10: 'mixed', b2: 'bombs', tu95: 'bombs', su25: 'mixed', canberra: 'mixed', baeharrier: 'bombs' };
const gafLoadouts = {
  a10: [
    { id: 'bombs', label: 'Standard Bombs', desc: '12× Mk 82 500lb', bombs: 12, bombName: 'Mk 82 500lb', bombDamage: 150, bombRadius: 95, rockets: 0 },
    { id: 'mixed', label: 'Rockets + Bombs', desc: '24× Hydra 70 Rockets + 8× Mk 82', bombs: 8, bombName: 'Mk 82 500lb', bombDamage: 150, bombRadius: 95, rockets: 24, rocketName: 'Hydra 70' },
    { id: 'rockets', label: 'Heavy Rocket Pods', desc: '48× Hydra 70 Rockets + 4× Mk 82', bombs: 4, bombName: 'Mk 82 500lb', bombDamage: 150, bombRadius: 95, rockets: 48, rocketName: 'Hydra 70' },
  ],
  b2: [
    { id: 'bombs', label: 'Heavy JDAM Carpet', desc: '24× GBU-31 JDAM Bombs', bombs: 24, bombName: 'GBU-31 JDAM', bombDamage: 260, bombRadius: 145, rockets: 0 },
    { id: 'nuke', label: '☢️ Tactical Nuke', desc: '1× B83 Nuke (Wipes entire target!)', bombs: 1, bombName: 'B83 NUKE', bombDamage: 9999, bombRadius: 520, rockets: 0, isNuke: true },
  ],
  tu95: [
    { id: 'bombs', label: 'Heavy Carpet Bombs', desc: '20× FAB-500 Bombs', bombs: 20, bombName: 'FAB-500', bombDamage: 220, bombRadius: 130, rockets: 0 },
    { id: 'nuke', label: '☢️ Tactical Nuke', desc: '1× RDS-37 Nuke (Wipes entire target!)', bombs: 1, bombName: 'RDS-37 NUKE', bombDamage: 9999, bombRadius: 520, rockets: 0, isNuke: true },
  ],
  su25: [
    { id: 'bombs', label: 'Standard Bombs', desc: '12× FAB-250 Bombs', bombs: 12, bombName: 'FAB-250', bombDamage: 145, bombRadius: 92, rockets: 0 },
    { id: 'mixed', label: 'Rockets + Bombs', desc: '24× S-8 Rockets + 8× FAB-250', bombs: 8, bombName: 'FAB-250', bombDamage: 145, bombRadius: 92, rockets: 24, rocketName: 'S-8 Rocket' },
    { id: 'rockets', label: 'Heavy Rocket Pods', desc: '48× S-8 Rockets + 4× FAB-250', bombs: 4, bombName: 'FAB-250', bombDamage: 145, bombRadius: 92, rockets: 48, rocketName: 'S-8 Rocket' },
  ],
  canberra: [
    { id: 'bombs', label: 'Standard Bombs', desc: '14× 1,000lb GP Bombs', bombs: 14, bombName: '1,000lb GP', bombDamage: 170, bombRadius: 105, rockets: 0 },
    { id: 'mixed', label: 'Rockets + Bombs', desc: '18× RP-3 Rockets + 10× 1,000lb', bombs: 10, bombName: '1,000lb GP', bombDamage: 170, bombRadius: 105, rockets: 18, rocketName: 'RP-3 Rocket' },
    { id: 'rockets', label: 'Heavy Rocket Pods', desc: '36× RP-3 Rockets + 6× 1,000lb', bombs: 6, bombName: '1,000lb GP', bombDamage: 170, bombRadius: 105, rockets: 36, rocketName: 'RP-3 Rocket' },
  ],
  baeharrier: [
    { id: 'bombs', label: 'Paveway Precision', desc: '10× Paveway II Bombs', bombs: 10, bombName: 'Paveway II', bombDamage: 155, bombRadius: 95, rockets: 0 },
    { id: 'heavy', label: 'Heavy Bomb Load', desc: '16× Mk 82 Bombs', bombs: 16, bombName: 'Mk 82 500lb', bombDamage: 145, bombRadius: 92, rockets: 0 },
  ],
};
let lastStandardJet = 'f16';
const isHarrier = (id = selectedJet) => id === 'harrier' || id === 'baeharrier' || id === 'f35b';
const isSwingWingJet = (id = selectedJet) => id === 'f14' || id === 'tornado';
let hillCache = new Map();
let siteSectorCache = new Map();
let structureCache = new Map();

const gearClearance = 4.7;
let mode = 'menu', player, enemies, shots, missiles, flares, sparks, wingTrails = [], waterWakes = [], elapsed, score, wave, spawn, cooldown, missileCooldown, shield, crashTime;
// Sound service delegated to SOLID src/audio/soundEngine.js
const sound = VS.createSoundEngine(() => settings);
const {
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
} = sound;

function updateAudio(dt) {
  sound.update(dt, {
    mode,
    player,
    elapsed,
    isProp: Boolean(airframes[selectedJet]?.prop),
    propBroken: Boolean(player && broken(player, 'propeller')),
    incomingMissile: Boolean(player && missiles.some(m => !m.friendly && m.target?.ref === player)),
    lockedTarget,
    lockProgress,
  });
}
let zoomed = false, zoomLevel = 0, lockedTarget = null, lockProgress = 0, currentLockDuration = 1.6;
let camZoom = 1, camZoomTarget = 1, hangarZoom = 1, hangarZoomTarget = 1, menuZoom = 1, menuZoomTarget = 1;
let missileCam = false;
const missileLockTime = 1.6;
let wreck, ejection, hitNotice, killNotice, systemNotice, contactTime;
let groundFire, alliedFire, siteLaunches;
let steeringTarget, lookTarget, firePointer;
let selectedJet = 'f16', previewJet = 'f16', hangarFrom = 'menu', settingsFrom = 'menu', previewAngle = 0.55;
let liveries = Object.create(null), draftLivery;
// High-score persistence delegated to SOLID src/services/scoreService.js (localStorage + optional SQLite API)
const scoreService = VS.createScoreService();
function loadHighScores() {
  scoreService.loadLocal();
  scoreService.syncFromBackend(() => {
    if (ui.best) ui.best.textContent = `BEST ${planeBest(selectedJet)}`;
  });
}
function planeBest(id = selectedJet) {
  return scoreService.getBest(id);
}
function recordHighScore(id = selectedJet, value = score) {
  return scoreService.record(id, value, { difficulty: selectedDifficulty, wave });
}
// Settings store & mobile touch controller delegated to SOLID src/config/settings.js & src/input/mobileControls.js
const settingsStore = VS.createSettingsStore();
const defaultSettings = VS.DEFAULT_SETTINGS;
let settings = settingsStore.state;
let mobileCtrl = null;
const syncMobileHud = () => mobileCtrl?.syncHud();

function applySettings() {
  baseFocal = (width / 2) / Math.tan((clamp(settings.fov, 75, 105) * Math.PI / 180) / 2);
  zoomFocal = baseFocal * 2.2;
  focal = baseFocal + (zoomFocal - baseFocal) * zoomLevel;
  mouseSensitivity = clamp(settings.sensitivity, 0.6, 2.2);
  if (ui.setQuality) ui.setQuality.value = settings.quality;
  if (ui.setFov) ui.setFov.value = String(settings.fov);
  if (ui.setFovVal) ui.setFovVal.textContent = `${settings.fov}°`;
  const brightPct = clamp(Math.round(settings.brightness ?? 100), 50, 150);
  VS.brightness = brightPct / 100;
  if (typeof canvas !== 'undefined' && canvas?.style) canvas.style.filter = brightPct === 100 ? '' : `brightness(${(0.55 + 0.45 * (brightPct / 100)).toFixed(2)})`;
  if (ui.setBrightness) ui.setBrightness.value = String(brightPct);
  if (ui.setBrightnessVal) ui.setBrightnessVal.textContent = `${brightPct}%`;
  if (ui.setShadows) ui.setShadows.checked = Boolean(settings.shadows);
  if (ui.setWeatherFx) ui.setWeatherFx.checked = Boolean(settings.weatherFx);
  if (ui.setMobileControls) ui.setMobileControls.value = settings.mobileControls;
  if (ui.setSens) ui.setSens.value = String(settings.sensitivity);
  if (ui.setSensVal) ui.setSensVal.textContent = `${Number(settings.sensitivity).toFixed(2)}×`;
  if (ui.setInvertY) ui.setInvertY.checked = Boolean(settings.invertY);
  if (ui.setSfx) ui.setSfx.checked = Boolean(settings.sfx);
  if (ui.setMusic) ui.setMusic.checked = Boolean(settings.music);
  syncMobileHud();
}

function loadSettings() {
  settings = settingsStore.load();
  applySettings();
}

function saveSettings() {
  settingsStore.save();
}

function showNotice(text, duration = 2.4, color = '#d8f3ff') {
  systemNotice = { text, until: elapsed + duration, color };
}

function pickRandomMap() {
  const chosenEl = typeof document !== 'undefined' ? document.getElementById('mapChoice') : null;
  const requested = chosenEl?.value;
  let chosen;
  if (requested && requested !== 'random' && maps[requested]) {
    chosen = requested;
  } else {
    const choices = mapIds.filter(id => id !== lastMapId);
    chosen = choices[Math.floor(Math.random() * choices.length)];
  }
  lastMapId = chosen;
  currentMap = maps[chosen];
  mapSeed = Math.floor(Math.random() * 89000) + 1000;
  currentWeather = weathers[weatherIds[Math.floor(Math.random() * weatherIds.length)]];
  lightningTimer = 3 + Math.random() * 6;
  lightningFlash = 0;
  lightningBolt = null;
}

function reset(changeMap = false) {
  if (changeMap || !lastMapId) pickRandomMap();
  destroyedObjects = new Set();
  objectHealth = new Map();
  destroyedBases = new Set();
  buildingDebris = [];
  groundTargets = [];
  groundTargetSpawn = 0;
  hillCache = new Map();
  siteSectorCache = new Map();
  structureCache = new Map();
  const spawnSpan = currentMap.oceanRadius ? Math.min(2400, currentMap.oceanRadius * 0.42) : 9000;
  const spawnX = (Math.random() - 0.5) * spawnSpan;
  const spawnZ = (Math.random() - 0.5) * spawnSpan;
  const spawnYaw = (Math.random() - 0.5) * Math.PI * 2;
  // Place a guaranteed Allied Airbase ahead in a randomized direction & distance (kept on dry island land for ocean maps)
  const baseAngle = spawnYaw + (diffCfg().groundAttack ? (Math.random() < 0.5 ? -0.9 : 0.9) : (Math.random() - 0.5) * 0.7);
  const baseDist = currentMap.oceanRadius ? Math.min(1800, currentMap.oceanRadius * 0.36)
    : (diffCfg().groundAttack ? (2400 + Math.random() * 800) : (4400 + Math.random() * 1800));
  let baseX = Math.round(spawnX + Math.sin(baseAngle) * baseDist);
  let baseZ = Math.round(spawnZ + Math.cos(baseAngle) * baseDist);
  if (currentMap.oceanRadius) {
    const maxR = currentMap.oceanRadius * 0.48;
    const br = Math.hypot(baseX, baseZ);
    if (br > maxR) { baseX = Math.round(baseX * maxR / br); baseZ = Math.round(baseZ * maxR / br); }
  }
  homeBase = { ...dryAirfield(baseX, baseZ), base: true, allied: true, seed: mapSeed + 77, name: 'ALLIED AIRBASE', home: true };
  const stats = statsFor(selectedJet);
  const spawnGround = terrainHeight(spawnX, spawnZ);
  const maxHits = Math.max(6, Math.round(stats.hull * 1.25));
  player = { x: spawnX, y: spawnGround + 1000, z: spawnZ, yaw: spawnYaw, pitch: 0, velYaw: spawnYaw, velPitch: 0, camYaw: spawnYaw, camPitch: 0, noseLeadYaw: 0, noseLeadPitch: 0, noseTurn: 0, noseClimb: 0, bodyTurn: 0, justFlipped: false, hp: maxHits, maxHp: maxHits, hitsTaken: 0, maxHits, stats, throttle: 0.65, bank: 0,
    speed: (airframes[selectedJet]?.prop ? 72 : 135) + (stats.speed - (airframes[selectedJet]?.prop ? 72 : 135)) * 0.65, stalled: false,
    ammo: stats.ammo, maxAmmo: stats.ammo, gunReload: 0, gunHeat: 0, gunOverheated: false,
    missiles: stats.missiles, maxMissiles: stats.missiles, missileReload: 0, weapon: 'gun', missileSide: 1,
    bombs: stats.bombs ?? 0, maxBombs: stats.bombs ?? 0, bombReload: 0,
    rockets: stats.rockets ?? 0, maxRockets: stats.rockets ?? 0, rocketReload: 0,
    flares: stats.flares, maxFlares: stats.flares, flareCooldown: 0, flareReload: 0,
    gForce: 1, gStrain: 0, bulletHoles: [], grime: 0, dust: 0, wetness: 0, frost: 0,
    mach: 0, supersonic: false, sonicBoomTime: 0, vaporCone: 0, wingVapor: 0,
    wep: false, wepRemaining: stats.wepCap, wepCooldown: 0, damage: {}, upset: null,
    flapIndex: 0, flapDeploy: 0, wingSweepIndex: 0, wingSweep: 0, vtol: false, vtolBlend: 0, vtolVy: 0, vtolSpool: 0, vtolCapWarn: 0, ctrlYaw: 0, ctrlPitch: 0, ctrlRoll: 0, gearDown: false, gearDeploy: 0, gearCompression: 0, gearVel: 0, grounded: false, landed: false, bellyLanded: false, abandonTimer: 0, treeCooldown: 0, repairProgress: 0 };
  ejection = null;
  wingTrails = [];
  waterWakes = [];
  dirtTracks.length = 0;
  enemies = []; shots = []; missiles = []; flares = []; sparks = []; bombs = []; rockets = []; nukeClouds = [];
  elapsed = score = cooldown = missileCooldown = bombCooldown = rocketCooldown = nukeFlash = shield = crashTime = 0;
  gafMission = null;
  lockedTarget = null; lockProgress = 0;
  wave = 1; spawn = 0.55; contactTime = 0; hitNotice = null; killNotice = null; systemNotice = null; wreck = null;
  groundFire = 0; alliedFire = 0; siteLaunches = 0;
  zoomed = false; zoomLevel = 0; focal = baseFocal;
  camZoom = 1; camZoomTarget = 1;
  missileCam = false;
  const dCfg = diffCfg();
  if (dCfg.groundAttack) {
    spawnGafMission();
    if (gafMission?.hasEnemyAir) {
      for (let i = 0; i < dCfg.startEnemies; i++) spawnEnemy();
    }
  } else if (!dCfg.freeFlight) {
    for (let i = 0; i < dCfg.startGround; i++) spawnGroundTarget();
    spawnGroundTarget(true);
    const initialEnemies = aircraftInfo[selectedJet]?.tier === 1 ? Math.max(2, dCfg.startEnemies) : dCfg.startEnemies;
    for (let i = 0; i < initialEnemies; i++) spawnEnemy();
  }
  spawn = 2.4 * dCfg.spawnIntervalMult;
  if (ui.map) ui.map.textContent = `MAP ${currentMap.name} · ${currentWeather.name} · ${dCfg.name}`;
  if (changeMap) showNotice(`${dCfg.name} · MAP: ${currentMap.name} · ${currentWeather.name}`, 2.8, dCfg.color);
  updateThrottleDisplay();
  updateFlightSystemsDisplay();
  updateAltitude();
  hud();
}

function updateFlightSystemsDisplay() {
  const flapText = broken(player, 'flaps') ? 'FLAPS DAMAGED' : `FLAPS ${flapModes[player.flapIndex].name}`;
  if (ui.flaps.textContent !== flapText) ui.flaps.textContent = flapText;
  ui.flaps.classList.toggle('active', player.flapIndex > 0 && !broken(player, 'flaps'));
  const gearText = player.gearDeploy >= 0.95 ? 'GEAR DOWN'
    : player.gearDeploy <= 0.05 ? 'GEAR UP'
    : player.gearDown ? 'GEAR EXTENDING' : 'GEAR RETRACTING';
  if (ui.gear.textContent !== gearText) ui.gear.textContent = gearText;
  ui.gear.classList.toggle('active', player.gearDown || player.gearDeploy > 0.05);
}

function cycleFlaps() {
  if (mode !== 'playing') return;
  if (broken(player, 'flaps')) {
    showNotice('FLAPS DAMAGED', 2, '#ffb696');
    updateFlightSystemsDisplay();
    return;
  }
  player.flapIndex = (player.flapIndex + 1) % flapModes.length;
  showNotice(`FLAPS: ${flapModes[player.flapIndex].name}`, 2.3, '#c8f0ff');
  updateFlightSystemsDisplay();
}

function toggleGear() {
  if (mode !== 'playing') return;
  if (airframes[selectedJet]?.gear?.noGear) {
    showNotice('NO RETRACTABLE GEAR — LANDS ON VENTRAL SKID', 2.2, '#ffd6a0');
    return;
  }
  if (player.grounded) {
    showNotice('GEAR LOCKED ON GROUND', 2, '#ffd6a0');
    return;
  }
  player.gearDown = !player.gearDown;
  showNotice(player.gearDown ? 'LANDING GEAR: EXTENDING' : 'LANDING GEAR: RETRACTING', 2.3, '#c8f0ff');
  updateFlightSystemsDisplay();
}

function toggleWingSweep() {
  if (mode !== 'playing') return;
  if (!isSwingWingJet()) {
    showNotice('VARIABLE SWEEP WINGS: F-14 & TORNADO ADV ONLY [I]', 1.8, '#ffd27a');
    return;
  }
  player.wingSweepIndex = ((player.wingSweepIndex ?? 0) + 1) % wingSweepModes.length;
  const wm = wingSweepModes[player.wingSweepIndex];
  playUiBeep(520 + player.wingSweepIndex * 140, 0.09, 0.09, 'triangle');
  showNotice(`${selectedJet === 'tornado' ? 'TORNADO' : 'F-14'} WINGS: ${wm.desc}`, 2.2, '#9eeefa');
}

function toggleVtol() {
  if (mode !== 'playing') return;
  if (!isHarrier()) {
    showNotice('VTOL: HARRIER & F-35B ONLY [H]', 1.8, '#ffd27a');
    return;
  }
  player.vtol = !player.vtol;
  playUiBeep(player.vtol ? 680 : 480, 0.1, 0.1, 'triangle');
  if (player.vtol) {
    player.stalled = false;
    player.vtolSpool = 0;
    player.vtolCapWarn = 0;
    player.vtolVy = player.grounded ? 0 : clamp(Math.sin(player.pitch) * player.speed * 0.35, -30, 30);
    showNotice('VTOL ENGAGED [H] · 150m MAX ALT · THROTTLE UP = LIFT · DOWN = LAND', 3.4, '#9eeefa');
  } else {
    if (!player.grounded && player.speed < 95) player.speed = 95;
    player.vtolVy = 0;
    player.vtolSpool = 0;
    showNotice('VTOL OFF — FORWARD JET FLIGHT', 2.2, '#c8f0ff');
  }
}

function updateFlightSystems(dt) {
  const targetFlap = broken(player, 'flaps') ? 0 : flapModes[player.flapIndex].deploy;
  const prevFlap = player.flapDeploy;
  const flapRate = 0.85 * dt;
  if (player.flapDeploy < targetFlap) player.flapDeploy = Math.min(targetFlap, player.flapDeploy + flapRate);
  else if (player.flapDeploy > targetFlap) player.flapDeploy = Math.max(targetFlap, player.flapDeploy - flapRate);
  if (prevFlap !== targetFlap && player.flapDeploy === targetFlap && !broken(player, 'flaps')) {
    showNotice(`FLAPS: ${flapModes[player.flapIndex].name}`, 1.6, '#a7f0be');
  }
  const targetSweep = isSwingWingJet() ? wingSweepModes[player.wingSweepIndex ?? 0].sweep : 0;
  player.wingSweep += (targetSweep - player.wingSweep) * (1 - Math.exp(-3.8 * dt));
  const targetVtol = (isHarrier() && player.vtol) ? 1 : 0;
  player.vtolBlend = (player.vtolBlend ?? 0) + (targetVtol - (player.vtolBlend ?? 0)) * (1 - Math.exp(-4.5 * dt));
  const targetGear = player.gearDown ? 1 : 0;
  const previousGear = player.gearDeploy;
  if (player.gearDeploy < targetGear) player.gearDeploy = Math.min(1, player.gearDeploy + 0.85 * dt);
  else if (player.gearDeploy > targetGear) player.gearDeploy = Math.max(0, player.gearDeploy - 0.85 * dt);
  if (previousGear < 1 && player.gearDeploy === 1) showNotice('LANDING GEAR: DOWN', 1.8, '#a7f0be');
  else if (previousGear > 0 && player.gearDeploy === 0) showNotice('LANDING GEAR: UP', 1.8, '#c8f0ff');
  updateFlightSystemsDisplay();
}

function updateAltitude() {
  const agl = Math.round(Math.max(0, player.y - terrainHeight(player.x, player.z) - (player.grounded ? planeGearClearance() : 0)));
  const text = player.grounded ? 'ALT 0 m · ON GROUND' : `ALT ${agl} m AGL`;
  if (ui.altitude.textContent !== text) ui.altitude.textContent = text;
  const machTag = player.mach >= 0.75 ? ` · M${player.mach.toFixed(2)}` : '';
  const speed = `${Math.round(player.speed * 3.6)} km/h${machTag}${player.stalled ? ' · STALL' : ''}`;
  if (ui.airspeed.textContent !== speed) ui.airspeed.textContent = speed;
  ui.airspeed.classList.toggle('stall', player.stalled);
}

function updateThrottleDisplay() {
  if (broken(player, 'propeller')) {
    const label = 'PROP BROKEN · GLIDING';
    if (ui.throttle.textContent !== label) ui.throttle.textContent = label;
    return;
  }
  const throttle = player.grounded && player.throttle === 0 && keys.has('s') ? 'BRAKING' : `THROTTLE ${Math.round(player.throttle * 100)}%`;
  if (!player.stats.hasAfterburner && !airframes[selectedJet].prop) {
    if (ui.throttle.textContent !== throttle) ui.throttle.textContent = throttle;
    return;
  }
  const boost = player.wepCooldown > 0 ? `WEP COOLING ${Math.ceil(player.wepCooldown)}s`
    : `WEP ${Math.ceil(player.wepRemaining)}s`;
  const label = player.wep ? boost : `${throttle} · ${boost}`;
  if (ui.throttle.textContent !== label) ui.throttle.textContent = label;
}

function updateThrottle(dt) {
  const input = Number(keys.has('w')) - Number(keys.has('s'));
  if (input) {
    mobileCtrl?.clearThrottleOverride();
    player.throttle = clamp(player.throttle + input * 0.55 * dt, 0, 1);
  } else if (mobileCtrl?.getThrottleTarget() !== null && mobileCtrl?.getThrottleTarget() !== undefined) {
    player.throttle = clamp(mobileCtrl.getThrottleTarget(), 0, 1);
  }
  player.wep = false;
  if (broken(player, 'propeller')) {
    updateThrottleDisplay();
    syncMobileHud();
    return;
  }
  const canWep = player.stats.hasAfterburner || airframes[selectedJet].prop;
  if (canWep) {
    if (player.wepCooldown > 0) {
      player.wepCooldown = Math.max(0, player.wepCooldown - dt);
      if (player.wepCooldown === 0) player.wepRemaining = player.stats.wepCap;
    } else if ((input > 0 || mobileCtrl?.isWepActive()) && player.throttle >= 0.99 && !broken(player, 'engine')) {
      player.wepRemaining = Math.max(0, player.wepRemaining - dt);
      player.wep = player.wepRemaining > 0;
      if (!player.wep) player.wepCooldown = player.stats.wepCool;
    }
  }
  updateThrottleDisplay();
  syncMobileHud();
}

function hud() {
  recordHighScore(selectedJet, score);
  ui.score.textContent = `SCORE ${score}`;
  if (ui.best) ui.best.textContent = `BEST ${planeBest(selectedJet)}`;
  ui.wave.textContent = `WAVE ${wave}`;
  const parts = Object.keys(partNames).filter(part => broken(player, part));
  const upset = player.upset?.kind === 'spin' ? 'FLAT SPIN' : player.upset ? 'NOSE DIVE' : '';
  const heavyDmg = (player.hitsTaken ?? 0) >= Math.ceil((player.maxHits ?? 6) * 0.65) ? 'HEAVY DAMAGE' : '';
  ui.damage.textContent = [heavyDmg, upset, ...parts.map(part => `${partNames[part]} damaged`)].filter(Boolean).join(' · ');
}

function changeMode(next) {
  if (next === 'menu' && aircraftInfo[selectedJet]?.specialOnly) {
    selectedJet = lastStandardJet;
  }
  mode = next;
  keys.clear(); steeringTarget = null; lookTarget = null; firePointer = null; mobileCtrl?.resetTransient();
  ui.main?.classList?.toggle('playing', next === 'playing');
  ui.main?.classList?.toggle('menu-open', next === 'menu');
  ui.panel?.classList?.toggle('menu-home', next === 'menu');
  ui.panel.hidden = next === 'playing' || next === 'hangar' || next === 'settings' || next === 'difficulty' || next === 'special' || next === 'crashing' || next === 'ejecting';
  ui.hangarPanel.hidden = next !== 'hangar';
  if (ui.settingsPanel) ui.settingsPanel.hidden = next !== 'settings';
  if (ui.difficultyPanel) ui.difficultyPanel.hidden = next !== 'difficulty';
  if (ui.specialModePanel) ui.specialModePanel.hidden = next !== 'special';
  const inSpecialMode = selectedDifficulty === 'groundAttack' && next !== 'menu';
  ui.hangar.hidden = next === 'paused' || next === 'crashing' || next === 'ejecting' || inSpecialMode;
  if (ui.mainMenuBtn) ui.mainMenuBtn.hidden = next === 'menu' || next === 'playing' || next === 'hangar' || next === 'settings' || next === 'difficulty' || next === 'crashing' || next === 'ejecting';
  if (ui.settingsBtn) ui.settingsBtn.hidden = next === 'crashing' || next === 'ejecting';
  ui.pause.disabled = next === 'hangar' || next === 'settings' || next === 'difficulty' || next === 'crashing' || next === 'ejecting';
  ui.pause.textContent = next === 'paused' ? 'Resume' : 'Pause';
  syncMobileHud();
  if (next === 'paused' || next === 'over' || next === 'crashed') {
    if (next !== 'paused') recordHighScore(selectedJet, score);
    const best = planeBest(selectedJet);
    const endTitle = wreck?.title ?? ejection?.title ?? 'Flight ended';
    ui.heading.textContent = next === 'paused' ? 'Flight paused' : next === 'crashed' ? endTitle : 'Flight ended';
    ui.message.textContent = next === 'paused' ? 'Resume when you’re ready.'
      : `Score ${score} · Best (${airframes[selectedJet].name}) ${best} · Wave ${wave}`;
    ui.action.textContent = next === 'paused' ? 'Resume' : 'Restart';
    ui.action.focus();
  } else if (next === 'playing') ui.action.blur();
  else if (next === 'menu') {
    const best = planeBest(selectedJet);
    const info = aircraftInfo[selectedJet];
    ui.heading.textContent = 'Vector Skies';
    ui.message.textContent = `${airframes[selectedJet].name} · Best score: ${best}`;
    ui.action.textContent = 'Play';
    if (ui.menuPlaneName) ui.menuPlaneName.textContent = airframes[selectedJet].name;
    if (ui.menuPlaneSub) ui.menuPlaneSub.textContent = `${info.nation} · Tier ${info.tier} · BEST ${best}`;
    if (ui.best) ui.best.textContent = `BEST ${best}`;
  }
}

function togglePause() {
  if (mode === 'playing') changeMode('paused');
  else if (mode === 'paused') changeMode('playing');
}

function heading(yaw, pitch) {
  const horizontal = Math.cos(pitch);
  return { x: Math.sin(yaw) * horizontal, y: Math.sin(pitch), z: Math.cos(yaw) * horizontal };
}

function offset(origin, direction, distance) {
  return { x: origin.x + direction.x * distance, y: origin.y + direction.y * distance, z: origin.z + direction.z * distance };
}

function fly(actor, speed, dt) {
  const moveYaw = actor === player ? (actor.velYaw ?? actor.yaw) : actor.yaw;
  const movePitch = actor === player ? (actor.velPitch ?? actor.pitch) : actor.pitch;
  if (actor === player && actor.stalled) {
    // Stalled aircraft hangs nearly in place and gently settles downward until the nose drops and speed recovers
    Object.assign(actor, offset(actor, heading(moveYaw, movePitch), speed * 0.22 * dt));
    actor.y -= 11 * dt;
    return;
  }
  Object.assign(actor, offset(actor, heading(moveYaw, movePitch), speed * dt));
  if (actor !== player) actor.y = Math.max(actor.y, terrainHeight(actor.x, actor.z) + (actor.maneuver === 'takeoff' ? 3 : 85));
}

function burst(actor, color, count, impact = false) {
  for (let i = 0; i < count; i++) {
    const smoke = impact && i % 3 === 0;
    const life = smoke ? 1.1 + Math.random() * 0.65 : 0.24 + Math.random() * (impact ? 0.8 : 0.4);
    const spread = smoke ? 90 : impact ? 420 : 250;
    sparks.push({ x: actor.x, y: actor.y, z: actor.z, vx: (Math.random() - 0.5) * spread,
      vy: impact ? 35 + Math.random() * (smoke ? 105 : 220) : (Math.random() - 0.5) * 250,
      vz: (Math.random() - 0.5) * spread, life, duration: life, smoke, color, size: smoke ? 12 : impact ? 5 : 2.5 });
  }
}

function beginWaterCrash(pose, impact) {
  Object.assign(player, pose);
  player.y = 2.4;
  player.pitch = clamp(player.pitch * 0.2, -0.18, 0.18);
  player.bank = clamp(player.bank * 0.25, -0.25, 0.25);
  player.hp = 0;
  player.wep = false;
  player.grounded = true;
  missileCam = false;
  wreck = {
    title: 'Ditched in river',
    impact, ground: true, water: true,
    pieces: [], focus: player,
    vx: Math.sin(player.yaw) * Math.min(48, player.speed * 0.35),
    vz: Math.cos(player.yaw) * Math.min(48, player.speed * 0.35),
    orbitAngle: (Math.random() - 0.5) * 1.2,
    orbitDir: Math.random() < 0.5 ? -1 : 1,
  };
  crashTime = 0;
  // Huge water splash plume flying out (zero fire/explosion!)
  for (let i = 0; i < 65; i++) {
    const ang = Math.random() * Math.PI * 2;
    const out = 22 + Math.random() * 110;
    const isMist = i % 3 === 0;
    const life = isMist ? (1.0 + Math.random() * 0.65) : (0.65 + Math.random() * 0.55);
    sparks.push({
      x: impact.x + Math.cos(ang) * (4 + Math.random() * 14),
      y: 2.6 + Math.random() * 3,
      z: impact.z + Math.sin(ang) * (4 + Math.random() * 14),
      vx: Math.cos(ang) * out,
      vy: (isMist ? 36 : 52) + Math.random() * (isMist ? 55 : 95),
      vz: Math.sin(ang) * out,
      life, duration: life,
      smoke: isMist, water: true,
      color: isMist ? '#eef8ff' : '#bde8ff',
      size: isMist ? (9 + Math.random() * 8) : (3.2 + Math.random() * 3.5),
    });
  }
  waterWakes.push({ x: impact.x, y: 2.45, z: impact.z, yaw: player.yaw, halfW: 16, life: 5.0, duration: 5.0 });
  playWaterSplash();
  hud(); updateThrottleDisplay();
  changeMode('crashing');
}

function beginTreeCrash(tree) {
  player.hp = 0;
  player.wep = false;
  player.throttle = 0;
  missileCam = false;
  const fwdX = Math.sin(player.yaw), fwdZ = Math.cos(player.yaw);
  const carry = clamp(player.speed * 0.72, 95, 220);
  // Nudge past the trunk so momentum carries the airframe cleanly past the tree
  player.x += fwdX * 4;
  player.z += fwdZ * 4;
  const impact = { x: player.x, y: player.y, z: player.z };
  const dir = Math.random() < 0.5 ? -1 : 1;
  wreck = {
    title: 'Crashed into trees',
    impact, ground: true, intact: true, treeCrash: true,
    pieces: [], focus: player,
    vx: fwdX * carry,
    vy: -24,
    vz: fwdZ * carry,
    spinYaw: dir * (0.35 + Math.random() * 0.35),
    skidYaw: dir * (0.45 + Math.random() * 0.45),
    settleBank: dir * (0.13 + Math.random() * 0.12),
    onGround: false,
    skidTime: 0,
    dustTimer: 0,
    orbitAngle: (Math.random() - 0.5) * 1.2,
    orbitDir: Math.random() < 0.5 ? -1 : 1,
  };
  crashTime = 0;
  // Leaves & bark burst only — no fireball or explosion
  burst({ x: tree.x, y: player.y, z: tree.z }, '#5e8a48', 26, false);
  burst({ x: tree.x, y: player.y, z: tree.z }, '#7a5b3e', 14, false);
  playHit(true);
  hud(); updateThrottleDisplay();
  changeMode('crashing');
}

function crash(contact, title = 'You crashed') {
  Object.assign(player, contact.pose);
  const { x, z } = contact.point;
  if (isOverRiver(x, z)) {
    beginWaterCrash(contact.pose, { x, y: 2.4, z });
    return;
  }
  beginWreck(title, { x, y: terrainHeight(x, z) + 2, z }, true);
}

function beginWreck(title, impact, ground = false) {
  const speed = flightSpeed();
  const pieces = makeDebris(player, airframes[selectedJet], speed, ground);
  const sorted = [...pieces].sort((a, b) => b.faces.length - a.faces.length);
  const topPool = sorted.slice(0, Math.min(2, sorted.length));
  const focus = topPool[Math.floor(Math.random() * topPool.length)] ?? pieces[0];
  wreck = { title, impact, ground, pieces, focus, orbitAngle: (Math.random() - 0.5) * 1.4, orbitDir: Math.random() < 0.5 ? -1 : 1 };
  player.hp = 0;
  player.wep = false;
  crashTime = 0;
  burst(impact, '#ff9c49', ground ? 48 : 95, true);
  playExplosion(true);
  hud(); updateThrottleDisplay();
  changeMode('crashing');
}

function beginEject(title = 'Ejected safely') {
  if (mode !== 'playing') return;
  const fwd = heading(player.yaw, player.pitch);
  const up = heading(player.yaw + Math.PI, Math.PI / 2 - player.pitch);
  const launchSpd = player.grounded ? 42 : 68;
  const origin = offset(player, up, 5);
  ejection = {
    title,
    x: origin.x, y: origin.y, z: origin.z,
    vx: fwd.x * player.speed * 0.42 + up.x * launchSpd,
    vy: Math.max(36, fwd.y * player.speed * 0.35 + up.y * launchSpd),
    vz: fwd.z * player.speed * 0.42 + up.z * launchSpd,
    time: 0, chuteOpen: 0, landed: false,
    orbitAngle: (Math.random() - 0.5) * 1.1,
    planeAlive: true,
  };
  player.wep = false;
  missileCam = false;
  burst(origin, '#f0f4f7', 16, false);
  playMissileLaunch();
  showNotice(title === 'Ejected safely' ? 'EJECTING! PARACHUTE DEPLOYING...' : 'LEAVING AIRCRAFT!', 3.2, '#9eeefa');
  changeMode('ejecting');
}

function updateEjection(dt) {
  if (!ejection) return;
  ejection.time += dt;
  // Rocket-seat smoke trail for the first 0.5s
  if (ejection.time < 0.5 && Math.random() < dt * 36) {
    sparks.push({ x: ejection.x, y: ejection.y - 2, z: ejection.z, vx: (Math.random() - 0.5) * 10, vy: -8, vz: (Math.random() - 0.5) * 10, life: 0.75, duration: 0.75, smoke: true, color: '#e6eaed', size: 5.5 });
  }
  // Open parachute at 0.55s
  if (ejection.time >= 0.55) {
    ejection.chuteOpen = Math.min(1, ejection.chuteOpen + dt * 2.4);
  }
  const floor = terrainHeight(ejection.x, ejection.z) + 2.2;
  if (!ejection.landed) {
    const drag = Math.exp(-dt * (ejection.chuteOpen > 0.2 ? 2.4 : 0.45));
    ejection.vx *= drag; ejection.vz *= drag;
    if (ejection.chuteOpen > 0.2) {
      ejection.vy += (-13 - ejection.vy) * (1 - Math.exp(-4.2 * dt));
    } else {
      ejection.vy -= 55 * dt;
    }
    ejection.x += ejection.vx * dt;
    ejection.y += ejection.vy * dt;
    ejection.z += ejection.vz * dt;
    if (ejection.y <= floor) {
      ejection.y = floor;
      ejection.vx = ejection.vy = ejection.vz = 0;
      ejection.landed = true;
    }
  }
  // Unmanned aircraft continues flying/gliding off and explodes if it impacts terrain
  if (ejection.planeAlive && !player.grounded) {
    player.pitch += (-0.42 - player.pitch) * (1 - Math.exp(-1.2 * dt));
    player.bank = wrapAngle(player.bank + 0.55 * dt);
    fly(player, Math.max(60, player.speed * 0.92), dt);
    if (player.y <= terrainHeight(player.x, player.z) + 3) {
      ejection.planeAlive = false;
      player.hp = 0;
      burst(player, '#ff9c49', 55, true);
      playExplosion(true);
    }
  }
  updateBuildingDebris(dt);
  updateSparks(dt);
  if (mode === 'ejecting' && ejection.time >= 4.2) changeMode('crashed');
}

function updateWreck(dt) {
  crashTime += dt;
  if (wreck.water) {
    // Gently float & bob in the flowing river while slowing down
    wreck.vx *= Math.exp(-2.4 * dt);
    wreck.vz *= Math.exp(-2.4 * dt);
    player.x += wreck.vx * dt;
    player.z += (wreck.vz + 14) * dt;
    player.y = 2.0 + Math.sin(crashTime * 3.1) * 0.45;
    player.bank = Math.sin(crashTime * 2.1) * 0.14;
    player.pitch = Math.cos(crashTime * 1.7) * 0.08;
    if (crashTime < 2.2 && Math.random() < dt * 14) {
      sparks.push({
        x: player.x + (Math.random() - 0.5) * 16, y: 2.6, z: player.z + (Math.random() - 0.5) * 16,
        vx: (Math.random() - 0.5) * 26, vy: 12 + Math.random() * 18, vz: (Math.random() - 0.5) * 26,
        life: 0.75, duration: 0.75, smoke: true, water: true, color: '#e8f6ff', size: 7,
      });
    }
    updateWaterWakes(dt);
    updateSparks(dt);
    if (mode === 'crashing' && crashTime >= 3.2) changeMode('crashed');
    return;
  }
  if (wreck.treeCrash) {
    if (!wreck.onGround) {
      wreck.vy -= 140 * dt;
      wreck.vx *= Math.exp(-0.45 * dt);
      wreck.vz *= Math.exp(-0.45 * dt);
      player.x += wreck.vx * dt;
      player.y += wreck.vy * dt;
      player.z += wreck.vz * dt;
      player.yaw = wrapAngle(player.yaw + wreck.spinYaw * dt);
      player.pitch += (-0.22 - player.pitch) * (1 - Math.exp(-5 * dt));
      player.bank += (wreck.settleBank * 1.5 - player.bank) * (1 - Math.exp(-4 * dt));
      const newFloor = terrainHeight(player.x, player.z) + 2.4;
      if (player.y <= newFloor) {
        player.y = newFloor;
        player.grounded = true;
        wreck.onGround = true;
        wreck.vy = 0;
        wreck.vx *= 0.88;
        wreck.vz *= 0.88;
        const wet = isOverRiver(player.x, player.z);
        burst({ x: player.x, y: newFloor + 1, z: player.z }, wet ? '#cceeff' : '#8f7d60', 22, false);
        playHit(false);
      }
    } else {
      wreck.skidTime += dt;
      const drag = 1.55 + clamp((wreck.skidTime - 1.1) * 1.6, 0, 3.2);
      const decay = Math.exp(-drag * dt);
      wreck.vx *= decay;
      wreck.vz *= decay;
      const skid = Math.hypot(wreck.vx, wreck.vz);
      if (skid < 2.2) {
        wreck.vx = 0;
        wreck.vz = 0;
      } else {
        player.x += wreck.vx * dt;
        player.z += wreck.vz * dt;
        player.yaw = wrapAngle(player.yaw + wreck.skidYaw * clamp(skid / 120, 0, 1) * dt);
      }
      player.y = terrainHeight(player.x, player.z) + 2.4;
      player.pitch += (0.03 - player.pitch) * (1 - Math.exp(-7 * dt));
      player.bank += (wreck.settleBank - player.bank) * (1 - Math.exp(-6 * dt));
      if (skid > 6) {
        const wet = isOverRiver(player.x, player.z);
        if (!wet && !airbaseAt(player)) recordDirtTrack(player, clamp(skid / 95, 0.3, 1));
        if (crashTime >= wreck.dustTimer) {
          wreck.dustTimer = crashTime + 0.065;
          sparks.push({
            x: player.x + (Math.random() - 0.5) * 11, y: player.y - 1.1, z: player.z + (Math.random() - 0.5) * 11,
            vx: -wreck.vx * 0.22 + (Math.random() - 0.5) * 20, vy: 8 + Math.random() * 16, vz: -wreck.vz * 0.22 + (Math.random() - 0.5) * 20,
            life: 0.85, duration: 0.85, smoke: true, water: wet, color: wet ? '#e2f4ff' : '#9c8b6e', size: 7.5 + clamp(skid / 35, 0, 4),
          });
        }
      }
    }
    updateBuildingDebris(dt);
    updateSparks(dt);
    if (mode === 'crashing' && crashTime >= 3.0) changeMode('crashed');
    return;
  }
  for (const piece of wreck.pieces) moveDebris(piece, dt);
  if (wreck.focus && crashTime < 4.5 && Math.random() < dt * 16) {
    sparks.push({ x: wreck.focus.x, y: wreck.focus.y + 2, z: wreck.focus.z, vx: (Math.random() - 0.5) * 18, vy: 22 + Math.random() * 24, vz: (Math.random() - 0.5) * 18,
      life: 1.1, duration: 1.1, smoke: true, color: Math.random() < 0.3 ? '#ff7c32' : '#2d2d2b', size: 9 });
  }
  updateBuildingDebris(dt);
  updateSparks(dt);
  if (mode === 'crashing' && crashTime >= (wreck.ground ? 5.0 : 3.0)) changeMode('crashed');
}

function spawnBuildingDebris(x, y, z, color, count, big = false) {
  for (let i = 0; i < count; i++) {
    const spread = big ? 130 : 85;
    const sz = big ? (2.6 + Math.random() * 3.8) : (1.4 + Math.random() * 2.2);
    buildingDebris.push({
      x: x + (Math.random() - 0.5) * 14,
      y: y + Math.random() * 8,
      z: z + (Math.random() - 0.5) * 14,
      vx: (Math.random() - 0.5) * spread,
      vy: (big ? 28 : 16) + Math.random() * (big ? 62 : 38),
      vz: (Math.random() - 0.5) * spread,
      yaw: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 8,
      size: sz,
      color: i % 3 === 0 ? '#2b2926' : color,
      life: 4.5 + Math.random() * 2.5,
      bounced: false,
    });
  }
  if (buildingDebris.length > 140) buildingDebris.splice(0, buildingDebris.length - 140);
}

function updateBuildingDebris(dt) {
  for (const p of buildingDebris) {
    p.x += p.vx * dt;
    p.z += p.vz * dt;
    p.y += p.vy * dt;
    p.vy -= 145 * dt;
    p.yaw += p.spin * dt;
    p.life -= dt;
    const floor = terrainHeight(p.x, p.z) + p.size * 0.6;
    if (p.y <= floor) {
      p.y = floor;
      if (p.vy < -18) {
        p.vy = -p.vy * 0.28;
        if (!p.bounced) {
          p.bounced = true;
          burst({ x: p.x, y: floor + 1, z: p.z }, '#8f8578', 3, true);
        }
      } else p.vy = 0;
      const drag = Math.exp(-dt * 6.5);
      p.vx *= drag; p.vz *= drag; p.spin *= drag;
    }
  }
  buildingDebris = buildingDebris.filter(p => p.life > 0);
}

function makeDebris(actor, model, speed, ground) {
  const pose = aircraftPose(actor), headingVector = heading(actor.yaw, actor.pitch);
  const groups = new Map();
  model.faces.forEach(([indices, tint, wing, detail], index) => {
    if (wing && (broken(actor, wing) || (!detail && broken(actor, 'flaps')))) return;
    const local = indices.map(i => damagedVertex(actor, model.mesh[i], i, model));
    const avg = axis => local.reduce((sum, vertex) => sum + vertex[axis], 0) / local.length;
    const x = avg(0), y = avg(1), z = avg(2);
    const key = x < -15 ? 'left' : x > 15 ? 'right' : y > 15 ? 'tail' : z > 23 ? 'nose' : z < -17 ? 'rear' : 'body';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push({ points: local.map(pose), color: liveryPalettes[liveries[selectedJet]?.preset]?.[tint] ?? model.faceColors[index] });
  });
  return [...groups.entries()].map(([part, faces]) => {
    const vertices = faces.flatMap(face => face.points);
    const mean = axis => vertices.reduce((sum, point) => sum + point[axis], 0) / vertices.length;
    const x = mean('x'), y = mean('y'), z = mean('z');
    const fling = part === 'body' ? 55 : 115 + 85 * Math.random();
    const angle = Math.random() * Math.PI * 2;
    return { x, y, z, yaw: 0, bank: 0, spin: (Math.random() - 0.5) * (part === 'body' ? 4.5 : 13),
      vx: headingVector.x * speed * 0.44 + Math.cos(angle) * fling,
      vy: (ground ? 42 + Math.random() * 58 : headingVector.y * speed * 0.35 + 25 + Math.random() * 55),
      vz: headingVector.z * speed * 0.44 + Math.sin(angle) * fling,
      size: part === 'body' ? 4 : 2, dust: 0, faces: faces.map(face => ({ color: face.color,
        points: face.points.map(point => ({ x: point.x - x, y: point.y - y, z: point.z - z })) })) };
  });
}

function moveDebris(piece, dt) {
  piece.x += piece.vx * dt; piece.z += piece.vz * dt;
  piece.y += piece.vy * dt; piece.vy -= 140 * dt;
  piece.yaw += piece.spin * dt; piece.bank += piece.spin * 0.72 * dt;
  const floor = terrainHeight(piece.x, piece.z);
  const sine = Math.sin(piece.bank), cosine = Math.cos(piece.bank);
  let lowest = 0;
  for (const face of piece.faces) for (const point of face.points) lowest = Math.min(lowest, point.y * cosine - point.x * sine);
  const surface = floor - lowest;
  if (piece.y > surface) return;
  piece.y = surface;
  if (piece.vy < -18) {
    piece.vy = -piece.vy * 0.38;
    burst({ x: piece.x, y: floor + 2, z: piece.z }, '#ff9e52', 6, true);
  } else piece.vy = 0;
  const drag = Math.exp(-dt * 2.6);
  piece.vx *= drag; piece.vz *= drag; piece.spin *= Math.exp(-dt * 2.1);
  if (Math.hypot(piece.vx, piece.vz) > 10 && crashTime >= piece.dust) {
    burst({ x: piece.x, y: floor + 2, z: piece.z }, '#bfa285', 4, true);
    piece.dust = crashTime + 0.11;
  }
}

function updateSparks(dt) {
  for (const spark of sparks) {
    spark.x += spark.vx * dt;
    spark.z += spark.vz * dt;
    spark.y = Math.max(1, spark.y + spark.vy * dt);
    if (!spark.smoke) spark.vy -= 190 * dt;
    spark.life -= dt;
  }
  sparks = sparks.filter(spark => spark.life > 0);
}

function broken(actor, part) {
  return (actor.damage[part] ?? 0) >= 2;
}

function damagePart(actor, part, amount = 1) {
  if (!partNames[part] || broken(actor, part)) return false;
  actor.damage[part] = (actor.damage[part] ?? 0) + amount;
  return broken(actor, part);
}

function hitPlayer(part, damage = 1, bulletZone = null) {
  if (shield > 0 || mode !== 'playing') return;
  shield = 0.16;
  const isPropPlane = Boolean(airframes[selectedJet]?.prop);
  const propWasBroken = broken(player, 'propeller');
  if (part === 'propeller' && isPropPlane) {
    damagePart(player, 'propeller', 2);
  } else if (damagePart(player, part, Math.min(2, damage)) && (part === 'leftWing' || part === 'rightWing')) {
    const chance = Math.random();
    if (chance < 0.58) player.upset = { kind: chance < 0.33 ? 'dive' : 'spin',
      direction: part === 'leftWing' ? -1 : 1, time: 1.7 };
  }
  if (!propWasBroken && broken(player, 'propeller')) {
    player.wep = false;
    const pose = aircraftPose(player);
    if (airframes[selectedJet].propPoint) burst(pose(airframes[selectedJet].propPoint), '#3c4044', 18, true);
    showNotice('PROPELLER DESTROYED — ENGINE DEAD! GLIDE TO ALLIED AIRBASE', 4.5, '#ff7e66');
  }
  player.hitsTaken = (player.hitsTaken ?? 0) + Math.max(1, Math.round(damage));
  player.hp = Math.max(0, (player.maxHits ?? player.maxHp) - player.hitsTaken);
  if (bulletZone) markBulletHit(displayModel(airframes[selectedJet]), bulletZone);
  if (!player.grounded) player.grime = clamp((player.hitsTaken / player.maxHits - 0.2) * 1.6, 0, 1);
  burst(player, '#e0c5a2', 10);
  playHit(true);
  if (player.hp > 0 && player.hitsTaken >= (player.maxHits ?? player.maxHp) - 2) {
    burst(player, '#3c4044', 10, true);
    showNotice('TAKING HEAVY FIRE — EVADE!', 2.2, '#ff8e72');
  }
  hud();
  if (player.hitsTaken >= (player.maxHits ?? player.maxHp)) {
    player.hp = 0;
    beginWreck('Shot down', { x: player.x, y: player.y, z: player.z }, false);
  }
}

function steer(dt) {
  const horizontal = Number(keys.has('arrowright')) - Number(keys.has('arrowleft'));
  const vertical = (Number(keys.has('arrowup')) - Number(keys.has('arrowdown'))) * (settings.invertY ? -1 : 1);
  const roll = Number(keys.has('d')) - Number(keys.has('a'));
  const looking = keys.has('c');
  const deadZone = value => Math.sign(value) * Math.max(0, Math.abs(value) - 0.035) / 0.965;
  const turn = looking ? 0 : horizontal || deadZone(steeringTarget?.x ?? 0);
  const climb = looking ? 0 : vertical || deadZone(steeringTarget?.y ?? 0);
  const smoothCtrl = 1 - Math.exp(-11 * dt);
  player.ctrlYaw = (player.ctrlYaw ?? 0) + (clamp(turn, -1, 1) - (player.ctrlYaw ?? 0)) * smoothCtrl;
  player.ctrlPitch = (player.ctrlPitch ?? 0) + (clamp(climb, -1, 1) - (player.ctrlPitch ?? 0)) * smoothCtrl;
  player.ctrlRoll = (player.ctrlRoll ?? 0) + (clamp(roll || turn * 0.75, -1, 1) - (player.ctrlRoll ?? 0)) * smoothCtrl;
  const syncGroundOrVtolFollow = () => {
    player.velYaw = player.yaw;
    player.velPitch = player.pitch;
    player.noseLeadYaw = (player.noseLeadYaw ?? 0) * Math.exp(-10 * dt);
    player.noseLeadPitch = (player.noseLeadPitch ?? 0) * Math.exp(-10 * dt);
    player.noseTurn = (player.noseTurn ?? 0) * Math.exp(-8 * dt);
    player.noseClimb = (player.noseClimb ?? 0) * Math.exp(-8 * dt);
    player.bodyTurn = (player.bodyTurn ?? 0) * Math.exp(-8 * dt);
    player.justFlipped = false;
    const camFollow = 1 - Math.exp(-10 * dt);
    player.camYaw = wrapAngle((player.camYaw ?? player.yaw) + wrapAngle(player.yaw - (player.camYaw ?? player.yaw)) * camFollow);
    player.camPitch = wrapAngle((player.camPitch ?? player.pitch) + wrapAngle(player.pitch - (player.camPitch ?? player.pitch)) * camFollow);
  };
  if (player.grounded) {
    const steerInput = roll || turn;
    if (player.vtol && isHarrier()) {
      // Polished VTOL ground sequence: smooth Pegasus turbine spool-up, strut decompression, swirling dust ring, then gentle vertical liftoff
      player.yaw = wrapAngle(player.yaw + steerInput * 0.95 * dt);
      player.bank *= Math.exp(-6 * dt);
      const lifting = player.throttle >= 0.56 || player.wep || keys.has('w');
      player.vtolSpool = clamp((player.vtolSpool ?? 0) + (lifting ? dt / 0.85 : -dt * 1.4), 0, 1);
      // Slight proud nose-up trim & smooth landing-gear weight relief as thrust builds
      const targetGroundPitch = player.vtolSpool * 0.045;
      player.pitch += (targetGroundPitch - player.pitch) * (1 - Math.exp(-5 * dt));
      if (player.vtolSpool > 0.12) {
        player.gearCompression = Math.max(0, (player.gearCompression ?? 0) * (1 - player.vtolSpool * 0.9));
        const vGround = terrainHeight(player.x, player.z);
        if (Math.random() < dt * (18 + player.vtolSpool * 32)) {
          const ang = Math.random() * Math.PI * 2;
          const overWater = isOverRiver(player.x, player.z);
          sparks.push({
            x: player.x + Math.cos(ang) * (5 + player.vtolSpool * 6), y: vGround + 1.4, z: player.z + Math.sin(ang) * (5 + player.vtolSpool * 6),
            vx: Math.cos(ang) * (26 + player.vtolSpool * 44), vy: 4 + player.vtolSpool * 10, vz: Math.sin(ang) * (26 + player.vtolSpool * 44),
            life: 0.55, duration: 0.55, smoke: true, color: overWater ? '#e6f5ff' : '#cfc6b8', size: 4.5 + player.vtolSpool * 3.5,
          });
        }
      }
      if (player.vtolSpool >= 1) {
        player.grounded = false;
        player.landed = false;
        player.bellyLanded = false;
        player.gearCompression = 0;
        player.gearVel = 0;
        player.vtolVy = 7.5;
        player.y += 0.6;
        playUiBeep(720, 0.08, 0.07, 'sine');
        showNotice('VTOL LIFTOFF · MAX HOVER ALTITUDE 150m', 2.4, '#9eeefa');
      }
      syncGroundOrVtolFollow();
      return;
    }
    if (player.speed > 2) player.yaw = wrapAngle(player.yaw + steerInput * clamp(player.speed / 60, 0.2, 1) * 0.65 * dt);
    player.bank *= Math.exp(-5.5 * dt);
    const takeoffSpeed = 450 / 3.6;
    const minRotateSpeed = 320 / 3.6;
    const canTakeoff = !player.bellyLanded && !broken(player, 'propeller');
    const braking = keys.has('s') || player.throttle <= 0.05;
    const mustTakeoff = canTakeoff && !braking && player.speed >= takeoffSpeed;
    const noseAuthority = clamp((player.speed - minRotateSpeed * 0.75) / (minRotateSpeed * 0.35), 0, 1);
    const manualPitch = climb > 0.04 ? clamp(climb * 0.22 * noseAuthority, 0, 0.20) : 0;
    const targetPitch = mustTakeoff ? Math.max(0.14, manualPitch) : manualPitch;
    const pitchRate = mustTakeoff ? 8.0 : 3.6;
    player.pitch += (targetPitch - player.pitch) * (1 - Math.exp(-pitchRate * dt));
    const manualLiftoff = canTakeoff && !braking && player.speed >= minRotateSpeed && climb > 0.08 && player.pitch >= 0.06;
    if (mustTakeoff || manualLiftoff) {
      player.grounded = false;
      player.landed = false;
      player.gearCompression = 0;
      player.gearVel = 0;
      player.pitch = Math.max(player.pitch, 0.14);
      const minAirY = terrainHeight(player.x, player.z) + planeGearClearance() + 3.2;
      player.y = Math.max(player.y + 1.8, minAirY);
      player.takeoffGrace = 0.75;
      showNotice('AIRBORNE', 1.8, '#c8f0ff');
    }
    syncGroundOrVtolFollow();
    return;
  }
  if (player.vtol && isHarrier()) {
    // Sea Harrier Pegasus VTOL hover & vertical flight control
    const yawIn = roll || turn;
    if (!looking) {
      player.yaw = wrapAngle(player.yaw + yawIn * 1.35 * dt);
      const targetPitch = clamp(climb * 0.26, -0.24, 0.24);
      player.pitch += (targetPitch - player.pitch) * (1 - Math.exp(-5.5 * dt));
      const targetBank = clamp(yawIn * 0.28, -0.32, 0.32);
      player.bank += (targetBank - player.bank) * (1 - Math.exp(-6.0 * dt));
    }
    syncGroundOrVtolFollow();
    return;
  }
  const dmg = damageEffects(player);
  const rollPower = dmg.rollMult;
  const wingTilt = ((player.damage.rightWing ?? 0) - (player.damage.leftWing ?? 0)) * 0.21;
  const flapMode = broken(player, 'flaps') ? flapModes[0] : flapModes[player.flapIndex];
  const flapPitchBoost = 1 + flapMode.lift * 0.45;
  const gControl = player.gStrain > 0.72 ? clamp(1 - (player.gStrain - 0.72) * 2.2, 0.28, 1) : 1;
  // F-14 variable wing sweep strongly trades turn rate vs top speed (1.28x straight -> 1.05x slight -> 0.76x full sweep)
  const sweepTurn = isSwingWingJet() ? (1.28 - player.wingSweep * 0.52) : 1;
  const inverted = Math.cos(player.pitch) < 0 ? -1 : 1;
  // Nose directly and smoothly follows the mouse with zero drift when you stop moving it
  player.noseLeadYaw = 0;
  player.noseLeadPitch = 0;
  if (player.stalled) {
    // Un-fightable stall: controls lose authority while the nose slowly, steadily drops toward the ground
    const stallTarget = Math.cos(player.pitch) >= 0 ? -0.58 : -Math.PI + 0.58;
    player.pitch = wrapAngle(player.pitch + wrapAngle(stallTarget - player.pitch) * (1 - Math.exp(-0.82 * dt)));
    player.bodyTurn = (player.bodyTurn ?? 0) * Math.exp(-3.5 * dt);
    player.bank = wrapAngle(player.bank + wrapAngle(wingTilt - player.bank) * (1 - Math.exp(-1.8 * dt)));
  } else {
    if (!looking) {
      player.yaw = wrapAngle(player.yaw + turn * player.stats.agility * 0.82 * gControl * dmg.turnMult * sweepTurn * inverted * dt);
      player.pitch = wrapAngle(player.pitch + climb * player.stats.agility * 0.82 * gControl * 0.85 * flapPitchBoost * dmg.pitchMult * sweepTurn * dt);
    }
    // Body roll follows smoothly behind the nose so the jet points its nose first, then banks into the turn
    player.bodyTurn = (player.bodyTurn ?? 0) + ((looking ? 0 : turn) - (player.bodyTurn ?? 0)) * (1 - Math.exp(-3.4 * dt));
    if (roll || !looking) player.bank = wrapAngle(player.bank + (roll ? roll * 3.15 * rollPower * dt :
      wrapAngle(player.bodyTurn * 0.85 * rollPower + wingTilt - player.bank) * (1 - Math.exp(-4.0 * dt))));
  }
  if (player.upset) {
    const { direction, kind } = player.upset;
    const counterRoll = roll === -direction;
    const force = Math.min(1, player.upset.time * 2);
    player.upset.time -= dt * (counterRoll || climb > 0.55 ? 2.2 : 1);
    player.bank = wrapAngle(player.bank + direction * force * (counterRoll ? 0.3 : 1.65) * dt);
    if (kind === 'spin') player.yaw = wrapAngle(player.yaw + direction * 2.5 * force * dt);
    const fallAngle = kind === 'dive' ? -0.79 : -0.28;
    player.pitch = wrapAngle(player.pitch + wrapAngle(fallAngle - player.pitch) * (1 - Math.exp(-6 * force * dt)));
    if (player.upset.time <= 0) { player.upset = null; hud(); }
  }
  // Aerodynamic flight-path inertia: whole body trajectory smoothly follows the nose
  const velRate = clamp(2.6 + (player.speed / 360) * 0.9, 2.5, 3.6);
  const velFollow = 1 - Math.exp(-velRate * dt);
  player.velYaw = wrapAngle((player.velYaw ?? player.yaw) + wrapAngle(player.yaw - (player.velYaw ?? player.yaw)) * velFollow);
  player.velPitch = wrapAngle((player.velPitch ?? player.pitch) + wrapAngle(player.pitch - (player.velPitch ?? player.pitch)) * velFollow);
  const maxSlip = 0.17;
  const maxAoa = 0.24;
  const remYaw = wrapAngle(player.yaw - player.velYaw);
  if (Math.abs(remYaw) > maxSlip) player.velYaw = wrapAngle(player.yaw - Math.sign(remYaw) * maxSlip);
  const remPitch = wrapAngle(player.pitch - player.velPitch);
  if (Math.abs(remPitch) > maxAoa) player.velPitch = wrapAngle(player.pitch - Math.sign(remPitch) * maxAoa);
  // Chase camera tracks the body/flight path smoothly so you see the nose move first, then the whole fuselage sweep into the turn
  const camFollow = 1 - Math.exp(-5.0 * dt);
  player.camYaw = wrapAngle((player.camYaw ?? player.velYaw) + wrapAngle(player.velYaw - (player.camYaw ?? player.velYaw)) * camFollow);
  player.camPitch = wrapAngle((player.camPitch ?? player.velPitch) + wrapAngle(player.velPitch - (player.camPitch ?? player.velPitch)) * camFollow);
  const zoomLagScale = 1 / (1 + zoomLevel * 1.15);
  const maxCamYawLag = 0.22 * zoomLagScale;
  const maxCamPitchLag = 0.20 * zoomLagScale;
  const camRemYaw = wrapAngle(player.yaw - player.camYaw);
  if (Math.abs(camRemYaw) > maxCamYawLag) player.camYaw = wrapAngle(player.yaw - Math.sign(camRemYaw) * maxCamYawLag);
  const camRemPitch = wrapAngle(player.pitch - player.camPitch);
  if (Math.abs(camRemPitch) > maxCamPitchLag) player.camPitch = wrapAngle(player.pitch - Math.sign(camRemPitch) * maxCamPitchLag);
  player.justFlipped = false;
}

function wingPower(actor) {
  return 1 - 0.16 * (actor.damage.leftWing ?? 0) - 0.16 * (actor.damage.rightWing ?? 0);
}

function damageEffects(actor) {
  const maxHp = actor.maxHp ?? actor.stats.hull;
  const hullRatio = clamp((actor.hp ?? maxHp) / Math.max(1, maxHp), 0.2, 1);
  const hullPenalty = 1 - hullRatio;
  const eng = actor.damage.engine ?? 0;
  const rud = actor.damage.rudder ?? 0;
  const flp = actor.damage.flaps ?? 0;
  const wings = (actor.damage.leftWing ?? 0) + (actor.damage.rightWing ?? 0);
  return {
    speedMult: (eng >= 2 ? 0.52 : eng === 1 ? 0.78 : 1) * (1 - hullPenalty * 0.18) * (1 - wings * 0.05),
    turnMult: (rud >= 2 ? 0.42 : rud === 1 ? 0.72 : 1) * (1 - hullPenalty * 0.22) * (1 - wings * 0.08),
    pitchMult: (flp >= 2 ? 0.46 : flp === 1 ? 0.76 : 1) * (1 - hullPenalty * 0.18) * (1 - wings * 0.06),
    rollMult: Math.max(0.32, wingPower(actor) * (1 - hullPenalty * 0.15)),
    stallAdd: wings * 8 + hullPenalty * 14,
  };
}

function spawnEnemy() {
  if (enemies.length >= maxEnemies()) return;
  const opponents = opponentPool(selectedJet);
  const jetId = opponents[Math.floor(Math.random() * opponents.length)];
  const stats = statsFor(jetId);
  const isWW2 = aircraftInfo[jetId]?.tier === 1;
  const base = !isWW2 && siteLaunches++ % 3 === 1 ? nearestBase(player, 10500, false) : null;
  const bearing = player.yaw + (enemies.length ? Math.random() * Math.PI * 2 - Math.PI : (Math.random() - 0.5) * 1.1);
  const spawnDist = isWW2 ? (1850 + Math.random() * 950) : (5400 + Math.random() * 1400);
  const position = base ? { x: base.x, y: terrainHeight(base.x, base.z) + 6, z: base.z - 250 }
    : offset(player, heading(bearing, 0), spawnDist);
  const heavy = wave >= 2 && Math.random() < 0.32;
  const tier = aircraftInfo[jetId]?.tier ?? 3;
  const extraMsl = stats.missiles > 0 ? (tier >= 5 ? 4 : tier >= 4 ? 2 : 0) : 0;
  enemies.push({ ...position, y: base ? position.y : clamp(player.y + (Math.random() - 0.5) * 130, 180, 3100),
    yaw: base ? 0 : wrapAngle(bearing + (Math.random() < 0.5 ? -1 : 1) * 2.1), pitch: 0, bank: 0,
    hp: stats.hull + (heavy ? 1 : 0), stats, heavy, jetId, tier, damage: {}, fire: 0.7 + Math.random(),
    missiles: stats.missiles > 0 ? stats.missiles + extraMsl : 0,
    missileFire: Math.max(1.8, 5.2 - tier * 0.65) + Math.random() * 2.2,
    flares: Math.min(36, stats.flares), flareCooldown: 0,
    speed: base ? 105 : stats.speed * 1.12, boostTime: 0, boostCooldown: 0,
    flank: Math.random() < 0.5 ? -1 : 1, maneuver: base ? 'takeoff' : 'pursue', maneuverTime: base ? 2.4 : 4 + Math.random() * 3 });
}

function flightSpeed() {
  return player.speed;
}

function updateAirspeed(before, dt) {
  if (dt <= 0) return;
  const flapMode = broken(player, 'flaps') ? flapModes[0] : flapModes[player.flapIndex];
  const gearDrag = airframes[selectedJet]?.gear?.noGear ? 0 : player.gearDeploy * 22;
  const propDead = broken(player, 'propeller');
  const accelRate = player.stats.accel ?? 0.44;
  const tier = aircraftInfo[selectedJet]?.tier ?? 3;
  const isProp = Boolean(airframes[selectedJet]?.prop);
  if (player.grounded) {
    const engineMult = broken(player, 'engine') ? 0.45 : 1;
    const braking = keys.has('s') || player.throttle === 0 || propDead;
    let thrustAccel = 0;
    if (!propDead) {
      if (isProp) {
        const thrust = (player.throttle * (player.stats.speed * 0.78) + (player.wep ? (player.stats.wepBoost ?? 80) : 0)) * engineMult;
        thrustAccel = thrust * (0.38 + accelRate * 0.38);
      } else {
        // Ground-roll jet acceleration: realistic runway spool-up
        const jetBase = 14 + Math.max(0, tier - 2) * 1.5 + accelRate * 6.5;
        const wepMul = player.wep ? 1.28 : 1;
        thrustAccel = player.throttle * jetBase * wepMul * engineMult;
      }
    }
    const rollingDrag = braking ? 58 + player.speed * 0.55 : 5.5 + player.speed * 0.055;
    const acceleration = thrustAccel - rollingDrag - flapMode.drag * 0.32;
    player.speed = Math.max(0, player.speed + acceleration * dt);
    if (braking && player.speed < 2.2) player.speed = 0;
    player.stalled = false;
    return;
  }
  if (player.vtol && isHarrier()) {
    // VTOL vertical lift capped smoothly at 150m AGL + gentle hover/transition speed control
    const vGround = terrainHeight(player.x, player.z);
    const vAgl = Math.max(0, player.y - vGround - planeGearClearance());
    const vtolCeiling = 150;
    const liftDrive = player.wep ? 0.52 : (player.throttle - 0.50);
    let targetVy = Math.abs(liftDrive) < 0.045 ? 0 : liftDrive * (liftDrive > 0 ? 115 : 110);
    // Smooth ground-effect takeoff ramp & soft 150m AGL ceiling cushion
    if (targetVy > 0 && vAgl < 20) targetVy *= 0.48 + (vAgl / 20) * 0.52;
    if (vAgl >= vtolCeiling) {
      if (targetVy > 0) {
        targetVy = 0;
        if ((player.vtolCapWarn ?? 0) <= 0) {
          player.vtolCapWarn = 3.2;
          showNotice('VTOL CEILING 150m AGL — PRESS H FOR FORWARD JET FLIGHT', 2.4, '#ffd28a');
        }
      }
      // Gently settle back to 150m if VTOL was engaged while flying higher
      if (vAgl > vtolCeiling + 1.5 && targetVy >= 0) targetVy = clamp((vtolCeiling - vAgl) * 1.15, -34, 0);
    } else if (targetVy > 0 && vAgl > vtolCeiling - 24) {
      targetVy *= clamp((vtolCeiling - vAgl) / 24, 0, 1);
    }
    player.vtolCapWarn = Math.max(0, (player.vtolCapWarn ?? 0) - dt);
    player.vtolVy = (player.vtolVy ?? 0) + (targetVy - (player.vtolVy ?? 0)) * (1 - Math.exp(-3.4 * dt));
    const fwdDemand = clamp(-player.pitch * 360, -30, 130);
    const targetHoriz = Math.max(0, Math.abs(player.pitch) < 0.04 ? player.speed * 0.88 : fwdDemand);
    player.speed = clamp(player.speed + (targetHoriz - player.speed) * (1 - Math.exp(-2.6 * dt)), 0, 135);
    player.stalled = false;
    return;
  }
  const current = heading(player.velYaw ?? player.yaw, player.velPitch ?? player.pitch);
  const previous = heading(before.velYaw ?? before.yaw, before.velPitch ?? before.pitch);
  const turn = Math.acos(clamp(current.x * previous.x + current.y * previous.y + current.z * previous.z, -1, 1)) / dt;
  const dmg = damageEffects(player);
  const turnDrag = Math.min(38, turn * turn * (player.speed / 280) * 10.5);
  if (propDead) {
    // Unpowered gliding physics: zero thrust, gravity accelerates in a dive, gentle drag bleeds speed in level/climb
    const glideDrag = 4.2 + (player.speed / 125) ** 2 * 6.5;
    const acceleration = -current.y * 92 - glideDrag - turnDrag - flapMode.drag * 0.52 - gearDrag * 0.48;
    player.speed = clamp(player.speed + acceleration * dt, 34, player.stats.maxSpeed);
    const stallSpeed = Math.max(44, 68 - flapMode.stallDrop + dmg.stallAdd);
    player.stalled = player.speed < stallSpeed || (player.stalled && player.speed < stallSpeed + 12);
    // Natural glide sink when pitching up without engine power
    if (current.y > -0.06 && player.speed < stallSpeed + 28) {
      player.pitch = wrapAngle(player.pitch + wrapAngle(-0.14 - player.pitch) * (1 - Math.exp(-0.9 * dt)));
    }
    if (player.stalled && current.y > -0.18) {
      const recover = Math.cos(player.pitch) >= 0 ? -0.24 : -Math.PI + 0.24;
      player.pitch = wrapAngle(player.pitch + wrapAngle(recover - player.pitch) * (1 - Math.exp(-1.4 * dt)));
    }
    return;
  }
  const sweepSpeed = isSwingWingJet() ? (1 + player.wingSweep * 0.18) : 1;
  const baseMin = Math.max(36, (isProp ? 56 : 88) - flapMode.stallDrop - player.gearDeploy * 10);
  const wepAdd = player.wep ? (player.stats.wepBoost ?? 100) : 0;
  const power = (baseMin + player.throttle * (player.stats.speed * sweepSpeed - baseMin) + wepAdd) * dmg.speedMult;
  // Era-accurate acceleration: weighty, realistic jet spool-up (props unchanged)
  const eraAccelMult = isProp ? 0.78 : tier === 2 ? 0.38 : tier === 3 ? 0.48 : tier === 4 ? 0.58 : 0.66;
  const effectiveAccel = power > player.speed
    ? accelRate * eraAccelMult
    : Math.max(0.24, accelRate * 0.72);
  const maxEngineAccel = isProp ? 45 : tier === 2 ? 22 : tier === 3 ? 29 : tier === 4 ? 36 : 42;
  const engineAcceleration = Math.min(maxEngineAccel, (power - player.speed) * effectiveAccel);
  // Progressive aerodynamic drag near the aircraft's max structural/top speed (so dives can't break Mach 1 on props/subsonic jets)
  const speedRatio = player.speed / player.stats.maxSpeed;
  const capDrag = speedRatio > 0.82 ? Math.pow((speedRatio - 0.82) / 0.18, 2) * 115 : 0;
  const climbGrav = isProp ? 24 : tier === 2 ? 26 : 32;
  const scaledTurnDrag = isProp ? turnDrag * 0.32 : tier === 2 ? turnDrag * 0.45 : turnDrag * 0.55;
  const acceleration = engineAcceleration - current.y * climbGrav - scaledTurnDrag - capDrag - flapMode.drag * 0.55 - gearDrag * 0.5;
  player.speed = clamp(player.speed + acceleration * dt, isProp ? 34 : 42, player.stats.maxSpeed);
  const stallSpeed = Math.max(34, (isProp ? 38 : 74) - flapMode.stallDrop + dmg.stallAdd);
  player.stalled = player.speed < stallSpeed || (player.stalled && player.speed < stallSpeed + 14);
}

function updateAeroEffects(before, dt) {
  if (dt <= 0) return;
  const mach = (player.speed * 3.6) / 1225;
  player.mach = mach;
  if (!player.supersonic && mach >= 1.0 && !player.grounded) {
    player.supersonic = true;
    player.sonicBoomTime = 1.35;
    playSonicBoom();
    showNotice(`MACH ${mach.toFixed(2)} — SONIC BOOM!`, 2.6, '#b8f0ff');
  } else if (player.supersonic && mach < 0.94) {
    player.supersonic = false;
  }
  player.sonicBoomTime = Math.max(0, (player.sonicBoomTime ?? 0) - dt);
  // Prandtl-Glauert vapor cone intensity peaks right through Mach 0.95–1.08
  const transonicTarget = !player.grounded && mach >= 0.94 && mach <= 1.12
    ? clamp(1 - Math.abs(mach - 1.00) / 0.11, 0, 1)
    : 0;
  const boomBoost = player.sonicBoomTime > 0.7 ? (player.sonicBoomTime - 0.7) / 0.65 : 0;
  const targetCone = Math.max(transonicTarget, boomBoost);
  player.vaporCone += (targetCone - (player.vaporCone ?? 0)) * (1 - Math.exp(-9 * dt));

  // Wing airflow condensation & wingtip vortex trails when pulling up, banking hard, or pulling G
  const dp = Math.abs(wrapAngle(player.pitch - before.pitch)) / dt;
  const dy = Math.abs(wrapAngle(player.yaw - before.yaw)) / dt;
  const pullIntensity = (!player.grounded && player.speed > 88)
    ? clamp(((Math.abs(player.gForce) - 1.65) * 0.28) + dp * 0.52 + dy * 0.25, 0, 1) * clamp((player.speed - 85) / 115, 0, 1)
    : 0;
  player.wingVapor += (pullIntensity - (player.wingVapor ?? 0)) * (1 - Math.exp(-8 * dt));

  // Emit left & right wingtip vortex contrail segments
  if (player.hp > 0 && !player.grounded && (player.wingVapor > 0.14 || mach > 0.92)) {
    const model = airframes[selectedJet];
    const pose = aircraftPose(player);
    const leftTip = broken(player, 'leftWing') ? null : pose(damagedVertex(player, model.mesh[4], 4, model));
    const rightTip = broken(player, 'rightWing') ? null : pose(damagedVertex(player, model.mesh[5], 5, model));
    const strength = Math.max(player.wingVapor, mach > 0.92 ? 0.35 : 0);
    wingTrails.push({
      left: leftTip, right: rightTip,
      alpha: clamp(strength * 0.65, 0.12, 0.65),
      life: 0.75, duration: 0.75,
    });
    if (wingTrails.length > 48) wingTrails.shift();
  } else if (wingTrails.length && wingTrails[wingTrails.length - 1] !== null) {
    wingTrails.push(null); // break ribbon cleanly between maneuvers
  }
  for (const seg of wingTrails) {
    if (seg) seg.life -= dt;
  }
  while (wingTrails.length && (!wingTrails[0] || wingTrails[0].life <= 0)) wingTrails.shift();
}

function updateGForce(before, dt) {
  if (dt <= 0 || player.grounded) {
    player.gForce += (1 - player.gForce) * (1 - Math.exp(-8 * dt));
    player.gStrain *= Math.exp(-1.5 * dt);
    return;
  }
  if (player.justFlipped) return;
  const dp = wrapAngle((player.velPitch ?? player.pitch) - (before.velPitch ?? before.pitch)) / dt;
  const dy = wrapAngle((player.velYaw ?? player.yaw) - (before.velYaw ?? before.yaw)) / dt;
  const pitchSign = dp < -0.22 ? -1 : 1;
  const turnMag = Math.hypot(dp, dy * 0.85);
  const rawG = Math.cos(player.pitch) * Math.cos(player.bank) + pitchSign * turnMag * (player.speed / 58);
  player.gForce += (clamp(rawG, -6.5, 13.5) - player.gForce) * (1 - Math.exp(-7 * dt));
  if (player.gForce > 5.5) {
    player.gStrain = Math.min(1, player.gStrain + (player.gForce - 5.5) * 0.14 * dt);
  } else if (player.gForce < -2.2) {
    player.gStrain = Math.max(-1, player.gStrain + (player.gForce + 2.2) * 0.22 * dt);
  } else {
    player.gStrain *= Math.exp(-0.95 * dt);
    if (Math.abs(player.gStrain) < 0.01) player.gStrain = 0;
  }
}

function updateReloads(dt) {
  player.flareCooldown = Math.max(0, player.flareCooldown - dt);
  // Gun barrel cooling (faster airflow at higher airspeed!)
  if (player.gunHeat > 0) {
    const firingGun = (firePointer !== null || Boolean(mobileCtrl?.isFiring())) && player.weapon === 'gun' && !player.gunOverheated && player.ammo > 0;
    const coolMult = firingGun ? 0.15 : (1 + clamp(player.speed / 360, 0, 0.55));
    player.gunHeat = Math.max(0, player.gunHeat - player.stats.coolRate * coolMult * dt);
    if (player.gunOverheated && player.gunHeat <= 0.22) {
      player.gunOverheated = false;
      showNotice('GUN COOLED — READY', 1.4, '#a7f0be');
    }
  }
  // Automatic gun reload when empty
  if (player.ammo === 0) {
    if (player.gunReload <= 0) player.gunReload = player.stats.gunReload;
    else {
      player.gunReload = Math.max(0, player.gunReload - dt);
      if (player.gunReload === 0) {
        player.ammo = player.maxAmmo;
        showNotice(`GUN RELOADED (${player.ammo} RDS)`, 1.8, '#a7f0be');
      }
    }
  } else player.gunReload = 0;
  // Automatic missile reload when below capacity
  if (player.missiles < player.maxMissiles) {
    if (player.missileReload <= 0) player.missileReload = player.stats.missileReload;
    else {
      player.missileReload = Math.max(0, player.missileReload - dt);
      if (player.missileReload === 0) {
        player.missiles++;
        showNotice(`${player.stats.missile.name} RELOADED (${player.missiles}/${player.maxMissiles})`, 1.8, '#9eeefa');
        if (player.missiles < player.maxMissiles) player.missileReload = player.stats.missileReload;
      }
    }
  } else player.missileReload = 0;
  // Automatic flares & chaff reload when below capacity
  if (player.flares < player.maxFlares) {
    if (player.flareReload <= 0) player.flareReload = 10;
    else {
      player.flareReload = Math.max(0, player.flareReload - dt);
      if (player.flareReload === 0) {
        const refill = Math.min(player.maxFlares - player.flares, 6);
        player.flares += refill;
        if (player.flares === player.maxFlares) showNotice('FLARES & CHAFF RELOADED', 1.6, '#d8f3ff');
        else player.flareReload = 10;
      }
    }
  } else player.flareReload = 0;
}

function deployCountermeasures(actor, friendly) {
  if (actor.flares <= 0 || actor.flareCooldown > 0) {
    if (friendly && actor.flares <= 0) showNotice(`NO FLARES/CHAFF — RELOADING (${Math.ceil(actor.flareReload)}s)`, 1.8, '#ffb696');
    return;
  }
  actor.flares--;
  actor.flareCooldown = friendly ? 0.42 : 1.7;
  const forward = heading(actor.yaw, actor.pitch);
  const right = { x: Math.cos(actor.yaw), y: 0, z: -Math.sin(actor.yaw) };
  const tail = offset(actor, forward, -18);
  let decoyFlare = null;
  for (const side of [-1, 1]) {
    // Hot burning flare
    const f = {
      x: tail.x + right.x * side * 6, y: tail.y - 2, z: tail.z + right.z * side * 6,
      vx: forward.x * actor.speed * 0.35 + right.x * side * 38 + (Math.random() - 0.5) * 14,
      vy: -16 - Math.random() * 14,
      vz: forward.z * actor.speed * 0.35 + right.z * side * 38 + (Math.random() - 0.5) * 14,
      life: 3.0, duration: 3.0, kind: 'flare', friendly, nextSmoke: 0,
    };
    flares.push(f);
    decoyFlare = f;
    // Metallic chaff cloud burst released together with flares
    for (let c = 0; c < 3; c++) {
      flares.push({
        x: tail.x + (Math.random() - 0.5) * 12, y: tail.y + (Math.random() - 0.5) * 8, z: tail.z + (Math.random() - 0.5) * 12,
        vx: forward.x * actor.speed * 0.12 + (Math.random() - 0.5) * 44,
        vy: (Math.random() - 0.5) * 22,
        vz: forward.z * actor.speed * 0.12 + (Math.random() - 0.5) * 44,
        life: 2.2 + Math.random() * 0.7, duration: 2.8, kind: 'chaff', friendly,
      });
    }
  }
  // Check once per burst if any incoming hostile missile is decoyed onto this flare/chaff
  let anyIncoming = false, anyDecoyed = false;
  const actorTier = friendly ? 3 : (aircraftInfo[actor.jetId]?.tier ?? 3);
  for (const m of missiles) {
    if (m.friendly === friendly || !m.target || m.target.ref !== actor) continue;
    const maxDecoyDist = friendly ? 1150 : (750 + actorTier * 110);
    const decoyChance = friendly ? 0.46 : (0.18 + actorTier * 0.065);
    if (range(m, actor) < maxDecoyDist) {
      anyIncoming = true;
      if (Math.random() < decoyChance) {
        anyDecoyed = true;
        m.target = { ref: decoyFlare, type: 'flare', x: decoyFlare.x, y: decoyFlare.y, z: decoyFlare.z };
        if (friendly) showNotice('MISSILE DECOYED BY FLARES & CHAFF!', 1.8, '#7cff9b');
        else hitNotice = { text: 'Enemy flared your missile!', until: elapsed + 1.8 };
      }
    }
  }
  if (friendly) {
    playFlarePop();
    if (anyIncoming && !anyDecoyed) showNotice('FLARES IGNORED — EVADE MISSILE!', 1.8, '#ff7d6b');
    else if (!anyDecoyed) showNotice(`FLARES & CHAFF (${actor.flares}/${actor.maxFlares})`, 1.2, '#ffe89e');
  }
}

function updateCountermeasures(dt) {
  for (const f of flares) {
    f.x += f.vx * dt; f.y = Math.max(terrainHeight(f.x, f.z) + 1, f.y + f.vy * dt); f.z += f.vz * dt;
    const drag = Math.exp(-dt * (f.kind === 'chaff' ? 2.4 : 0.85));
    f.vx *= drag; f.vz *= drag;
    if (f.kind === 'flare') {
      f.vy -= 22 * dt;
      if (elapsed >= f.nextSmoke) {
        sparks.push({ x: f.x, y: f.y, z: f.z, vx: 0, vy: 5, vz: 0, life: 0.65, duration: 0.65, smoke: true, color: '#e6e4dc', size: 3.8 });
        f.nextSmoke = elapsed + 0.05;
      }
    }
    f.life -= dt;
  }
  flares = flares.filter(f => f.life > 0);
}

function fire(actor, friendly) {
  if (actor === player) {
    if ((player.maxAmmo ?? 0) <= 0) {
      if (!systemNotice || elapsed >= systemNotice.until) showNotice('NO GUNS ON B-2 SPIRIT — PRESS [B] TO DROP BOMBS', 1.8, '#ffd27a');
      return;
    }
    if (player.gunOverheated) {
      if (!systemNotice || elapsed >= systemNotice.until) showNotice('GUN OVERHEATED — COOLING', 1.5, '#ff8e72');
      return;
    }
    if (player.ammo <= 0) {
      if (!systemNotice || elapsed >= systemNotice.until) showNotice(`GUN RELOADING (${Math.ceil(player.gunReload)}s)`, 1.6, '#ffd27a');
      return;
    }
    player.ammo = Math.max(0, player.ammo - 1);
    playGunshot(actor.stats.gun);
    player.gunHeat = Math.min(1, player.gunHeat + player.stats.heatPerShot);
    if (player.gunHeat >= 1) {
      player.gunOverheated = true;
      playOverheat();
      showNotice('GUN OVERHEATED!', 2.0, '#ff6e54');
    }
  }
  const gun = actor.stats.gun;
  const direction = heading(actor.yaw, actor.pitch);
  const jetId = actor === player ? selectedJet : actor.jetId;
  const model = airframes[jetId];
  const skin = importedSkins.get(model);
  const skinPorts = skin?.muzzles?.length ? skin.muzzles : skin?.muzzle ? [skin.muzzle] : null;
  const ports = skinPorts ?? (model?.gunPorts?.length ? model.gunPorts : [[0, 2, 30]]);
  const pose = aircraftPose(actor);
  const salvo = jetId === 'mig15' ? Math.min(ports.length, 2) : Math.min(ports.length, gun.salvo ?? 1);
  actor.portIndex = ((actor.portIndex ?? 0) + salvo) % ports.length;
  for (let s = 0; s < salvo; s++) {
    const port = ports[(actor.portIndex + s) % ports.length];
    const muzzle = pose(skinPorts ? port : [port[0], port[1], port[2] + 3]);
    // Slight per-plane ballistic spread for authentic multi-gun patterns
    const sp = gun.spread ?? 0.004;
    const dir = heading(actor.yaw + (Math.random() - 0.5) * sp, actor.pitch + (Math.random() - 0.5) * sp);
    shots.push({
      ...muzzle, direction: dir, speed: gun.speed + (friendly ? 130 : 0),
      life: 1.8, friendly, gun,
      tracerOuter: gun.tracerOuter, tracerCore: gun.tracerCore,
    });
    if (friendly) {
      sparks.push({ x: muzzle.x, y: muzzle.y, z: muzzle.z, vx: direction.x * 40, vy: direction.y * 40, vz: direction.z * 40,
        life: 0.055, duration: 0.055, smoke: false, color: gun.tracerCore ?? '#fff4c6', size: 2.2 * gun.weight });
    }
  }
}

function flyEnemy(enemy, dt) {
  if (enemy.falling) {
    const before = { ...enemy };
    enemy.wep = false;
    enemy.pitch += (-1.05 - enemy.pitch) * (1 - Math.exp(-2.3 * dt));
    enemy.bank = wrapAngle(enemy.bank + enemy.falling * 1.9 * dt);
    enemy.speed = Math.min(460, enemy.speed + 85 * dt);
    Object.assign(enemy, offset(enemy, heading(enemy.yaw, enemy.pitch), enemy.speed * dt));
    if (enemy.y - terrainHeight(enemy.x, enemy.z) < 72) {
      const contact = sweptGroundContact(before, enemy, airframes[enemy.jetId]);
      if (contact) {
        Object.assign(enemy, contact.pose);
        burst(contact.point, '#d19768', 28, true);
        destroyEnemy(enemy, false);
      }
    }
    return;
  }
  if (enemy.maneuver === 'takeoff') {
    enemy.maneuverTime -= dt;
    enemy.speed = Math.min(enemy.stats.speed * 0.8, enemy.speed + 88 * dt);
    enemy.pitch += ((enemy.speed > 145 ? 0.34 : 0) - enemy.pitch) * (1 - Math.exp(-2.7 * dt));
    fly(enemy, enemy.speed, dt);
    if (enemy.maneuverTime <= 0) { enemy.maneuver = 'pursue'; enemy.maneuverTime = 4; }
    return;
  }
  const enemyIsProp = Boolean(airframes[enemy.jetId]?.prop);
  const tier = enemy.tier ?? aircraftInfo[enemy.jetId]?.tier ?? 3;
  const dCfg = diffCfg();
  const skill = (0.78 + tier * 0.095) * dCfg.aiSkillMult;
  enemy.flareCooldown = Math.max(0, (enemy.flareCooldown ?? 0) - dt);
  enemy.missileFire = Math.max(0, (enemy.missileFire ?? 4) - dt);
  const incomingMissile = missiles.find(m => m.friendly && m.target?.ref === enemy && range(m, enemy) < (900 + tier * 160));
  if (incomingMissile) {
    if (enemy.flares > 0 && enemy.flareCooldown <= 0 && Math.random() < dCfg.flareChance) deployCountermeasures(enemy, false);
    if (!broken(enemy, 'engine') && enemy.boostTime <= 0) { enemy.boostTime = 2.4 + tier * 0.3; enemy.boostCooldown = Math.max(3.8, 7.2 - tier * 0.6); }
    if (enemy.maneuver !== 'evade') {
      enemy.maneuver = 'evade';
      enemy.flank *= -1;
      enemy.routeYaw = wrapAngle(enemy.yaw + enemy.flank * (1.25 + tier * 0.1));
      enemy.maneuverTime = 1.35 + tier * 0.12;
    }
  }
  const distance = range(enemy, player);
  const bearing = Math.atan2(player.x - enemy.x, player.z - enemy.z);
  const rearAngle = Math.abs(wrapAngle(bearing - player.yaw));
  const behind = rearAngle < (0.48 + tier * 0.04);
  enemy.maneuverTime -= dt;
  const underPressure = rearAngle > 2.25 && distance < (720 + tier * 90) && shots.some(shot => shot.friendly && range(shot, enemy) < 280);
  if (enemy.maneuver === 'pursue' && (distance < (enemyIsProp ? 220 : 340) || underPressure || (enemy.maneuverTime <= 0 && distance < 1550 && !behind))) {
    const choices = enemyIsProp ? ['circle', 'scissors', 'highYoYo'] : ['straight'];
    if (enemy.y < 780) choices.push('climb');
    if (enemy.y > 245) choices.push('dive');
    // Tier 4–5 Aces & WWII prop dogfighters use active turning maneuvers!
    if (tier >= 4) choices.push('scissors', 'highYoYo', 'circle');
    if (tier >= 5 && enemy.y > 380) choices.push('splitS', 'scissors');
    enemy.maneuver = choices[Math.floor(Math.random() * choices.length)];
    enemy.routeYaw = enemy.yaw + enemy.flank * (distance < 350 || underPressure ? (1.15 + tier * 0.08) : 0.62);
    if (underPressure || enemy.maneuver === 'scissors') enemy.flank *= -1;
    enemy.maneuverTime = enemy.maneuver === 'circle' ? 2.6 : enemy.maneuver === 'scissors' ? 1.9 : (1.1 + Math.random() * 1.4);
  } else if (enemy.maneuver !== 'pursue' && enemy.maneuverTime <= 0) {
    enemy.maneuver = 'pursue';
    enemy.maneuverTime = Math.max(1.6, 3.2 - tier * 0.25) + Math.random() * 2.2;
  }
  const pursuing = enemy.maneuver === 'pursue';
  const trailDist = enemyIsProp ? 260 : Math.max(460, 860 - tier * 75);
  const trail = offset(offset(player, heading(player.yaw, 0), -trailDist), heading(player.yaw + Math.PI / 2, 0),
    enemy.flank * clamp((rearAngle - 0.52) * (240 + tier * 28), 0, enemyIsProp ? 360 : 660));
  const trailBearing = Math.atan2(trail.x - enemy.x, trail.z - enemy.z);
  // True ballistic lead-angle calculation scaled by difficulty!
  const leadTime = clamp(distance / Math.max(900, enemy.stats.gun.speed), 0.04, 0.92) * (0.72 + tier * 0.06) * dCfg.leadMult;
  const intercept = offset(player, heading(player.yaw, player.pitch), flightSpeed() * leadTime);
  const aimBearing = Math.atan2(intercept.x - enemy.x, intercept.z - enemy.z);
  const closeDogfight = distance < (enemyIsProp ? 1250 : 950);
  let desired = pursuing ? ((behind || closeDogfight) ? aimBearing : trailBearing) : enemy.routeYaw;
  if (enemy.maneuver === 'circle') {
    // Tight WWII / BFM turning circle: cut inside player's turn arc to swing nose onto target
    desired = wrapAngle(aimBearing + enemy.flank * clamp((distance - 240) / 900, -0.35, 0.55));
  } else if (enemy.maneuver === 'scissors') {
    desired = wrapAngle(aimBearing + Math.sin(elapsed * 4.2) * enemy.flank * 1.15);
  } else if (enemy.maneuver === 'highYoYo') {
    desired = wrapAngle(aimBearing + enemy.flank * 0.45);
  } else if (enemy.maneuver === 'splitS') {
    desired = wrapAngle(bearing + Math.PI * 0.85 * enemy.flank);
  }
  const turn = clamp(wrapAngle(desired - enemy.yaw), -1, 1);
  const eDmg = damageEffects(enemy);
  const evadeBoost = enemy.maneuver === 'evade' ? (1.28 + tier * 0.06) : enemy.maneuver === 'circle' ? 1.24 : (0.98 + tier * 0.05);
  enemy.yaw = wrapAngle(enemy.yaw + turn * enemy.stats.agility * skill * evadeBoost * eDmg.turnMult * dt);
  enemy.bank += (turn * clamp(0.86 + tier * 0.06, 0.85, 1.18) * eDmg.rollMult - enemy.bank) * (1 - Math.exp(-(5 + tier * 0.6) * dt));
  const aimPitch = clamp(Math.atan2(intercept.y - enemy.y, Math.max(80, Math.hypot(intercept.x - enemy.x, intercept.z - enemy.z))), -0.68, 0.68);
  const targetPitch = (pursuing || enemy.maneuver === 'circle') ? aimPitch
    : enemy.maneuver === 'evade' ? (0.38 + tier * 0.04)
    : enemy.maneuver === 'highYoYo' ? 0.56
    : enemy.maneuver === 'splitS' ? -0.62
    : enemy.maneuver === 'scissors' ? Math.sin(elapsed * 3.5) * 0.34
    : enemy.maneuver === 'climb' ? 0.48 : enemy.maneuver === 'dive' ? -0.45 : 0;
  enemy.pitch += (targetPitch * eDmg.pitchMult - enemy.pitch) * (1 - Math.exp(-(2.8 + tier * 0.45) * dt));
  enemy.fire -= dt;
  const cruise = enemy.stats.speed * (enemyIsProp ? 1.02 : 1.08) + Math.min(wave * (enemyIsProp ? 3 : 6), enemyIsProp ? 22 : 75);
  const demand = pursuing
    ? clamp(flightSpeed() + (distance - 600) * (0.38 + tier * 0.03), enemyIsProp ? 78 : 225, enemy.stats.speed * (enemyIsProp ? 1.16 : 1.28) + (enemyIsProp ? 24 : 145))
    : cruise;
  enemy.boostTime = Math.max(0, enemy.boostTime - dt);
  enemy.boostCooldown = Math.max(0, enemy.boostCooldown - dt);
  const damaged = broken(enemy, 'engine');
  if (!damaged && !enemy.boostCooldown && (underPressure || enemy.hp <= 3 || (!behind && distance < 950) || distance > 1800)) {
    enemy.boostTime = 2.6 + tier * 0.3;
    enemy.boostCooldown = Math.max(3.8, 7.5 - tier * 0.65);
  }
  enemy.wep = !damaged && enemy.boostTime > 0 && (enemy.stats.hasAfterburner || enemyIsProp);
  const commandedSpeed = Math.min(enemy.stats.maxSpeed, (demand + (enemy.wep ? (enemyIsProp ? 22 : 165) : 0)) * eDmg.speedMult);
  enemy.speed = Math.min(enemy.stats.maxSpeed, enemy.speed + (commandedSpeed - enemy.speed) * (1 - Math.exp(-2.8 * dt)));
  fly(enemy, enemy.speed, dt);
  const gunRange = enemyIsProp ? 1220 : (1280 + tier * 110);
  const aimCone = enemyIsProp ? 0.19 : (0.14 + tier * 0.015);
  if ((pursuing || enemy.maneuver === 'circle' || enemy.maneuver === 'scissors') && distance < gunRange && enemy.fire <= 0
      && Math.abs(wrapAngle(aimBearing - enemy.yaw)) < aimCone && Math.abs(aimPitch - enemy.pitch) < aimCone) {
    fire(enemy, false);
    const rateScale = (enemyIsProp ? 1.65 : Math.max(1.25, 2.35 - tier * 0.22)) * dCfg.fireIntervalMult;
    enemy.fire = enemy.stats.gun.interval * rateScale + Math.random() * 0.08;
  }
  // Enemy launches guided missile at player OR attacks nearby Allied Airbase structures (scaled by difficulty & tier!)
  const alliedTargetBase = nearestBase(enemy, 2500, true);
  const mslMaxRange = 2200 + tier * 520;
  const mslReloadMin = Math.max(1.4, (7.0 - tier * 0.9) * dCfg.missileReloadMult);
  const mslReloadSpan = Math.max(0.9, (4.4 - tier * 0.5) * dCfg.missileReloadMult);
  const mslCone = 0.24 + tier * 0.04;
  if (enemy.stats.missile && alliedTargetBase && distance > 1050 && enemy.missiles > 0 && enemy.missileFire <= 0) {
    const intact = siteStructures(alliedTargetBase).filter(s => s.critical && !destroyedObjects.has(s.id));
    if (intact.length) {
      const s = intact[Math.floor(Math.random() * intact.length)];
      const sy = terrainHeight(s.x, s.z) + s.h * 0.5;
      const bYaw = Math.atan2(s.x - enemy.x, s.z - enemy.z);
      if (Math.abs(wrapAngle(bYaw - enemy.yaw)) < 0.75) {
        enemy.missiles--;
        enemy.missileFire = mslReloadMin + Math.random() * mslReloadSpan;
        const mSpec = enemy.stats.missile;
        const origin = offset(enemy, heading(enemy.yaw, enemy.pitch), 24);
        missiles.push({
          ...origin, yaw: bYaw, pitch: clamp(Math.atan2(sy - origin.y, Math.max(40, Math.hypot(s.x - origin.x, s.z - origin.z))), -0.9, 0.5),
          speed: Math.max(enemy.speed + 110, 440), maxSpeed: mSpec.speed * 0.94,
          turnRate: mSpec.turn * (0.75 + tier * 0.055), damage: 12, age: 0, life: 8.5, friendly: false,
          target: { ref: { x: s.x, y: sy, z: s.z, hp: 1 }, type: 'structure', x: s.x, y: sy, z: s.z },
          nextSmoke: 0,
        });
        burst(origin, '#ffbe82', 6, false);
      }
    }
  } else if (enemy.stats.missile && pursuing && distance > 420 && distance < mslMaxRange && enemy.missiles > 0 && enemy.missileFire <= 0
      && !player.grounded && Math.abs(wrapAngle(aimBearing - enemy.yaw)) < mslCone) {
    enemy.missileFire = mslReloadMin + Math.random() * mslReloadSpan;
    if (Math.random() <= dCfg.missileChance) {
      enemy.missiles--;
      const mSpec = enemy.stats.missile;
      const origin = offset(enemy, heading(enemy.yaw, enemy.pitch), 24);
      missiles.push({
        ...origin, yaw: enemy.yaw, pitch: enemy.pitch,
        speed: Math.max(enemy.speed + 115, 450), maxSpeed: mSpec.speed * (0.88 + tier * 0.025),
        turnRate: mSpec.turn * (0.76 + tier * 0.06), damage: 3, age: 0, life: 8.5, friendly: false,
        target: { ref: player, type: 'player', x: player.x, y: player.y, z: player.z },
        nextSmoke: 0,
      });
      burst(origin, '#ffbe82', 6, false);
    }
  }
}

function segmentBoxEntry(start, end, box) {
  const dx = end.x - start.x, dy = end.y - start.y, dz = end.z - start.z;
  let tMin = 0, tMax = 1;
  for (const [s, d, minB, maxB] of [
    [start.x, dx, box.minX, box.maxX],
    [start.y, dy, box.minY, box.maxY],
    [start.z, dz, box.minZ, box.maxZ],
  ]) {
    if (Math.abs(d) < 1e-6) {
      if (s < minB || s > maxB) return Infinity;
    } else {
      let t1 = (minB - s) / d, t2 = (maxB - s) / d;
      if (t1 > t2) [t1, t2] = [t2, t1];
      tMin = Math.max(tMin, t1);
      tMax = Math.min(tMax, t2);
      if (tMin > tMax) return Infinity;
    }
  }
  return tMin;
}

function segmentEntry(start, end, zone) {
  const dx = end.x - start.x, dy = end.y - start.y, dz = end.z - start.z;
  const x = start.x - zone.x, y = start.y - zone.y, z = start.z - zone.z;
  const distance = dx * dx + dy * dy + dz * dz;
  const dot = x * dx + y * dy + z * dz;
  const gap = x * x + y * y + z * z - zone.radius ** 2;
  if (gap <= 0) return 0;
  const discriminant = dot * dot - distance * gap;
  if (!distance || discriminant < 0) return Infinity;
  const entry = (-dot - Math.sqrt(discriminant)) / distance;
  return entry >= 0 && entry <= 1 ? entry : Infinity;
}

function firstHit(start, end, targets) {
  let closest = Infinity, hit = null;
  for (const { actor, zones } of targets) {
    if (!actor.hp) continue;
    for (const zone of zones) {
      if (zone.wing && broken(actor, zone.wing)) continue;
      const entry = segmentEntry(start, end, zone);
      if (entry < closest) { closest = entry; hit = { actor, part: zone.part, zone }; }
    }
  }
  return hit;
}

function destroyEnemy(enemy, explode = true) {
  if (enemy.killed) return;
  enemy.killed = true;
  enemy.hp = 0;
  const points = enemy.heavy ? 250 : 100;
  score += points;
  killNotice = { text: 'ENEMY KILLED  +' + points, until: elapsed + 2.8 };
  if (explode) { burst(enemy, '#ffa36f', 40, true); playExplosion(true); }
  hud();
}

function checkCriticalDamage(enemy, part) {
  if (enemy.falling) return;
  const chances = { leftWing: 0.72, rightWing: 0.72, engine: 0.43, propeller: 0.85, rudder: 0.22, flaps: 0.14 };
  if (Math.random() >= (chances[part] ?? 0)) return;
  enemy.falling = part === 'leftWing' ? -1 : part === 'rightWing' ? 1 : enemy.flank;
  hitNotice = { text: part === 'propeller' ? 'Enemy propeller destroyed!' : 'Enemy losing control', until: elapsed + 1.8 };
}

function collide(playerZones, enemy, enemyZones) {
  const wingContacts = [];
  for (const a of playerZones) {
    for (const b of enemyZones) {
      if (range(a, b) >= a.radius + b.radius) continue;
      if (!a.wing && !b.wing) {
        destroyEnemy(enemy);
        beginWreck('Midair collision', { x: player.x, y: player.y, z: player.z });
        return;
      }
      wingContacts.push([a, b]);
    }
  }
  if (!wingContacts.length || contactTime > 0) return;
  for (const [a, b] of wingContacts) {
    if (a.wing && damagePart(player, a.wing, 2)) burst(a, '#f6c997', 12);
    if (b.wing && damagePart(enemy, b.wing, 2)) { burst(b, '#f6c997', 12); checkCriticalDamage(enemy, b.wing); }
  }
  contactTime = 0.45;
  hitNotice = { text: 'Wing collision', until: elapsed + 1.8 };
  hud();
}

function trailDamage(actor) {
  if ((!actor.falling && !broken(actor, 'engine') && !broken(actor, 'propeller')) || elapsed < (actor.nextSmoke ?? 0)) return;
  const tail = offset(actor, heading(actor.yaw, actor.pitch), broken(actor, 'propeller') ? 10 : -22);
  sparks.push({ ...tail, vx: 0, vy: 12, vz: 0, life: 0.95, duration: 0.95, smoke: true, color: '#343532', size: 5 });
  actor.nextSmoke = elapsed + 0.07;
}

function checkLanding(before, dt) {
  if ((player.takeoffGrace ?? 0) > 0) {
    player.takeoffGrace = Math.max(0, player.takeoffGrace - dt);
    return false;
  }
  if (isOverRiver(player.x, player.z)) return false;
  const ground = terrainHeight(player.x, player.z);
  const base = airbaseAt(player);
  const onAllied = Boolean(base?.allied);
  const gliding = broken(player, 'propeller');
  const sinkRate = (before.y - player.y) / Math.max(dt, 0.001);
  if (sinkRate < -0.5) return false;
  // 0. Me 163B Komet Ventral Skid Landing (no retractable gear — super forgiving skid touchdown!)
  const isSkid = Boolean(airframes[selectedJet]?.gear?.noGear);
  const gearHeight = planeGearClearance();
  if (isSkid && player.y <= ground + gearHeight + 4.5) {
    const skidLevel = Math.cos(player.pitch) > 0.35 && player.pitch > -0.68 && player.pitch < 0.65 && Math.abs(player.bank) < 0.9;
    const skidGentle = sinkRate < 145 && player.speed < 210;
    if (!skidLevel || !skidGentle) return false;
    player.grounded = true;
    player.bellyLanded = false;
    player.abandonTimer = 0;
    player.gearCompression = clamp(sinkRate / 65, 0.1, 0.75);
    player.gearVel = 0;
    player.y = ground + gearHeight - player.gearCompression * 1.4;
    player.pitch = 0;
    player.bank *= 0.2;
    player.upset = null;
    player.stalled = false;
    burst({ x: player.x, y: ground + 1.2, z: player.z }, '#d8dad4', 8, false);
    showNotice(onAllied ? 'SKID LANDING — ALLIED AIRBASE · SLOW DOWN TO REPAIR & REARM'
      : 'SKID LANDING COMPLETE — HOLD S TO BRAKE', 3.2, onAllied ? '#8fd8ff' : '#d6f5c8');
    return true;
  }
  // 1. Standard Gear-Down Landing
  if (player.gearDeploy >= 0.78 && player.y <= ground + gearHeight + 2.2) {
    const level = Math.cos(player.pitch) > (onAllied ? 0.48 : 0.6)
      && player.pitch > (onAllied ? -0.55 : -0.45) && player.pitch < 0.55
      && Math.abs(player.bank) < (onAllied ? 0.72 : 0.55);
    const gentle = sinkRate < (onAllied ? (gliding ? 115 : 98) : 78) && player.speed < (onAllied ? 310 : 270);
    if (!level || !gentle) return false;
    player.grounded = true;
    player.bellyLanded = false;
    player.abandonTimer = 0;
    player.gearCompression = clamp(sinkRate / 48, 0.12, 0.95);
    player.gearVel = 0;
    player.y = ground + gearHeight - player.gearCompression * 2.1;
    player.upset = null;
    player.stalled = false;
    burst({ x: player.x, y: ground + 1.2, z: player.z }, '#d8dad4', 6, false);
    showNotice(onAllied ? 'TOUCHDOWN — ALLIED AIRBASE · SLOW DOWN TO REPAIR & REARM'
      : base ? 'TOUCHDOWN — ENEMY AIRBASE · HOLD S TO BRAKE'
      : 'TOUCHDOWN — HOLD S TO BRAKE', 3.4, onAllied ? '#8fd8ff' : '#d6f5c8');
    return true;
  }
  // 2. Belly Landing (no gear!): must be slower than 500 km/h (< 138.9 m/s) and NOT in a nose dive!
  const bellyClearance = 1.9;
  if (player.gearDeploy < 0.78 && player.y <= ground + bellyClearance + 2.4) {
    const speedKmh = player.speed * 3.6;
    const notNoseDive = Math.cos(player.pitch) > 0.55 && player.pitch > -0.35 && player.pitch < 0.5 && Math.abs(player.bank) < 0.68;
    const safeBelly = speedKmh < 500 && sinkRate < 85 && notNoseDive;
    if (!safeBelly) return false;
    player.grounded = true;
    player.bellyLanded = true;
    player.abandonTimer = onAllied ? 0 : 3.0;
    player.y = ground + bellyClearance;
    player.pitch = 0;
    player.bank *= 0.2;
    player.upset = null;
    player.stalled = false;
    burst({ x: player.x, y: ground + 1.4, z: player.z }, '#ffb84d', 18, false);
    playHit(true);
    showNotice(
      onAllied ? 'BELLY LANDING — ALLIED AIRBASE · SCRAPING TO STOP FOR REPAIR'
        : 'BELLY LANDING! SPARKS FLYING — LEAVING AIRCRAFT IN 3s...',
      3.4,
      onAllied ? '#8fd8ff' : '#ffb84d'
    );
    return true;
  }
  return false;
}

function spawnGroundTarget(forceSupply = false) {
  const maxTotal = diffCfg().freeFlight ? 0 : diffCfg().maxGround + 2;
  if (groundTargets.length >= maxTotal) return;
  const combatCount = groundTargets.filter(u => u.kind !== 'supplyTruck').length;
  const spawnSupply = forceSupply || combatCount >= diffCfg().maxGround || Math.random() < 0.32;
  // Ocean maps: spawn destroyable AA naval patrol boats / warships in the surrounding ocean!
  if (!spawnSupply && currentMap.hasBoats && Math.random() < 0.46) {
    for (let attempt = 0; attempt < 14; attempt++) {
      const ang = Math.random() * Math.PI * 2;
      const coastR = oceanCoastRadius(Math.sin(ang) * 1000, Math.cos(ang) * 1000);
      const dist = coastR + 350 + Math.random() * 2400;
      const x = Math.sin(ang) * dist;
      const z = Math.cos(ang) * dist;
      if (!isOverOcean(x, z)) continue;
      if (player && Math.hypot(x - player.x, z - player.z) > 5400) continue;
      groundTargets.push({
        x, y: 1.6, z,
        kind: 'aaBoat',
        allied: false,
        name: 'AA WARSHIP',
        hp: 14,
        maxHp: 14,
        points: 240,
        speed: 18 + Math.random() * 8,
        hullYaw: Math.random() * Math.PI * 2,
        turretYaw: Math.random() * Math.PI * 2,
        fire: 1.5 + Math.random() * 1.6,
        radius: 28,
      });
      return;
    }
  }
  for (let attempt = 0; attempt < 10; attempt++) {
    const angle = (player?.yaw ?? 0) + (Math.random() - 0.5) * Math.PI * 1.7;
    const dist = 1100 + Math.random() * 2200;
    const x = (player?.x ?? 0) + Math.sin(angle) * dist;
    const z = (player?.z ?? 0) + Math.cos(angle) * dist;
    if (isOverRiver(x, z) || isOverOcean(x, z)) continue;
    const base = airbaseAt({ x, z });
    if (!spawnSupply && base?.allied) continue;
    const y = terrainHeight(x, z);
    if (spawnSupply) {
      const allied = Math.random() < 0.42;
      groundTargets.push({
        x, y, z,
        kind: 'supplyTruck',
        allied,
        name: allied ? 'ALLIED SUPPLY TRUCK' : 'ENEMY SUPPLY TRUCK',
        hp: 6,
        maxHp: 6,
        points: allied ? 300 : 220,
        speed: 24 + Math.random() * 8,
        hullYaw: Math.random() * Math.PI * 2,
        turretYaw: 0,
        fire: 999,
        radius: 17,
      });
      return;
    }
    if (currentMap.hasSAMs && Math.random() < 0.52) {
      groundTargets.push({
        x, y, z,
        kind: 'samSite',
        allied: false,
        name: 'SAM BATTERY',
        hp: 10,
        maxHp: 10,
        points: 260,
        hullYaw: Math.random() * Math.PI * 2,
        turretYaw: Math.random() * Math.PI * 2,
        fire: 3.2 + Math.random() * 2.8,
        radius: 20,
      });
      return;
    }
    const isAA = Math.random() < 0.42;
    groundTargets.push({
      x, y, z,
      kind: isAA ? 'aaTruck' : 'tank',
      allied: false,
      name: isAA ? 'AA GUN' : 'TANK',
      hp: isAA ? 7 : 10,
      maxHp: isAA ? 7 : 10,
      points: isAA ? 175 : 150,
      hullYaw: Math.random() * Math.PI * 2,
      turretYaw: Math.random() * Math.PI * 2,
      fire: 1.4 + Math.random() * 1.8,
      radius: 17,
    });
    return;
  }
}

function updateGroundTargets(dt) {
  const dCfg = diffCfg();
  const maxTotal = dCfg.freeFlight ? 0 : dCfg.maxGround + 2;
  groundTargetSpawn -= dt;
  if (groundTargetSpawn <= 0 && groundTargets.length < maxTotal) {
    spawnGroundTarget();
    groundTargetSpawn = Math.max(5, dCfg.groundSpawnSec * 0.78);
  }
  for (const unit of groundTargets) {
    if (unit.hp <= 0) continue;
    const dist = range(unit, player);
    if (dist > 6200 && !unit.gafMissionUnit) { unit.hp = 0; continue; }
    if (unit.kind === 'supplyTruck') {
      // Moving supply convoy truck: drives across terrain and steers around rivers, lakes & steep slopes
      const aheadX = unit.x + Math.sin(unit.hullYaw) * 95;
      const aheadZ = unit.z + Math.cos(unit.hullYaw) * 95;
      if (isOverRiver(aheadX, aheadZ) || isOverOcean(aheadX, aheadZ) || terrainHeight(aheadX, aheadZ) > unit.y + 42) {
        unit.hullYaw = wrapAngle(unit.hullYaw + 1.45 * dt);
      } else {
        unit.hullYaw = wrapAngle(unit.hullYaw + Math.sin(elapsed * 0.35 + unit.points) * 0.12 * dt);
      }
      unit.x += Math.sin(unit.hullYaw) * unit.speed * dt;
      unit.z += Math.cos(unit.hullYaw) * unit.speed * dt;
      unit.y = terrainHeight(unit.x, unit.z);
      unit.turretYaw = unit.hullYaw;
      continue;
    }
    if (unit.kind === 'aaBoat') {
      // Ocean patrol warship: cruises across ocean water, steers away from dry coastlines, and fires AA guns!
      const aheadX = unit.x + Math.sin(unit.hullYaw) * 180;
      const aheadZ = unit.z + Math.cos(unit.hullYaw) * 180;
      if (!isOverOcean(aheadX, aheadZ)) {
        unit.hullYaw = wrapAngle(unit.hullYaw + 1.25 * dt);
      } else {
        unit.hullYaw = wrapAngle(unit.hullYaw + Math.sin(elapsed * 0.25 + unit.points) * 0.08 * dt);
      }
      unit.x += Math.sin(unit.hullYaw) * unit.speed * dt;
      unit.z += Math.cos(unit.hullYaw) * unit.speed * dt;
      unit.y = 1.6;
    }
    if (unit.allied) continue;
    const desiredYaw = Math.atan2(player.x - unit.x, player.z - unit.z);
    unit.turretYaw = wrapAngle(unit.turretYaw + clamp(wrapAngle(desiredYaw - unit.turretYaw), -0.9 * dt, 0.9 * dt));
    unit.fire -= dt;
    const playerAgl = player.y - terrainHeight(player.x, player.z);
    if (unit.kind === 'samSite') {
      // Battlefield SAM battery: fires real homing anti-aircraft missiles at the player!
      if (dist > 340 && dist < 2300 && playerAgl <= 1650 && unit.fire <= 0 && !player.grounded && !airbaseAt(player)?.allied) {
        const origin = { x: unit.x, y: unit.y + 13, z: unit.z };
        const bearing = Math.atan2(player.x - origin.x, player.z - origin.z);
        const pitch = clamp(Math.atan2(player.y - origin.y, Math.max(80, Math.hypot(player.x - origin.x, player.z - origin.z))), 0.14, 1.05);
        missiles.push({
          ...origin, yaw: bearing, pitch,
          speed: 440, maxSpeed: 740, turnRate: 1.85,
          damage: 3, age: 0, life: 9.0, friendly: false,
          target: { ref: player, type: 'player', x: player.x, y: player.y, z: player.z },
          nextSmoke: 0,
        });
        burst(origin, '#ffaa44', 12, true);
        if (dist < 1850) showNotice('SAM LAUNCH! DEPLOY FLARES [X]', 2.0, '#ff8e6b');
        unit.fire = (7.2 + Math.random() * 4.5) * dCfg.groundFireMult;
      }
      continue;
    }
    const maxRange = unit.kind === 'aaBoat' ? 1220 : unit.kind === 'aaTruck' ? 980 : 850;
    if (dist < maxRange && playerAgl <= 1080 && unit.fire <= 0 && !player.grounded && !airbaseAt(player)?.allied) {
      const origin = { x: unit.x, y: unit.y + (unit.kind === 'aaBoat' ? 12 : 8), z: unit.z };
      const lead = offset(player, heading(player.yaw, player.pitch), clamp(dist * 0.04, 0, 45));
      const bearing = Math.atan2(lead.x - origin.x, lead.z - origin.z);
      const pitch = Math.atan2(lead.y - origin.y, Math.max(40, Math.hypot(lead.x - origin.x, lead.z - origin.z)));
      if (pitch > 0.04) {
        shots.push({
          ...origin,
          direction: heading(bearing + (Math.random() - 0.5) * 0.24, pitch + (Math.random() - 0.5) * 0.16),
          speed: unit.kind === 'aaBoat' ? 920 : unit.kind === 'aaTruck' ? 840 : 760,
          life: 1.4, friendly: false, ground: true,
          gun: (unit.kind === 'aaTruck' || unit.kind === 'aaBoat') ? guns.rapid : guns.cannon,
        });
      }
      unit.fire = ((unit.kind === 'aaTruck' || unit.kind === 'aaBoat') ? (1.15 + Math.random() * 0.85) : (4.5 + Math.random() * 1.8)) * dCfg.groundFireMult;
    }
  }
  groundTargets = groundTargets.filter(u => u.hp > 0);
}

function damageGroundTarget(unit, damage, impactPoint) {
  if (unit.hp <= 0) return;
  unit.hp = Math.max(0, unit.hp - damage);
  if (unit.hp > 0) {
    burst(impactPoint, '#ffdbc2', 6, false);
    if (unit.allied) {
      const penalty = Math.max(15, Math.round(damage * 15));
      score = Math.max(0, score - penalty);
      hud();
      showNotice(`FRIENDLY FIRE! ${unit.name} (${Math.ceil(unit.hp / unit.maxHp * 100)}%)  -${penalty}`, 2.0, '#ff6e5e');
    } else {
      hitNotice = { text: `${unit.name} HIT (${Math.ceil(unit.hp / unit.maxHp * 100)}%)`, until: elapsed + 1.4 };
    }
    return;
  }
  burst({ x: unit.x, y: unit.y + 5, z: unit.z }, '#ff9442', 36, true);
  playExplosion(true);
  spawnBuildingDebris(unit.x, unit.y + 6, unit.z, unit.allied ? '#466c8a' : '#495246', 8, true);
  if (unit.allied) {
    score = Math.max(0, score - unit.points);
    killNotice = { text: `FRIENDLY FIRE! ${unit.name} DESTROYED  -${unit.points}`, until: elapsed + 3.0 };
    showNotice(`PENALTY -${unit.points} PTS · DON'T SHOOT ALLIED CONVOY!`, 3.0, '#ff5c5c');
  } else {
    score += unit.points;
    killNotice = { text: `${unit.name} DESTROYED  +${unit.points}`, until: elapsed + 2.8 };
  }
  hud();
}

// ============================================================================
// SPECIAL GAMEMODE: GROUND ATTACK FORCE (Bombs, CCIP Sight & 4 Mission Types)
// ============================================================================
const BOMB_GRAVITY = 145;

function findFlatDryZone(x0, z0, radius = 230, avoidPoints = []) {
  const isFlatDry = (cx, cz) => {
    // Keep every strike zone well clear of the Allied Airfield, procedural airbases, and other strike zones!
    if (homeBase && Math.hypot(cx - homeBase.x, cz - homeBase.z) < 1600) return null;
    if (nearestBase({ x: cx, z: cz }, 1400)) return null;
    for (const ap of avoidPoints) {
      if (Math.hypot(cx - ap.x, cz - ap.z) < 1200) return null;
    }
    if (isOverRiver(cx, cz)) return null;
    const cY = terrainHeight(cx, cz);
    if (cY > 44) return null;
    let minY = cY, maxY = cY;
    for (const r of [radius * 0.55, radius]) {
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        const px = cx + Math.cos(a) * r, pz = cz + Math.sin(a) * r;
        if (isOverRiver(px, pz)) return null;
        const py = terrainHeight(px, pz);
        if (py > 48) return null;
        if (py < minY) minY = py;
        if (py > maxY) maxY = py;
      }
    }
    const slope = maxY - minY;
    return slope <= 15 ? { x: Math.round(cx), z: Math.round(cz), score: slope + cY * 0.15 } : null;
  };
  let best = isFlatDry(x0, z0);
  if (best) return best;
  for (let step = 1; step <= 64; step++) {
    const dist = 320 + step * 180;
    const ang = step * 1.15;
    const cand = isFlatDry(x0 + Math.cos(ang) * dist, z0 + Math.sin(ang) * dist);
    if (cand && (!best || cand.score < best.score)) {
      best = cand;
      if (cand.score < 6) break;
    }
  }
  return best || dryAirfield(Math.round(x0), Math.round(z0));
}

function buildGafZone(zoneId, kind, cx, cz) {
  const targets = [];
  const addTarget = (name, shape, ox, oz, w, h, d, hp, points, colors) => {
    const tx = cx + ox, tz = cz + oz;
    if (isOverRiver(tx, tz)) return;
    const ty = terrainHeight(tx, tz);
    targets.push({ zoneId, name, shape, x: tx, y: ty, z: tz, w, h, d, hp, maxHp: hp, points, colors, smokeTimer: Math.random() * 0.8 });
  };
  const addUnit = (ox, oz, unitKind, allied = false, primary = false) => {
    const tx = cx + ox, tz = cz + oz;
    if (isOverRiver(tx, tz)) return;
    const ty = terrainHeight(tx, tz);
    groundTargets.push({
      kind: unitKind,
      name: allied ? 'ALLIED MBT' : (unitKind === 'aaTruck' ? 'ENEMY AA GUN' : 'ENEMY TANK'),
      allied,
      gafMissionUnit: true,
      gafZoneId: zoneId,
      gafPrimary: primary,
      x: tx, y: ty, z: tz,
      hp: allied ? 140 : (unitKind === 'aaTruck' ? 30 : 48),
      maxHp: allied ? 140 : (unitKind === 'aaTruck' ? 30 : 48),
      points: allied ? 160 : (unitKind === 'aaTruck' ? 200 : 250),
      hullYaw: allied ? Math.atan2(cx - tx, cz - tz) : Math.atan2(tx - cx, tz - cz),
      turretYaw: Math.random() * Math.PI * 2,
      fire: 1.4 + Math.random() * 1.8,
      radius: 22,
    });
  };

  let title = '';
  if (kind === 'factory') {
    title = 'BIG INDUSTRIAL FACTORY';
    addTarget('MAIN ASSEMBLY HALL', 'factoryHall', -85, 0, 56, 30, 88, 110, 320, ['#5f6468', '#42474b', '#7b6252']);
    addTarget('TURBINE PLANT', 'factoryHall', 80, -25, 50, 28, 76, 105, 300, ['#5c6366', '#3d4447', '#755b4b']);
    addTarget('SMOKESTACK #1', 'smokestack', -138, -70, 11, 78, 11, 55, 220, ['#7a4d3c', '#5e382b', '#2c2c2c']);
    addTarget('SMOKESTACK #2', 'smokestack', -105, -70, 11, 72, 11, 55, 220, ['#7a4d3c', '#5e382b', '#2c2c2c']);
    addTarget('CHEMICAL SILO A', 'silo', 20, 92, 22, 34, 22, 65, 260, ['#b8b3a6', '#8d877b', '#c95e32']);
    addTarget('CHEMICAL SILO B', 'silo', 78, 92, 22, 34, 22, 65, 260, ['#b8b3a6', '#8d877b', '#c95e32']);
    addTarget('FUEL REFINERY', 'silo', -45, 95, 24, 38, 24, 70, 280, ['#adb5b8', '#7e868a', '#d4862e']);
    addUnit(-165, 110, 'aaTruck');
    addUnit(175, -90, 'aaTruck');
    addUnit(10, -145, 'tank');
    // Allied armored support squad pushing the factory perimeter!
    addUnit(-140, -230, 'tank', true);
    addUnit(-45, -245, 'tank', true);
    addUnit(65, -235, 'tank', true);
  } else if (kind === 'city') {
    title = 'BIG ENEMY CITY';
    addTarget('CENTRAL COMMAND HQ', 'skyscraper', 0, 0, 42, 92, 42, 135, 420, ['#5a626b', '#3f474f', '#7a8a99']);
    addTarget('INTELLIGENCE TOWER', 'skyscraper', -100, -65, 34, 74, 34, 110, 340, ['#666e75', '#495057', '#8998a6']);
    addTarget('COMMS ARRAY TOWER', 'tower', 105, -80, 22, 82, 22, 80, 300, ['#a8afb5', '#767e85', '#d44c38']);
    addTarget('ARMORED BUNKER NORTH', 'bunker', 0, 120, 46, 22, 36, 100, 290, ['#5d615c', '#404540', '#7c807a']);
    addTarget('GARRISON BARRACKS', 'factoryHall', 115, 80, 44, 28, 62, 95, 280, ['#7a746c', '#59534c', '#948b80']);
    addTarget('CITY FUEL STORAGE', 'silo', -145, -5, 24, 34, 24, 65, 260, ['#b6b8b4', '#868a86', '#cf5c36']);
    addTarget('AMMO DEPOT', 'bunker', 145, 5, 38, 20, 38, 85, 280, ['#63685e', '#464a42', '#d48c32']);
    addUnit(-165, 150, 'aaTruck');
    addUnit(175, -145, 'aaTruck');
    addUnit(-20, -155, 'tank');
    // Allied tanks assaulting the city outskirts
    addUnit(-110, -240, 'tank', true);
    addUnit(0, -250, 'tank', true);
    addUnit(110, -235, 'tank', true);
  } else if (kind === 'town') {
    title = 'ENEMY-OCCUPIED TOWN';
    addTarget('TOWN HALL HQ', 'tower', 0, 0, 28, 44, 28, 85, 290, ['#9c8a78', '#6e5e4f', '#8c4438']);
    addTarget('TOWN DEPOT NORTH', 'factoryHall', -82, 52, 38, 20, 46, 75, 240, ['#8e8274', '#63594e', '#7a5140']);
    addTarget('TOWN BARRACKS EAST', 'factoryHall', 86, -42, 36, 18, 44, 75, 240, ['#857c70', '#5e564d', '#734b3c']);
    addTarget('TOWN GARAGE WEST', 'bunker', -90, -58, 34, 16, 30, 70, 230, ['#737870', '#50544e', '#9c8c72']);
    addTarget('FUEL STATION', 'silo', 74, 72, 20, 22, 20, 60, 220, ['#b8b4a8', '#888479', '#d45c34']);
    // Enemy tanks & AA stationed right inside the town streets (primary targets to bomb!)
    addUnit(-35, 38, 'tank', false, true);
    addUnit(42, 22, 'tank', false, true);
    addUnit(-28, -54, 'tank', false, true);
    addUnit(36, -78, 'tank', false, true);
    addUnit(0, 96, 'tank', false, true);
    addUnit(-120, 8, 'aaTruck', false, true);
    addUnit(125, 16, 'aaTruck', false, true);
    // Allied tanks rolling in to liberate the town!
    addUnit(-95, -210, 'tank', true);
    addUnit(0, -220, 'tank', true);
    addUnit(95, -205, 'tank', true);
    addUnit(-45, -255, 'tank', true);
  } else if (kind === 'airfield') {
    title = 'BIG ENEMY AIRFIELD';
    addTarget('STRATEGIC HANGAR 1', 'hangar', -100, -110, 48, 26, 56, 100, 300, ['#646b68', '#474e4b', '#7b827d']);
    addTarget('STRATEGIC HANGAR 2', 'hangar', -100, 0, 48, 26, 56, 100, 300, ['#646b68', '#474e4b', '#7b827d']);
    addTarget('STRATEGIC HANGAR 3', 'hangar', -100, 110, 48, 26, 56, 100, 300, ['#646b68', '#474e4b', '#7b827d']);
    addTarget('AIR TRAFFIC TOWER', 'tower', 90, -35, 20, 62, 20, 75, 280, ['#c4c8c6', '#898f8d', '#3e6273']);
    addTarget('AIRFIELD RADAR', 'radar', 105, 70, 22, 34, 22, 65, 250, ['#b6bcbd', '#838a8c', '#d45032']);
    addTarget('AVIATION FUEL DEPOT', 'silo', 112, -135, 24, 28, 24, 65, 260, ['#cfd4d2', '#959c9a', '#d94832']);
    addTarget('MUNITIONS BUNKER', 'bunker', 85, 145, 40, 18, 34, 90, 290, ['#5e6358', '#42473e', '#767a6d']);
    // Parked unready enemy aircraft lined up on the tarmac apron — prime bombing & strafing targets!
    addTarget('PARKED ENEMY JET #1', 'parkedPlane', -54, -145, 22, 8, 24, 42, 240, ['#7a8488', '#545d61', '#314954']);
    addTarget('PARKED ENEMY JET #2', 'parkedPlane', -54, -55, 22, 8, 24, 42, 240, ['#7a8488', '#545d61', '#314954']);
    addTarget('PARKED ENEMY JET #3', 'parkedPlane', -54, 45, 22, 8, 24, 42, 240, ['#7a8488', '#545d61', '#314954']);
    addTarget('PARKED ENEMY JET #4', 'parkedPlane', -54, 135, 22, 8, 24, 42, 240, ['#7a8488', '#545d61', '#314954']);
    addUnit(-180, -155, 'aaTruck');
    addUnit(175, 165, 'aaTruck');
    // Allied tanks pushing the enemy airfield perimeter
    addUnit(-115, -245, 'tank', true);
    addUnit(0, -255, 'tank', true);
    addUnit(115, -245, 'tank', true);
  } else {
    title = 'FRONTLINE WARZONE';
    const enemyOffsets = [[-160, 80, 'tank'], [-80, 115, 'tank'], [0, 95, 'tank'], [85, 125, 'tank'], [165, 85, 'tank'], [-115, 175, 'aaTruck'], [115, 175, 'aaTruck'], [0, 195, 'tank']];
    for (const [ox, oz, uk] of enemyOffsets) addUnit(ox, oz, uk, false, true);
    const alliedOffsets = [[-145, -125, 'tank'], [-55, -105, 'tank'], [30, -115, 'tank'], [115, -110, 'tank'], [-95, -175, 'tank'], [85, -170, 'tank']];
    for (const [ox, oz, uk] of alliedOffsets) addUnit(ox, oz, uk, true);
    addTarget('ENEMY FIELD HQ', 'bunker', -45, 235, 42, 20, 32, 85, 300, ['#555d4c', '#3c4236', '#747c69']);
    addTarget('ENEMY AMMO DUMP', 'silo', 55, 240, 24, 24, 24, 65, 260, ['#6b6a58', '#4c4b3e', '#d46232']);
  }

  const primaryUnits = groundTargets.filter(u => u.gafZoneId === zoneId && u.gafPrimary && u.hp > 0).length;
  return {
    id: zoneId, kind, title, x: cx, z: cz,
    targets,
    totalTargets: targets.length + primaryUnits,
    remaining: targets.length + primaryUnits,
    cleared: false,
  };
}

function spawnGafMission() {
  const pool = ['factory', 'city', 'town', 'airfield', 'warzone'];
  // Shuffle so all 3 strike zones on the map are different types!
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const chosen = pool.slice(0, 3);
  const zones = [];
  const placements = [
    [2500 + Math.random() * 550, (Math.random() - 0.5) * 0.45],
    [4100 + Math.random() * 700, 0.85 + Math.random() * 0.55],
    [4400 + Math.random() * 800, -0.85 - Math.random() * 0.55],
  ];
  for (let i = 0; i < chosen.length; i++) {
    const [dist, angOff] = placements[i];
    const rawX = player.x + Math.sin(player.yaw + angOff) * dist;
    const rawZ = player.z + Math.cos(player.yaw + angOff) * dist;
    const spot = findFlatDryZone(rawX, rawZ, 230, zones);
    zones.push(buildGafZone(i + 1, chosen[i], spot.x, spot.z));
  }
  const hasEnemyAir = Math.random() < 0.35;
  gafMission = {
    zones,
    hasEnemyAir,
    completed: false,
    nextTimer: 0,
    battleFireTimer: 0.4,
  };
  const airNote = hasEnemyAir ? ' · ENEMY AIRCRAFT IN AIRSPACE!' : ' · CLEAR SKIES (NO ENEMY JETS)';
  showNotice(`GROUND ATTACK FORCE: 3 TARGET ZONES (${zones.map(z => z.title).join(' / ')})${airNote}`, 5.2, '#ffb86c');
}

function predictBombImpact() {
  if (!player || player.grounded || (player.maxBombs ?? 0) <= 0) return null;
  const dir = heading(player.yaw, player.pitch);
  const spd = flightSpeed();
  let x = player.x, y = player.y - 3, z = player.z;
  let vx = dir.x * spd, vy = dir.y * spd - 4, vz = dir.z * spd;
  const step = 0.08;
  for (let i = 0; i < 140; i++) {
    vy -= BOMB_GRAVITY * step;
    x += vx * step;
    y += vy * step;
    z += vz * step;
    const g = terrainHeight(x, z);
    if (y <= g) return { x, y: g + 1.5, z, t: (i + 1) * step };
  }
  return null;
}

function dropBomb() {
  if (mode !== 'playing' || !player || player.hp <= 0) return;
  if ((player.maxBombs ?? 0) <= 0) {
    showNotice('NO BOMBS ON THIS AIRCRAFT', 1.6, '#ffd27a');
    return;
  }
  if (player.grounded) {
    showNotice('CANNOT DROP BOMBS ON GROUND', 1.6, '#ffd27a');
    return;
  }
  if (player.bombs <= 0) {
    showNotice(`BOMB BAY EMPTY · REARMING (${Math.ceil(player.bombReload || 14)}s)`, 1.8, '#ffd27a');
    return;
  }
  if (bombCooldown > 0) return;
  const dir = heading(player.yaw, player.pitch);
  const spd = flightSpeed();
  bombs.push({
    x: player.x, y: player.y - 3.5, z: player.z,
    vx: dir.x * spd, vy: dir.y * spd - 6, vz: dir.z * spd,
    damage: player.stats.bombDamage || 160,
    radius: player.stats.bombRadius || 105,
    name: player.stats.bombName || 'BOMB',
    isNuke: Boolean(player.stats.isNuke),
    life: 16,
  });
  player.bombs -= 1;
  bombCooldown = 0.24;
  if (player.bombs <= 0 && !player.stats.isNuke && player.bombReload <= 0) player.bombReload = 14;
  playUiBeep(player.stats.isNuke ? 180 : 280, player.stats.isNuke ? 0.16 : 0.07, 0.10, 'triangle');
  if (player.stats.isNuke) showNotice('☢️ NUCLEAR WEAPON RELEASED — PULL UP!', 3.0, '#ff8e52');
  hud();
}

function fireRocket() {
  if (mode !== 'playing' || !player || player.hp <= 0) return;
  if ((player.maxRockets ?? 0) <= 0) {
    showNotice('NO ROCKETS EQUIPPED ON THIS AIRCRAFT', 1.5, '#ffd27a');
    return;
  }
  if (player.grounded) return;
  if (player.rockets <= 0) {
    showNotice(`ROCKET PODS EMPTY · REARMING (${Math.ceil(player.rocketReload || 12)}s)`, 1.6, '#ffd27a');
    return;
  }
  if (rocketCooldown > 0) return;
  const dir = heading(player.yaw, player.pitch);
  const right = { x: Math.cos(player.yaw), y: 0, z: -Math.sin(player.yaw) };
  const salvo = Math.min(2, player.rockets);
  for (let i = 0; i < salvo; i++) {
    const side = i === 0 ? -1 : 1;
    const spreadX = (Math.random() - 0.5) * 0.018;
    const spreadY = (Math.random() - 0.5) * 0.016;
    const rDir = heading(player.yaw + spreadX, player.pitch + spreadY);
    rockets.push({
      x: player.x + right.x * side * 9, y: player.y - 1.5, z: player.z + right.z * side * 9,
      vx: rDir.x * (flightSpeed() + 680), vy: rDir.y * (flightSpeed() + 680), vz: rDir.z * (flightSpeed() + 680),
      damage: 58, radius: 52, life: 4.5,
    });
  }
  player.rockets -= salvo;
  rocketCooldown = 0.14;
  if (player.rockets <= 0 && player.rocketReload <= 0) player.rocketReload = 12;
  playMissileLaunch();
  hud();
}

function updateRockets(dt) {
  rocketCooldown = Math.max(0, rocketCooldown - dt);
  if (player && (player.maxRockets ?? 0) > 0 && player.rockets <= 0) {
    player.rocketReload = Math.max(0, (player.rocketReload || 12) - dt);
    if (player.rocketReload <= 0) {
      player.rockets = player.maxRockets;
      showNotice(`ROCKET PODS REARMED (${player.rockets}/${player.maxRockets})`, 2.0, '#ffd894');
    }
  }
  for (const r of rockets) {
    r.life -= dt;
    r.vy -= 18 * dt;
    r.x += r.vx * dt; r.y += r.vy * dt; r.z += r.vz * dt;
    if (Math.random() < dt * 45) {
      sparks.push({ x: r.x, y: r.y, z: r.z, vx: 0, vy: 1, vz: 0, life: 0.4, duration: 0.4, smoke: true, color: '#e6e2da', size: 2.8 });
    }
    let hit = r.y <= terrainHeight(r.x, r.z) + 1.2 || r.life <= 0;
    if (!hit && gafMission?.zones?.length) {
      for (const z of gafMission.zones) {
        if (z.cleared) continue;
        for (const t of z.targets) {
          if (t.hp > 0 && Math.hypot(t.x - r.x, t.z - r.z) < Math.max(t.w, t.d) * 0.6 && r.y <= t.y + t.h + 4) { hit = true; break; }
        }
        if (hit) break;
      }
    }
    if (!hit) {
      for (const u of groundTargets) {
        if (u.hp > 0 && !u.allied && Math.hypot(u.x - r.x, u.z - r.z) < u.radius + 6 && r.y <= u.y + 14) { hit = true; break; }
      }
    }
    if (hit) {
      r.life = 0;
      detonateBomb({ x: r.x, y: r.y, z: r.z, damage: r.damage, radius: r.radius, isNuke: false, isRocket: true });
    }
  }
  rockets = rockets.filter(r => r.life > 0);
}

function drawRockets(camera) {
  for (const r of rockets) {
    const p = cameraPoint(r, camera);
    if (p.depth < nearPlane) continue;
    const s = project(p);
    const sz = clamp(240 / p.depth, 2.2, 6);
    ctx.fillStyle = '#ffae42';
    ctx.beginPath(); ctx.arc(s.x, s.y, sz, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff5cc';
    ctx.beginPath(); ctx.arc(s.x, s.y, sz * 0.45, 0, Math.PI * 2); ctx.fill();
  }
}

function spawnNukeCloud(x, y, z) {
  nukeFlash = 1.0;
  nukeClouds.push({ x, y, z, age: 0, duration: 18 });
}

function updateNukeClouds(dt) {
  if (nukeFlash > 0) nukeFlash = Math.max(0, nukeFlash - dt * 0.52);
  for (const c of nukeClouds) c.age += dt;
  nukeClouds = nukeClouds.filter(c => c.age < c.duration);
}

function drawNukeCloud(c, camera) {
  const t = c.age;
  const rise = clamp(t / 5.5, 0, 1);
  const ease = 1 - Math.pow(1 - rise, 2.5);
  const fade = t > c.duration - 4 ? clamp((c.duration - t) / 4, 0, 1) : 1;
  const stemH = 65 + ease * 520;
  const capR = 52 + ease * 225;
  const hot = clamp(1 - t / 11.0, 0.22, 1);

  ctx.save();
  ctx.globalAlpha = fade;

  // 1. Expanding ground shockwave ring across terrain
  const shockR = 38 + t * 155;
  if (t < 6.5) {
    const sPts = [];
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const rx = c.x + Math.cos(a) * shockR, rz = c.z + Math.sin(a) * shockR;
      const rp = cameraPoint({ x: rx, y: terrainHeight(rx, rz) + 6, z: rz }, camera);
      if (rp.depth > nearPlane) sPts.push(project(rp));
    }
    if (sPts.length >= 6) {
      ctx.beginPath();
      sPts.forEach((pt, idx) => idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y));
      ctx.closePath();
      ctx.strokeStyle = `rgba(255, 232, 188, ${(clamp(1 - t / 6.5, 0, 1) * 0.80).toFixed(2)})`;
      ctx.lineWidth = 3.5;
      ctx.stroke();
    }
  }

  // Helper to draw a sculpted 3D cauliflower puff with directional top-left warm sunlight & deep crevice shadow
  const drawPuff = (wx, wy, wz, radius, kind) => {
    const sp = cameraPoint({ x: wx, y: wy, z: wz }, camera);
    if (sp.depth <= nearPlane) return null;
    const sc = project(sp);
    const r = radius * focal / sp.depth;
    if (r < 1.2) return null;
    return { x: sc.x, y: sc.y, r, depth: sp.depth, kind };
  };

  // Collect all 3D puffs and sort back-to-front so cauliflower lobes overlap cleanly!
  const puffs = [];
  const baseR = 42 + ease * 118;

  // 2. Fiery boiling base surge / skirt along the ground (yellow-white -> bright orange -> charred amber)
  for (let i = 0; i < 14; i++) {
    const ang = (i / 14) * Math.PI * 2 + 0.3;
    const dist = baseR * (0.42 + 0.48 * ((i * 37) % 10) / 10);
    const bh = 16 + 38 * ((i * 53) % 10) / 10;
    const pr = 36 + ease * 42 * (0.75 + 0.4 * ((i * 19) % 7) / 7);
    const p = drawPuff(c.x + Math.cos(ang) * dist, c.y + bh, c.z + Math.sin(ang) * dist, pr, i % 3 === 0 ? 'fireHot' : 'fireSkirt');
    if (p) puffs.push(p);
  }
  const coreBase = drawPuff(c.x, c.y + 34, c.z, 48 + ease * 46, 'fireHot');
  if (coreBase) puffs.push(coreBase);

  // 3. Narrow churning cauliflower smoke stem + blazing incandescent lower core
  const stemSteps = 14;
  for (let i = 0; i <= stemSteps; i++) {
    const f = i / stemSteps;
    const py = c.y + 22 + f * (stemH - 22);
    const swirl = f * 5.2 + t * 0.25;
    const offR = (10 + 14 * Math.sin(f * Math.PI)) * (0.4 + 0.6 * ease);
    const rad = (24 + (1 - f) * 14 + Math.sin(f * Math.PI) * 12) * (0.55 + 0.55 * ease);
    const isHotCore = f < 0.44;
    const pOuter = drawPuff(c.x + Math.cos(swirl) * offR, py, c.z + Math.sin(swirl) * offR, rad * 1.12, isHotCore ? 'stemHot' : 'stemSmoke');
    if (pOuter) puffs.push(pOuter);
    if (isHotCore) {
      const pCore = drawPuff(c.x, py, c.z, rad * 0.78, 'fireHot');
      if (pCore) puffs.push(pCore);
    }
  }

  // 4. Fiery orange under-cap glow where hot stem feeds into the concave underside
  const underCap = drawPuff(c.x, c.y + stemH - capR * 0.18, c.z, capR * 0.68, 'underGlow');
  if (underCap) puffs.push(underCap);

  // 5. Massive multi-lobed cauliflower mushroom cap (28 sculpted 3D lobes: cream-tan sunlit tops, dusty brown midtones, deep umber crevices)
  for (let ring = 0; ring < 3; ring++) {
    const count = ring === 0 ? 12 : ring === 1 ? 10 : 6;
    const ringR = ring === 0 ? capR * 0.74 : ring === 1 ? capR * 0.46 : capR * 0.18;
    const ringY = ring === 0 ? -capR * 0.06 : ring === 1 ? capR * 0.22 : capR * 0.44;
    const lobeR = ring === 0 ? capR * 0.40 : ring === 1 ? capR * 0.44 : capR * 0.42;
    for (let j = 0; j < count; j++) {
      const a = (j / count) * Math.PI * 2 + ring * 0.55 + t * 0.03;
      const jitter = 0.88 + 0.24 * Math.sin(j * 3.7 + ring * 2.1);
      const lx = c.x + Math.cos(a) * ringR * jitter;
      const lz = c.z + Math.sin(a) * ringR * jitter;
      const ly = c.y + stemH + ringY + Math.cos(j * 2.3 + ring) * capR * 0.07;
      const p = drawPuff(lx, ly, lz, lobeR * (0.86 + 0.22 * Math.sin(j * 1.9 + ring)), ring === 0 ? 'capLower' : 'capTop');
      if (p) puffs.push(p);
    }
  }

  puffs.sort((a, b) => b.depth - a.depth);
  for (const p of puffs) {
    const g = ctx.createRadialGradient(p.x - p.r * 0.24, p.y - p.r * 0.26, p.r * 0.06, p.x, p.y, p.r);
    if (p.kind === 'fireHot') {
      g.addColorStop(0, `rgba(255, 252, 224, ${(0.96 * hot).toFixed(2)})`);
      g.addColorStop(0.38, `rgba(255, 204, 68, ${(0.90 * hot).toFixed(2)})`);
      g.addColorStop(0.74, `rgba(232, 98, 22, ${(0.74 * hot).toFixed(2)})`);
      g.addColorStop(1, 'rgba(90, 34, 14, 0)');
    } else if (p.kind === 'fireSkirt') {
      g.addColorStop(0, `rgba(255, 192, 66, ${(0.90 * hot).toFixed(2)})`);
      g.addColorStop(0.45, `rgba(210, 84, 24, ${(0.86 * hot).toFixed(2)})`);
      g.addColorStop(0.78, 'rgba(104, 52, 28, 0.72)');
      g.addColorStop(1, 'rgba(54, 30, 18, 0)');
    } else if (p.kind === 'underGlow') {
      g.addColorStop(0, `rgba(245, 128, 42, ${(0.82 * hot).toFixed(2)})`);
      g.addColorStop(0.55, 'rgba(148, 72, 34, 0.65)');
      g.addColorStop(1, 'rgba(64, 38, 24, 0)');
    } else if (p.kind === 'stemHot') {
      g.addColorStop(0, `rgba(248, 178, 96, ${(0.85 * hot + 0.12).toFixed(2)})`);
      g.addColorStop(0.48, 'rgba(162, 106, 68, 0.84)');
      g.addColorStop(0.82, 'rgba(92, 58, 38, 0.70)');
      g.addColorStop(1, 'rgba(56, 36, 24, 0)');
    } else if (p.kind === 'stemSmoke') {
      g.addColorStop(0, 'rgba(216, 184, 152, 0.90)');
      g.addColorStop(0.46, 'rgba(146, 104, 74, 0.86)');
      g.addColorStop(0.80, 'rgba(78, 50, 34, 0.72)');
      g.addColorStop(1, 'rgba(48, 30, 20, 0)');
    } else if (p.kind === 'capLower') {
      g.addColorStop(0, 'rgba(222, 186, 150, 0.92)');
      g.addColorStop(0.45, 'rgba(154, 106, 72, 0.90)');
      g.addColorStop(0.78, 'rgba(84, 52, 34, 0.80)');
      g.addColorStop(1, 'rgba(50, 30, 20, 0)');
    } else {
      // Sunlit cauliflower dome top (cream-tan highlights -> warm brown -> deep umber crevices)
      g.addColorStop(0, 'rgba(240, 214, 186, 0.95)');
      g.addColorStop(0.42, 'rgba(182, 138, 102, 0.92)');
      g.addColorStop(0.76, 'rgba(104, 68, 46, 0.82)');
      g.addColorStop(1, 'rgba(58, 36, 24, 0)');
    }
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawNukeFlash() {
  if (nukeFlash > 0.01) {
    ctx.fillStyle = `rgba(255, 248, 224, ${(nukeFlash * 0.85).toFixed(3)})`;
    ctx.fillRect(0, 0, width, height);
  }
}

function detonateBomb(bomb) {
  const gx = bomb.x, gz = bomb.z, gy = terrainHeight(gx, gz);
  const water = isOverRiver(gx, gz);
  if (bomb.isNuke) {
    spawnNukeCloud(gx, gy, gz);
    burst({ x: gx, y: gy + 24, z: gz }, '#fff4c2', 64, true);
    playExplosion(true);
    setTimeout(() => playExplosion(true), 180);
    showNotice('☢️ NUCLEAR DETONATION — TARGET ZONE VAPORIZED!', 4.2, '#ff9848');
  } else if (bomb.isRocket) {
    burst({ x: gx, y: gy + 3, z: gz }, '#ffaa44', 20, true);
    playExplosion(false);
  } else {
    // Massive fiery blast + rising dark mushroom smoke column
    burst({ x: gx, y: gy + 5, z: gz }, water ? '#d8f2ff' : '#ff9838', 48, true);
    burst({ x: gx, y: gy + 14, z: gz }, water ? '#eef9ff' : '#ffd87a', 26, true);
    for (let i = 0; i < 18; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 14 + Math.random() * 52;
      sparks.push({
        x: gx + Math.cos(a) * (4 + Math.random() * 14), y: gy + 6 + Math.random() * 16, z: gz + Math.sin(a) * (4 + Math.random() * 14),
        vx: Math.cos(a) * sp, vy: 28 + Math.random() * 56, vz: Math.sin(a) * sp,
        life: 1.4 + Math.random() * 1.1, duration: 2.5, smoke: true,
        color: water ? '#e6f5ff' : (i % 2 ? '#2c2927' : '#4a3d33'), size: 12 + Math.random() * 12,
      });
    }
    playExplosion(true);
  }

  const R = bomb.radius;
  // 1. Damage Ground Attack Force mission buildings/installations across all active zones
  if (gafMission && gafMission.zones?.length) {
    for (const zone of gafMission.zones) {
      for (const t of zone.targets) {
        if (t.hp <= 0) continue;
        const d = Math.hypot(t.x - gx, t.z - gz);
        if (d <= R + Math.max(t.w, t.d) * 0.6) {
          const falloff = clamp(1 - Math.max(0, d - Math.max(t.w, t.d) * 0.5) / (R * 1.1), 0.35, 1);
          const dmg = Math.round(bomb.damage * falloff);
          t.hp = Math.max(0, t.hp - dmg);
          if (t.hp <= 0) {
            score += t.points;
            burst({ x: t.x, y: t.y + t.h * 0.5, z: t.z }, '#ff9c3b', 44, true);
            spawnBuildingDebris(t.x, t.y + t.h * 0.4, t.z, t.colors[0], 12, true);
            killNotice = { text: `${t.name} DESTROYED  +${t.points}`, until: elapsed + 2.8 };
          } else {
            hitNotice = { text: `${t.name} DAMAGED (${Math.ceil(t.hp / t.maxHp * 100)}%)`, until: elapsed + 1.6 };
          }
        }
      }
    }
  }
  // 2. Damage ground units (enemy tanks, AA, warzone armor; Nuke spares allied units outside blast or hits enemy armor cleanly)
  for (const unit of groundTargets) {
    if (unit.hp <= 0) continue;
    if (bomb.isNuke && unit.allied) continue;
    const d = Math.hypot(unit.x - gx, unit.z - gz);
    if (d <= R + unit.radius) {
      const falloff = bomb.isNuke ? 1 : clamp(1 - d / (R + unit.radius + 10), 0.3, 1);
      damageGroundTarget(unit, Math.round(bomb.damage * falloff), { x: unit.x, y: unit.y + 4, z: unit.z });
    }
  }
  hud();
}

function updateBombs(dt) {
  bombCooldown = Math.max(0, bombCooldown - dt);
  if (player && (player.maxBombs ?? 0) > 0 && !player.stats.isNuke && player.bombs < player.maxBombs) {
    if (player.bombs <= 0) {
      player.bombReload = Math.max(0, (player.bombReload || 14) - dt);
      if (player.bombReload <= 0) {
        player.bombs = Math.min(player.maxBombs, player.bombs + Math.max(2, Math.ceil(player.maxBombs * 0.35)));
        player.bombReload = player.bombs < player.maxBombs ? 14 : 0;
        showNotice(`BOMBS REARMED (${player.bombs}/${player.maxBombs})`, 2.0, '#ffd894');
      }
    }
  }
  for (const b of bombs) {
    b.life -= dt;
    b.vy -= BOMB_GRAVITY * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.z += b.vz * dt;
    if (Math.random() < dt * 24) {
      sparks.push({ x: b.x, y: b.y, z: b.z, vx: 0, vy: 2, vz: 0, life: 0.35, duration: 0.35, smoke: true, color: '#d8d4cc', size: 2.2 });
    }
    const g = terrainHeight(b.x, b.z);
    if (b.y <= g + 1.2 || b.life <= 0) {
      b.life = 0;
      detonateBomb(b);
    }
  }
  bombs = bombs.filter(b => b.life > 0);
}

function updateGafMission(dt) {
  if (!gafMission || !gafMission.zones?.length) return;
  let activeZones = 0;
  for (const zone of gafMission.zones) {
    for (const t of zone.targets) {
      if (t.hp <= 0) continue;
      t.smokeTimer -= dt;
      if (t.smokeTimer <= 0 && (t.shape === 'smokestack' || t.hp < t.maxHp * 0.7)) {
        t.smokeTimer = t.shape === 'smokestack' ? 0.24 : 0.38;
        sparks.push({
          x: t.x + (Math.random() - 0.5) * 6, y: t.y + t.h + 2, z: t.z + (Math.random() - 0.5) * 6,
          vx: (Math.random() - 0.5) * 8, vy: 18 + Math.random() * 14, vz: (Math.random() - 0.5) * 8,
          life: 1.8, duration: 1.8, smoke: true, color: t.shape === 'smokestack' ? '#3a3e42' : '#2b2523', size: 9 + Math.random() * 6,
        });
      }
    }
    const remB = zone.targets.filter(t => t.hp > 0).length;
    const remU = groundTargets.filter(u => u.hp > 0 && !u.allied && u.gafZoneId === zone.id && u.gafPrimary).length;
    zone.remaining = remB + remU;
    if (!zone.cleared && zone.remaining === 0) {
      zone.cleared = true;
      score += 1500;
      player.bombs = player.maxBombs;
      player.bombReload = 0;
      const leftCount = gafMission.zones.filter(z => !z.cleared).length;
      hud();
      showNotice(
        leftCount > 0
          ? `ZONE CLEARED: ${zone.title} (+1,500) · ${leftCount} TARGET ZONE${leftCount > 1 ? 'S' : ''} REMAINING!`
          : `ALL TARGET ZONES DESTROYED! +2,500 CAMPAIGN BONUS — NEW OBJECTIVES INCOMING!`,
        4.4,
        '#7cff9b'
      );
      if (leftCount === 0) score += 1000;
    }
    if (!zone.cleared) activeZones++;
  }
  // Allied ground forces actively fight enemy armor & targets in every active zone!
  gafMission.battleFireTimer -= dt;
  if (gafMission.battleFireTimer <= 0) {
    gafMission.battleFireTimer = 0.55 + Math.random() * 0.55;
    for (const zone of gafMission.zones) {
      if (zone.cleared || Math.hypot(zone.x - player.x, zone.z - player.z) > 4200) continue;
      const allies = groundTargets.filter(u => u.hp > 0 && u.allied && u.gafZoneId === zone.id);
      const foes = groundTargets.filter(u => u.hp > 0 && !u.allied && u.gafZoneId === zone.id);
      if (allies.length && foes.length) {
        const allyFires = Math.random() < 0.62;
        const shooter = allyFires ? allies[Math.floor(Math.random() * allies.length)] : foes[Math.floor(Math.random() * foes.length)];
        const victim = allyFires ? foes[Math.floor(Math.random() * foes.length)] : allies[Math.floor(Math.random() * allies.length)];
        const ang = Math.atan2(victim.x - shooter.x, victim.z - shooter.z);
        shooter.turretYaw = ang;
        shots.push({
          x: shooter.x, y: shooter.y + 7.5, z: shooter.z,
          direction: heading(ang + (Math.random() - 0.5) * 0.06, 0.025 + Math.random() * 0.02),
          speed: 980, life: 0.72, friendly: allyFires, ground: true, gun: guns.cannon,
        });
        burst({ x: shooter.x + Math.sin(ang) * 11, y: shooter.y + 7.5, z: shooter.z + Math.cos(ang) * 11 }, allyFires ? '#9ef5ff' : '#ffd68a', 5, false);
        if (allyFires && Math.random() < 0.22) {
          victim.hp = Math.max(1, victim.hp - 4);
          burst({ x: victim.x, y: victim.y + 5, z: victim.z }, '#ff9d47', 8, false);
        }
      }
    }
  }
  if (!gafMission.completed && activeZones === 0) {
    gafMission.completed = true;
    gafMission.nextTimer = 4.5;
    wave += 1;
    hud();
  } else if (gafMission.completed) {
    gafMission.nextTimer -= dt;
    if (gafMission.nextTimer <= 0) {
      groundTargets = groundTargets.filter(u => !u.gafMissionUnit);
      spawnGafMission();
    }
  }
}

function drawGafMission(camera, faces) {
  if (!gafMission || !gafMission.zones?.length) return;
  const box = (x, y, z, hx, hy, hz, colTop, colSide, mat = 0) => {
    const p = (lx, ly, lz) => ({ x: x + lx, y: y + ly, z: z + lz });
    addWorldFace(faces, [p(-hx, hy, -hz), p(hx, hy, -hz), p(hx, hy, hz), p(-hx, hy, hz)], colTop, camera, 1, 1.08, 0, mat);
    addWorldFace(faces, [p(-hx, -hy, hz), p(hx, -hy, hz), p(hx, hy, hz), p(-hx, hy, hz)], colSide, camera, 1, 0.94, 0, mat);
    addWorldFace(faces, [p(hx, -hy, -hz), p(-hx, -hy, -hz), p(-hx, hy, -hz), p(hx, hy, -hz)], colSide, camera, 1, 0.84, 0, mat);
    addWorldFace(faces, [p(-hx, -hy, -hz), p(-hx, -hy, hz), p(-hx, hy, hz), p(-hx, hy, -hz)], colSide, camera, 1, 0.88, 0, mat);
    addWorldFace(faces, [p(hx, -hy, hz), p(hx, -hy, -hz), p(hx, hy, -hz), p(hx, hy, hz)], colSide, camera, 1, 0.98, 0, mat);
  };
  for (const zone of gafMission.zones) {
    if (Math.hypot(zone.x - camera.x, zone.z - camera.z) > 4800) continue;
    if (zone.kind === 'airfield') {
      const rx = zone.x, rz = zone.z, ry = terrainHeight(rx, rz) + 0.8;
      addWorldFace(faces, [
        { x: rx - 34, y: ry, z: rz - 210 }, { x: rx + 34, y: ry, z: rz - 210 },
        { x: rx + 34, y: ry, z: rz + 210 }, { x: rx - 34, y: ry, z: rz + 210 },
      ], '#3b4042', camera, 1, 1.0, 0.05, 0);
    }
    for (const t of zone.targets) {
      if (t.hp <= 0) continue;
      if (cameraPoint(t, camera).depth < nearPlane) continue;
      const [cMain, cDark, cAccent] = t.colors;
      if (t.shape === 'parkedPlane') {
        // Parked unready enemy fighter jet sitting on the tarmac apron
        const py = t.y + 3.0;
        addWorldFace(faces, [
          { x: t.x - 14, y: t.y + 0.9, z: t.z - 14 }, { x: t.x + 14, y: t.y + 0.9, z: t.z - 14 },
          { x: t.x + 14, y: t.y + 0.9, z: t.z + 14 }, { x: t.x - 14, y: t.y + 0.9, z: t.z + 14 },
        ], '#14181a', camera, 0.45, 1, 0.08, 9, true);
        box(t.x, py, t.z, 12.5, 1.5, 2.2, cMain, cDark, 5);           // fuselage (facing runway +X)
        box(t.x + 4.5, py + 2.0, t.z, 3.6, 1.2, 1.3, cAccent, cAccent, 1); // cockpit canopy
        box(t.x - 1.5, py - 0.1, t.z, 3.8, 0.45, 13.5, cMain, cDark, 5);   // main wings
        box(t.x - 10.5, py + 0.2, t.z, 2.2, 0.4, 6.2, cMain, cDark, 5);    // horizontal tail
        box(t.x - 10.0, py + 3.8, t.z, 2.8, 3.2, 0.45, cDark, cMain, 5);   // vertical fin
        continue;
      }
      const hx = t.w * 0.5, hy = t.h * 0.5, hz = t.d * 0.5;
      box(t.x, t.y + hy, t.z, hx, hy, hz, cAccent, cMain, 0);
      if (t.shape === 'tower' || t.shape === 'skyscraper') {
        box(t.x, t.y + t.h + 4, t.z, hx * 0.72, 4, hz * 0.72, cDark, cAccent, 1);
      } else if (t.shape === 'radar') {
        box(t.x, t.y + t.h + 7, t.z, hx * 0.65, 7, hz * 0.65, '#e8ecee', '#c0c8cc', 5);
      } else if (t.shape === 'hangar') {
        box(t.x, t.y + t.h + 3, t.z, hx * 0.85, 3, hz * 0.96, cDark, cAccent, 5);
      }
    }
  }
}

function drawBombs(camera, faces) {
  for (const b of bombs) {
    const p = cameraPoint(b, camera);
    if (p.depth < nearPlane) continue;
    const s = project(p);
    const sz = clamp(560 / p.depth, 4.5, 16);
    // Project velocity direction on screen so the big bomb visibly points nose-down along its fall arc!
    const pTip = cameraPoint({ x: b.x + b.vx * 0.04, y: b.y + b.vy * 0.04, z: b.z + b.vz * 0.04 }, camera);
    const sTip = pTip.depth > nearPlane ? project(pTip) : { x: s.x, y: s.y + 8 };
    const ang = Math.atan2(sTip.y - s.y, sTip.x - s.x);
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(ang);
    // Tail fins
    ctx.fillStyle = '#3b4246';
    ctx.beginPath();
    ctx.moveTo(-sz * 1.15, -sz * 0.55); ctx.lineTo(-sz * 0.45, -sz * 0.25);
    ctx.lineTo(-sz * 0.45, sz * 0.25); ctx.lineTo(-sz * 1.15, sz * 0.55);
    ctx.closePath(); ctx.fill();
    // Big dark olive bomb body
    ctx.fillStyle = '#2f3830';
    ctx.beginPath();
    ctx.ellipse(0, 0, sz * 0.95, sz * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#181d19';
    ctx.lineWidth = 1;
    ctx.stroke();
    // Bright yellow/amber warhead band near the nose
    ctx.fillStyle = '#ffd24c';
    ctx.fillRect(sz * 0.32, -sz * 0.31, sz * 0.24, sz * 0.62);
    ctx.restore();
  }
}

function drawBombSight(camera) {
  if (!player || player.grounded || (player.maxBombs ?? 0) <= 0 || player.hp <= 0) return;
  const hit = predictBombImpact();
  if (!hit) return;
  const p = cameraPoint(hit, camera);
  if (p.depth < nearPlane) return;
  const s = project(p);
  const ready = player.bombs > 0;
  const blastR = player.stats.bombRadius || 105;

  // Check if any live mission building or enemy tank is inside the blast ring!
  let targetInBlast = false;
  if (ready && gafMission?.zones?.length) {
    for (const z of gafMission.zones) {
      if (z.cleared) continue;
      for (const t of z.targets) {
        if (t.hp > 0 && Math.hypot(t.x - hit.x, t.z - hit.z) <= blastR + Math.max(t.w, t.d) * 0.55) {
          targetInBlast = true; break;
        }
      }
      if (targetInBlast) break;
    }
  }
  if (ready && !targetInBlast) {
    for (const u of groundTargets) {
      if (u.hp > 0 && !u.allied && Math.hypot(u.x - hit.x, u.z - hit.z) <= blastR + u.radius) {
        targetInBlast = true; break;
      }
    }
  }

  const mainCol = !ready ? 'rgba(255, 118, 96, 0.72)' : targetInBlast ? '#ffb84d' : '#58ff9c';
  const fillCol = !ready ? 'rgba(255, 118, 96, 0.08)' : targetInBlast ? 'rgba(255, 168, 56, 0.16)' : 'rgba(88, 255, 156, 0.08)';
  const lineCol = !ready ? 'rgba(255, 118, 96, 0.32)' : targetInBlast ? 'rgba(255, 194, 92, 0.55)' : 'rgba(88, 255, 156, 0.42)';

  ctx.save();
  // 1. True 3D perspective blast ring lying flat on the terrain surface!
  const ringPts = [];
  const segs = 20;
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const rx = hit.x + Math.cos(a) * blastR;
    const rz = hit.z + Math.sin(a) * blastR;
    const rp = cameraPoint({ x: rx, y: terrainHeight(rx, rz) + 1.8, z: rz }, camera);
    if (rp.depth > nearPlane) ringPts.push(project(rp));
  }
  if (ringPts.length >= 6) {
    ctx.beginPath();
    ringPts.forEach((pt, idx) => idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y));
    ctx.closePath();
    ctx.fillStyle = fillCol;
    ctx.fill();
    ctx.strokeStyle = mainCol;
    ctx.lineWidth = targetInBlast ? 2.2 : 1.5;
    ctx.stroke();
  }

  // 2. Dashed CCIP Bomb Fall Line (BFL) from nose pipper down to ground impact point
  const nosePt = cameraPoint(offset(player, heading(player.yaw, player.pitch), 260), camera);
  if (nosePt.depth > nearPlane) {
    const ns = project(nosePt);
    ctx.strokeStyle = lineCol;
    ctx.lineWidth = 1.4;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(ns.x, ns.y);
    ctx.lineTo(s.x, s.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // 3. Precision military CCIP center pipper & wing bars
  const pipR = targetInBlast ? 9 : 7;
  ctx.strokeStyle = 'rgba(8, 12, 14, 0.78)';
  ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.arc(s.x, s.y, pipR, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = mainCol;
  ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.arc(s.x, s.y, pipR, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(s.x - pipR - 10, s.y); ctx.lineTo(s.x - pipR - 2, s.y);
  ctx.moveTo(s.x + pipR + 2, s.y); ctx.lineTo(s.x + pipR + 10, s.y);
  ctx.moveTo(s.x, s.y - pipR - 8); ctx.lineTo(s.x, s.y - pipR - 2);
  ctx.moveTo(s.x, s.y + pipR + 2); ctx.lineTo(s.x, s.y + pipR + 8);
  ctx.stroke();
  ctx.fillStyle = mainCol;
  ctx.beginPath(); ctx.arc(s.x, s.y, 2.2, 0, Math.PI * 2); ctx.fill();

  // 4. Crisp HUD readout
  ctx.font = 'bold 10px ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.strokeStyle = 'rgba(8, 12, 14, 0.88)';
  ctx.lineWidth = 3;
  const label = !ready ? 'REARMING BOMBS' : targetInBlast ? `DROP NOW [B] · ${hit.t.toFixed(1)}s` : `CCIP ${hit.t.toFixed(1)}s · [B]`;
  ctx.strokeText(label, s.x, s.y + pipR + 22);
  ctx.fillStyle = mainCol;
  ctx.fillText(label, s.x, s.y + pipR + 22);
  ctx.restore();
}

function drawGafMarkers(camera, placedLabels = []) {
  if (!gafMission || !gafMission.zones?.length) return;
  ctx.save();
  const activeZones = gafMission.zones.filter(z => !z.cleared);
  const nearestZone = activeZones.length
    ? activeZones.reduce((a, b) => Math.hypot(a.x - player.x, a.z - player.z) < Math.hypot(b.x - player.x, b.z - player.z) ? a : b)
    : null;
  const clearedCount = gafMission.zones.length - activeZones.length;
  const banner = nearestZone
    ? `ZONES ${clearedCount}/${gafMission.zones.length}  ·  NEXT: ${nearestZone.title} (${nearestZone.totalTargets - nearestZone.remaining}/${nearestZone.totalTargets})`
    : `ALL ${gafMission.zones.length} ZONES CLEARED! NEXT WAVE INCOMING...`;
  ctx.font = 'bold 12px ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(18, 22, 24, 0.78)';
  const bw = Math.max(320, ctx.measureText(banner).width + 26);
  ctx.fillRect(width / 2 - bw / 2, 10, bw, 22);
  ctx.strokeStyle = 'rgba(255, 184, 108, 0.65)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(width / 2 - bw / 2, 10, bw, 22);
  ctx.fillStyle = gafMission.completed ? '#7cff9b' : '#ffd28e';
  ctx.fillText(banner, width / 2, 25);

  // Shared 2D screen-space label de-overlapper so tank, airfield, and building titles never pile up
  const drawCleanLabel = (text, lx, ly, color, font = 'bold 10px ui-monospace, monospace', allowNudge = false) => {
    ctx.font = font;
    const tw = ctx.measureText(text).width + 10;
    const th = 14;
    let cy = ly;
    const hits = yTest => placedLabels.some(r => Math.abs(r.x - lx) < (r.w + tw) * 0.5 && Math.abs(r.y - yTest) < (r.h + th) * 0.5);
    if (hits(cy)) {
      if (allowNudge && !hits(cy - 15)) cy -= 15;
      else if (allowNudge && !hits(cy + 15)) cy += 15;
      else return;
    }
    placedLabels.push({ x: lx, y: cy, w: tw, h: th });
    ctx.strokeStyle = 'rgba(10, 14, 16, 0.85)';
    ctx.lineWidth = 2.5;
    ctx.strokeText(text, lx, cy);
    ctx.fillStyle = color;
    ctx.fillText(text, lx, cy);
  };

  const nearTargets = [];
  for (const zone of activeZones) {
    const zDist = Math.hypot(zone.x - player.x, zone.z - player.z);
    if (zDist > 2200) {
      const zp = cameraPoint({ x: zone.x, y: terrainHeight(zone.x, zone.z) + 65, z: zone.z }, camera);
      if (zp.depth > nearPlane) {
        const zs = project(zp);
        ctx.strokeStyle = '#ffb86c'; ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(zs.x, zs.y - 9); ctx.lineTo(zs.x + 9, zs.y); ctx.lineTo(zs.x, zs.y + 9); ctx.lineTo(zs.x - 9, zs.y); ctx.closePath();
        ctx.stroke();
        drawCleanLabel(`${zone.title} · ${(zDist / 1000).toFixed(1)}km`, zs.x, zs.y - 13, '#ffd59e', 'bold 10px ui-monospace, monospace', true);
      }
      continue;
    }
    for (const t of zone.targets) {
      if (t.hp <= 0) continue;
      const p = cameraPoint({ x: t.x, y: t.y + t.h + 14, z: t.z }, camera);
      if (p.depth < nearPlane) continue;
      nearTargets.push({ t, p, s: project(p) });
    }
  }
  nearTargets.sort((a, b) => a.p.depth - b.p.depth);
  for (const { t, s } of nearTargets) {
    const distKm = (range(player, t) / 1000).toFixed(1);
    ctx.strokeStyle = '#ff9838'; ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y - 8); ctx.lineTo(s.x + 8, s.y); ctx.lineTo(s.x, s.y + 8); ctx.lineTo(s.x - 8, s.y); ctx.closePath();
    ctx.stroke();
    drawCleanLabel(`${t.name} · ${distKm}km`, s.x, s.y - 12, '#ffd59e', 'bold 10px ui-monospace, monospace', false);
  }
  // Edge waypoint arrow pointing to the nearest active strike zone
  if (nearestZone) {
    const centerPt = cameraPoint({ x: nearestZone.x, y: terrainHeight(nearestZone.x, nearestZone.z) + 40, z: nearestZone.z }, camera);
    const cs = centerPt.depth > nearPlane ? project(centerPt) : null;
    if (!cs || cs.x < 20 || cs.x > width - 20 || cs.y < 20 || cs.y > height - 20) {
      const ang = Math.atan2(-centerPt.y, centerPt.x);
      const ex = width / 2 + Math.cos(ang) * (width * 0.42);
      const ey = height / 2 + Math.sin(ang) * (height * 0.38);
      const dKm = (Math.hypot(nearestZone.x - player.x, nearestZone.z - player.z) / 1000).toFixed(1);
      ctx.fillStyle = '#ffb86c';
      ctx.beginPath(); ctx.arc(ex, ey, 6, 0, Math.PI * 2); ctx.fill();
      ctx.font = 'bold 10px ui-monospace, monospace';
      ctx.fillText(`${nearestZone.title} ${dKm}km`, ex, ey - 10);
    }
  }
  ctx.restore();
}

function findMissileTarget() {
  const forward = heading(player.yaw, player.pitch);
  let best = null, bestScore = Infinity;
  const candidates = [
    ...enemies.filter(e => e.hp > 0).map(e => ({ ref: e, type: 'enemy', x: e.x, y: e.y, z: e.z })),
    ...groundTargets.filter(u => u.hp > 0 && !u.allied).map(u => ({ ref: u, type: 'ground', x: u.x, y: u.y + 6, z: u.z })),
  ];
  for (const c of candidates) {
    const dx = c.x - player.x, dy = c.y - player.y, dz = c.z - player.z;
    const dist = Math.hypot(dx, dy, dz);
    if (dist < 140 || dist > 6200) continue;
    const dot = (dx * forward.x + dy * forward.y + dz * forward.z) / dist;
    if (dot < 0.92) continue; // ~23 deg seeker cone
    const scoreMetric = (1 - dot) * 3500 + dist * 0.25;
    if (scoreMetric < bestScore) { bestScore = scoreMetric; best = c; }
  }
  return best;
}

function updateMissileLock(dt) {
  if (!player.stats.missile || player.missiles <= 0) {
    lockedTarget = null;
    lockProgress = 0;
    return;
  }
  const candidate = findMissileTarget();
  if (candidate) {
    if (lockedTarget && lockedTarget.ref === candidate.ref) {
      const prev = lockProgress;
      lockProgress = Math.min(1, lockProgress + dt / currentLockDuration);
      lockedTarget = candidate;
      if (prev < 1 && lockProgress === 1) showNotice(`${player.stats.missile.name} LOCKED`, 1.4, '#ff5c6c');
    } else {
      lockedTarget = candidate;
      lockProgress = 0.05;
      currentLockDuration = player.stats.missile.lockTime * (0.68 + Math.random() * 0.64);
    }
  } else {
    lockProgress = Math.max(0, lockProgress - dt * 1.6);
    if (lockProgress === 0) lockedTarget = null;
  }
}

function fireMissile() {
  if (mode !== 'playing' || missileCooldown > 0) return;
  if (!player.stats.missile || player.maxMissiles === 0) {
    showNotice('NO MISSILES ON THIS AIRCRAFT', 1.8, '#ffd27a');
    return;
  }
  if (player.missiles <= 0) {
    showNotice('NO MISSILES — LAND AT ALLIED BASE TO REARM', 2.2, '#ffb696');
    return;
  }
  const mSpec = player.stats.missile;
  player.missiles--;
  missileCooldown = mSpec.reload;
  const side = player.missileSide;
  player.missileSide *= -1;
  const forward = heading(player.yaw, player.pitch);
  const right = { x: Math.cos(player.yaw), y: 0, z: -Math.sin(player.yaw) };
  const skin = importedSkins.get(airframes[selectedJet]);
  const rail = skin?.rails?.[player.missiles];
  const sweepVertex = skin?.railSweepVertices?.[player.missiles];
  const mount = rail && sweepVertex !== undefined ? damagedVertex(player, rail, sweepVertex, skin) : rail;
  const origin = mount ? aircraftPose(player)(mount) : offset(offset(player, forward, 16), right, side * 14);
  if (!rail) origin.y -= 3;
  const target = (lockedTarget && lockProgress >= 1) ? lockedTarget : null;
  if (target) lockProgress = 0;
  const launchDist = target ? range(origin, { x: target.ref.x, y: target.ref.y, z: target.ref.z }) : Infinity;
  const tooClose = Boolean(target && launchDist < 520);
  missiles.push({
    ...origin,
    // The F-15 anchor is the visible missile tip, not its center.
    railLength: rail ? skin.railLengths[player.missiles] : 0,
    railRadius: rail ? skin.railRadius : 0,
    yaw: player.yaw,
    pitch: player.pitch,
    speed: Math.max(player.speed + 120, 420),
    maxSpeed: mSpec.speed,
    turnRate: mSpec.turn,
    damage: mSpec.damage,
    age: 0,
    life: 9.5,
    friendly: true,
    target,
    nextSmoke: 0,
  });
  burst(origin, '#ffe1a8', 8, false);
  playMissileLaunch();
  showNotice(
    tooClose ? `TOO CLOSE (${Math.round(launchDist)}m) — MISSILE MAY OVERSHOOT! USE GUNS`
      : target ? `FOX-2! ${mSpec.name} LAUNCHED (${player.missiles} LEFT)`
      : `${mSpec.name} LAUNCHED — UNGUIDED (${player.missiles} LEFT)`,
    1.9,
    tooClose ? '#ff9d6e' : target ? '#7cff9b' : '#ffd27a'
  );
}

function updateMissiles(dt, enemyTargets, liveGroundTargets, structureTargets, alliedStructures) {
  for (const m of missiles) {
    const before = { x: m.x, y: m.y, z: m.z };
    m.age = (m.age ?? 0) + dt;
    m.speed = Math.min(m.maxSpeed ?? 920, m.speed + 360 * dt);
    if (m.target && (m.target.type === 'flare' ? m.target.ref.life > 0 : m.target.ref.hp > 0)) {
      const tx = m.target.ref.x, ty = m.target.ref.y + (m.target.type === 'ground' ? 5 : 0), tz = m.target.ref.z;
      const dist = Math.hypot(tx - m.x, ty - m.y, tz - m.z);
      const mDir = heading(m.yaw, m.pitch);
      const toTargetDot = dist > 1 ? ((tx - m.x) * mDir.x + (ty - m.y) * mDir.y + (tz - m.z) * mDir.z) / dist : 1;
      // Seeker gimbal limit: if target passes behind/off-boresight (common at very close range!), missile loses lock
      if (m.age > 0.35 && toTargetDot < 0.32) {
        m.target = null;
      } else {
        // Post-launch boost/arming phase: missile flies mostly straight off the rail for ~0.38s before curving hard
        const guidanceAuthority = m.age < 0.38 ? 0.10 : clamp((m.age - 0.38) / 0.30, 0.10, 1);
        const lead = (m.target.type === 'enemy' || m.target.type === 'player')
          ? offset(m.target.ref, heading(m.target.ref.yaw, m.target.ref.pitch), clamp(dist * 0.12, 0, 120))
          : { x: tx, y: ty, z: tz };
        const desiredYaw = Math.atan2(lead.x - m.x, lead.z - m.z);
        const desiredPitch = clamp(Math.atan2(lead.y - m.y, Math.max(20, Math.hypot(lead.x - m.x, lead.z - m.z))), -1.35, 1.35);
        const turn = (m.turnRate ?? 2.4) * guidanceAuthority * dt;
        m.yaw = wrapAngle(m.yaw + clamp(wrapAngle(desiredYaw - m.yaw), -turn, turn));
        m.pitch = wrapAngle(m.pitch + clamp(wrapAngle(desiredPitch - m.pitch), -turn, turn));
      }
    }
    const dir = heading(m.yaw, m.pitch);
    const next = offset(m, dir, m.speed * dt);
    // White rocket smoke contrail
    if (elapsed >= m.nextSmoke) {
      sparks.push({ x: m.x, y: m.y, z: m.z, vx: 0, vy: 4, vz: 0, life: 0.75, duration: 0.75, smoke: true, color: m.friendly ? '#d8ded9' : '#f2c8bc', size: 4.5 });
      m.nextSmoke = elapsed + 0.025;
    }
    let exploded = false;
    const armed = m.age >= 0.32; // minimum arming delay after launch
    const dmg = m.damage ?? 8;
    if (!m.friendly) {
      // Enemy missile hitting player
      if (armed && player.hp > 0 && segmentEntry(before, next, { x: player.x, y: player.y, z: player.z, radius: 24 }) <= 1) {
        burst(next, '#ff8838', 40, true);
        playExplosion(true);
        hitPlayer('hull', dmg);
        exploded = true;
      }
      // Enemy missile hitting Allied Airbase structures
      if (!exploded && armed && alliedStructures.length) {
        const hitAllied = firstStructureHit(before, next, alliedStructures);
        if (hitAllied) {
          damageStructure(hitAllied, dmg + 6, next, false);
          exploded = true;
        }
      }
    } else if (armed) {
      // Friendly missile hitting enemy aircraft
      for (const { actor } of enemyTargets) {
        if (actor.hp <= 0) continue;
        if (segmentEntry(before, next, { x: actor.x, y: actor.y, z: actor.z, radius: 26 }) <= 1) {
          actor.hp = Math.max(0, actor.hp - dmg);
          burst(next, '#ff9c49', 44, true);
          playExplosion(true);
          if (actor.hp === 0) destroyEnemy(actor);
          else hitNotice = { text: 'MISSILE HIT!', until: elapsed + 1.8 };
          exploded = true;
          break;
        }
      }
      // Check ground targets
      if (!exploded) {
        for (const u of liveGroundTargets) {
          if (u.hp <= 0) continue;
          if (segmentEntry(before, next, { x: u.x, y: u.y + 5, z: u.z, radius: 24 }) <= 1) {
            damageGroundTarget(u, dmg + 6, next);
            exploded = true;
            break;
          }
        }
      }
      // Check destructible buildings
      if (!exploded && structureTargets.length) {
        const hitObj = firstStructureHit(before, next, structureTargets);
        if (hitObj) {
          damageStructure(hitObj, dmg + 6, next);
          exploded = true;
        }
      }
    }
    // Terrain impact
    if (!exploded && next.y <= terrainHeight(next.x, next.z)) {
      burst({ x: next.x, y: terrainHeight(next.x, next.z) + 2, z: next.z }, '#ff9c49', 28, true);
      exploded = true;
    }
    Object.assign(m, next);
    m.life = exploded ? 0 : m.life - dt;
  }
  missiles = missiles.filter(m => m.life > 0);
}

function tileTrees(tx, tz) {
  const river = riverColumn(tz);
  if (tx === river) return [];
  const seed = Math.abs(tx * 23 + tz * 53 + tx * tz * 7 + mapSeed);
  if (seed % 5 >= currentMap.treeMod) return [];
  const treeCount = (currentMap.id === 'cherryblossom' || currentMap.id === 'temperate') ? 14
    : (currentMap.id === 'taipei' || currentMap.id === 'tokyo' || currentMap.id === 'india' || currentMap.id === 'florida') ? 11
    : (currentMap.id === 'volcanic' || currentMap.id === 'battlefield' || currentMap.id === 'manhattan') ? 8 : 6;
  const out = [];
  for (let i = 0; i < treeCount; i++) {
    const id = `tree:${tx}:${tz}:${i}`;
    if (destroyedObjects.has(id)) continue;
    const px = (tx + 0.05 + ((seed * 11 + i * 29) % 90) / 100) * terrainCell;
    const pz = (tz + 0.05 + ((seed * 17 + i * 33) % 90) / 100) * terrainCell;
    if (airbaseAt({ x: px, z: pz }, 95) || isOverRiver(px, pz)) continue;
    out.push({ id, x: px, z: pz, size: 28 + (seed + i * 11) % 28 });
  }
  return out;
}

const TAIPEI_XINYI_TOWERS = [
  [-110, -80, 26, 24, 210, '#7894a6'], [115, -75, 24, 28, 235, '#869aa8'],
  [-105,  95, 28, 24, 185, '#8fa0ab'], [110,  105, 26, 26, 200, '#6e8799'],
  [0,   -135, 30, 22, 165, '#96a4ad'], [0,    140, 28, 24, 175, '#7c92a2'],
  [-195, -20, 24, 26, 155, '#8a98a2'], [195,   15, 26, 24, 170, '#7b8f9c'],
  [-185,-140, 22, 22, 130, '#9aa6ae'], [185, -135, 24, 22, 145, '#8294a0'],
  [-180, 155, 24, 24, 140, '#8d9ca6'], [190,  160, 22, 26, 160, '#748896'],
  [-95, -210, 22, 20, 115, '#9aa4ac'], [95,  -215, 24, 20, 128, '#8596a2'],
  [-90,  220, 22, 22, 122, '#909da6'], [100,  225, 24, 22, 135, '#7d909e'],
  [-270,  65, 20, 20, 105, '#9aa4aa'], [275,  -65, 22, 20, 118, '#84949e'],
];

function landmarkLocalBoxes(lm) {
  // Returns exact local-space AABB parts [cx, cz, hw, hd, yMin, yMax] matching the rendered 3D landmark silhouette!
  switch (lm.type) {
    case 'onewtc':
      return [[0, 0, 32, 32, 0, 420], [0, 0, 4, 4, 420, 520]];
    case 'mtfuji':
      return [[0, 0, 560, 560, 0, 720]];
    case 'icefloe':
      return [[0, 0, 52, 52, 0, 2.2]];
    case 'empirestate':
      return [
        [0, 0, 52, 34, 0, 46], [0, 0, 34, 24, 46, 221], [0, 0, 25, 18, 221, 299],
        [0, 0, 17, 13, 299, 353], [0, 0, 10, 10, 353, 391], [0, 0, 3.5, 3.5, 391, 452],
      ];
    case 'taipei101': {
      const boxes = [
        [0, 0, 34, 34, 0, 96], [0, 0, 27, 27, 96, 400], [0, 0, 14, 14, 400, 424], [0, 0, 4, 4, 424, 485],
      ];
      for (const [tx, tz, tw, td, th] of TAIPEI_XINYI_TOWERS) boxes.push([tx, tz, tw, td, 0, th]);
      return boxes;
    }
    case 'tajmahal':
      return [
        [0, 0, 86, 86, 0, 14], [0, 0, 44, 44, 14, 56], [0, 0, 28, 28, 56, 108],
        [-74, -74, 6, 6, 14, 95], [74, -74, 6, 6, 14, 95], [-74, 74, 6, 6, 14, 95], [74, 74, 6, 6, 14, 95],
      ];
    case 'tokyotower':
      return [
        [0, 0, 36, 36, 0, 68], [0, 0, 24, 24, 68, 128], [0, 0, 16, 16, 128, 192],
        [0, 0, 11, 11, 192, 248], [0, 0, 6.5, 6.5, 248, 300], [0, 0, 3, 3, 300, 345],
      ];
    case 'imperialPalace':
      return [
        [0, 0, 66, 66, 0, 18], [0, 0, 48, 48, 18, 44], [0, 0, 34, 34, 44, 66], [0, 0, 22, 22, 66, 88],
      ];
    case 'radar':
      return [[0, 0, 18, 18, 0, 27], [30, -4, 4.5, 4.5, 0, 88]];
    case 'windmill':
      return [[0, 0, 4, 4, 0, 94]];
    case 'trench':
      return [[0, 0, 95, 22, 0, 5.2]];
    case 'enemyBase':
      return [
        [0, 0, 32, 26, 0, 16], [-48, -34, 16, 22, 0, 14],
        [48, -28, 12, 12, 0, 22], [48, 8, 12, 12, 0, 22], [-42, 42, 7, 7, 0, 36],
      ];
    case 'wreck':
      return [[0, 0, 22, 22, 0, 14]];
    default:
      return [[0, 0, lm.w, lm.d, 0, lm.h]];
  }
}

function hitLandmarkPoint(lm, ground, wx, wy, wz, pad) {
  const relY = wy - ground;
  if (relY < -2 || relY > lm.h + pad) return false;
  // Conical / pyramidal landmarks taper smoothly with height (zero invisible corner walls!)
  if (lm.type === 'volcano' || lm.type === 'mtfuji') {
    const t = clamp(relY / Math.max(1, lm.h), 0, 1);
    const rad = lm.w * 0.95 * (1 - t) + lm.w * (lm.type === 'mtfuji' ? 0.16 : 0.24) * t;
    return Math.hypot(wx - lm.x, wz - lm.z) < rad + pad;
  }
  if (lm.type === 'pyramid') {
    const t = clamp(relY / 86, 0, 1);
    const half = 68 * (1 - t);
    const dx = wx - lm.x, dz = wz - lm.z;
    const cs = Math.cos(lm.rot), sn = Math.sin(lm.rot);
    const lx = dx * cs - dz * sn, lz = dz * cs + dx * sn;
    return Math.abs(lx) < half + pad && Math.abs(lz) < half + pad;
  }
  if (lm.type === 'glacier') {
    const t = clamp(relY / Math.max(1, lm.h), 0, 1);
    const rad = lm.w * (1 - 0.72 * t);
    return Math.hypot(wx - lm.x, wz - lm.z) < rad + pad;
  }
  const dx = wx - lm.x, dz = wz - lm.z;
  const cs = Math.cos(lm.rot), sn = Math.sin(lm.rot);
  const lx = dx * cs - dz * sn, lz = dz * cs + dx * sn;
  for (const [cx, cz, hw, hd, y0, y1] of landmarkLocalBoxes(lm)) {
    if (relY >= y0 - 1.5 && relY <= y1 + 1.5 && Math.abs(lx - cx) < hw + pad && Math.abs(lz - cz) < hd + pad) {
      return true;
    }
  }
  return false;
}

function checkObstacleCollisions() {
  if (player.grounded || player.hp <= 0) return false;
  const jetHalf = 4.8;
  // 1. Exact AABB check against intact buildings (hangars, towers, shops, skyscrapers)
  for (const site of sitesAround(player)) {
    if (Math.hypot(site.x - player.x, site.z - player.z) > 1250) continue;
    for (const s of siteStructures(site)) {
      if (destroyedObjects.has(s.id)) continue;
      const hp = objectHealth.get(s.id) ?? s.maxHp;
      const frac = hp / s.maxHp;
      const stageH = frac > 0.75 ? s.h : frac > 0.5 ? s.h * 0.78 : frac > 0.25 ? s.h * 0.52 : s.h * 0.28;
      const ground = terrainHeight(s.x, s.z);
      const hitBody = Math.abs(player.x - s.x) < s.w + jetHalf && Math.abs(player.z - s.z) < s.d + jetHalf && player.y < ground + stageH + 1.2;
      const hitSpire = s.spire && frac > 0.75 && Math.abs(player.x - s.x) < 3.5 + jetHalf && Math.abs(player.z - s.z) < 3.5 + jetHalf && player.y < ground + stageH + s.spire;
      if (hitBody || hitSpire) {
        beginWreck(`Crashed into ${s.kind.toLowerCase()}`, { x: player.x, y: player.y, z: player.z }, false);
        return true;
      }
    }
  }
  // 1b. Exact shape-matched collision check against intact map landmarks (tapered towers, cones, multi-part monuments & Taipei Xinyi skyline)
  const lsx = Math.floor(player.x / sectorSize), lsz = Math.floor(player.z / sectorSize);
  for (let dz = -1; dz <= 1; dz++) {
    for (let dx = -1; dx <= 1; dx++) {
      for (const lm of sectorLandmarks(lsx + dx, lsz + dz)) {
        if (destroyedObjects.has(lm.id)) continue;
        const maxDist = lm.type === 'taipei101' ? 360 : Math.max(220, lm.w + 45);
        if (Math.hypot(lm.x - player.x, lm.z - player.z) > maxDist) continue;
        const ground = terrainHeight(lm.x, lm.z);
        if (hitLandmarkPoint(lm, ground, player.x, player.y, player.z, jetHalf)) {
          beginWreck(`Crashed into ${lm.kind.toLowerCase()}`, { x: player.x, y: player.y, z: player.z }, false);
          return true;
        }
      }
    }
  }
  // 2. Accurate tree collision: wing-only clips break only that wing, and some hits are survivable!
  if ((player.treeCooldown ?? 0) > 0) return false;
  const agl = player.y - terrainHeight(player.x, player.z);
  if (agl < 65 && !airbaseAt(player)) {
    const tx = Math.floor(player.x / terrainCell), tz = Math.floor(player.z / terrainCell);
    const right = { x: Math.cos(player.yaw), z: -Math.sin(player.yaw) };
    const model = airframes[selectedJet];
    const halfSpan = wingHalfSpan(player, model) * model.flightScale;
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        for (const tree of tileTrees(tx + dx, tz + dz)) {
          const ty = terrainHeight(tree.x, tree.z);
          if (player.y > ty + tree.size * 1.02) continue;
          const relY = player.y - ty;
          const treeR = relY < tree.size * 0.30
            ? tree.size * 0.08
            : tree.size * 0.27 * (1 - clamp((relY - tree.size * 0.30) / (tree.size * 0.75), 0, 0.85));
          const dist = Math.hypot(player.x - tree.x, player.z - tree.z);
          if (dist >= treeR + halfSpan) continue;
          const sideOffset = (tree.x - player.x) * right.x + (tree.z - player.z) * right.z;
          const centerHit = dist < treeR + 3.4;
          // Wing-only clip: only break the wing that hit the tree!
          if (!centerHit && Math.abs(sideOffset) > 3.6) {
            const wingPart = sideOffset < 0 ? 'leftWing' : 'rightWing';
            if (broken(player, wingPart)) continue;
            damagePart(player, wingPart, 2);
            player.hp = Math.max(1, player.hp - 1);
            player.bank = wrapAngle(player.bank + (sideOffset < 0 ? 0.55 : -0.55));
            player.treeCooldown = 0.75;
            burst({ x: tree.x, y: player.y, z: tree.z }, '#6f9c56', 18, false);
            burst({ x: tree.x, y: player.y, z: tree.z }, '#ffb86c', 10, false);
            playHit(true);
            hud();
            showNotice(`${wingPart === 'leftWing' ? 'LEFT' : 'RIGHT'} WING CLIPPED TREE!`, 2.8, '#ffb67a');
            return false;
          }
          if (centerHit) {
            // Direct head-on tree hit: aircraft crashes intact onto the ground (no explosion), restart after 3s
            beginTreeCrash(tree);
            return true;
          }
        }
      }
    }
  }
  return false;
}

function updateWeather(dt) {
  if (!currentWeather.thunder) { lightningFlash = 0; lightningBolt = null; return; }
  lightningFlash = Math.max(0, lightningFlash - dt * 2.8);
  lightningTimer -= dt;
  if (lightningTimer <= 0) {
    lightningTimer = 4 + Math.random() * 8;
    lightningFlash = 0.85;
    const angle = player.yaw + (Math.random() - 0.5) * 1.4;
    const dist = 1600 + Math.random() * 2800;
    const bx = player.x + Math.sin(angle) * dist;
    const bz = player.z + Math.cos(angle) * dist;
    const base = terrainHeight(bx, bz);
    const pts = [];
    for (let i = 0; i <= 6; i++) {
      const t = i / 6;
      pts.push({ x: bx + (i === 0 || i === 6 ? 0 : (Math.random() - 0.5) * 140), y: base + t * 1250, z: bz + (i === 0 || i === 6 ? 0 : (Math.random() - 0.5) * 140) });
    }
    lightningBolt = { pts, until: elapsed + 0.28 };
  }
  if (lightningBolt && elapsed >= lightningBolt.until) lightningBolt = null;
}

function riverCenter(z) {
  return Math.sin(z / (terrainCell * 4) + mapSeed * 0.13) * (terrainCell * 2.1) + terrainCell * 0.5;
}

function riverHalfWidth(z) {
  return 46 + Math.sin(z / 720) * 13;
}

function sectorLake(sx, sz) {
  const code = Math.abs((sx + mapSeed) * 53 + (sz - mapSeed) * 97 + sx * sz * 19 + mapSeed * 29);
  if (code % 3 === 0) return null;
  const x = sx * sectorSize + 950 + (code % 4400);
  const z = sz * sectorSize + 950 + ((code * 7) % 4400);
  if (Math.abs(x - riverCenter(z)) < 980) return null;
  const site = sectorSite(sx, sz);
  if (Math.hypot(x - site.x, z - site.z) < (site.base ? 1750 : 1250)) return null;
  if (homeBase && Math.hypot(x - homeBase.x, z - homeBase.z) < 1750) return null;
  return { x, z, rx: 250 + (code % 190), rz: 220 + ((code * 3) % 175), seed: code };
}

function isOverLake(x, z) {
  const sx = Math.floor(x / sectorSize), sz = Math.floor(z / sectorSize);
  for (let dz = -1; dz <= 1; dz++) {
    for (let dx = -1; dx <= 1; dx++) {
      const lake = sectorLake(sx + dx, sz + dz);
      if (!lake) continue;
      const nx = (x - lake.x) / (lake.rx + 8);
      const nz = (z - lake.z) / (lake.rz + 8);
      if (nx * nx + nz * nz <= 1) return true;
    }
  }
  return false;
}

function isOverRiver(x, z) {
  return Math.abs(x - riverCenter(z)) <= riverHalfWidth(z) + 5 || isOverLake(x, z);
}

const dirtTracks = [];

function recordDirtTrack(tail, strength) {
  const last = dirtTracks.at(-1);
  if (last && elapsed - last.time < 0.15 && Math.hypot(tail.x - last.x, tail.z - last.z) < 2) return;
  const model = airframes[selectedJet];
  const engines = model.engines.length ? model.engines : model.propPoints?.map(p => p[0]) ?? [0];
  const width = (engines.length > 1 ? 1.1 : 1.8) * (0.65 + strength);
  const strips = engines.map(engine => [-1, 1].map(side => {
    const lateral = engine * model.flightScale + side * width;
    const x = tail.x + Math.cos(player.yaw) * lateral;
    const z = tail.z - Math.sin(player.yaw) * lateral;
    return { x, z, y: terrainHeight(x, z) + 0.09, u: side, v: elapsed * 13 };
  }));
  dirtTracks.push({ x: tail.x, z: tail.z, time: elapsed, strips, strength });
  if (dirtTracks.length > 360) dirtTracks.shift();
}

function drawDirtTracks(camera, faces) {
  for (let i = dirtTracks.length - 1; i > 0; i--) {
    const a = dirtTracks[i - 1], b = dirtTracks[i];
    const age = elapsed - b.time;
    if (age > 18) break;
    if (b.time - a.time > 0.15 || Math.hypot(b.x - a.x, b.z - a.z) > 75) continue;
    if (Math.hypot(camera.x - b.x, camera.z - b.z) > 1600) continue;
    const opacity = Math.min(1, (18 - age) / 5) * b.strength;
    b.strips.forEach(([left, right], j) => {
      addWorldFace(faces, [a.strips[j][0], a.strips[j][1], right, left], '#503921', camera, opacity, 1, 0.12, 10);
    });
  }
}

function emitGroundJetWash() {
  if (!player.hp || elapsed < (player.nextWash ?? 0)) return;
  const ground = terrainHeight(player.x, player.z);
  const agl = player.y - ground;
  const tail = offset(player, heading(player.yaw, 0), -24);
  const overWater = isOverRiver(tail.x, tail.z) || isOverRiver(player.x, player.z);
  const maxAlt = overWater ? 54 : 36;
  const power = broken(player, 'engine') || broken(player, 'propeller')
    ? clamp(player.speed / 180, 0.25, 0.8)
    : (player.throttle + (player.wep ? 0.65 : 0));
  if (agl > maxAlt || (!overWater && (broken(player, 'engine') || power < 0.12))) return;
  const proximity = clamp(1 - agl / maxAlt, 0, 1);
  const strength = clamp(proximity * Math.max(0.4, power), 0, 1);
  if (overWater) {
    const wx = isOverRiver(tail.x, tail.z) ? tail.x : player.x;
    const wz = isOverRiver(tail.x, tail.z) ? tail.z : player.z;
    const wy = terrainHeight(wx, wz) + 2.25;
    const right = { x: Math.cos(player.yaw), z: -Math.sin(player.yaw) };
    player.wetness = Math.min(1, player.wetness + strength * 0.15);
    if (strength > 0.2 && isOverRiver(player.x, player.z)) {
      const forward = heading(player.yaw, player.pitch);
      for (const side of [-1, 1]) {
        const spread = side * (3 + Math.random() * 5);
        sparks.push({
          x: player.x + right.x * spread, y: wy, z: player.z + right.z * spread,
          vx: forward.x * player.speed * 0.92 - right.x * spread * 2,
          vz: forward.z * player.speed * 0.92 - right.z * spread * 2,
          vy: Math.min(88, 33 + agl * 3), life: 0.32, duration: 0.32,
          water: true, color: '#d6f4ff', size: 1.1 + strength,
        });
      }
    }
    // Leave a visible engine-wash track on the water surface that drifts and recovers back
    waterWakes.push({
      x: wx, y: wy, z: wz,
      yaw: player.yaw,
      halfW: 5.5 + proximity * 8.5 * clamp(power, 0.4, 1.5),
      life: 4.5, duration: 4.5,
    });
    if (waterWakes.length > 72) waterWakes.shift();
    // Rooster-tail water spray droplets & foamy mist shooting out from under the aircraft
    const sprayCount = player.wep ? 7 : 5;
    for (let i = 0; i < sprayCount; i++) {
      const side = (i % 2 === 0 ? 1 : -1) * (0.4 + Math.random() * 0.9);
      const isMist = i % 2 === 0;
      const lateral = (18 + Math.random() * 34) * (0.55 + proximity * 0.85) * side;
      sparks.push({
        x: wx + right.x * side * (4 + Math.random() * 6),
        y: wy + 0.8,
        z: wz + right.z * side * (4 + Math.random() * 6),
        vx: right.x * lateral + (Math.random() - 0.5) * 20,
        vy: (isMist ? 18 : 28) + Math.random() * (isMist ? 28 : 42) * proximity * clamp(power, 0.5, 1.4),
        vz: right.z * lateral + (Math.random() - 0.5) * 20,
        life: isMist ? (0.65 + Math.random() * 0.35) : (0.48 + Math.random() * 0.28),
        duration: isMist ? 1.0 : 0.76,
        smoke: isMist,
        water: true,
        color: isMist ? '#e8f6ff' : '#c6ecff',
        size: isMist ? (5.5 + proximity * 7.5) : (2.4 + proximity * 2.6),
      });
    }
    player.nextWash = elapsed + 0.04;
    return;
  }
  const onRunway = Boolean(airbaseAt(player) || airbaseAt(tail));
  if (!onRunway && power > 0.12) {
    player.dust = Math.min(1, player.dust + proximity * power * 0.034);
    if (strength > 0.12) recordDirtTrack(tail, strength);
  }
  const dirtColor = onRunway ? '#8d8b83'
    : currentMap.id === 'desert' ? '#d4b884'
    : currentMap.id === 'tundra' ? '#d9e4ec'
    : '#9e8868';
  const count = player.wep ? 3 : 2;
  for (let i = 0; i < count; i++) {
    sparks.push({
      x: tail.x + (Math.random() - 0.5) * 16,
      y: terrainHeight(tail.x, tail.z) + 1.5 + Math.random() * 3,
      z: tail.z + (Math.random() - 0.5) * 16,
      vx: (Math.random() - 0.5) * 65 * power,
      vy: 14 + Math.random() * 26 * proximity * power,
      vz: (Math.random() - 0.5) * 65 * power,
      life: 0.7 + Math.random() * 0.45,
      duration: 1.15,
      smoke: true,
      color: dirtColor, dust: true,
      size: 7 + proximity * 9 * power,
    });
  }
  player.nextWash = elapsed + 0.045;
}

function updateWaterWakes(dt) {
  for (const w of waterWakes) {
    w.life -= dt;
    w.z += 28 * dt; // gently drift downstream with the river current
    w.halfW += 4.2 * dt; // wake ripples spread outward as the water recovers
  }
  waterWakes = waterWakes.filter(w => w.life > 0);
}

function update(dt) {
  elapsed += dt;
  const nextWave = 1 + Math.floor(elapsed / 25);
  if (nextWave !== wave) { wave = nextWave; hud(); }
  cooldown -= dt; missileCooldown -= dt; shield -= dt; spawn -= dt; contactTime -= dt;
  player.treeCooldown = Math.max(0, (player.treeCooldown ?? 0) - dt);
  player.wetness = Math.max(0, player.wetness - dt * (0.035 + player.speed * 0.00012));
  player.frost = currentMap.arcticFrost
    ? Math.min(1, (player.frost ?? 0) + dt * 0.032)
    : Math.max(0, (player.frost ?? 0) - dt * 0.12);
  updateThrottle(dt);
  updateFlightSystems(dt);
  zoomLevel += ((zoomed ? 1 : 0) - zoomLevel) * (1 - Math.exp(-11 * dt));
  camZoom += (camZoomTarget - camZoom) * (1 - Math.exp(-12 * dt));
  // Speed-based dynamic FOV: slower speed narrows FOV (zooms in); faster speed widens FOV slightly (zooms out a bit)
  const spdRatio = clamp((player.speed - 40) / Math.max(80, player.stats.maxSpeed - 40), 0, 1);
  const targetSpeedFov = 1.18 - spdRatio * 0.27;
  player.speedFov = (player.speedFov ?? 1) + (targetSpeedFov - (player.speedFov ?? 1)) * (1 - Math.exp(-3.6 * dt));
  focal = (baseFocal + (zoomFocal - baseFocal) * zoomLevel) * player.speedFov;
  const positionBefore = { ...player };
  steer(dt);
  updateGForce(positionBefore, dt);
  updateReloads(dt);
  updateAirspeed(positionBefore, dt);
  updateAeroEffects(positionBefore, dt);
  if (player.grounded) {
    const dir = heading(player.yaw, 0);
    player.x += dir.x * player.speed * dt;
    player.z += dir.z * player.speed * dt;
    // Smooth spring-damper gear suspension on rollout
    const springForce = -player.gearCompression * 26 - player.gearVel * 7.5;
    player.gearVel += springForce * dt;
    player.gearCompression = clamp(player.gearCompression + player.gearVel * dt, 0, 1);
    // Belly landing: sit on belly, emit bright metal scraping sparks while sliding, and leave aircraft in 3s if off Allied Airbase
    if (player.bellyLanded) {
      player.y = terrainHeight(player.x, player.z) + 1.9;
      player.speed = Math.max(0, player.speed - (42 + player.speed * 0.55) * dt);
      if (player.speed > 8 && Math.random() < dt * 28) {
        const sparkPos = offset(player, heading(player.yaw, 0), -6 + (Math.random() - 0.5) * 10);
        sparks.push({
          x: sparkPos.x + (Math.random() - 0.5) * 5, y: terrainHeight(sparkPos.x, sparkPos.z) + 1.2, z: sparkPos.z + (Math.random() - 0.5) * 5,
          vx: (Math.random() - 0.5) * 45 - dir.x * player.speed * 0.25,
          vy: 14 + Math.random() * 28,
          vz: (Math.random() - 0.5) * 45 - dir.z * player.speed * 0.25,
          life: 0.35 + Math.random() * 0.25, duration: 0.6, smoke: false,
          color: Math.random() < 0.45 ? '#fff1a8' : '#ff9838', size: 2.6,
        });
      }
      const bBase = airbaseAt(player);
      if (!bBase?.allied) {
        player.abandonTimer = Math.max(0, (player.abandonTimer ?? 3.0) - dt);
        if (player.abandonTimer <= 0) {
          beginEject('Left aircraft after belly landing');
          return;
        }
      }
    } else {
      player.y = terrainHeight(player.x, player.z) + planeGearClearance() - player.gearCompression * 2.1;
    }
    player.bank *= Math.exp(-6.5 * dt);
    if (player.pitch < 0) player.pitch *= Math.exp(-7 * dt);
    const base = airbaseAt(player);
    const needsService = (player.hitsTaken ?? 0) > 0 || player.hp < player.maxHp || Object.keys(player.damage).length > 0 || player.bellyLanded
      || player.ammo < player.maxAmmo || player.missiles < player.maxMissiles
      || player.flares < player.maxFlares || player.gunHeat > 0 || player.wepRemaining < player.stats.wepCap;
    if (base?.allied && !isBaseDestroyed(base) && player.speed < 28 && needsService) {
      player.repairProgress = Math.min(1, (player.repairProgress ?? 0) + dt / 2.2);
      if (player.repairProgress >= 1) {
        player.repairProgress = 0;
        player.landed = true;
        if (player.bellyLanded) {
          player.bellyLanded = false;
          player.gearDown = true;
          player.gearDeploy = 1;
        }
        player.hitsTaken = 0;
        player.bulletHoles.length = 0;
        player.grime = 0;
        player.dust = 0;
        player.hp = player.maxHits ?? player.maxHp;
        player.ammo = player.maxAmmo;
        player.gunHeat = 0; player.gunOverheated = false;
        player.missiles = player.maxMissiles;
        player.bombs = player.maxBombs; player.bombReload = 0;
        player.rockets = player.maxRockets; player.rocketReload = 0;
        player.flares = player.maxFlares;
        player.gunReload = 0; player.missileReload = 0; player.flareReload = 0;
        player.damage = {};
        player.wepRemaining = player.stats.wepCap;
        player.wepCooldown = 0;
        hud();
        updateThrottleDisplay();
        updateFlightSystemsDisplay();
        playUiBeep(740, 0.12, 0.12, 'triangle');
        showNotice('ALLIED AIRBASE: REPAIRED & REARMED — READY FOR TAKEOFF!', 4.8, '#7cff9b');
      }
    } else {
      player.repairProgress = 0;
      if (player.speed < 6 && !player.landed) {
        player.landed = true;
        if (base?.allied && isBaseDestroyed(base)) {
          showNotice('ALLIED AIRBASE DESTROYED — UNABLE TO REPAIR OR REARM', 3.8, '#ffb696');
        } else if (base?.allied) {
          showNotice('LANDED AT ALLIED AIRBASE — ALL SYSTEMS 100%', 3.6, '#8fd8ff');
        } else if (base) {
          showNotice('LANDED AT ENEMY AIRBASE — HOLD W TO TAKE OFF', 3.8, '#ffd28a');
        } else {
          showNotice('LANDED SUCCESSFULLY — HOLD W TO TAKE OFF', 3.8, '#a7f0be');
        }
      }
    }
  } else if (player.vtol && isHarrier()) {
    // VTOL horizontal drift + vertical Pegasus thrust lift/descent (150m AGL ceiling) + 4-nozzle downward jet wash
    const flatDir = heading(player.yaw, 0);
    player.x += flatDir.x * player.speed * dt;
    player.z += flatDir.z * player.speed * dt;
    const vGround = terrainHeight(player.x, player.z);
    const maxVtolY = vGround + planeGearClearance() + 150;
    const nextY = player.y + (player.vtolVy ?? 0) * dt;
    player.y = (player.vtolVy ?? 0) > 0 ? Math.min(nextY, maxVtolY) : clamp(nextY, -50, 3600);
    if ((player.vtolVy ?? 0) > 0 && player.y >= maxVtolY - 0.05) player.vtolVy = 0;
    const vAgl = Math.max(0, player.y - vGround - planeGearClearance());
    if (Math.random() < dt * 38) {
      const pose = aircraftPose(player);
      const side = Math.random() < 0.5 ? -1 : 1;
      const isFront = Math.random() < 0.5;
      const nPt = pose([side * (isFront ? 10.6 : 10.2), isFront ? 1.4 : 0.9, isFront ? 4 : -8]);
      sparks.push({
        x: nPt.x, y: nPt.y, z: nPt.z,
        vx: (Math.random() - 0.5) * 14, vy: -58 - Math.random() * 24, vz: (Math.random() - 0.5) * 14,
        life: 0.36, duration: 0.36, smoke: true, color: isFront ? '#e6eef2' : '#cfd6da', size: 4.0,
      });
      if (vAgl < 62) {
        const proximity = clamp(1 - vAgl / 62, 0, 1);
        const ang = Math.random() * Math.PI * 2;
        const overWater = isOverRiver(player.x, player.z);
        const rad = 5 + (1 - proximity) * 14;
        sparks.push({
          x: player.x + Math.cos(ang) * rad, y: vGround + 1.4, z: player.z + Math.sin(ang) * rad,
          vx: Math.cos(ang) * (28 + proximity * 48), vy: 4 + proximity * 12, vz: Math.sin(ang) * (28 + proximity * 48),
          life: 0.58, duration: 0.58, smoke: true, color: overWater ? '#e6f6ff' : '#cdc4b6', size: 4.5 + proximity * 4.5,
        });
      }
    }
    // Gentle VTOL vertical touchdown onto landing gear (no crash when descending smoothly!)
    const floorY = vGround + planeGearClearance();
    if (!isOverRiver(player.x, player.z) && player.y <= floorY && (player.vtolVy ?? 0) <= 2) {
      if ((player.vtolVy ?? 0) > -42 && (player.gearDeploy >= 0.55 || player.speed < 35)) {
        player.y = floorY;
        player.grounded = true;
        player.gearDown = true;
        player.gearDeploy = 1;
        player.gearCompression = clamp(Math.abs(player.vtolVy ?? 0) / 30, 0.18, 0.65);
        player.vtolVy = 0;
        player.vtolSpool = 0;
        player.pitch = 0;
        player.bank = 0;
        player.speed *= 0.35;
        showNotice('VTOL VERTICAL LANDING COMPLETE', 2.4, '#a7f0be');
      }
    }
  } else {
    // Gentle ground-effect cushion when flaring with gear down (or Komet ventral skid) close to the ground
    const aglBefore = player.y - terrainHeight(player.x, player.z);
    const isSkid = Boolean(airframes[selectedJet]?.gear?.noGear);
    if ((player.gearDeploy > 0.7 || isSkid) && aglBefore < (isSkid ? 46 : 36) && player.pitch < -0.04 && Math.cos(player.pitch) > 0.55) {
      player.pitch += (-0.03 - player.pitch) * (1 - Math.exp(-(isSkid ? 3.8 : 2.8) * dt));
    }
    fly(player, flightSpeed(), dt);
  }
  updateAltitude();
  updateGroundFire(dt);
  updateGroundTargets(dt);
  updateBombs(dt);
  updateRockets(dt);
  updateNukeClouds(dt);
  updateGafMission(dt);
  updateWeather(dt);
  if (checkObstacleCollisions()) return;
  if (!player.grounded) {
    if (isOverRiver(player.x, player.z) && player.y <= 4.2) {
      beginWaterCrash({ ...player }, { x: player.x, y: 2.4, z: player.z });
      return;
    }
    const ground = terrainHeight(player.x, player.z);
    if (!(player.vtol && isHarrier() && (player.vtolVy ?? 0) > -2) && Math.min(player.y, positionBefore.y) - ground < 75) {
      if (!checkLanding(positionBefore, dt)) {
        const contact = sweptGroundContact(positionBefore, player, airframes[selectedJet]);
        if (contact) {
          const onAllied = Boolean(airbaseAt(contact.point)?.allied);
          const isSkid = Boolean(airframes[selectedJet]?.gear?.noGear);
          if ((onAllied && player.gearDeploy >= 0.7) || (isSkid && player.pitch > -0.75 && Math.cos(player.pitch) > 0.35)) {
            // Own airbase / Komet skid cushion: gently settle onto skid/gear instead of killing player
            player.grounded = true;
            player.bellyLanded = false;
            player.gearCompression = 0.55;
            player.y = terrainHeight(player.x, player.z) + planeGearClearance() - 1.2;
            player.pitch = 0;
            player.bank *= 0.25;
            showNotice(onAllied ? 'TOUCHDOWN — ALLIED AIRBASE · SLOW DOWN TO REPAIR & REARM'
              : 'SKID LANDING COMPLETE — HOLD S TO BRAKE', 3.2, '#8fd8ff');
          } else {
            crash(contact, player.gearDeploy >= 0.85 ? 'Hard landing crash' : 'You crashed');
            return;
          }
        }
      }
    }
  }
  updateMissileLock(dt);
  if (firePointer !== null || Boolean(mobileCtrl?.isFiring())) {
    if (player.weapon === 'missile') fireMissile();
    else if (cooldown <= 0) { fire(player, true); cooldown = player.stats.gun.interval; }
  }
  if (keys.has(' ')) fireMissile();
  if (spawn <= 0 && enemies.length < maxEnemies() && (!diffCfg().groundAttack || gafMission?.hasEnemyAir)) {
    spawnEnemy();
    spawn = aircraftInfo[selectedJet]?.tier === 1 ? Math.max(2.4, 4.4 - wave * 0.25) : Math.max(5, 8 - wave * 0.3);
  }
  const playerZones = aircraftZones(player, airframes[selectedJet]);
  const enemyTargets = enemies.map(actor => {
    flyEnemy(actor, dt);
    return { actor, zones: aircraftZones(actor, airframes[actor.jetId]) };
  }).filter(({ actor }) => actor.hp > 0);
  for (const { actor, zones } of enemyTargets) {
    if (range(player, actor) < 85) collide(playerZones, actor, zones);
    if (mode === 'crashing') return;
    trailDamage(actor);
  }
  trailDamage(player);
  emitGroundJetWash();
  updateWaterWakes(dt);
  const structureTargets = nearbyDestructibles(player, false, true);
  const alliedStructures = nearbyDestructibles(player, true, false);
  const liveGroundTargets = groundTargets.filter(u => u.hp > 0);
  for (const shot of shots) {
    const next = offset(shot, shot.direction, shot.speed * dt);
    const hit = firstHit(shot, next, shot.friendly ? enemyTargets : [{ actor: player, zones: playerZones }]);
    let hitUnit = null;
    if (!hit && shot.friendly && !shot.ground && liveGroundTargets.length) {
      let closestU = Infinity;
      for (const u of liveGroundTargets) {
        if (u.hp <= 0) continue;
        const entry = segmentEntry(shot, next, { x: u.x, y: u.y + 5, z: u.z, radius: u.radius });
        if (entry < closestU) { closestU = entry; hitUnit = u; }
      }
    }
    let hitGaf = null;
    if (!hit && !hitUnit && shot.friendly && !shot.ground && gafMission?.zones?.length) {
      let closestG = Infinity;
      for (const zone of gafMission.zones) {
        if (zone.cleared) continue;
        for (const t of zone.targets) {
          if (t.hp <= 0) continue;
          const rad = Math.max(t.w, t.h, t.d) * 0.56;
          const entry = segmentEntry(shot, next, { x: t.x, y: t.y + t.h * 0.5, z: t.z, radius: rad });
          if (entry < closestG) { closestG = entry; hitGaf = t; }
        }
      }
    }
    let hitObj = null;
    if (!hit && !hitUnit && !hitGaf) {
      if (shot.friendly && !shot.ground && structureTargets.length) hitObj = firstStructureHit(shot, next, structureTargets);
      else if (!shot.friendly && !shot.ground && alliedStructures.length) hitObj = firstStructureHit(shot, next, alliedStructures);
    }
    if (hit?.actor === player) hitPlayer(hit.part, shot.gun.damage, hit.zone);
    else if (hit) {
      const disabled = damagePart(hit.actor, hit.part, Math.min(2, shot.gun.damage));
      hit.actor.hp = Math.max(0, hit.actor.hp - shot.gun.damage);
      if (hit.actor.hp === 0) destroyEnemy(hit.actor);
      else {
        burst(next, '#ffdbc2', 5);
        playHit(false);
        hitNotice = { text: disabled ? `${partNames[hit.part]} disabled` : `${partNames[hit.part] ?? 'Airframe'} hit`, until: elapsed + 1.6 };
        if (disabled) checkCriticalDamage(hit.actor, hit.part);
      }
    } else if (hitUnit) {
      damageGroundTarget(hitUnit, shot.gun.damage, next);
    } else if (hitGaf) {
      const gunDmg = shot.gun.brrrt ? 1.65 : shot.gun.damage * 0.45;
      hitGaf.hp = Math.max(0, hitGaf.hp - gunDmg);
      burst(next, '#ffd4a3', 5, false);
      if (hitGaf.hp <= 0) {
        score += hitGaf.points;
        burst({ x: hitGaf.x, y: hitGaf.y + hitGaf.h * 0.5, z: hitGaf.z }, '#ff9c3b', 42, true);
        playExplosion(true);
        spawnBuildingDebris(hitGaf.x, hitGaf.y + hitGaf.h * 0.4, hitGaf.z, hitGaf.colors[0], 10, true);
        killNotice = { text: `${hitGaf.name} DESTROYED  +${hitGaf.points}`, until: elapsed + 2.8 };
        hud();
      } else {
        hitNotice = { text: `${hitGaf.name} (${Math.ceil(hitGaf.hp / hitGaf.maxHp * 100)}%)`, until: elapsed + 1.2 };
      }
    } else if (hitObj) {
      damageStructure(hitObj, shot.gun.damage, next, shot.friendly);
    }
    Object.assign(shot, next);
    shot.life = (hit || hitUnit || hitGaf || hitObj) ? 0 : shot.life - dt;
  }
  updateMissiles(dt, enemyTargets, liveGroundTargets, structureTargets, alliedStructures);
  updateCountermeasures(dt);
  // Emit rising smoke from damaged & destroyed structures near the player
  if (Math.random() < dt * 12) {
    for (const site of sitesAround(player)) {
      if (Math.hypot(site.x - player.x, site.z - player.z) > 2200) continue;
      for (const s of siteStructures(site)) {
        const hp = objectHealth.get(s.id);
        if (hp === undefined || hp > s.maxHp * 0.75) continue;
        if (Math.random() < 0.25) {
          const y = terrainHeight(s.x, s.z) + (hp <= 0 ? 4 : s.h * (hp / s.maxHp));
          sparks.push({ x: s.x + (Math.random() - 0.5) * s.w, y, z: s.z + (Math.random() - 0.5) * s.d,
            vx: (Math.random() - 0.5) * 18, vy: 24 + Math.random() * 28, vz: (Math.random() - 0.5) * 18,
            life: 1.4, duration: 1.4, smoke: true, color: '#2b2a28', size: 10 });
        }
      }
    }
  }
  enemies = enemies.filter(enemy => enemy.hp > 0);
  shots = shots.filter(shot => shot.life > 0);
  updateBuildingDebris(dt);
  updateSparks(dt);
}

let baseFocal = 435 * width / 900;
let zoomFocal = 960 * width / 900;
let focal = baseFocal;
const nearPlane = 22;

function activePlayerMissile() {
  for (let i = missiles.length - 1; i >= 0; i--) {
    if (missiles[i].friendly && missiles[i].life > 0) return missiles[i];
  }
  return null;
}

function chaseCamera() {
  if ((mode === 'ejecting' || (mode === 'crashed' && !wreck)) && ejection) {
    const camYaw = player.yaw + ejection.orbitAngle + ejection.time * 0.36;
    const dist = (62 + Math.min(34, ejection.time * 8)) * camZoom;
    const position = {
      x: ejection.x - Math.sin(camYaw) * dist,
      y: ejection.y + 16 * camZoom,
      z: ejection.z - Math.cos(camYaw) * dist,
    };
    position.y = Math.max(terrainHeight(position.x, position.z) + 12, terrainHeight(ejection.x, ejection.z) + 12, position.y);
    const lookYaw = Math.atan2(ejection.x - position.x, ejection.z - position.z);
    const lookPitch = Math.atan2(ejection.y + 6 - position.y, Math.max(12, Math.hypot(ejection.x - position.x, ejection.z - position.z)));
    return { ...position, yaw: lookYaw, pitch: lookPitch };
  }
  if (mode === 'crashing' || mode === 'crashed') {
    const target = wreck.focus ?? player;
    const camYaw = player.yaw + wreck.orbitAngle + wreck.orbitDir * crashTime * 0.34;
    const dist = (wreck.treeCrash ? 105 + Math.min(45, crashTime * 12) : 165 + Math.min(80, crashTime * 16)) * camZoom;
    const position = offset(target, heading(camYaw, 0), -dist);
    const camH = (wreck.treeCrash ? 26 : 42) * camZoom;
    position.y = Math.max(terrainHeight(position.x, position.z) + (wreck.treeCrash ? 18 : 38), target.y + camH);
    const lookYaw = Math.atan2(target.x - position.x, target.z - position.z);
    const lookPitch = Math.atan2(target.y + 4 - position.y, Math.max(20, Math.hypot(target.x - position.x, target.z - position.z)));
    return { ...position, yaw: lookYaw, pitch: lookPitch };
  }
  if (missileCam) {
    const m = activePlayerMissile();
    if (m) {
      const mPos = offset(m, heading(m.yaw, m.pitch), -34 * camZoom);
      Object.assign(mPos, offset(mPos, heading(m.yaw + Math.PI, Math.PI / 2 - m.pitch), 7 * camZoom));
      mPos.y = Math.max(terrainHeight(mPos.x, mPos.z) + 4, mPos.y);
      return { ...mPos, yaw: m.yaw, pitch: m.pitch, isMissileCam: true, missile: m };
    }
    missileCam = false;
  }
  const baseYaw = player.camYaw ?? player.yaw;
  const basePitch = player.camPitch ?? player.pitch;
  const yaw = wrapAngle(baseYaw + (lookTarget?.x ?? 0) * Math.PI);
  const pitch = wrapAngle(basePitch + (lookTarget?.y ?? 0) * 0.9);
  const position = offset(player, heading(yaw, pitch), -68 * camZoom);
  Object.assign(position, offset(position, heading(yaw + Math.PI, Math.PI / 2 - pitch), 15.5 * (0.45 + 0.55 * camZoom)));
  // Subtle supersonic shockwave camera shake right at the Mach 1 boom
  if ((player.sonicBoomTime ?? 0) > 0.95) {
    const shake = (player.sonicBoomTime - 0.95) * 4.5;
    position.x += Math.sin(elapsed * 95) * shake;
    position.y += Math.cos(elapsed * 112) * shake;
  }
  // Prevent camera from clipping through terrain (slides/stops on the ground like War Thunder).
  const groundFloor = Math.max(
    terrainHeight(position.x, position.z),
    terrainHeight(position.x + 6, position.z),
    terrainHeight(position.x - 6, position.z),
    terrainHeight(position.x, position.z + 6),
    terrainHeight(position.x, position.z - 6),
  ) + 4.5;
  let camPitch = pitch - 0.015;
  if (position.y < groundFloor) {
    position.y = groundFloor;
    const horizDist = Math.max(20, Math.hypot(player.x - position.x, player.z - position.z));
    camPitch = Math.min(camPitch, Math.atan2(player.y + 22 - position.y, horizDist));
  }
  // Look farther along the flight path so the jet sits below the aiming point.
  return { ...position, yaw, pitch: camPitch };
}

function cameraPoint(point, camera) {
  const x = point.x - camera.x, y = point.y - camera.y, z = point.z - camera.z;
  const sinYaw = Math.sin(camera.yaw), cosYaw = Math.cos(camera.yaw);
  const sinPitch = Math.sin(camera.pitch), cosPitch = Math.cos(camera.pitch);
  const forward = x * sinYaw + z * cosYaw;
  return { x: x * cosYaw - z * sinYaw, y: y * cosPitch - forward * sinPitch, depth: forward * cosPitch + y * sinPitch };
}

function project(point) {
  return { x: width / 2 + focal * point.x / point.depth, y: height / 2 - focal * point.y / point.depth, depth: point.depth, u: point.u, v: point.v, ao: point.ao };
}

function polygon(points, color, surface = ctx) {
  surface.beginPath(); surface.moveTo(points[0].x, points[0].y);
  for (const point of points.slice(1)) surface.lineTo(point.x, point.y);
  surface.closePath(); surface.fillStyle = color; surface.fill();
}

const jetMesh = [
  [0, 0, 46], [-8, 2, 5], [8, 2, 5], [0, 14, 5],
  [-48, 3, -23], [48, 3, -23], [-9, 4, -34], [9, 4, -34],
  [-16, 22, -29], [16, 22, -29], [-23, 4, -36], [23, 4, -36], [0, 9, 25],
];

function smoothSections(sections) {
  if (sections.length < 3) return sections;
  const out = [];
  for (let i = 0; i < sections.length - 1; i++) {
    const p0 = sections[Math.max(0, i - 1)];
    const p1 = sections[i];
    const p2 = sections[i + 1];
    const p3 = sections[Math.min(sections.length - 1, i + 2)];
    out.push(p1);
    // Insert smooth Catmull-Rom midpoint for rounder nose, fuselage, and tail contours
    const mid = p1.map((_, k) => {
      const v = 0.5 * (p1[k] + p2[k]) + 0.0625 * ((p1[k] - p0[k]) + (p2[k] - p3[k]));
      return (k >= 3) ? Math.max(0.18, v) : v;
    });
    out.push(mid);
  }
  out.push(sections[sections.length - 1]);
  return out;
}

function sampleSection(secs, zTarget) {
  if (!secs?.length) return [0, 4, zTarget, 6, 5];
  for (let i = 0; i < secs.length - 1; i++) {
    const a = secs[i], b = secs[i + 1];
    if ((zTarget <= a[2] && zTarget >= b[2]) || (zTarget >= a[2] && zTarget <= b[2])) {
      const t = (zTarget - a[2]) / ((b[2] - a[2]) || 1);
      return [0, a[1] + (b[1] - a[1]) * t, zTarget, a[3] + (b[3] - a[3]) * t, a[4] + (b[4] - a[4]) * t];
    }
  }
  return zTarget >= secs[0][2] ? secs[0] : secs[secs.length - 1];
}

function addBody(model, sections, tints, wing = null, detail = null, sides = 16, openBack = false) {
  const start = model.mesh.length;
  for (const [x, y, z, wide, tall] of sections) {
    for (let i = 0; i < sides; i++) {
      const angle = (i + 0.5) * Math.PI * 2 / sides;
      model.mesh.push([x + Math.cos(angle) * wide, y + Math.sin(angle) * tall, z]);
    }
  }
  for (let ring = 0; ring < sections.length - 1; ring++) {
    const base = start + ring * sides;
    const faceDetail = detail === 'fuselage' ? (ring < 2 ? 'trim' : null) : detail;
    for (let i = 0; i < sides; i++) {
      const next = (i + 1) % sides;
      model.faces.push([[base + i, base + sides + i, base + sides + next, base + next], tints[Math.floor(i * tints.length / sides)], wing, faceDetail, true]);
    }
  }
  const backDetail = detail === 'fuselage' ? null : detail;
  const frontDetail = detail === 'fuselage' ? 'trim' : detail;
  if (!openBack) model.faces.push([Array.from({ length: sides }, (_, i) => model.mesh.length - 1 - i), 4, wing, backDetail, true]);
  model.faces.push([Array.from({ length: sides }, (_, i) => start + i), tints[0], wing, frontDetail, true]);
}

function addSlab(model, pts, thicks, tintTop, tintBottom, tintEdge, wing = null, detail = 'skin') {
  const topStart = model.mesh.length;
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const [x, y, z] = pts[i], t = thicks[i] ?? 0.9;
    model.mesh.push([x, y + t * 0.55, z]);
  }
  const botStart = model.mesh.length;
  for (let i = 0; i < n; i++) {
    const [x, y, z] = pts[i], t = thicks[i] ?? 0.9;
    model.mesh.push([x, y - t * 0.45, z]);
  }
  const topIdx = Array.from({ length: n }, (_, i) => topStart + i);
  const botIdx = Array.from({ length: n }, (_, i) => botStart + (n - 1 - i));
  const faceIndex = model.faces.length;
  model.faces.push([topIdx, tintTop, wing, detail]);
  if (wing && detail === 'skin') model.faces[faceIndex].wingTop = true;
  model.faces.push([botIdx, tintBottom, wing, detail]);
  for (let i = 0; i < n; i++) {
    const next = (i + 1) % n;
    model.faces.push([[topStart + i, topStart + next, botStart + next, botStart + i], tintEdge, wing, detail]);
  }
  return { topStart, botStart, faceIndex };
}

function addFin3D(model, pts, thicks, tintA, tintB, wing = null, detail = 'skin') {
  const leftStart = model.mesh.length;
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const [x, y, z] = pts[i], t = thicks[i] ?? 0.6;
    model.mesh.push([x - t * 0.5, y, z]);
  }
  const rightStart = model.mesh.length;
  for (let i = 0; i < n; i++) {
    const [x, y, z] = pts[i], t = thicks[i] ?? 0.6;
    model.mesh.push([x + t * 0.5, y, z]);
  }
  model.faces.push([Array.from({ length: n }, (_, i) => leftStart + i), tintA, wing, detail]);
  model.faces.push([Array.from({ length: n }, (_, i) => rightStart + (n - 1 - i)), tintB, wing, detail]);
  for (let i = 0; i < n; i++) {
    const next = (i + 1) % n;
    model.faces.push([[leftStart + i, leftStart + next, rightStart + next, rightStart + i], 2, wing, detail]);
  }
  return { leftStart, rightStart };
}

function addBox(model, cx, cy, cz, hx, hy, hz, tint, wing = null, detail = 'cockpit') {
  const s = model.mesh.length;
  for (const [dx, dy, dz] of [
    [-hx, -hy, -hz], [hx, -hy, -hz], [hx, hy, -hz], [-hx, hy, -hz],
    [-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz],
  ]) model.mesh.push([cx + dx, cy + dy, cz + dz]);
  for (const quad of [[0, 1, 2, 3], [5, 4, 7, 6], [4, 0, 3, 7], [1, 5, 6, 2], [3, 2, 6, 7], [4, 5, 1, 0]]) {
    model.faces.push([quad.map(i => s + i), tint, wing, detail]);
  }
}

// Continue the nacelle's last ring into a metal sleeve, overlapping petals and a dark bore.
function addExhaust(model, x, y, z, radius, length, wing = null, sides = 24) {
  const collar = model.mesh.length - sides;
  let previous = collar;
  const section = (offset, size, tint, ribbed = false) => {
    const start = model.mesh.length;
    for (let i = 0; i < sides; i++) {
      const a = (i + 0.5) * Math.PI * 2 / sides;
      const r = size * radius;
      model.mesh.push([x + r * Math.cos(a), y + r * Math.sin(a), z - length * offset]);
    }
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      model.faces.push([[previous + i, previous + j, start + j, start + i],
        ribbed && i % 2 ? 4 : tint, wing, 'nozzle']);
    }
    previous = start;
  };
  section(0.18, 0.99, 2);
  section(0.25, 1.01, 4);
  section(0.94, 0.84, 2, true);
  section(1, 0.81, 2);
  section(1, 0.74, 4);
  section(0.31, 0.65, 4);
  model.faces.push([Array.from({ length: sides }, (_, i) => previous + i), 4, wing, 'nozzle']);
  model.nozzles.push({ point: [x, y, z - length], radius: radius * 0.74, collar, end: model.mesh.length });
}

function makeAirframe(name, detail, colors, profile) {
  const model = {
    name, detail, colors: [...colors, '#2d3436', '#9eb6bf', '#d6d9cb', '#dd574d', '#5ecda4', '#deb732'],
    mesh: jetMesh.map(v => [...v]),
    faces: [],
    engines: profile.engines,
    nozzles: [],
    flapVertices: [],
    aileronLeft: [],
    aileronRight: [],
    rudderVertices: [],
    elevLeft: [],
    elevRight: [],
    canardLeft: [],
    canardRight: [],
    canardPivotZ: 0,
    wingDecals: [],
    prop: Boolean(profile.prop),
    propBlades: profile.propBlades ?? 3,
    propPoint: profile.propPoints?.[0] ?? (profile.twinBoom ? [0, 4.4, 37.6] : profile.prop ? [0, profile.droopNose ? 2.8 : 4.0, profile.body[0] + 2.8] : null),
    propPoints: profile.propPoints ?? (profile.twinBoom ? [[-profile.twinBoom, 4.4, 33.5], [profile.twinBoom, 4.4, 33.5]] : profile.prop ? [[0, profile.droopNose ? 2.8 : 4.0, profile.body[0] + 2.8]] : []),
    swingPivotX: profile.swingPivotX ?? 0,
    swingPivotZ: profile.swingPivotZ ?? 0,
    gear: profile.gear ?? { nose: [0, 0, 26], mainX: 13, mainZ: -10 },
  };
  const [nose, tail, radius] = profile.body;
  const wing = profile.wing;
  // Store wing anchors in legacy indices 1,2,4,5,6,7 for damage zones and debris.
  model.mesh[0] = [0, 3, nose];
  model.mesh[1] = [-wing.rootX, wing.rootY, wing.rootLeadZ];
  model.mesh[2] = [wing.rootX, wing.rootY, wing.rootLeadZ];
  model.mesh[4] = [-wing.tipX, wing.tipY, wing.tipLeadZ];
  model.mesh[5] = [wing.tipX, wing.tipY, wing.tipLeadZ];
  model.mesh[6] = [-wing.rootX, wing.rootY, wing.rootTrailZ];
  model.mesh[7] = [wing.rootX, wing.rootY, wing.rootTrailZ];

  // 1. Main fuselage loft (smoothly subdivided & 16-sided for rounded contours)
  const noseY = profile.droopNose ? 2.4 : 4;
  const midTall = profile.tallBody ?? (profile.flatBody ? 5.3 : profile.prop ? 6.4 : 6.9);
  const propNoseR = { mustang: 2.2, corsair: 4.9, yak3: 2.0, yak9: 2.6, p40: 2.5, zero: 4.2, barrelProp: 5.0, bf109: 2.2, dora: 4.2, d520: 1.9, spitfire: 1.9 }[profile.propShape];
  const noseR = propNoseR ?? (profile.prop ? 3.4 : profile.wideNose ? 6.2 : profile.harrierNose ? 1.5 : (profile.noseIntake || profile.openNoseIntake) ? (profile.barrel ? 6.2 : 4.5) : 0.35);
  const propBodyShapes = {
    mustang: [
      [0, 4.0, nose, 2.2, 2.4], [0, 4.5, nose - 8, 4.2, 4.7], [0, 4.9, 22, 5.6, 6.1],
      [0, 4.9, 6, 6.2, 6.2], [0, 4.4, -12, 4.9, 5.0], [0, 3.9, -27, 3.4, 4.0], [0, 3.6, tail, 1.9, 2.7],
    ],
    corsair: [
      [0, 4.2, nose, 4.9, 5.0], [0, 4.4, nose - 5, 6.8, 6.9], [0, 4.6, 22, 7.2, 7.2],
      [0, 4.7, 5, 7.1, 7.0], [0, 4.5, -12, 5.8, 5.9], [0, 4.1, -27, 4.0, 4.4], [0, 3.8, tail, 2.1, 2.8],
    ],
    yak3: [
      [0, 4.0, nose, 2.0, 2.1], [0, 4.3, nose - 7, 3.7, 4.0], [0, 4.5, 18, 5.0, 5.2],
      [0, 4.6, 4, 5.4, 5.4], [0, 4.3, -11, 4.5, 4.6], [0, 3.9, -24, 3.2, 3.4], [0, 3.6, tail, 1.8, 2.3],
    ],
    yak9: [
      [0, 4.0, nose, 2.6, 2.9], [0, 4.5, nose - 8, 4.6, 5.3], [0, 4.9, 22, 5.8, 6.5],
      [0, 4.9, 5, 6.2, 6.6], [0, 4.6, -12, 5.3, 5.8], [0, 4.2, -26, 3.9, 4.5], [0, 3.8, tail, 2.2, 2.9],
    ],
    p40: [
      [0, 4.2, nose, 2.5, 3.0], [0, 4.7, nose - 7, 4.1, 5.4], [0, 5.2, 22, 5.0, 7.0],
      [0, 5.2, 6, 5.4, 7.1], [0, 4.7, -12, 4.6, 6.0], [0, 4.2, -26, 3.4, 4.5], [0, 3.8, tail, 2.1, 3.0],
    ],
    zero: [
      [0, 4.0, nose, 4.2, 4.3], [0, 4.3, nose - 5, 5.8, 5.9], [0, 4.6, 20, 6.2, 6.3],
      [0, 4.6, 5, 6.1, 6.1], [0, 4.4, -12, 4.9, 5.0], [0, 4.0, -27, 3.3, 3.6], [0, 3.7, tail, 1.8, 2.4],
    ],
    barrelProp: [
      [0, 4.2, nose, 5.0, 5.1], [0, 4.6, nose - 5, 7.2, 7.3], [0, 4.8, 14, 7.8, 7.8],
      [0, 4.8, 0, 7.6, 7.6], [0, 4.5, -13, 6.3, 6.4], [0, 4.2, -24, 4.6, 4.8], [0, 3.9, tail, 2.6, 3.1],
    ],
    bf109: [
      [0, 4.0, nose, 2.2, 2.5], [0, 4.5, nose - 7, 3.7, 4.7], [0, 4.9, 20, 4.6, 6.1],
      [0, 4.9, 4, 5.0, 6.2], [0, 4.5, -12, 4.2, 5.2], [0, 4.1, -26, 3.0, 4.0], [0, 3.8, tail, 1.8, 2.7],
    ],
    dora: [
      [0, 4.2, nose, 4.2, 4.3], [0, 4.4, nose - 6, 5.2, 5.3], [0, 4.6, 22, 5.6, 5.7],
      [0, 4.8, 6, 6.1, 6.2], [0, 4.5, -12, 5.1, 5.3], [0, 4.1, -26, 3.6, 4.0], [0, 3.8, tail, 2.0, 2.7],
    ],
    d520: [
      [0, 4.0, nose, 1.9, 2.1], [0, 4.4, nose - 9, 3.7, 4.3], [0, 4.8, 22, 4.9, 5.5],
      [0, 4.8, 3, 5.6, 5.8], [0, 4.5, -13, 4.7, 5.0], [0, 4.0, -27, 3.4, 3.8], [0, 3.7, tail, 1.9, 2.5],
    ],
    spitfire: [
      [0, 4.0, nose, 1.9, 2.1], [0, 4.4, nose - 8, 3.6, 4.2], [0, 4.7, 22, 4.8, 5.4],
      [0, 4.7, 5, 5.3, 5.7], [0, 4.4, -12, 4.4, 4.8], [0, 4.0, -27, 3.1, 3.7], [0, 3.7, tail, 1.7, 2.5],
    ],
  };
  const rawBodySections = profile.propShape && propBodyShapes[profile.propShape] ? propBodyShapes[profile.propShape] : profile.harrierNose ? [
    // Real Harrier II / AV-8B+ fuselage: plump smooth rounded ogive radome nose -> deep chunky Pegasus mid-body -> tapered tailcone
    [0, 3.4, nose + 1.8, 0.85, 0.85],
    [0, 3.5, nose + 0.6, 2.35, 2.30],
    [0, 3.7, nose - 3.2, 4.15, 4.00],
    [0, 4.2, nose - 9.5, 5.65, 5.45],
    [0, 4.8, nose - 18, 7.1, 6.7],
    [0, 5.2, 16, 9.8, 8.6],
    [0, 5.2, -6, 9.4, 8.2],
    [0, 5.3, -26, 6.0, 5.8],
    [0, 5.4, tail + 5, 3.2, 3.2],
    [0, 5.4, tail, 1.4, 1.4],
  ] : profile.twinBoom ? [
    // P-38 Lightning short central cockpit nacelle / gun pod (ends cleanly behind wing)
    [0, 3.8, nose, 1.8, 1.6],
    [0, 4.2, nose - 6, 4.4, 3.8],
    [0, 4.6, 18, 5.8, 4.9],
    [0, 4.8, 5, 6.1, 5.1],
    [0, 4.4, -5, 4.6, 3.8],
    [0, 3.8, tail, 1.5, 1.2],
  ] : [
    [0, noseY, nose, noseR, noseR * (profile.prop ? 1.05 : 0.96)],
    [0, noseY + 0.5, nose * 0.78, Math.max(noseR * 1.12, profile.prop ? 5.4 : 3.4), Math.max(noseR * 1.08, profile.prop ? 5.6 : 3.0)],
    [0, 4.6, Math.min(26, nose * 0.52), Math.min(radius * 0.88, profile.barrel ? 10.2 : 7.8), profile.barrel ? 8.2 : 5.4],
    [0, 4.8, 6, radius * (profile.flatBody ? 1.18 : 1.0), profile.barrel ? 9.2 : midTall],
    [0, 4.6, -12, radius * (profile.flatBody ? 1.24 : 1.02), profile.barrel ? 8.4 : midTall * 0.94],
    [0, 4.1, -26, radius * (profile.flatBody ? 1.12 : 0.86), profile.barrel ? 6.8 : 5.2],
    [0, 3.6, tail, radius * (profile.prop ? 0.42 : 0.68), profile.prop ? 3.2 : 4.0],
  ];
  const bodySections = smoothSections(profile.sections ?? rawBodySections);
  model.bodySections = bodySections;
  model.profile = profile;
  addBody(model, bodySections, [1, 1, 0, 0, 2, 2, 2, 0], null, profile.prop ? null : 'fuselage', 16);
  model.bodyFaceCount = model.faces.length;

  // Six exhaust outlets per bank follow the taper of the inline engine cowling.
  if (profile.propShape && (!profile.radialCowling || profile.spiralSpinner)) {
    for (let i = 0; i < 6; i++) {
      const z = nose - (profile.spiralSpinner ? 11 : 6) - i * 1.55;
      const [, cy, , width, height] = sampleSection(bodySections, z);
      const y = cy + height * 0.22;
      for (const side of [-1, 1]) {
        addBody(model, [
          [side * width * 0.87, y, z, 0.38, 0.55],
          [side * (width + 0.72), y - 0.12, z - 1.3, 0.36, 0.46],
        ], [2, 4, 4, 2], null, 'nozzle', 6);
      }
    }
  }

  // WWII Radial Engine Cowling (sleek, tight-fitting rounded dark matte cowling ring)
  if (profile.radialCowling) {
    addBody(model, smoothSections([
      [0, noseY, nose + 0.5, noseR * 0.90, noseR * 0.90],
      [0, noseY, nose - 1.5, noseR * 1.05, noseR * 1.05],
      [0, noseY, nose - 7.5, noseR * 1.08, noseR * 1.08],
      [0, noseY, nose - 10.5, noseR * 1.00, noseR * 1.00],
    ]), [4, 4, 4, 4, 4, 4, 4, 4], null, null, 16);
  }

  // WWII Propeller Nose Spinner Cone (sleekly tailored to nose width; Fw 190 gets iconic black & white spiral swirl!)
  if (profile.prop && !profile.twinBoom) {
    const spR = Math.min(3.8, Math.max(2.0, noseR * 0.96));
    const spLen = profile.propShape === 'barrelProp' || profile.propShape === 'corsair' ? 4.2 : 6.2;
    if (profile.spiralSpinner) {
      const rings = 6, sides = 16;
      const start = model.mesh.length;
      for (let r = 0; r <= rings; r++) {
        const t = r / rings;
        const z = nose + spLen * (1 - t) - 2.2 * t;
        const rad = 0.22 + (spR - 0.22) * Math.pow(t, 0.72);
        for (let i = 0; i < sides; i++) {
          const ang = (i + 0.5) * Math.PI * 2 / sides;
          model.mesh.push([Math.cos(ang) * rad, noseY + Math.sin(ang) * rad, z]);
        }
      }
      for (let r = 0; r < rings; r++) {
        const base = start + r * sides;
        for (let i = 0; i < sides; i++) {
          const next = (i + 1) % sides;
          // Iconic Luftwaffe spiral swirl wrapping around the spinner cone
          const isWhite = ((i + r * 2) % 8) < 4;
          model.faces.push([[base + i, base + sides + i, base + sides + next, base + next], 0, null, 'sticker', true, isWhite ? '#f4f6f7' : '#181b20']);
        }
      }
      model.faces.push([Array.from({ length: sides }, (_, i) => start + i), 0, null, 'sticker', true, '#f4f6f7']);
    } else {
      addBody(model, smoothSections([
        [0, noseY, nose + spLen, 0.22, 0.22],
        [0, noseY, nose + spLen * 0.52, spR * 0.68, spR * 0.68],
        [0, noseY, nose - 2.2, spR, spR],
      ]), [7, 7, 1, 1, 2, 2, 2, 7], null, 'trim', 16);
    }
    if (profile.hubCannon) {
      addBody(model, [
        [0, noseY, nose + spLen + 5.2, 0.42, 0.42],
        [0, noseY, nose + spLen - 0.4, 0.55, 0.55],
      ], [4, 4, 4, 4, 4, 4, 4, 4], null, null, 8);
    }
  }

  // P-51D Mustang / MiG-29 dark matte anti-glare strip along top of nose ahead of canopy
  if (profile.antiGlare) {
    const cz = profile.canopyZ ?? 12;
    addBody(model, [
      [0, noseY + (profile.prop ? 2.8 : 2.2), nose - (profile.prop ? 2 : 10), 1.8, 0.65],
      [0, (profile.prop ? 7.6 : 6.6), cz + (profile.prop ? 14 : 10), 3.2, 0.9],
      [0, (profile.prop ? 8.2 : 7.6), cz + 2.5, 3.1, 0.85],
    ], [4, 4, 4, 4, 4, 4, 4, 4], null, null, 10);
  }
  // Pointed nose pitot probe & bright white radome tip (MiG-29 Fulcrum)
  if (profile.noseProbe) {
    addBody(model, [
      [0, noseY, nose + 7.5, 0.14, 0.14],
      [0, noseY, nose - 0.5, 0.45, 0.45],
    ], [6, 6, 6, 6, 6, 6, 6, 6], null, null, 6);
  }
  // Hawker Hunter F.6 signature details: twin ventral "Sabrina" 30mm ADEN shell-collector fairings
  // and dorsal pen-nib fairing above the Avon jetpipe (tailplane bullet fairing is placed inside tailStart..tailEnd).
  if (profile.hunterDetails) {
    for (const side of [-1, 1]) {
      addBody(model, smoothSections([
        [side * 2.15, -0.5, 31, 0.28, 0.25],
        [side * 2.25, -0.85, 25, 1.05, 0.95],
        [side * 2.25, -0.85, 15, 1.02, 0.92],
        [side * 2.1, -0.4, 9, 0.28, 0.25],
      ]), [2, 2, 2, 2, 2, 2, 2, 2], null, 'detail', 8);
    }
    // Pen-nib fairing overhanging the rear of the Rolls-Royce Avon tailpipe
    addBody(model, smoothSections([
      [0, 6.4, -37.5, 1.45, 0.85],
      [0, 6.5, -42.5, 1.1, 0.65],
      [0, 6.3, -46.2, 0.22, 0.18],
    ]), [0, 1, 2, 2, 2, 2, 1, 0], null, 'detail', 8);
  }
  // Dassault Rafale forward details: fixed starboard refueling probe & OSF nose sensor
  // (fin-tip SPECTRA pod & dorsal fin-root tube are placed inside tailStart..tailEnd).
  if (profile.rafaleDetails) {
    // Fixed starboard (right-side) refueling probe curving up & forward ahead of the windscreen
    addBody(model, [
      [2.3, 5.6, 36.5, 0.42, 0.42],
      [3.1, 8.2, 39.2, 0.34, 0.34],
      [3.6, 10.2, 42.8, 0.28, 0.28],
      [3.8, 10.5, 45.6, 0.18, 0.18],
    ], [2, 2, 2, 2, 2, 2, 2, 2], null, 'detail', 6);
    // OSF infrared/optical sensor fairing right ahead of the windscreen
    addBody(model, [
      [0, 5.9, 42.2, 0.35, 0.3],
      [0, 6.2, 40.4, 0.85, 0.65],
      [0, 6.1, 38.2, 0.75, 0.55],
    ], [2, 2, 2, 2, 2, 2, 2, 2], null, 'detail', 6);
  }
  // Messerschmitt Me 163B Komet: tiny white-tipped nose generator prop, plump teardrop fuselage,
  // compact forward landing skid, pale RLM 76 rear ventral keel with small tailwheel, dorsal mast & wing pitot.
  if (profile.me163Details) {
    // Tiny black nose generator spinner & white-tipped 2-blade mini RAT propeller
    addBody(model, [
      [0, 3.8, nose + 2.8, 0.22, 0.22],
      [0, 3.8, nose + 0.1, 1.05, 1.05],
    ], [4, 4, 4, 4, 4, 4, 4, 4], null, 'detail', 8);
    addBox(model, 0, 3.8, nose + 1.8, 0.26, 3.8, 0.30, 5, null, 'detail');
    // Compact curved forward ventral landing skid fairing (pale RLM 76 underside)
    addBody(model, smoothSections([
      [0, -1.8, 19.5, 1.1, 0.7],
      [0, -4.4, 14.5, 2.0, 1.7],
      [0, -4.5, 4.5, 1.9, 1.6],
      [0, -2.0, -3.5, 1.2, 0.8],
    ]), [2, 2, 2, 2, 2, 2, 2, 2], null, 'skin', 8);
    // Flat-sided pale RLM 76 rear ventral keel + small black tailwheel at the aft tip
    addBox(model, 0, -0.8, -18.0, 1.3, 2.8, 12.6, 2, null, 'skin');
    addBody(model, [
      [-0.55, -2.6, -24.2, 0.32, 1.35],
      [ 0.55, -2.6, -24.2, 0.32, 1.35],
    ], [4, 4, 4, 4, 4, 4, 4, 4], null, 'detail', 8);
    // Angled dorsal radio mast right behind the flush canopy
    addBody(model, [
      [0, 11.4, 4.2, 0.26, 0.38],
      [0, 16.2, 2.6, 0.13, 0.20],
    ], [4, 4, 4, 4, 4, 4, 4, 4], null, 'detail', 6);
    // Left-wing leading-edge pitot boom
    addBody(model, [
      [-18, 3.8, 7.2, 0.20, 0.20],
      [-18, 3.8, 19.5, 0.13, 0.13],
    ], [6, 6, 6, 6, 6, 6, 6, 6], null, 'detail', 6);
  }
  // A-10 Warthog: twin high-mounted rear TF34 turbofan pods + flush-mounted 30mm GAU-8 Avenger rotary cannon
  if (profile.a10Details) {
    // 30mm GAU-8 Avenger barrel housing embedded cleanly into the lower chin of the nose
    addBody(model, [
      [-0.55, 2.25, nose + 2.6, 0.62, 0.62],
      [-0.55, 2.35, nose - 1.5, 0.85, 0.85],
      [-0.55, 2.65, nose - 8.5, 1.35, 1.25],
    ], [4, 4, 4, 4, 4, 4, 4, 4], null, 'detail', 8);
    // Twin high-mounted rear TF34 turbofan pods & pylons straddling the rear fuselage
    for (const side of [-1, 1]) {
      const ex = side * 10.2, ey = 9.4;
      addBox(model, side * 7.2, 8.0, -14, 3.2, 0.85, 6.2, 1, null, 'skin');
      addBody(model, smoothSections([
        [ex, ey, -5.5, 3.4, 3.4],
        [ex, ey, -7.2, 3.8, 3.8],
        [ex, ey, -17.5, 3.5, 3.5],
        [ex, ey, -25.0, 2.5, 2.5],
      ]), [1, 1, 2, 2, 2, 2, 1, 1], null, 'skin', 12);
      // Dark fan intake face
      addBody(model, [
        [ex, ey, -5.3, 2.8, 2.8],
        [ex, ey, -7.0, 2.7, 2.7],
      ], [4, 4, 4, 4, 4, 4, 4, 4], null, 'detail', 10);
    }
  }
  // B-2 Spirit: sawtooth stealth flying-wing trailing edge + flush recessed dorsal twin intakes
  if (profile.b2Details) {
    for (const side of [-1, 1]) {
      // Flush dorsal stealth intake nacelles flanking the cockpit spine
      addBody(model, smoothSections([
        [side * 10.5, 7.2, 14, 2.6, 1.4],
        [side * 11.2, 7.6, 5, 4.2, 2.0],
        [side * 11.0, 6.8, -12, 3.8, 1.6],
        [side * 9.5, 5.2, -26, 2.2, 0.9],
      ]), [0, 1, 2, 2, 2, 2, 1, 0], null, 'skin', 8);
      // Dark sawtooth inlet slot
      addBox(model, side * 10.8, 7.0, 13.5, 2.1, 0.9, 1.2, 4, null, 'detail');
      // Sawtooth W-shaped center trailing edge extension (iconic B-2 beaver-tail)
      addSlab(model, [
        [side * 14, 3.8, -10],
        [side * 26, 3.6, -24],
        [side * 14, 3.6, -34],
        [0, 3.8, -28],
      ], [1.6, 0.9, 0.7, 1.8], 0, 2, 1, null, 'skin');
    }
  }
  // Tu-95 Bear: 4 massive wing-mounted NK-12 turboprop engine nacelles + nose radome probe
  if (profile.tu95Details) {
    addBody(model, [
      [0, 3.8, nose + 8.0, 0.18, 0.18],
      [0, 3.8, nose - 0.5, 0.55, 0.55],
    ], [6, 6, 6, 6, 6, 6, 6, 6], null, 'detail', 6);
    const nacelles = [[16.5, 4.6, 15.5, -6], [31.5, 4.0, 3.0, -16]];
    for (const side of [-1, 1]) {
      for (const [nx, ny, zF, zB] of nacelles) {
        addBody(model, smoothSections([
          [side * nx, ny, zF + 3.2, 0.5, 0.5],
          [side * nx, ny, zF, 2.2, 2.2],
          [side * nx, ny, (zF + zB) * 0.5, 2.5, 2.5],
          [side * nx, ny, zB, 1.6, 1.6],
        ]), [1, 1, 2, 2, 2, 2, 1, 1], side < 0 ? 'leftWing' : 'rightWing', 'skin', 10);
      }
    }
  }
  // English Electric Canberra: twin broad mid-wing Rolls-Royce Avon jet nacelles
  if (profile.canberraDetails) {
    for (const side of [-1, 1]) {
      const nx = side * 16.5, ny = 3.4;
      addBody(model, smoothSections([
        [nx, ny, 19.5, 2.2, 2.2],
        [nx, ny, 16.5, 3.1, 3.1],
        [nx, ny, 1.0, 3.2, 3.2],
        [nx, ny, -15.5, 2.1, 2.1],
      ]), [1, 1, 2, 2, 2, 2, 1, 1], side < 0 ? 'leftWing' : 'rightWing', 'skin', 10);
      addBody(model, [
        [nx, ny, 19.7, 1.85, 1.85],
        [nx, ny, 17.5, 1.75, 1.75],
      ], [4, 4, 4, 4, 4, 4, 4, 4], side < 0 ? 'leftWing' : 'rightWing', 'detail', 8);
    }
  }

  // P-38 Lightning Twin Engine Booms, Twin Spinners, Chin & Mid-Boom Radiators!
  if (profile.twinBoom) {
    const bx = profile.twinBoom;
    for (const side of [-1, 1]) {
      const ex = side * bx;
      // Forward Allison V-1710 spinner cone (trim-colored!)
      addBody(model, smoothSections([
        [ex, 4.4, 38.6, 0.25, 0.25],
        [ex, 4.4, 35.6, 2.7, 2.7],
        [ex, 4.4, 32.0, 3.8, 3.8],
      ]), [7, 7, 1, 1, 2, 2, 2, 7], null, 'trim', 12);
      // Long streamlined twin boom from engine cowling straight back to tail fin
      addBody(model, smoothSections([
        [ex, 4.4, 32.0, 4.0, 4.2],
        [ex, 4.0, 22.0, 4.8, 5.4],
        [ex, 4.3, 8.0, 4.4, 4.6],
        [ex, 4.5, -10.0, 3.5, 3.5],
        [ex, 4.6, -26.0, 2.9, 2.9],
        [ex, 4.6, -46.0, 1.8, 2.0],
      ]), [1, 1, 0, 0, 2, 2, 2, 0], null, null, 12);
      // Iconic deep under-chin radiator scoop on each engine nacelle
      addBody(model, [
        [ex, 1.4, 30.5, 2.4, 2.1],
        [ex, 0.4, 23.0, 3.4, 2.6],
        [ex, 1.2, 13.0, 2.6, 1.9],
        [ex, 2.4, 6.0, 1.4, 1.0],
      ], [2, 2, 0, 0, 4, 4, 2, 2], null, null, 10);
      // Iconic twin cheek radiator scoops midway along each tail boom
      for (const cheek of [-1, 1]) {
        addBody(model, [
          [ex + cheek * 3.8, 4.3, -11.5, 1.3, 1.8],
          [ex + cheek * 4.4, 4.3, -16.5, 1.7, 2.0],
          [ex + cheek * 3.6, 4.4, -23.5, 1.1, 1.4],
        ], [2, 2, 0, 0, 4, 4, 2, 2], null, null, 8);
      }
    }
  }

  // Unique WWII Prop Ventral Belly Radiators (P-51D big square scoop, Yak-9T deep belly cooler, D.520 slim belly scoop)
  if (profile.bellyScoop) {
    if (profile.bellyScoop === 'mustang' || profile.bellyScoop === true) {
      addBody(model, [
        [0, -1.9, 6, 3.6, 2.5], [0, -2.5, -5, 4.1, 2.9], [0, -1.5, -17, 3.2, 2.0], [0, 1.1, -24, 1.6, 0.9],
      ], [2, 2, 0, 0, 4, 4, 2, 2]);
      addBox(model, 0, -2.1, 6.2, 2.6, 1.5, 0.6, 4);
    } else if (profile.bellyScoop === 'yak9') {
      addBody(model, [
        [0, -1.4, 2, 3.2, 2.4], [0, -2.2, -9, 3.6, 2.7], [0, -1.4, -20, 2.8, 1.9], [0, 1.0, -26, 1.4, 0.8],
      ], [2, 2, 0, 0, 4, 4, 2, 2]);
      addBox(model, 0, -1.7, 2.3, 2.3, 1.4, 0.6, 4);
    } else if (profile.bellyScoop === 'd520') {
      addBody(model, [
        [0, -1.2, 11, 2.0, 2.4], [0, -1.8, 1, 2.2, 2.6], [0, -1.0, -9, 1.7, 1.8], [0, 1.2, -16, 1.0, 0.8],
      ], [2, 2, 0, 0, 4, 4, 2, 2]);
      addBox(model, 0, -1.4, 11.2, 1.4, 1.5, 0.5, 4);
    }
  }

  // Unique WWII Prop Chin Intakes & Shark-Jaw Radiators (P-40E gaping jaw, Spitfire sleek carb scoop, Zero cowl scoop, Bf 109 / Yak-9 oil cooler)
  if (profile.chinRadiator) {
    if (profile.chinRadiator === 'shark' || profile.chinRadiator === 'deep') {
      // Iconic P-40E Warhawk massive gaping forward chin radiator housing!
      const cz = nose - 1.0;
      addBody(model, [
        [0, noseY - 4.0, cz + 1.0, 4.4, 3.4],
        [0, noseY - 5.2, cz - 5.5, 4.8, 3.9],
        [0, noseY - 4.2, cz - 14.5, 3.9, 2.9],
        [0, noseY - 1.4, cz - 22.0, 2.2, 1.4],
      ], [2, 2, 0, 0, 4, 4, 2, 2], null, null, 12);
      addBox(model, 0, noseY - 4.2, cz + 1.1, 3.2, 2.1, 0.7, 4);
    } else if (profile.chinRadiator === 'spitfire') {
      // Long sleek Spitfire Mk IX teardrop under-nose Merlin carburetor intake
      addBody(model, [
        [0, -0.4, 26, 1.4, 1.3], [0, -1.2, 18, 2.0, 1.8], [0, -0.9, 7, 1.7, 1.5], [0, 0.8, -2, 0.9, 0.7],
      ], [2, 2, 0, 0, 4, 4, 2, 2], null, null, 10);
      addBox(model, 0, -0.5, 26.2, 0.95, 0.85, 0.5, 4);
    } else if (profile.chinRadiator === 'zero') {
      // Compact rounded A6M5 Zero under-cowl carburetor scoop
      addBody(model, [
        [0, -1.8, nose - 4, 1.7, 1.4], [0, -2.0, nose - 10, 1.9, 1.5], [0, -0.5, nose - 16, 1.1, 0.8],
      ], [4, 4, 4, 4, 4, 4, 4, 4], null, null, 10);
    } else {
      const cz = nose - 5.5;
      addBody(model, [
        [0, noseY - 3.0, cz + 1.5, 2.4, 1.6], [0, noseY - 3.4, cz - 5.5, 2.7, 1.9],
        [0, noseY - 2.5, cz - 14.0, 2.1, 1.3], [0, noseY - 1.0, cz - 20.0, 1.3, 0.8],
      ], [2, 2, 0, 0, 4, 4, 2, 2]);
      addBox(model, 0, noseY - 3.1, cz + 1.6, 1.7, 0.95, 0.5, 4);
    }
  }

  // Side Supercharger Snorkel (Bf 109 port / Fw 190D starboard), Beule gun bulges, Dorsal scoop (J 22), Wing-root & Underwing Radiators!
  if (profile.sideScoop) {
    const s = profile.sideScoop;
    const sx = radius * 0.78;
    addBody(model, [
      [s * sx, 4.6, nose - 14, 1.35, 1.45],
      [s * (sx + 0.35), 4.6, nose - 21, 1.55, 1.6],
      [s * (sx * 0.72), 4.6, nose - 29, 1.0, 1.1],
    ], [1, 1, 0, 0, 2, 2, 2, 0], null, null, 8);
    addBox(model, s * sx, 4.6, nose - 13.7, 0.85, 0.9, 0.45, 4);
  }
  if (profile.beuleBulges) {
    for (const s of [-1, 1]) {
      addBody(model, [
        [s * 2.9, 6.5, 24, 0.95, 0.85], [s * 3.2, 6.7, 19, 1.45, 1.2], [s * 2.8, 6.4, 14, 0.85, 0.75],
      ], [1, 1, 0, 0, 2, 2, 2, 0], null, null, 8);
    }
  }
  if (profile.dorsalScoop) {
    addBody(model, [
      [0, noseY + noseR * 0.92, nose - 5, 1.5, 1.15],
      [0, noseY + noseR * 0.94, nose - 12, 1.7, 1.25],
      [0, noseY + noseR * 0.70, nose - 19, 1.0, 0.75],
    ], [1, 1, 0, 0, 2, 2, 2, 0], null, null, 8);
    addBox(model, 0, noseY + noseR * 0.92, nose - 4.7, 1.0, 0.75, 0.45, 4);
  }
  if (profile.wingRootIntakes) {
    const rX = Math.min(wing.rootX, radius * 0.62);
    const outerX = wing.kink ? wing.kink[0] : wing.tipX;
    const outerY = wing.kink ? wing.kink[1] : wing.tipY;
    const outerLeadZ = wing.kink ? wing.kink[2] : wing.tipLeadZ;
    const absX = clamp(radius * 0.92 + 1.4, rX + 1.8, outerX - 1.5);
    // Build the cooler as a wedge that follows the slope of the wing (inverted gull
    // wings droop toward the bend, so a level box would float or sink into them).
    const t0 = wing.kink ? 1.7 : 1.75, t1 = wing.kink ? 0.9 : 0.36;
    const wingAt = ax => {
      const u = clamp((ax - rX) / Math.max(1, outerX - rX), 0, 1);
      return {
        y: wing.rootY + (outerY - wing.rootY) * u,
        lead: wing.rootLeadZ + (outerLeadZ - wing.rootLeadZ) * u,
        thick: t0 + (t1 - t0) * u,
      };
    };
    const hw = 2.0;
    for (const s of [-1, 1]) {
      const wKey = s < 0 ? 'leftWing' : 'rightWing';
      const ends = [absX - hw, absX + hw].map(ax => ({ ax, ...wingAt(ax) }));
      const [lo, hi] = s < 0 ? [ends[1], ends[0]] : [ends[0], ends[1]];
      const verts = [];
      for (const e of [lo, hi]) {
        const x = s * e.ax, top = e.y + e.thick * 0.55, bot = e.y - e.thick * 0.45;
        verts[e === lo ? 0 : 1] = [
          [x, bot - 0.05, e.lead - 2.6], [x, top - 0.1, e.lead - 2.6],
          [x, bot - 0.05, e.lead + 0.15], [x, top + 0.08, e.lead + 0.15],
        ];
      }
      const start = model.mesh.length;
      // 0-3: low-x end (back-bottom, back-top, front-bottom, front-top), 4-7: high-x end
      for (const v of [...verts[0], ...verts[1]]) model.mesh.push(v);
      const q = (a, b, c, d, tint) => model.faces.push([[a, b, c, d].map(i => start + i), tint, wKey, 'skin']);
      q(2, 6, 7, 3, 4);
      q(1, 3, 7, 5, 0);
      q(0, 4, 6, 2, 2);
      q(0, 1, 5, 4, 2);
      q(0, 2, 3, 1, 2);
      q(4, 5, 7, 6, 2);
    }
  }
  if (profile.wingRadiators) {
    const rX = Math.min(wing.rootX, radius * 0.62);
    const absX = 14.5;
    const u = clamp((absX - rX) / Math.max(1, wing.tipX - rX), 0, 1);
    const wy = wing.rootY + (wing.tipY - wing.rootY) * u;
    for (const s of [-1, 1]) {
      const wKey = s < 0 ? 'leftWing' : 'rightWing';
      addBox(model, s * absX, wy - 1.15, 2, 2.8, 1.3, 4.8, 2, wKey, 'skin');
      addBox(model, s * absX, wy - 1.15, 6.9, 2.2, 0.95, 0.45, 4, wKey, 'skin');
    }
  }

  // Open circular/oval nose intake (F-86 Sabre, MiG-15, J-5, Saab 29 Tunnan — no shock cone)
  // A rolled rim surrounds the dark throat. Only supersonic inlets get a cone.
  if (profile.openNoseIntake || profile.noseIntake) {
    const start = model.mesh.length;
    for (const [r, dz] of [[1, 0], [0.89, 0.96], [0.79, 0.86], [0.74, 0.08]]) {
      for (let i = 0; i < 16; i++) {
        const a = (i + 0.5) * Math.PI / 8;
        model.mesh.push([Math.cos(a) * noseR * r, noseY + Math.sin(a) * noseR * r * 0.96, nose + dz]);
      }
    }
    for (let ring = 0; ring < 3; ring++) {
      const base = start + 16 * ring;
      for (let i = 0; i < 16; i++) {
        const j = (i + 1) % 16;
        model.faces.push([[base + i, base + j, base + j + 16, base + i + 16], [0, 1, 4][ring]]);
      }
    }
    model.faces.push([Array.from({ length: 16 }, (_, i) => start + 48 + i), 4]);
  }
  if (profile.noseIntake) {
    const cr = profile.wideNose ? 2.3 : 1.85;
    addBody(model, [[0, noseY, nose + 4.4, 0.16, 0.16], [0, noseY, nose + 0.6, cr * 0.78, cr * 0.78], [0, noseY, nose - 1.4, cr, cr]], [1, 1, 0, 0, 2, 2, 2, 0], null, null, 16);
  }

  // Dorsal spine fairing (MiG-21, J-7, F-16, J-10, F-4, J-16)
  if (profile.spine) {
    const [zFront, zBack, topY, halfW] = profile.spine;
    addBody(model, [
      [0, topY - 1.2, zFront, halfW * 0.7, 1.2],
      [0, topY, (zFront + zBack) * 0.55, halfW, 2.3],
      [0, topY - 0.5, zBack + 6, halfW * 0.85, 1.9],
      [0, 6.2, zBack, halfW * 0.45, 0.9],
    ], [1, 1, 0, 0, 2, 2, 2, 0]);
  }

  if (profile.stinger && !profile.sections) {
    addBody(model, [[0, 3.8, tail + 12, 3.4, 2.5], [0, 3.6, tail, 2.4, 2],
      [0, 3.5, tail - 9, 1.15, 1.05]], [1, 1, 0, 0, 2, 2, 2, 0]);
  }

  // Detailed Cockpit Interior: recessed tub, glare shield, HUD glass, ejection seat(s) with yellow pull handle & pilot
  const cockpitStart = model.mesh.length;
  const tandem = profile.tandem ? 6.5 : 0;
  const canopyZ = profile.canopyZ ?? 24;
  const canopyYOff = profile.canopyY ?? (profile.tallBody ? (profile.tallBody - 6.4) - 0.5 : profile.prop ? -1.4 : profile.barrel ? 1.8 : 0);
  const cScaleZ = profile.canopyScale ?? (profile.prop ? 0.65 : profile.eagle ? 0.88 : 1.0);
  const canopyH = profile.flushCanopy ? 3.4 : profile.prop ? 3.6 : 4.7;
  // Dark cockpit tub & forward instrument glare shield
  addBox(model, 0, 8.2 + canopyYOff, canopyZ - 10 * cScaleZ - tandem * 0.45, 2.5, 1.2, 7.5 * cScaleZ + tandem * 0.5, 4);
  addBox(model, 0, 9.5 + canopyYOff, canopyZ - 2.0 * cScaleZ, 1.9, 0.8, 1.7, 4);
  // Green HUD combiner glass angled ahead of the pilot
  if (!profile.prop) {
    const hudS = model.mesh.length;
    model.mesh.push([-1.1, 10.5 + canopyYOff, canopyZ - 1.5], [1.1, 10.5 + canopyYOff, canopyZ - 1.5], [1.0, 12.0 + canopyYOff, canopyZ - 2.8], [-1.0, 12.0 + canopyYOff, canopyZ - 2.8]);
    model.faces.push([[hudS, hudS + 1, hudS + 2, hudS + 3], 8, null, 'cockpit']);
  }
  // Ejection seat(s): 1 for single-seat, 2 for tandem two-seaters (F-14, F-4, MiG-31, J-16)
  const seatPositions = profile.tandem ? [canopyZ - 8.5, canopyZ - 17.5] : [canopyZ - 9.5 * cScaleZ];
  for (const sz of seatPositions) {
    addBox(model, 0, 9.2 + canopyYOff, sz, 1.45, 0.65, 1.5, 4);
    addBox(model, 0, 10.9 + canopyYOff, sz - 1.3, 1.35, 1.7, 0.55, 4);
    addBox(model, 0, 12.4 + canopyYOff, sz - 1.4, 1.15, 0.6, 0.55, 2);
    if (!profile.prop) addBox(model, 0, 13.1 + canopyYOff, sz - 1.2, 0.5, 0.25, 0.3, 9);
    addBox(model, 0, 11.4 + canopyYOff, sz + 0.1, 0.9, 0.9, 0.9, 6);
    addBox(model, 0, 11.45 + canopyYOff, sz + 0.8, 0.7, 0.42, 0.32, 4);
  }
  const glassSections = smoothSections([
    [0, 8.2 + canopyYOff, canopyZ + 2.5 * cScaleZ, 1.0, 0.8],
    [0, 10.2 + canopyYOff, canopyZ - 2 * cScaleZ, 3.3, canopyH * 0.72],
    [0, 11.2 + canopyYOff, canopyZ - 7 * cScaleZ, 4.0, canopyH],
    [0, 11.3 + canopyYOff, canopyZ - 12 * cScaleZ - tandem * 0.4, 4.1, canopyH * 0.95],
    [0, 10.5 + canopyYOff, canopyZ - 18 * cScaleZ - tandem, 3.7, canopyH * 0.72],
    [0, 9.2 + canopyYOff, canopyZ - 23 * cScaleZ - tandem, 2.8, canopyH * 0.44],
    [0, 7.5 + canopyYOff, canopyZ - 27 * cScaleZ - tandem, 1.8, 0.9],
  ]);
  const glassStart = model.mesh.length;
  addBody(model, glassSections, [3, 5, 3, 3, 4, 4, 4, 3], null, null, 16);
  // Follow the actual glazing rings, including the sloping windshield.
  const bows = profile.tandem ? [3, 6] : profile.prop || profile.openNoseIntake || profile.eagle || profile.noseIntake ? [3] : [];
  for (const station of bows) {
    const start = model.mesh.length;
    for (let i = 0; i < 8; i++) {
      const index = glassStart + station * 16 + i;
      const p = model.mesh[index];
      for (const offset of [-16, 16]) {
        const q = model.mesh[index + offset];
        model.mesh.push(p.map((v, axis) => v + (q[axis] - v) * 0.10 + (axis === 1 ? 0.065 : 0)));
      }
      const k = start + i * 2;
      if (i) model.faces.push([[k - 2, k - 1, k + 1, k], 2, null, 'cockpit']);
    }
  }
  // Resize the cockpit as one assembly about the sill, including the pilot and HUD.
  const cockpitScale = profile.eagle ? [0.78, 0.77, 0.82] : profile.tandem ? [0.91, 0.91, 1]
    : profile.prop ? [0.91, 0.96, 1] : profile.flatBody ? [0.86, 0.87, 0.92] : [0.93, 0.93, 0.96];
  const anchor = [0, 8.6 + canopyYOff, canopyZ - 8 * cScaleZ];
  for (let i = cockpitStart; i < model.mesh.length; i++) {
    model.mesh[i] = model.mesh[i].map((v, k) => anchor[k] + (v - anchor[k]) * cockpitScale[k]);
  }
  if (profile.eagle) {
    addSlab(model, [[-2.9, 9.85, 15], [2.9, 9.85, 15], [3.6, 9.3, 0], [2.6, 9.05, -4],
      [-2.6, 9.05, -4], [-3.6, 9.3, 0]], [0.6, 0.6, 0.6, 0.55, 0.55, 0.6], 0, 2, 2);
  }
  if (profile.tomcat) {
    // Chin sensor pod below the radome.
    addBody(model, [[0, -0.6, 46, 1.18, 1.14], [0, -0.45, 42, 1.55, 1.45],
      [0, 0.25, 37, 1.1, 0.85]], [2, 0, 0, 2, 2, 2, 2, 2], null, 'skin', 12);
  }
  // Matte black anti-glare nose strip right ahead of the windshield (like real military fighters)
  if (!profile.prop && !profile.openNoseIntake && !profile.noAntiGlare) {
    const agFront = Math.min(nose - 7, canopyZ + 12);
    const agBack = canopyZ + 1.5;
    if (agFront > agBack + 2) {
      addBody(model, smoothSections([
        [0, 6.2 + canopyYOff * 0.4, agFront, 1.2, 0.5],
        [0, 7.4 + canopyYOff * 0.6, (agFront + agBack) * 0.5, 2.4, 0.65],
        [0, 8.2 + canopyYOff * 0.8, agBack, 2.9, 0.65],
      ]), [4, 4, 4, 4, 4, 4, 4, 4], null, 'cockpit', 12);
    }
  }

  // Harrier twin ventral ADEN belly pods tucked cleanly under the center fuselage
  if (profile.harrierNose) {
    // Twin ventral belly gun / targeting pods tucked cleanly under the center fuselage
    for (const side of [-1, 1]) {
      addBody(model, [
        [side * 3.1, -2.8, 18, 0.4, 0.4],
        [side * 3.1, -3.4, 12, 1.75, 1.55],
        [side * 3.1, -3.4, -10, 1.75, 1.55],
        [side * 3.1, -2.8, -16, 0.4, 0.4],
      ], [2, 2, 0, 0, 4, 4, 2, 2], null, 'store', 8);
    }
  }

  // Engine nacelles & nozzles (or short underwing pod engines for Me 262, or side VTOL Pegasus nozzles for Harrier!)
  if (profile.podEngines) {
    const { x: px, y: py, zFront, zBack, r } = profile.podEngines;
    for (const side of [-1, 1]) {
      const ex = side * px;
      addBody(model, [
        [ex, py, zFront, r * 0.72, r * 0.72],
        [ex, py, zFront - 4, r, r],
        [ex, py, (zFront + zBack) * 0.5, r * 1.02, r * 1.02],
        [ex, py, zBack + 3, r * 0.85, r * 0.85],
        [ex, py, zBack, r * 0.62, r * 0.62],
      ], [0, 0, 0, 2, 2, 4, 2, 0], side < 0 ? 'leftWing' : 'rightWing', 'skin', 16, true);
      addExhaust(model, ex, py, zBack, r * 0.62, 1.5, side < 0 ? 'leftWing' : 'rightWing', 16);
    }
  } else if (profile.vtolNozzles) {
    // Harrier: clean slender tailcone puffer tip (no rear jet pipe) + 4 side Pegasus vectoring nozzles!
    for (const side of [-1, 1]) {
      for (const [nz, r, isHot] of [[4, 2.3, false], [-8, 2.2, true]]) {
        addBody(model, [
          [side * 9.8, 2.6, nz + 3.4, r * 0.9, r * 0.9],
          [side * 11.4, 2.0, nz, r * 1.15, r * 1.08],
          [side * 11.0, 1.2, nz - 4.4, r * 0.82, r * 0.78],
        ], [2, 2, 4, 4, 4, 4, 2, 2], null, 'nozzle', 12, isHot);
        if (isHot) addExhaust(model, side * 11, 1.2, nz - 4.4, r * 0.8, 0.8, null, 12);
      }
    }
  } else if (profile.stackedEngines) {
    // Iconic English Electric Lightning over-and-under vertically stacked twin Rolls-Royce Avon engines!
    const zEnd = profile.nozzleZ ?? tail;
    for (const ey of profile.stackedEngines) {
      addBody(model, [
        [0, ey, 6, 4.9, 3.3],
        [0, ey, -16, 5.2, 3.5],
        [0, ey, zEnd + 5, 4.7, 3.3],
        [0, ey, zEnd + 1, 3.55, 3.02],
      ], [0, 0, 0, 2, 2, 4, 2, 0], null, null, 24, true);
      addExhaust(model, 0, ey, zEnd + 1, 3.04, 5.4);
    }
  } else {
    for (const x of model.engines) {
      const w = model.engines.length === 2 ? Math.min(Math.abs(x) * 0.96, profile.wideNacelle ? 7.2 : 6.1) : 5.7;
      const zEnd = profile.nozzleZ ?? tail;
      if (profile.eagle) {
        addEagleEngine(model, x, zEnd);
      } else if (profile.tomcat) {
        // Two distinct engine tunnels with a shallow center deck between them.
        const ey = 1.65, r = 4.65, collarZ = zEnd + 1;
        addBody(model, [
          [x, 2.2, 13, 5.4, 3.6],
          [x, 1.85, 1, 6.5, 4.25],
          [x, ey, -18, 6.6, 4.45],
          [x, ey, -33, 6.05, 4.85],
          [x, ey, collarZ + 3, 5.25, 4.85],
          [x, ey, collarZ, r, r],
        ], [0, 0, 0, 2, 2, 4, 2, 0], null, 'skin', 24, true);
        addExhaust(model, x, ey, collarZ, r, 5.3);
      } else if (profile.phantom) {
        // F-4 Phantom II: twin side-by-side J79 engines tucked low beneath the overhanging
        // rear tail boom, exiting just behind the wing trailing edge with zero tailcone overlap.
        const ey = 1.65, r = 4.2, zCollar = zEnd + 1;
        addBody(model, [
          [x, 1.5, 16, 4.4, 3.0],
          [x, ey, -10, 4.9, 3.25],
          [x, ey, zCollar + 4, 4.7, 3.1],
          [x, ey, zCollar, r, r],
        ], [0, 0, 0, 2, 2, 4, 2, 0], null, null, 24, true);
        addExhaust(model, x, ey, zCollar, r, 5.4);
      } else if (profile.plainExhaust) {
        // Early non-afterburning jet (e.g. F9F-5 Panther): small smooth circular tailpipe
        // tucked cleanly inside the tapered tailcone without giant ribbed afterburner petals.
        const ey = profile.plainExhaust.y ?? 3.3, r = profile.plainExhaust.r ?? 2.3;
        const sides = 20, collar = model.mesh.length;
        const rings = [[zEnd + 1.2, r * 1.12], [zEnd - 0.9, r * 0.98], [zEnd - 0.9, r * 0.84], [zEnd + 3.2, r * 0.72]];
        for (const [rz, rr] of rings) {
          for (let i = 0; i < sides; i++) {
            const a = (i + 0.5) * Math.PI * 2 / sides;
            model.mesh.push([x + Math.cos(a) * rr, ey + Math.sin(a) * rr, rz]);
          }
        }
        const tints = [2, 4, 4];
        for (let k = 0; k < 3; k++) {
          const b0 = collar + k * sides, b1 = b0 + sides;
          for (let i = 0; i < sides; i++) {
            const j = (i + 1) % sides;
            model.faces.push([[b0 + i, b0 + j, b1 + j, b1 + i], tints[k], null, 'nozzle']);
          }
        }
        model.faces.push([Array.from({ length: sides }, (_, i) => collar + 3 * sides + i), 4, null, 'nozzle']);
        model.nozzles.push({ point: [x, ey, zEnd - 0.9], radius: r * 0.84, collar, end: model.mesh.length });
      } else if (profile.stealthNozzles) {
        // Iconic F-22 Raptor square/rectangular 2D thrust-vectoring stealth nozzles with pointy wedge paddles & sawtooth sidewalls!
        addBody(model, [
          [x, 1.4, profile.intake, w * 0.82, 3.5],
          [x, 0.9, -14, w, 4.4],
          [x, 1.6, zEnd + 5, w * 0.96, 4.1],
          [x, 1.8, zEnd + 1, w * 0.86, 3.4],
        ], [0, 0, 0, 2, 2, 4, 2, 0]);
        const nw = 4.6, nh = 2.4, cy = 1.9;
        // Squared-off dark titanium outer rectangular shroud box
        addBox(model, x, cy, zEnd - 1.2, nw, nh, 2.4, 4, null, 'skin');
        // Pointy upper & lower 2D thrust-vectoring wedge paddles (tapered chevron tips!)
        addSlab(model, [
          [x - nw * 0.92, cy + nh * 0.72, zEnd - 0.6],
          [x + nw * 0.92, cy + nh * 0.72, zEnd - 0.6],
          [x + nw * 0.52, cy + nh * 0.34, zEnd - 7.8],
          [x - nw * 0.52, cy + nh * 0.34, zEnd - 7.8],
        ], [0.7, 0.7, 0.25, 0.25], 4, 4, 2, null, 'skin');
        addSlab(model, [
          [x - nw * 0.92, cy - nh * 0.72, zEnd - 0.6],
          [x + nw * 0.92, cy - nh * 0.72, zEnd - 0.6],
          [x + nw * 0.52, cy - nh * 0.34, zEnd - 7.8],
          [x - nw * 0.52, cy - nh * 0.34, zEnd - 7.8],
        ], [0.7, 0.7, 0.25, 0.25], 4, 4, 2, null, 'skin');
        // Sharp pointy triangular sidewall cheek fairings framing each square nozzle
        for (const sSide of [-1, 1]) {
          const sx = x + sSide * (nw * 0.96);
          addFin3D(model, [
            [sx, cy + nh * 0.85, zEnd - 0.2],
            [sx, cy + 0.15, zEnd - 8.6],
            [sx, cy - nh * 0.85, zEnd - 0.2],
          ], [0.75, 0.22, 0.75], 2, 0, null, 'skin');
        }
        // Keep the rectangular vectoring paddles, with separate heat-darkened plates.
        for (const sign of [-1, 1]) {
          const plate = (index, aft) => [x + (index / 4 - 1) * nw * (aft ? 0.52 : 0.92),
            cy + sign * (nh * (aft ? 0.34 : 0.72) + (aft ? 0.16 : 0.41)), zEnd - (aft ? 7.8 : 0.6)];
          for (let i = 0; i < 8; i++) {
            const k = model.mesh.length;
            model.mesh.push(plate(i, false), plate(i + 1, false), plate(i + 1, true), plate(i, true));
            model.faces.push([[k, k + 1, k + 2, k + 3], i % 2 ? 2 : 4, null, 'nozzle']);
          }
        }
        model.nozzles.push({ point: [x, cy, zEnd - 7.8], radius: 3.1 });
      } else {
        const ey = model.engines.length === 1 ? 3.6 : profile.intakeStyle === 'underslung' ? 1.2 : 2.6;
        const r = Math.min(w * 0.85, 4.85);
        addBody(model, [
          [x, 1.4, profile.intake, w * 0.82, 3.5],
          [x, ey, -14, w, 4.5],
          [x, ey, zEnd + 5, w * 0.96, r * 1.05],
          [x, ey, zEnd + 1, r, r],
        ], [0, 0, 0, 2, 2, 4, 2, 0], null, null, 24, true);
        addExhaust(model, x, ey, zEnd + 1, r, 5.2);
      }
    }
    if (profile.phantom) {
      // Iconic F-4 unpainted titanium heat-shield keel tucked beneath the overhanging tail boom.
      addBody(model, [
        [0, 4.5, -24, 1.05, 0.8],
        [0, 5.0, -32, 2.2, 0.65],
        [0, 5.6, -42, 1.6, 0.55],
        [0, 6.2, -50, 0.55, 0.35],
      ], [4, 4, 2, 2, 4, 4, 2, 2], null, 'nozzle', 8);
    }
  }

  // Realistic 3D Connected Air Intakes (closed 360-degree duct fairing merging smoothly into fuselage/nacelles)
  if (profile.intakeStyle === 'harrierEars') {
    // Iconic Harrier massive curved half-moon / D-shaped "elephant-ear" intakes hugging right beside the bubble canopy!
    for (const side of [-1, 1]) {
      const start = model.mesh.length;
      const zOpen = profile.intake;
      const innerX = side * 4.4;
      const baseY = 4.6;
      // 10-point smooth D-shaped half-moon cowl: flat inner fuselage side + huge bulging curved outer arch
      const ear = [
        [0.0, -5.6], [0.42, -5.4], [0.80, -3.8], [1.02, -1.2], [1.06, 1.5],
        [0.92, 4.0], [0.58, 5.5], [0.18, 5.8], [0.0, 4.6], [0.0, -1.0],
      ];
      const n = ear.length;
      const bulgeW = 10.6;
      // Ring 0: thick forward rounded intake lip
      for (const [u, dy] of ear) model.mesh.push([innerX + side * u * bulgeW, baseY + dy, zOpen]);
      // Ring 1: deep recessed dark inner intake throat
      for (const [u, dy] of ear) model.mesh.push([innerX + side * (0.12 + u * 0.72) * bulgeW, baseY + dy * 0.76, zOpen - 3.6]);
      // Ring 2: bulging rounded outer cheek cowling just behind the lip
      for (const [u, dy] of ear) model.mesh.push([innerX + side * u * (bulgeW * 1.08), baseY + dy * 1.04, zOpen - 8.5]);
      // Ring 3: smooth tapered duct fairing sweeping back into the Pegasus engine bay
      for (const [u, dy] of ear) model.mesh.push([innerX + side * u * (bulgeW * 0.62), baseY + dy * 0.78, zOpen - 26]);
      // Front thick rounded cowl lip
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        model.faces.push([[start + i, start + j, start + n + j, start + n + i], 1, null, 'trim']);
      }
      // Deep black inner intake opening
      const throat = ear.map((_, i) => start + n + i);
      model.faces.push([side > 0 ? throat : throat.slice().reverse(), 4, null, null, true]);
      // Closed outer rounded intake cheeks & fairing
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const tint = i < 2 ? 2 : i < 6 ? 0 : 1;
        model.faces.push([[start + i, start + 2 * n + i, start + 2 * n + j, start + j], tint]);
        model.faces.push([[start + 2 * n + i, start + 3 * n + i, start + 3 * n + j, start + 2 * n + j], tint]);
      }
    }
  } else if (profile.intakeStyle === 'viper') {
    // Flat upper edge and a rounded lower bowl, swept back at the bottom.
    const outline = [[-0.96, 0.58], [-1, 0.34]];
    for (let i = 0; i <= 16; i++) {
      const angle = Math.PI * i / 16;
      outline.push([-Math.cos(angle), 0.16 - 1.16 * Math.sin(angle)]);
    }
    outline.push([1, 0.34], [0.96, 0.58], [0.83, 0.68], [-0.83, 0.68]);
    const ring = (z, y, width, height, sweep = 0) => outline.map(([u, v]) =>
      model.mesh.push([width * u, y + height * v, z + sweep * v]) - 1);
    const join = (a, b, tint) => {
      for (let i = 0; i < a.length; i++) {
        const j = (i + 1) % a.length;
        model.faces.push([[a[i], a[j], b[j], b[i]], tint]);
      }
    };
    const rim = ring(profile.intake, -4.35, 6.1, 3.45, 0.85);
    const inner = ring(profile.intake + 0.08, -4.4, 5.72, 3.08, 0.85);
    const throat = ring(profile.intake - 4, -4.35, 5.25, 2.8);
    join(rim, inner, 1);
    join(inner, throat, 2);
    model.faces.push([throat, 4, null, null, true]);
    const shoulder = ring(17, -3.85, 6.35, 3.85);
    const belly = ring(8, -2.25, 6.15, 4.35);
    join(shoulder, rim, 0);
    join(belly, shoulder, 0);
    join(ring(-12, 2.1, 5, 3.25), belly, 0);
    // Leave a narrow gap above the lip before the duct meets the fuselage.
    addBox(model, 0, -1.2, 17, 0.22, 1.1, 4, 2, null, null);
  } else if (profile.intakeStyle === 'wingRootJet') {
    // Sleek low-profile triangular wing-root intakes blended flush into fuselage & wing (F9F-5 Panther).
    for (const side of [-1, 1]) {
      const start = model.mesh.length;
      const z = profile.intake;
      const lip = [[-1, -0.58], [0.55, -0.62], [1, -0.08], [0.42, 0.62], [-1, 0.66]].map(([s, h]) => [side * s, h]);
      const n = lip.length;
      const cx = side * 8.6, cy = 2.9, iw = 3.1, ih = 2.15;
      for (const [s, h] of lip) model.mesh.push([cx + s * iw, cy + h * ih, z - Math.max(0, side * s) * 2.2]);
      for (const [s, h] of lip) model.mesh.push([cx + s * iw * 0.72, cy + h * ih * 0.68, z - 1.6 - Math.max(0, side * s) * 2.0]);
      for (const [s, h] of lip) model.mesh.push([cx * 0.94 + s * iw * 0.92, cy + 0.1 + h * ih * 0.88, z - 9]);
      for (const [s, h] of lip) model.mesh.push([cx * 0.72 + s * iw * 0.55, cy + 0.3 + h * ih * 0.6, z - 20]);
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        model.faces.push([[start + i, start + j, start + n + j, start + n + i], 1, null, 'trim']);
        const tint = i < 2 ? 2 : i < 3 ? 0 : 1;
        model.faces.push([[start + i, start + 2 * n + i, start + 2 * n + j, start + j], tint]);
        model.faces.push([[start + 2 * n + i, start + 3 * n + i, start + 3 * n + j, start + 2 * n + j], tint]);
      }
      model.faces.push([lip.map((_, i) => start + n + i), 4, null, null, true]);
    }
  } else if (profile.intakeStyle && profile.intakeStyle !== 'nose') {
    const isChin = profile.intakeStyle === 'chin' || profile.intakeStyle === 'chinRect';
    const paired = !isChin && model.engines.length === 1;
    const offset = profile.intakeX ?? (paired ? radius * 0.96 : 0);
    const positions = isChin ? [0] : offset ? [-offset, offset] : model.engines.map(x => x * (profile.intakeSpread ?? 1));
    const iScale = profile.intakeScale ?? (paired ? 0.62 : profile.flatBody ? 0.84 : 1);
    for (const x of positions) {
      const start = model.mesh.length;
      const openingY = isChin ? -2.2 : profile.intakeStyle === 'underslung' ? -0.4 : 2.5;
      const iw = (isChin ? (profile.intakeStyle === 'chinRect' ? 6.2 : 6.5) : profile.intakeStyle === 'sideBox' ? 6.2 : 5.5) * iScale;
      const ih = (isChin ? 3.4 : profile.intakeStyle === 'sideBox' ? 4.8 : 3.9) * iScale;
      const z = profile.intake + 4;
      const lip = profile.shockIntakes
        ? [[-0.65, -1], [0.22, -0.94], [0.83, -0.6], [1, 0], [0.83, 0.6], [0.22, 0.94], [-0.65, 1]].map(([s, h]) => [Math.sign(x) * s, h])
        : profile.intakeStyle === 'raptor'
        ? [[-1, -0.76], [0.46, -0.76], [1, 0.68], [-0.82, 0.94]].map(([s, h]) => [Math.sign(x) * s, h])
        : profile.intakeStyle === 'chin'
        ? [[-1, -0.45], [-0.6, -0.78], [0.6, -0.78], [1, -0.45], [0.95, 0.55], [-0.95, 0.55]]
        : [[-1, -0.68], [1, -0.68], [1, 0.68], [0.82, 0.82], [-0.82, 0.82], [-1, 0.68]];
      const n = lip.length;
      // Ring 0: outer front intake lip
      const rake = (s, h) => profile.tomcat ? h * 3.4 - Math.sign(x) * s * 0.7
        : profile.intakeStyle === 'raptor' ? h * 1.7 - Math.sign(x) * s * 1.5 : 0;
      for (const [s, h] of lip) model.mesh.push([x + s * iw, openingY + h * ih, z + rake(s, h)]);
      // Ring 1: recessed dark inner intake throat
      const [insetX, insetY, recess] = profile.raptor || profile.tomcat ? [0.9, 0.9, 1.6] : [0.74, 0.72, 2.2];
      for (const [s, h] of lip) model.mesh.push([x + s * iw * insetX, openingY + h * ih * insetY, z - recess + rake(s, h)]);
      // Ring 2: mid-duct full 3D body fairing
      for (const [s, h] of lip) model.mesh.push([x + s * iw * 1.02, openingY + 0.6 + h * ih * 0.95, z - 11]);
      // Ring 3: aft duct seamlessly merging into fuselage / engine nacelle
      const mergeX = isChin ? 0 : x * 0.82;
      const mergeY = isChin ? 1.6 : 1.4;
      for (const [s, h] of lip) model.mesh.push([mergeX + s * iw * 0.85, mergeY + h * ih * 0.8, z - 24]);
      // Front lip bevel + dark recessed throat cap
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        model.faces.push([[start + i, start + j, start + n + j, start + n + i], 1, null, 'trim']);
      }
      model.faces.push([lip.map((_, i) => start + n + i), 4, null, null, profile.intakeStyle !== 'raptor']);
      if (profile.shockIntakes) {
        const cx = x - Math.sign(x) * iw * 0.48;
        addBody(model, [[cx, openingY, z + 3, 0.08, 0.08], [cx, openingY, z - recess, iw * 0.48, ih * 0.54]],
          [1, 0, 2, 2], null, 'trim', 12);
      }
      if (isChin && model.engines.length === 2) {
        addBox(model, 0, openingY, z - recess / 2, 0.2, ih * 0.74, recess / 2, 2, null, 'trim');
      }
      // Closed 360-degree outer duct walls connecting lip -> mid -> fuselage
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const tint = i < 2 ? 2 : i < 4 ? 0 : 1;
        model.faces.push([[start + i, start + 2 * n + i, start + 2 * n + j, start + j], tint]);
        model.faces.push([[start + 2 * n + i, start + 3 * n + i, start + 3 * n + j, start + 2 * n + j], tint]);
      }
    }
  }

  // Main 3D Airfoil Wings (root embedded cleanly inside fuselage so zero floating gaps!)
  for (const side of [-1, 1]) {
    const wingName = side < 0 ? 'leftWing' : 'rightWing';
    const topTint = side < 0 && !profile.raptor && !profile.eagle ? 1 : 0;
    const embeddedRootX = profile.raptor || profile.tomcat || profile.eagle ? wing.rootX : Math.min(wing.rootX, radius * 0.62);
    const rx = side * embeddedRootX, tx = side * wing.tipX;
    const ry = wing.rootY, ty = wing.tipY;
    const rlz = wing.rootLeadZ, rtz = wing.rootTrailZ;
    const tlz = wing.tipLeadZ, ttz = wing.tipTrailZ;

    // Blended LERX / wing-root strake that merges smoothly into the main wing leading edge (never sticking out like a canard)
    if (profile.tomcat) {
      const gloveStart = model.faces.length;
      // Authentic F-14 Tomcat boxy intake shoulder: straight horizontal leading edge beside the rear cockpit,
      // curving smoothly back into the variable-sweep outer wing (no forward triangular LERX spike!).
      const glove = [
        [18.5, 3.0, 14.2, 6.82, 5.92],
        [15.0, 3.1, 17.4, 6.85, 5.96],
        [10.0, 3.4, 22.2, 6.80, 6.05],
        [ 2.0, 4.0, 23.0, 6.60, 6.00],
        [-10,  4.7, 21.0, 6.15, 5.50],
        [-22,  5.4, 15.1, 5.70, 5.25],
        [-24,  5.6, 12.2, 5.45, 5.10],
      ];
      const root = model.mesh.length;
      const panel = (indices, tint) => model.faces.push([indices.map(i => root + i), tint, null, 'skin']);
      for (let i = 0; i < glove.length; i++) {
        const [z, innerX, outerX, innerY, outerY] = glove[i];
        model.mesh.push([side * innerX, innerY, z], [side * outerX, outerY, z],
          [side * outerX, outerY - .8, z], [side * innerX, innerY - 2.1, z]);
        if (!i) continue;
        const a = 4 * (i - 1), b = a + 4;
        panel([a, a + 1, b + 1, b], 0);
        panel([a + 1, a + 2, b + 2, b + 1], 1);
        panel([a + 2, a + 3, b + 3, b + 2], 2);
        panel([a + 3, a, b, b + 3], 2);
      }
      const last = 4 * (glove.length - 1);
      panel([0, 3, 2, 1], 1);
      panel([last, last + 1, last + 2, last + 3], 2);
      // The flexible wing seal sits below the glove and stays attached to the fixed center deck.
      addSlab(model, [
        [side * 10.9, 4.0, 3], [side * 20.7, 4.0, -5],
        [side * 20.0, 3.9, -19.5], [side * 12, 4.1, -24],
      ], [1.1, .82, .65, .9], 2, 2, 2);
      (model.tomcatFixedPanels ??= []).push(...model.faces.slice(gloveStart));
    } else if (profile.lerx) {
      const [lzFront, lxMid, lzMid] = profile.lerx;
      const blendT = clamp((lxMid - embeddedRootX) / Math.max(1, wing.tipX - embeddedRootX), 0.14, 0.36);
      const joinX = side * (embeddedRootX + (wing.tipX - embeddedRootX) * blendT);
      const joinZ = rlz + (tlz - rlz) * blendT;
      const joinY = ry + (ty - ry) * blendT;
      const innerX = side * (embeddedRootX * 0.72);
      addSlab(model, [
        [innerX, ry + 0.35, lzFront],
        [side * Math.min(lxMid, Math.abs(joinX) * 0.92), ry + 0.25, Math.max(lzMid, joinZ + 3)],
        [joinX, joinY, joinZ - 1.5],
        [innerX, ry + 0.15, Math.min(rlz - 4, joinZ - 3)],
      ], [0.65, 0.95, 1.45, 1.65], topTint, 2, 2, wingName, 'skin');
    }

    // Main wing panel with sharp supersonic airfoil leading/trailing edges (or true Spitfire curved elliptical wing!)
    if (profile.ellipticalWing) {
      const steps = [0, 0.22, 0.44, 0.66, 0.84, 0.95, 1.0];
      const midZ = (rlz + rtz) * 0.5 + 1.5;
      const halfChord = (rlz - rtz) * 0.52;
      const station = t => {
        const x = rx + (tx - rx) * t;
        const y = ry + (ty - ry) * t;
        const ell = Math.sqrt(Math.max(0.03, 1 - t * t * 0.96));
        const leadZ = midZ + halfChord * 0.84 * ell - t * 2.2;
        const trailZ = midZ - halfChord * 1.12 * ell + t * 2.4;
        const thick = 1.65 * (1 - t * 0.78);
        return [x, y, leadZ, trailZ, thick];
      };
      let decalRef = null;
      for (let i = 0; i < steps.length - 1; i++) {
        const a = station(steps[i]), b = station(steps[i + 1]);
        const seg = addSlab(model, [
          [a[0], a[1], a[2]], [b[0], b[1], b[2]], [b[0], b[1], b[3]], [a[0], a[1], a[3]],
        ], [a[4], b[4], b[4] * 0.72, a[4] * 0.72], topTint, 2, 4, wingName, 'skin');
        if (i === 1) decalRef = seg;
      }
      if (decalRef) model.wingDecals.push({ wing: wingName, rootLead: decalRef.topStart, tip: decalRef.topStart + 1, rootTrail: decalRef.topStart + 3 });
    } else if (wing.kink) {
      const [kx, ky, klz, ktz] = wing.kink;
      const sx = side * kx;
      const inner = addSlab(model, [
        [rx, ry, rlz], [sx, ky, klz], [sx, ky, ktz], [rx, ry, rtz],
      ], [1.7, 0.9, 0.6, 1.1], topTint, 2, 4, wingName, 'skin');
      addSlab(model, [
        [sx, ky, klz], [tx, ty, tlz], [tx, ty, ttz], [sx, ky, ktz],
      ], [0.9, 0.32, 0.26, 0.6], topTint, 2, 4, wingName, 'skin');
      model.wingDecals.push({ wing: wingName, rootLead: inner.topStart, tip: inner.topStart + 1, rootTrail: inner.topStart + 3 });
    } else {
      const panel = addSlab(model, [
        [rx, ry, rlz], [tx, ty, tlz], [tx, ty, ttz], [rx, ry, rtz],
      ], [1.75, 0.36, 0.28, 1.05], topTint, 2, 4, wingName, 'skin');
      model.wingDecals.push({ wing: wingName, rootLead: panel.topStart, tip: panel.topStart + 1, rootTrail: panel.topStart + 3 });
    }

    // Interpolate along the exact wing trailing edge (respecting elliptical Spitfire & kinked F-4/F4U wings!)
    const lerp = (a, b, t) => a + (b - a) * t;
    const trailAt = t => {
      if (profile.ellipticalWing) {
        const midZ = (rlz + rtz) * 0.5 + 1.5;
        const halfChord = (rlz - rtz) * 0.52;
        const ell = Math.sqrt(Math.max(0.03, 1 - t * t * 0.96));
        return [lerp(rx, tx, t), lerp(ry, ty, t), midZ - halfChord * 1.12 * ell + t * 2.4];
      }
      if (wing.kink) {
        const [kx, ky, , ktz] = wing.kink;
        const sx = side * kx;
        const kinkT = Math.abs(sx - rx) / Math.max(1, Math.abs(tx - rx));
        if (t <= kinkT) {
          const u = t / Math.max(0.01, kinkT);
          return [lerp(rx, sx, u), lerp(ry, ky, u), lerp(rtz, ktz, u)];
        }
        const u = (t - kinkT) / Math.max(0.01, 1 - kinkT);
        return [lerp(sx, tx, u), lerp(ky, ty, u), lerp(ktz, ttz, u)];
      }
      return [lerp(rx, tx, t), lerp(ry, ty, t), lerp(rtz, ttz, t)];
    };
    // Hinged surfaces are cut at the wing kink so gull/cranked wings never leave a gap
    // between the trailing edge and the flap or aileron.
    const kinkT = wing.kink && !profile.ellipticalWing
      ? Math.abs(side * wing.kink[0] - rx) / Math.max(1, Math.abs(tx - rx)) : null;
    const addHinged = (t0, t1, front, back, thicks, tints, list, detail) => {
      const knots = [t0];
      if (kinkT !== null && kinkT > t0 + 0.02 && kinkT < t1 - 0.02) knots.push(kinkT);
      knots.push(t1);
      for (let i = 0; i < knots.length - 1; i++) {
        const ta = knots[i], tb = knots[i + 1];
        const sa = (ta - t0) / (t1 - t0), sb = (tb - t0) / (t1 - t0);
        const [ax, ay, az] = trailAt(ta), [bx, by, bz] = trailAt(tb);
        const L = (p, q, s) => p + (q - p) * s;
        const slab = addSlab(model, [
          [ax, ay, az + L(front[0], front[1], sa)], [bx, by, bz + L(front[0], front[1], sb)],
          [bx, by, bz - L(back[0], back[1], sb)], [ax, ay, az - L(back[0], back[1], sa)],
        ], [L(thicks[0], thicks[1], sa), L(thicks[0], thicks[1], sb), L(thicks[3], thicks[2], sb), L(thicks[3], thicks[2], sa)],
        tints[0], tints[1], tints[2], wingName, detail);
        for (const offsetIdx of [2, 3]) list.push(slab.topStart + offsetIdx, slab.botStart + offsetIdx);
      }
    };
    if (profile.tomcat) {
      addHinged(0.24, 0.64, [0.85, 0.6], [3.2, 2.6], [0.58, 0.40, 0.21, 0.28], [0, 2, 2], model.flapVertices, null);
      addHinged(0.67, 0.94, [0.6, 0.3], [2.5, 1.55], [0.4, 0.23, 0.14, 0.19], [0, 2, 2], model.flapVertices, null);
    } else {
      addHinged(0.14, 0.54, [0.6, 0.5], [4.8, 4.4], [0.65, 0.45, 0.24, 0.34], [2, 2, 4], model.flapVertices, null);
    }

    // Separated animated 3D outboard aileron (follows exact wing kink/dihedral!)
    const aileronList = side < 0 ? model.aileronLeft : model.aileronRight;
    if (!profile.tomcat) addHinged(0.58, 0.88, [0.4, 0.3], [3.6, 3.2], [0.45, 0.28, 0.18, 0.25], [topTint, 2, 4], aileronList, 'skin');

    // Optional wingtip missile rail (F-16, Su-27, J-15, J-16) or wingtip fuel tank (F9F-5, F-104)
    if (profile.tipRails) {
      addBody(model, [
        [tx + side * 0.28, ty, tlz + 4.5, 0.45, 0.45],
        [tx + side * 0.28, ty, ttz - 4.5, 0.45, 0.45],
      ], [2, 2, 4, 4, 2, 2, 0, 0], wingName, 'store');
    }
    if (profile.tipTanks) {
      addBody(model, [
        [tx, ty, tlz + 8, 0.35, 0.35],
        [tx, ty, tlz + 3, 2.2, 2.2],
        [tx, ty, (tlz + ttz) * 0.5, 2.4, 2.4],
        [tx, ty, ttz - 4, 2.0, 2.0],
        [tx, ty, ttz - 9, 0.3, 0.3],
      ], [1, 1, 0, 0, 2, 2, 2, 0], wingName, 'store');
    }
    if (profile.outriggerPods) {
      const ox = side * (wing.tipX * 0.86);
      const oy = wing.tipY + (wing.rootY - wing.tipY) * 0.14 - 0.9;
      addBody(model, [
        [ox, oy, tlz + 1.5, 0.35, 0.35],
        [ox, oy, tlz - 2.5, 1.15, 1.15],
        [ox, oy, ttz - 2.0, 1.0, 1.0],
        [ox, oy, ttz - 6.5, 0.3, 0.3],
      ], [1, 1, 0, 0, 2, 2, 2, 0], wingName, 'store', 8);
    }
  }

  // Forward Canards (embedded cleanly inside fuselage & animated with pitch/roll!)
  if (profile.canards) {
    const [cxRoot, cxTip, cy, czLead, czTip, czTrail] = profile.canards;
    const cRoot = Math.min(cxRoot, radius * 0.65);
    model.canardPivotZ = (czLead + czTrail) * 0.5;
    for (const side of [-1, 1]) {
      const cSlab = addSlab(model, [
        [side * cRoot, cy, czLead], [side * cxTip, cy + 0.5, czTip], [side * cxTip, cy + 0.5, czTip - 6], [side * cRoot, cy, czTrail],
      ], [1.1, 0.55, 0.45, 0.85], side < 0 ? 1 : 0, 2, 2, null, 'trim');
      const list = side < 0 ? model.canardLeft : model.canardRight;
      for (let idx = 0; idx < 4; idx++) list.push(cSlab.topStart + idx, cSlab.botStart + idx);
    }
  }

  // Keep high tailplanes, fin caps and rudders together when fitting the tail.
  model.tailStart = model.mesh.length;
  // Horizontal Tailplanes / Stabilators (embedded directly into tailcone & animated with pitch/roll!)
  if (profile.hTail) {
    const stabilatorStart = model.faces.length;
    const [hxRoot, hxTip, hyRoot, hyTip, hzLead, hzTipLead, hzTipTrail, hzRootTrail] = profile.hTail;
    const embeddedHRoot = profile.tomcat || profile.eagle ? hxRoot : hyRoot > 7.5 ? 0 : Math.min(hxRoot, radius * 0.5);
    for (const side of [-1, 1]) {
      const hSlab = addSlab(model, [
        [side * embeddedHRoot, hyRoot, hzLead], [side * hxTip, hyTip, hzTipLead], [side * hxTip, hyTip, hzTipTrail], [side * embeddedHRoot, hyRoot, hzRootTrail],
      ], [1.2, 0.52, 0.42, 0.85], side < 0 ? 1 : 0, 2, 2, null, 'trim');
      const list = side < 0 ? model.elevLeft : model.elevRight;
      for (const offsetIdx of [2, 3]) list.push(hSlab.topStart + offsetIdx, hSlab.botStart + offsetIdx);
    }
    if (profile.tomcat) model.tomcatFixedPanels.push(...model.faces.slice(stabilatorStart));
  }

  // Vertical Stabilizer(s) (base embedded cleanly inside fuselage or twin booms; rounded oval fins for Spitfire & P-38!)
  const vTail = profile.vTail;
  if (vTail) {
  const vBaseY = (vTail.twin && (profile.twinBoom || profile.a10Details)) || profile.phantom ? vTail.baseY : Math.min(vTail.baseY, 4.4);
  const vPositions = vTail.twin ? [-vTail.x, vTail.x] : [0];
  for (const vx of vPositions) {
    const cant = vTail.twin ? Math.sign(vx) * (vTail.cant ?? 0) : 0;
    if (vTail.twin && !profile.twinBoom && !profile.eagle && !profile.tomcat && !profile.a10Details) {
      const engineX = Math.sign(vx) * Math.abs(model.engines[0]);
      const midX = (vx + engineX) / 2;
      const width = Math.abs(vx - engineX) / 2 + 1.7;
      addBody(model, [
        [engineX, 3, vTail.leadZ + 7, 0.7, 0.6],
        [midX, 3.5, vTail.leadZ, width, 2.5],
        [midX, 3.5, vTail.trailZ + 5, width, 2.1],
        [vx, vBaseY, vTail.trailZ + 1, 0.55, 0.48],
      ], [0, 1, 2, 0], null, 'skin', 10);
    }
    const finStart = model.faces.length;
    if (profile.roundedFin) {
      const midY = vBaseY + (vTail.topY - vBaseY) * 0.62;
      const topY = vTail.topY;
      addFin3D(model, [
        [vx, vBaseY, vTail.leadZ],
        [vx + cant * 0.55, midY, vTail.leadZ * 0.45 + vTail.tipLeadZ * 0.55],
        [vx + cant * 0.92, topY - 1.4, vTail.tipLeadZ + 0.5],
        [vx + cant, topY, (vTail.tipLeadZ + vTail.tipTrailZ) * 0.5],
        [vx + cant * 0.92, topY - 1.6, vTail.tipTrailZ + 0.8],
        [vx + cant * 0.45, midY - 1.2, vTail.trailZ + 1.2],
        [vx, vBaseY, vTail.trailZ + 1.6],
      ], [1.2, 0.78, 0.42, 0.32, 0.36, 0.65, 0.9], 1, 0, null, 'trim');
    } else {
      addFin3D(model, [
        [vx, vBaseY, vTail.leadZ],
        [vx + cant, vTail.topY, vTail.tipLeadZ],
        [vx + cant, vTail.topY, vTail.tipTrailZ + 2.5],
        [vx, vBaseY, vTail.trailZ + 3.2],
      ], [1.3, 0.45, 0.34, 0.9], 1, 0, null, 'trim');
    }
    model.faces[finStart].finSide = -1;
    model.faces[finStart + 1].finSide = 1;
    if (profile.eagle) {
      const r = profile.usEagle && vx < 0 ? 0.88 : 0.46;
      addBody(model, [[vx, vTail.topY, vTail.tipLeadZ + 1.4, 0.18, 0.18],
        [vx, vTail.topY, vTail.tipLeadZ, r, r], [vx, vTail.topY, vTail.tipLeadZ - 6, r, r],
        [vx, vTail.topY, vTail.tipLeadZ - 7, 0.23, 0.23]], [0, 0, 0, 2, 2, 2, 0, 0], null, 'skin', 10);
    }
    // Separated animated rudder panel aft of the vertical fin hinge line
    const rudFin = addFin3D(model, [
      [vx + cant * 0.15, vBaseY + 2.0, vTail.trailZ + 2.6],
      [vx + cant * 0.88, vTail.topY - 2.4, vTail.tipTrailZ + 2.1],
      [vx + cant * 0.88, vTail.topY - 2.4, vTail.tipTrailZ - 0.8],
      [vx + cant * 0.15, vBaseY + 2.0, vTail.trailZ - 1.1],
    ], [0.62, 0.32, 0.18, 0.38], 2, 2, null, 'trim');
    for (const offsetIdx of [2, 3]) model.rudderVertices.push(rudFin.leftStart + offsetIdx, rudFin.rightStart + offsetIdx);
  }
  }

  if (profile.hunterDetails) {
    // Cruciform tailplane-fin intersection bullet fairing (kept inside tailStart..tailEnd so it scales with the fin)
    addBody(model, smoothSections([
      [0, 11.4, -27.5, 0.25, 0.25],
      [0, 11.4, -31.5, 1.25, 1.15],
      [0, 11.4, -39.5, 1.1, 1.0],
      [0, 11.4, -44.2, 0.3, 0.28],
    ]), [0, 1, 2, 2, 2, 2, 1, 0], null, 'detail', 8);
  }
  if (profile.rafaleDetails) {
    // Fin-tip SPECTRA ECM/RWR pod & dorsal fin-root cooling/avionics tube (kept inside tailStart..tailEnd)
    addBody(model, smoothSections([
      [0, 31.4, -31.8, 0.32, 0.35],
      [0, 31.5, -34.2, 0.95, 0.92],
      [0, 31.5, -41.5, 0.92, 0.88],
      [0, 31.4, -44.2, 0.30, 0.32],
    ]), [2, 2, 2, 2, 2, 2, 2, 2], null, 'detail', 8);
    addBody(model, smoothSections([
      [0, 7.6, -13.5, 0.55, 0.55],
      [0, 7.6, -19.0, 1.35, 1.15],
      [0, 7.4, -39.5, 1.35, 1.15],
      [0, 7.3, -44.8, 0.85, 0.75],
    ]), [0, 1, 2, 2, 2, 2, 1, 0], null, 'detail', 8);
  }
  model.tailEnd = model.mesh.length;

  // Ventral Strakes / Fins
  if (profile.ventralFins) {
    const [fx, fyTop, fyBot, fzLead, fzTrail] = profile.ventralFins;
    for (const x of fx === 0 ? [0] : [-fx, fx]) {
      addFin3D(model, [
        [x, fyTop, fzLead], [x, fyTop, fzTrail], [x + Math.sign(x) * 1.2, fyBot, fzTrail - 2], [x + Math.sign(x) * 0.8, fyBot, fzLead - 4],
      ], [0.7, 0.7, 0.4, 0.4], 2, 2);
    }
  }

  // Underwing Drop Tanks on Pylons (F-15C, J-16, Sea Harrier)
  if (profile.tanks) {
    const tankX = profile.eagle ? 18 : profile.harrierNose ? 16.5 : 22;
    const tankY = profile.eagle ? -2.8 : profile.harrierNose ? -1.4 : -5;
    const rootX = profile.eagle ? wing.rootX : Math.min(wing.rootX, radius * 0.62);
    const stations = [[rootX, wing.rootY], ...(wing.kink ? [wing.kink] : []), [wing.tipX, wing.tipY]];
    const segment = wing.kink && tankX > wing.kink[0] ? 1 : 0;
    const [x0, y0] = stations[segment], [x1, y1] = stations[segment + 1];
    const pylonTopY = y0 + (y1 - y0) * (tankX - x0) / (x1 - x0);
    for (const x of [-tankX, tankX]) {
      const start = model.faces.length;
      const wingName = x < 0 ? 'leftWing' : 'rightWing';
      addBody(model, profile.eagle ? smoothSections([
        [x, tankY, 12, 0.18, 0.18], [x, tankY, 9, 1.92, 1.92], [x, tankY, 4, 2.55, 2.55],
        [x, tankY, -9, 2.55, 2.55], [x, tankY, -15, 2.05, 2.05], [x, tankY + 0.3, -22, 0.24, 0.24],
      ]) : [
        [x, tankY + 0.6, 15, 0.35, 0.35], [x, tankY, 9, 2.7, 2.4], [x, tankY, -2, 3.0, 2.7], [x, tankY, -14, 2.4, 2.1], [x, tankY + 0.6, -24, 0.25, 0.25],
      ], [1, 1, 0, 0, 2, 2, 2, 0], wingName, 'store');
      const pylon = model.mesh.length;
      model.mesh.push([x - 1.1, pylonTopY, -1], [x + 1.1, pylonTopY, -1], [x - 1.1, pylonTopY, -14], [x + 1.1, pylonTopY, -14],
        [x - 0.85, tankY + 2.2, 2], [x + 0.85, tankY + 2.2, 2], [x - 0.85, tankY + 2.2, -14], [x + 0.85, tankY + 2.2, -14]);
      for (const [sides, tint] of [[[0, 2, 6, 4], 2], [[1, 5, 7, 3], 0], [[0, 4, 5, 1], 1], [[2, 3, 7, 6], 2], [[4, 6, 7, 5], 2]]) {
        model.faces.push([sides.map(i => pylon + i), tint, wingName, 'store']);
      }
      for (const face of model.faces.slice(start)) { face[2] = wingName; face[3] = 'store'; }
    }
  }

  model.faceColors = model.faces.map(([indices, tint, , detail]) => {
    const [a, b, c] = indices.map(index => model.mesh[index]);
    const u = b.map((value, i) => value - a[i]);
    const v = c.map((value, i) => value - a[i]);
    const normal = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const light = Math.abs(normal[0] * -0.36 + normal[1] * 0.84 + normal[2] * 0.4) / (Math.hypot(...normal) || 1);
    const level = 0.82 + light * 0.26;
    const base = detail === 'nozzle' ? (tint === 4 ? '#252730' : '#777979') : model.colors[tint];
    const channel = index => clamp(Math.round(Number.parseInt(base.slice(index, index + 2), 16) * level), 0, 255);
    return `rgb(${channel(1)},${channel(3)},${channel(5)})`;
  });

  // Precomputed 3D per-vertex Ambient Occlusion (sky hemisphere + wing-root, tail-root, belly & store crevices)
  const vCount = model.mesh.length;
  const vNy = new Float32Array(vCount);
  const vCnt = new Float32Array(vCount);
  const vCavity = new Float32Array(vCount);
  for (const [indices, tint, , detailType] of model.faces) {
    if (indices.length < 3) continue;
    const a = model.mesh[indices[0]], b = model.mesh[indices[1]], c = model.mesh[indices[2]];
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    const nyn = ny / len;
    const cav = detailType === 'store' ? 0.22 : detailType === 'cockpit' ? 0.26 : tint === 4 ? 0.16 : 0;
    for (const idx of indices) {
      vNy[idx] += nyn;
      vCnt[idx] += 1;
      if (cav > vCavity[idx]) vCavity[idx] = cav;
    }
  }
  const wRootX = Math.max(4, Math.min(wing.rootX, radius * 0.9));
  const vTailX = profile.vTail?.twin ? profile.vTail.x : 0;
  const vTailBaseY = profile.vTail?.baseY ?? 5;
  model.vertexAO = model.mesh.map(([x, y, z], idx) => {
    const ny = vCnt[idx] ? vNy[idx] / vCnt[idx] : 0;
    const skyHemi = 0.72 + 0.30 * clamp(ny * 0.5 + 0.5, 0, 1);
    const bellyAo = y < 2.2 ? clamp((2.2 - y) / 9, 0, 0.20) : 0;
    const ax = Math.abs(x);
    const inWingZ = z <= wing.rootLeadZ + 3 && z >= wing.rootTrailZ - 3;
    const wingCrease = inWingZ ? Math.exp(-Math.pow((ax - wRootX) / 5.5, 2) - Math.pow((y - wing.rootY) / 3.4, 2)) * 0.24 : 0;
    const inTailZ = z <= (profile.vTail?.leadZ ?? -15) + 4 && z >= tail - 3;
    const tailCrease = inTailZ ? Math.exp(-Math.pow((ax - vTailX) / 4.2, 2) - Math.pow((y - vTailBaseY) / 4.2, 2)) * 0.22 : 0;
    return clamp(skyHemi - bellyAo - wingCrease - tailCrease - vCavity[idx], 0.42, 1.0);
  });
  return model;
}

function addEagleEngine(model, x, tail) {
  const side = Math.sign(x);
  // Slanted rectangular intake transitioning into a round engine bay.
  const ring = (cx, y, z, w, h, shape, rake = 0) => Array.from({ length: 24 }, (_, i) => {
    const angle = i * Math.PI / 12;
    const curve = v => Math.sign(v) * Math.pow(Math.abs(v) < 1e-8 ? 0 : Math.abs(v), shape);
    const u = curve(Math.cos(angle)), v = curve(Math.sin(angle));
    return model.mesh.push([cx + w * u, y + h * v, z + rake * v]) - 1;
  });
  const connect = (a, b, tint, detail = 'skin') => {
    for (let i = 0; i < a.length; i++) {
      const j = (i + 1) % a.length;
      model.faces.push([[a[i], a[j], b[j], b[i]], typeof tint === 'function' ? tint(i) : tint, null, detail]);
    }
  };
  const lip = ring(side * 9.8, 2.7, 20, 4.55, 3.95, 0.23, 3.1);
  const inner = ring(side * 9.8, 2.7, 20, 4.22, 3.62, 0.23, 3.1);
  const throat = ring(side * 9.5, 2.7, 13, 3.9, 3.22, 0.28);
  connect(lip, inner, 1);
  connect(inner, throat, 4);
  model.faces.push([throat, 4]);
  const shoulder = ring(side * 9, 2.85, 7, 5.3, 4.5, 0.42);
  const bay = ring(side * 6.7, 3, -13, 5.8, 5.1, 0.78);
  const collar = ring(x, 3, tail + 9, 5.05, 5.05, 1);
  const metal = ring(x, 3, tail + 3, 4.75, 4.75, 1);
  const exit = ring(x, 3, tail - 3, 4, 4, 1);
  const bore = ring(x, 3, tail - 3, 3.65, 3.65, 1);
  const inside = ring(x, 3, tail + 2, 3.3, 3.3, 1);
  const skin = i => i < 12 ? 0 : 2;
  connect(lip, shoulder, skin);
  connect(shoulder, bay, skin);
  connect(bay, collar, skin);
  connect(collar, metal, 2, 'nozzle');
  connect(metal, exit, i => i % 2 ? 2 : 4, 'nozzle');
  connect(exit, bore, 2, 'nozzle');
  connect(bore, inside, 4, 'nozzle');
  model.faces.push([inside, 4]);
  model.nozzles.push({ point: [x, 3, tail - 3], radius: 3.65, collar: collar[0], end: model.mesh.length });
  // The outboard booms carry the vertical fins and the stabilator hinges.
  addBody(model, [[side * 11, 4.2, -10, 2.4, 2.4], [side * 11.5, 4.1, -24, 2.8, 3.1],
    [side * 11.5, 3.8, -41, 2, 2.2], [side * 11.5, 3.6, -50, 0.7, 0.8]], [0, 0, 0, 2, 2, 2, 0, 0]);
}

const eagleProfile = {
  eagle: true, body: [64, -48, 10.2], engines: [-5.45, 5.45], tanks: true,
  canopyZ: 39, canopyY: -0.6, noAntiGlare: true,
  sections: [[0, 3.2, 64, 0.16, 0.16], [0, 3.45, 59, 2.65, 2.55], [0, 3.8, 52, 4.2, 4.05],
    [0, 4.05, 44, 4.9, 4.65], [0, 4.3, 35, 5.25, 5], [0, 4.6, 23, 5.85, 5.3],
    [0, 4.8, 14, 7.3, 5.05], [0, 4.6, 0, 10.5, 4.65], [0, 4.35, -14, 11.1, 4.15],
    [0, 4.2, -27, 9.8, 3.15], [0, 4, -39, 5.6, 2.1], [0, 3.9, -46, 1.1, 0.8]],
  wing: { rootX: 8.8, rootY: 6.35, rootLeadZ: 16.5, rootTrailZ: -22, tipX: 39, tipY: 5.7, tipLeadZ: -13.7, tipTrailZ: -23 },
  hTail: [10, 26, 3.2, 2.6, -27.5, -43.5, -50, -52],
  vTail: { twin: true, x: 11.5, cant: 0, baseY: 4, topY: 27.2, leadZ: -17, tipLeadZ: -34, tipTrailZ: -44, trailZ: -45 },
};

// F-4 Phantom II: overhanging upper tail boom extending cleanly above and behind the
// twin low-mounted J79 exhaust nozzles (which exit just aft of the wing trailing edge).
const phantomSections = [
  [0, 3.3, 60, 0.3, 0.3], [0, 3.7, 54, 2.1, 2.0], [0, 4.1, 47, 3.8, 3.3],
  [0, 4.5, 40, 5.8, 4.4], [0, 4.7, 30, 7.8, 5.1], [0, 4.7, 18, 9.4, 5.5],
  [0, 4.6, 4, 10.0, 5.7], [0, 4.7, -12, 9.8, 5.6], [0, 5.5, -21, 9.2, 4.7],
  [0, 7.4, -27, 7.4, 2.7], [0, 7.7, -34, 6.2, 2.3], [0, 7.7, -43, 4.6, 1.9],
  [0, 7.5, -50, 2.4, 1.3], [0, 7.4, -53, 0.9, 0.75],
];
const phantomProfile = {
  phantom: true, body: [60, -53, 10.2], intake: 21, engines: [-5.3, 5.3],
  intakeStyle: 'sideBox', intakeSpread: 1.65, tandem: true, tanks: true,
  nozzleZ: -28, sections: phantomSections, canopyZ: 38, canopyY: -0.9, canopyScale: 0.66,
  wing: { rootX: 11, rootY: 1.8, rootLeadZ: 10, rootTrailZ: -22, tipX: 48, tipY: 5.6, tipLeadZ: -16, tipTrailZ: -26, kink: [33, 2.2, -9, -23] },
  hTail: [2.2, 24.5, 7.6, 0.8, -37, -47.5, -53, -50.5],
  vTail: { twin: false, x: 0, baseY: 7.8, topY: 21.8, leadZ: -17, tipLeadZ: -41, tipTrailZ: -51.5, trailZ: -50.5 },
};

const pantherSections = [
  [0, 3.5, 50, 0.45, 0.45], [0, 3.6, 48.5, 2.0, 2.0], [0, 3.8, 45.5, 3.8, 3.6], [0, 4.2, 37, 5.8, 5.3],
  [0, 4.5, 20, 7.6, 6.1], [0, 4.4, 2, 8.2, 6.3], [0, 4.1, -16, 6.8, 5.4],
  [0, 3.7, -29, 4.6, 4.1], [0, 3.3, -39, 2.75, 2.75],
];
const hunterSections = [
  [0, 3.4, 54, 0.35, 0.35], [0, 3.5, 51, 1.6, 1.6], [0, 3.7, 46, 3.2, 3.1], [0, 4.0, 36, 5.1, 4.7],
  [0, 4.2, 20, 6.6, 5.6], [0, 4.2, 2, 6.9, 5.8], [0, 4.0, -16, 6.1, 5.2],
  [0, 3.7, -31, 4.5, 4.1], [0, 3.5, -43, 3.05, 3.05],
];
const sabreSections = [
  [0, 2.9, 49, 4.6, 3.6], [0, 3.4, 44, 5.6, 4.8], [0, 4.0, 34, 6.6, 5.8],
  [0, 4.3, 20, 7.1, 6.2], [0, 4.3, 2, 7.2, 6.2], [0, 4.1, -15, 6.2, 5.4],
  [0, 3.9, -29, 4.8, 4.4], [0, 3.7, -40, 3.3, 3.3],
];
const rafaleSections = [
  [0, 3.5, 59, 0.22, 0.22], [0, 3.6, 53, 1.8, 1.7], [0, 3.9, 44, 3.8, 3.4], [0, 4.2, 30, 5.9, 4.9],
  [0, 4.3, 14, 7.6, 5.6], [0, 4.2, -6, 8.6, 5.8], [0, 4.0, -26, 8.4, 5.5],
  [0, 3.8, -36, 7.9, 5.1], [0, 3.7, -41, 7.3, 4.6],
];
const mig31Sections = [
  [0, 3.6, 70, 0.28, 0.28], [0, 3.8, 62, 2.2, 2.0], [0, 4.1, 50, 4.6, 4.1], [0, 4.4, 35, 7.2, 5.5],
  [0, 4.6, 18, 11.8, 6.4], [0, 4.6, -4, 12.2, 6.5], [0, 4.5, -24, 11.6, 6.2],
  [0, 4.3, -40, 11.1, 5.7], [0, 4.0, -50, 10.6, 5.2],
];
const me163Sections = [
  [0, 3.8, 31, 0.95, 1.0], [0, 4.0, 27.5, 3.8, 4.0], [0, 4.3, 20, 6.9, 7.4], [0, 4.6, 10, 8.5, 9.0],
  [0, 4.6, -2, 8.2, 8.7], [0, 4.3, -13, 6.4, 7.0], [0, 3.9, -22, 4.5, 5.1], [0, 3.7, -28.5, 3.1, 3.5],
];

const airframes = {
  f16: makeAirframe('F-16A', 'Cropped delta · Bubble canopy · Chin intake', ['#899295', '#b3bab8', '#5b656a', '#344e59'], {
    body: [52, -40, 8.2], intake: 22, engines: [0], intakeStyle: 'viper', tipRails: true,
    lerx: [24, 13, 12], spine: [-4, -36, 9.2, 3.0],
    wing: { rootX: 8, rootY: 3.4, rootLeadZ: 10, rootTrailZ: -25, tipX: 43, tipY: 3.2, tipLeadZ: -14, tipTrailZ: -25 },
    hTail: [7, 25, 3.2, 2.8, -28, -36, -42, -39],
    vTail: { twin: false, x: 0, baseY: 6.5, topY: 29, leadZ: -13, tipLeadZ: -31, tipTrailZ: -40, trailZ: -39 },
    ventralFins: [5.5, 0.5, -5.2, -24, -36],
  }),
  mig29: makeAirframe('MiG-29 Fulcrum', 'Light silver-grey lifting body · Sweeping LERX · Raised spine · Long-strake twin tails', ['#bcc6cb', '#dce3e7', '#6c777e', '#2e444f'], {
    body: [60, -43, 9.6], intake: 17, engines: [-10.5, 10.5], intakeStyle: 'underslung', flatBody: true, droopNose: true, noAntiGlare: true, noseProbe: true, canopyZ: 28, canopyY: 0.7,
    spine: [12, -32, 9.6, 3.8],
    lerx: [34, 18.5, 16],
    wing: { rootX: 13, rootY: 3.5, rootLeadZ: 14, rootTrailZ: -24, tipX: 50, tipY: 3.0, tipLeadZ: -14, tipTrailZ: -25 },
    hTail: [14, 33, 3.2, 3.0, -29, -39, -46, -42],
    vTail: { twin: true, x: 13.8, cant: 5.5, baseY: 5.0, topY: 27.5, leadZ: -7, tipLeadZ: -31, tipTrailZ: -41, trailZ: -41 },
  }),
  j10: makeAirframe('Chengdu J-10', 'Tailless delta · Forward canards · Chin intake', ['#9ca2a3', '#c2c8c6', '#626e73', '#3e565d'], {
    body: [56, -43, 8.8], intake: 14, engines: [0], intakeStyle: 'chinRect',
    spine: [-4, -39, 9.4, 3.1],
    canards: [7, 23, 6.2, 24, 11, 10],
    wing: { rootX: 8.5, rootY: 2.5, rootLeadZ: 8, rootTrailZ: -37, tipX: 47, tipY: 2.4, tipLeadZ: -28, tipTrailZ: -38 },
    vTail: { twin: false, x: 0, baseY: 6.5, topY: 30, leadZ: -14, tipLeadZ: -33, tipTrailZ: -42, trailZ: -42 },
    ventralFins: [5.2, 0.2, -4.8, -26, -39],
  }),
  su27: makeAirframe('Su-27', 'Drooping nose · Tail stinger · Wide twin tails', ['#788fa2', '#a7bac8', '#4d657b', '#385467'], {
    body: [68, -46, 10.6], intake: 17, engines: [-11, 11], intakeStyle: 'underslung', flatBody: true, droopNose: true, stinger: true, tipRails: true,
    canopyZ: 36, canopyY: -0.9, noAntiGlare: true, lerx: [39, 18, 23],
    sections: [[0, 2, 68, 0.3, 0.28], [0, 2.7, 56, 4.3, 3.45], [0, 3.6, 43, 6.4, 4.6],
      [0, 4.2, 28, 7.6, 5.25], [0, 4.2, 10, 12.7, 5.3], [0, 4.1, -10, 14, 4.6],
      [0, 4, -26, 12, 3.8], [0, 3.6, -39, 5.8, 2.7], [0, 3.5, -46, 2.5, 2.1], [0, 3.4, -56, 1.1, 1.05]],
    wing: { rootX: 13.5, rootY: 3.8, rootLeadZ: 23, rootTrailZ: -26, tipX: 58, tipY: 3.2, tipLeadZ: -17, tipTrailZ: -29 },
    hTail: [16, 36, 3.4, 3.0, -32, -45, -52, -48],
    vTail: { twin: true, x: 15, cant: 0.6, baseY: 5.5, topY: 31, leadZ: -17, tipLeadZ: -37, tipTrailZ: -46, trailZ: -45 },
    ventralFins: [13, 0.2, -5.2, -26, -42],
  }),
  f14: makeAirframe('F-14 Tomcat', 'Variable-sweep wings · Twin engine tunnels · Tandem cockpit', ['#929da6', '#b4bec5', '#74808a', '#354956'], {
    tomcat: true, body: [64, -46, 10], engines: [-12.3, 12.3], flatBody: true,
    intake: 17, intakeStyle: 'sideBox', intakeScale: .91,
    tandem: true, canopyZ: 42, canopyY: -.95, canopyScale: .89, swingPivotX: 18.4, swingPivotZ: 7,
    sections: [[0, 2.6, 64, .12, .14], [0, 2.85, 60, 1.65, 1.45], [0, 3.15, 54, 3.45, 2.95],
      [0, 3.65, 45, 4.8, 4.25], [0, 4.05, 35, 5.4, 4.75], [0, 4.1, 22, 6.1, 4.75],
      [0, 4.15, 11, 8.9, 3.95], [0, 4.2, -3, 12.65, 3.35], [0, 3.8, -18, 12.05, 2.65],
      [0, 3.1, -33, 9.8, 1.65], [0, 2.65, -43, 7.75, 1.05], [0, 2.45, -49, 6.7, .68],
      [0, 2.3, -51, 4.9, .43]],
    wing: { rootX: 14.3, rootY: 4.25, rootLeadZ: 14, rootTrailZ: -10.5, tipX: 58, tipY: 3.9, tipLeadZ: -2.2, tipTrailZ: -10.8 },
    hTail: [12.8, 33, 2.75, 2.2, -29, -42.5, -50, -52],
    vTail: { twin: true, x: 12.9, cant: .9, baseY: 4.15, topY: 25.8, leadZ: -18, tipLeadZ: -33, tipTrailZ: -40, trailZ: -45 },
    ventralFins: [12.7, -1.75, -7.0, -27, -43],
  }),
  f15: makeAirframe('F-15C Eagle', 'Single-seat Eagle · High swept wings · Twin upright fins',
    ['#788694', '#a3afb9', '#4b5864', '#334953'], { ...eagleProfile, usEagle: true }),
  f4: makeAirframe('F-4 Phantom', 'Upturned wingtips · Anhedral tail · Drop tanks · Tandem cockpit', ['#7c7966', '#aaa68d', '#535647', '#344d57'], phantomProfile),
  mig21: makeAirframe('MiG-21 Fishbed', 'Wide nose intake · Thick dorsal spine · Cropped delta', ['#939991', '#c4c8b8', '#636b67', '#365060'], {
    body: [56, -43, 10.4], intake: 40, engines: [0], noseIntake: true, wideNose: true, flushCanopy: true, canopyZ: 25,
    spine: [4, -39, 11.4, 3.8],
    wing: { rootX: 9.2, rootY: 3.8, rootLeadZ: 14, rootTrailZ: -25, tipX: 43, tipY: 3.3, tipLeadZ: -18, tipTrailZ: -26 },
    hTail: [8.4, 24, 3.4, 3.0, -31, -41, -46, -43],
    vTail: { twin: false, x: 0, baseY: 7.4, topY: 31, leadZ: -14, tipLeadZ: -31, tipTrailZ: -41, trailZ: -42 },
    ventralFins: [0, 0.2, -5.6, -26, -41],
  }),
  mig31: makeAirframe('MiG-31', 'Heavy interceptor · Wide slab fuselage · Twin canted tails · Tandem canopy', ['#858c91', '#b4bbc0', '#545c63', '#354852'], {
    body: [70, -50, 11.8], intake: 25, engines: [-5.6, 5.6], intakeStyle: 'sideBox', intakeX: 11.8, intakeScale: 0.92,
    sections: mig31Sections, flatBody: true, tandem: true, flushCanopy: true, canopyZ: 34, noseProbe: true,
    wing: { rootX: 11.2, rootY: 6.2, rootLeadZ: 15, rootTrailZ: -25, tipX: 50, tipY: 4.8, tipLeadZ: -14, tipTrailZ: -26 },
    hTail: [10.4, 31.5, 3.6, 3.2, -34, -45, -51.5, -48.5],
    vTail: { twin: true, x: 9.2, cant: 4.2, baseY: 5.2, topY: 31.5, leadZ: -20, tipLeadZ: -38, tipTrailZ: -49, trailZ: -49.5 },
    ventralFins: [8.4, 0.2, -5.2, -28, -46],
  }),
  j7: makeAirframe('Chengdu J-7', 'Wide nose intake · Double-delta cranked wing', ['#979e98', '#c6ccc0', '#636c68', '#385260'], {
    body: [57, -43, 10.4], intake: 40, engines: [0], noseIntake: true, wideNose: true, flushCanopy: true, canopyZ: 25,
    spine: [4, -39, 11.2, 3.7],
    wing: { rootX: 9.2, rootY: 3.8, rootLeadZ: 15, rootTrailZ: -25, tipX: 45, tipY: 3.3, tipLeadZ: -15, tipTrailZ: -25, kink: [27, 3.6, -6, -24] },
    hTail: [8.4, 24, 3.4, 3.0, -31, -41, -46, -43],
    vTail: { twin: false, x: 0, baseY: 7.4, topY: 31, leadZ: -14, tipLeadZ: -31, tipTrailZ: -41, trailZ: -42 },
    ventralFins: [0, 0.2, -5.4, -26, -41],
  }),
  j15: makeAirframe('Shenyang J-15', 'Carrier Flanker · Forward canards · Tail stinger', ['#8796a1', '#b4c2cb', '#546674', '#385467'], {
    body: [68, -46, 10.6], intake: 21, engines: [-12, 12], intakeStyle: 'underslung', flatBody: true, droopNose: true, stinger: true, tipRails: true,
    lerx: [34, 19, 19],
    canards: [13, 29, 6.4, 24, 13, 12],
    wing: { rootX: 14, rootY: 3.8, rootLeadZ: 18, rootTrailZ: -26, tipX: 60, tipY: 3.2, tipLeadZ: -17, tipTrailZ: -29 },
    hTail: [16, 36, 3.4, 3.0, -32, -45, -52, -48],
    vTail: { twin: true, x: 15, cant: 0.6, baseY: 5.5, topY: 31, leadZ: -17, tipLeadZ: -37, tipTrailZ: -46, trailZ: -45 },
    ventralFins: [13, 0.2, -5.2, -26, -42],
  }),
  j16: makeAirframe('Shenyang J-16', 'Two-seat strike Flanker · Twin tails · Underwing stores', ['#707a84', '#9aa6b0', '#48525c', '#344c5e'], {
    body: [69, -46, 10.7], intake: 21, engines: [-12, 12], intakeStyle: 'underslung', flatBody: true, droopNose: true, stinger: true, tandem: true, tipRails: true, tanks: true,
    lerx: [34, 19, 19], spine: [-8, -40, 10.2, 3.8],
    wing: { rootX: 14, rootY: 3.8, rootLeadZ: 18, rootTrailZ: -26, tipX: 58, tipY: 3.2, tipLeadZ: -17, tipTrailZ: -29 },
    hTail: [16, 36, 3.4, 3.0, -32, -45, -52, -48],
    vTail: { twin: true, x: 15, cant: 0.6, baseY: 5.5, topY: 31, leadZ: -17, tipLeadZ: -37, tipTrailZ: -46, trailZ: -45 },
    ventralFins: [13, 0.2, -5.2, -26, -42],
  }),
  // Additional diverse opponent aircraft across Tiers 1, 2, and 3
  mirage3: makeAirframe('Mirage III', 'Tailless delta · Side shock-cone intakes', ['#8d9496', '#bcc2c4', '#5b6366', '#334c59'], {
    body: [54, -40, 8.2], intake: 18, engines: [0], intakeStyle: 'sideBox', shockIntakes: true, intakeSpread: 0.85,
    spine: [-2, -37, 9.4, 2.8],
    wing: { rootX: 8, rootY: 2.2, rootLeadZ: 12, rootTrailZ: -34, tipX: 40, tipY: 2.0, tipLeadZ: -28, tipTrailZ: -35 },
    vTail: { twin: false, x: 0, baseY: 6.4, topY: 28, leadZ: -14, tipLeadZ: -32, tipTrailZ: -40, trailZ: -40 },
  }),
  f5e: makeAirframe('F-5E Tiger II', 'Sleek light fighter · Straight low wings · Twin nozzles', ['#7e827a', '#adb2a8', '#525751', '#344c54'], {
    body: [53, -41, 7.2], intake: 15, engines: [-4.5, 4.5], intakeStyle: 'sideBox', intakeSpread: 1.85, tipRails: true,
    wing: { rootX: 7.5, rootY: 2.4, rootLeadZ: 6, rootTrailZ: -16, tipX: 39, tipY: 2.2, tipLeadZ: -6, tipTrailZ: -17 },
    hTail: [6.5, 22, 3.0, 2.8, -28, -36, -42, -40],
    vTail: { twin: false, x: 0, baseY: 6.0, topY: 27, leadZ: -15, tipLeadZ: -32, tipTrailZ: -40, trailZ: -40 },
  }),
  mig23: makeAirframe('MiG-23 Flogger', 'High swept wing · Boxy side intakes · Tall fin', ['#7f8574', '#aeb39f', '#54594c', '#374d54'], {
    body: [61, -44, 9.4], intake: 21, engines: [0], intakeStyle: 'sideBox', intakeSpread: 1.15,
    spine: [-2, -40, 10.2, 3.1],
    wing: { rootX: 11, rootY: 6.2, rootLeadZ: 12, rootTrailZ: -16, tipX: 48, tipY: 5.2, tipLeadZ: -18, tipTrailZ: -26 },
    hTail: [8.5, 26, 3.4, 3.0, -30, -40, -45, -43],
    vTail: { twin: false, x: 0, baseY: 6.6, topY: 31, leadZ: -17, tipLeadZ: -34, tipTrailZ: -44, trailZ: -44 },
    ventralFins: [0, 0.2, -5.8, -26, -42],
  }),
  mirage2000: makeAirframe('Mirage 2000', 'Modern tailless delta · Blended fuselage', ['#7d8c96', '#aab9c2', '#4f5e69', '#324957'], {
    body: [55, -41, 8.6], intake: 18, engines: [0], intakeStyle: 'sideBox', shockIntakes: true, intakeSpread: 0.9,
    spine: [-3, -38, 9.6, 2.9],
    wing: { rootX: 8.5, rootY: 2.4, rootLeadZ: 14, rootTrailZ: -35, tipX: 44, tipY: 2.2, tipLeadZ: -28, tipTrailZ: -36 },
    vTail: { twin: false, x: 0, baseY: 6.5, topY: 30, leadZ: -15, tipLeadZ: -33, tipTrailZ: -41, trailZ: -41 },
  }),
  gripen: makeAirframe('JAS 39 Gripen', 'Compact delta · Forward canards · Single engine', ['#838b91', '#b2babf', '#555d63', '#354b57'], {
    body: [54, -40, 8.0], intake: 16, engines: [0], intakeStyle: 'sideBox', intakeSpread: 1.0,
    canards: [7, 22, 6.0, 22, 11, 9],
    wing: { rootX: 8, rootY: 2.8, rootLeadZ: 8, rootTrailZ: -33, tipX: 42, tipY: 2.6, tipLeadZ: -25, tipTrailZ: -35 },
    vTail: { twin: false, x: 0, baseY: 6.2, topY: 28, leadZ: -14, tipLeadZ: -31, tipTrailZ: -39, trailZ: -39 },
  }),
  tornado: makeAirframe('Tornado ADV', 'Twin-seat swing-wing · Tall square vertical fin', ['#7f8584', '#aeb5b3', '#525958', '#344b54'], {
    body: [62, -45, 9.8], intake: 20, engines: [-7.5, 7.5], intakeStyle: 'sideBox', intakeSpread: 1.5, tandem: true,
    wing: { rootX: 12, rootY: 5.8, rootLeadZ: 11, rootTrailZ: -15, tipX: 52, tipY: 5.0, tipLeadZ: -16, tipTrailZ: -24 },
    hTail: [10, 29, 3.6, 3.2, -31, -42, -47, -45],
    vTail: { twin: false, x: 0, baseY: 6.6, topY: 34, leadZ: -16, tipLeadZ: -33, tipTrailZ: -45, trailZ: -45 },
  }),
  typhoon: makeAirframe('Eurofighter Typhoon', 'Twin-engine delta · Chin canards · Ventral intake', ['#858e94', '#b4bdc2', '#555f66', '#334a57'], {
    body: [58, -42, 9.4], intake: 16, engines: [-6.5, 6.5], intakeStyle: 'chinRect',
    canards: [6.5, 20, 5.8, 34, 24, 22],
    wing: { rootX: 9.5, rootY: 2.6, rootLeadZ: 12, rootTrailZ: -35, tipX: 49, tipY: 2.4, tipLeadZ: -27, tipTrailZ: -36 },
    vTail: { twin: false, x: 0, baseY: 6.4, topY: 31, leadZ: -16, tipLeadZ: -34, tipTrailZ: -42, trailZ: -42 },
  }),
  rafale: makeAirframe('Dassault Rafale', 'French tactical grey · Gold canopy · Fixed probe · Close-coupled canards · Fin-tip SPECTRA pod', ['#757c82', '#92999f', '#52595f', '#9a753c'], {
    body: [59, -41, 8.6], intake: 18, engines: [-4.1, 4.1], intakeStyle: 'sideBox', intakeX: 6.8, intakeScale: 0.62,
    sections: rafaleSections, tipRails: true, noAntiGlare: true, rafaleDetails: true,
    canopyZ: 28, canopyY: -0.55, canopyScale: 0.92,
    canards: [6.5, 22.5, 5.6, 24.5, 13.5, 11.0],
    wing: { rootX: 7.4, rootY: 3.1, rootLeadZ: 15, rootTrailZ: -31, tipX: 48, tipY: 2.7, tipLeadZ: -25, tipTrailZ: -35 },
    vTail: { twin: false, x: 0, baseY: 5.8, topY: 31.5, leadZ: -12, tipLeadZ: -33.5, tipTrailZ: -42, trailZ: -40.5 },
  }),
  fa18: makeAirframe('F/A-18E Super Hornet', 'Wide LERX · Canted twin tails · Straight swept wings', ['#888f94', '#b8bfc4', '#586066', '#334c59'], {
    body: [60, -44, 9.8], intake: 18, engines: [-8, 8], intakeStyle: 'sideBox', intakeSpread: 1.5, tipRails: true,
    lerx: [30, 17, 16],
    wing: { rootX: 12, rootY: 3.6, rootLeadZ: 12, rootTrailZ: -20, tipX: 52, tipY: 3.2, tipLeadZ: -8, tipTrailZ: -20 },
    hTail: [11, 31, 3.4, 3.0, -30, -41, -46, -43],
    vTail: { twin: true, x: 11, cant: 7.5, baseY: 5.8, topY: 28, leadZ: -14, tipLeadZ: -30, tipTrailZ: -39, trailZ: -39 },
  }),
  // Japan Tech Tree playable jets
  f1: makeAirframe('Mitsubishi F-1', 'High swept shoulder wing · Twin side intakes · Single tail', ['#6f7b65', '#9aa688', '#485240', '#334a54'], {
    body: [59, -43, 8.6], intake: 18, engines: [-5.5, 5.5], intakeStyle: 'sideBox', intakeSpread: 1.55,
    spine: [-4, -39, 9.6, 2.8],
    wing: { rootX: 9, rootY: 5.8, rootLeadZ: 10, rootTrailZ: -16, tipX: 41, tipY: 4.8, tipLeadZ: -12, tipTrailZ: -21 },
    hTail: [7.5, 24, 3.0, 2.2, -30, -40, -45, -42],
    vTail: { twin: false, x: 0, baseY: 6.4, topY: 29, leadZ: -16, tipLeadZ: -33, tipTrailZ: -42, trailZ: -42 },
    ventralFins: [4.8, 0.2, -4.6, -26, -39],
  }),
  f4ej: makeAirframe('F-4EJ Kai', 'JASDF upgraded Phantom · Drop tanks · Upturned wingtips · Anhedral tail', ['#8a9299', '#bcc3c9', '#566069', '#344c59'], phantomProfile),
  f2a: makeAirframe('Mitsubishi F-2A', 'Ocean-blue Viper Zero · Enlarged wing · Chin intake', ['#31537c', '#4a72a1', '#213a59', '#334d5e'], {
    body: [54, -41, 8.6], intake: 14, engines: [0], intakeStyle: 'chin', tipRails: true,
    lerx: [25, 14, 13], spine: [-4, -37, 9.4, 3.1],
    wing: { rootX: 8.5, rootY: 3.4, rootLeadZ: 12, rootTrailZ: -27, tipX: 47, tipY: 3.2, tipLeadZ: -14, tipTrailZ: -27 },
    hTail: [7.5, 27, 3.2, 2.8, -29, -37, -43, -40],
    vTail: { twin: false, x: 0, baseY: 6.5, topY: 30, leadZ: -13, tipLeadZ: -32, tipTrailZ: -41, trailZ: -40 },
    ventralFins: [5.5, 0.5, -5.2, -24, -37],
  }),
  f15j: makeAirframe('F-15J Eagle', 'JASDF air superiority Eagle · Twin upright tails · Drop tanks',
    ['#8a9299', '#bcc3c9', '#555e66', '#354e54'], eagleProfile),
  // Sweden Tech Tree playable jets
  draken: makeAirframe('Saab 35 Draken', 'Iconic double-delta wing · Wing-root intakes · Tailless', ['#5b6959', '#83917e', '#3e4a3d', '#334a54'], {
    body: [56, -41, 8.8], intake: 18, engines: [0], intakeStyle: 'sideBox', intakeSpread: 1.05,
    spine: [-2, -38, 9.6, 3.0],
    wing: { rootX: 8.5, rootY: 2.6, rootLeadZ: 18, rootTrailZ: -36, tipX: 43, tipY: 2.4, tipLeadZ: -24, tipTrailZ: -36, kink: [24, 2.5, -14, -36] },
    vTail: { twin: false, x: 0, baseY: 6.4, topY: 29, leadZ: -14, tipLeadZ: -33, tipTrailZ: -41, trailZ: -41 },
  }),
  viggen: makeAirframe('Saab 37 Viggen', 'Main delta + forward canards · Tall fin · Heavy thrust', ['#667360', '#929e88', '#465242', '#344c57'], {
    body: [58, -42, 9.8], intake: 18, engines: [0], intakeStyle: 'sideBox', intakeSpread: 1.15,
    spine: [-3, -38, 10.2, 3.2],
    canards: [8, 25, 6.2, 22, 9, 8],
    wing: { rootX: 9.5, rootY: 2.4, rootLeadZ: 6, rootTrailZ: -35, tipX: 46, tipY: 2.2, tipLeadZ: -27, tipTrailZ: -36 },
    vTail: { twin: false, x: 0, baseY: 6.6, topY: 32, leadZ: -14, tipLeadZ: -34, tipTrailZ: -42, trailZ: -42 },
  }),
  gripenE: makeAirframe('JAS 39E Gripen', 'Super Gripen · Canard delta · Extended range & payload', ['#7d878f', '#adb6bd', '#4f5860', '#334b57'], {
    body: [56, -42, 8.6], intake: 17, engines: [0], intakeStyle: 'sideBox', intakeSpread: 1.05, tipRails: true,
    canards: [7.5, 24, 6.0, 23, 12, 10],
    wing: { rootX: 8.5, rootY: 2.8, rootLeadZ: 9, rootTrailZ: -35, tipX: 45, tipY: 2.6, tipLeadZ: -26, tipTrailZ: -36 },
    vTail: { twin: false, x: 0, baseY: 6.4, topY: 29, leadZ: -14, tipLeadZ: -32, tipTrailZ: -41, trailZ: -41 },
  }),
  // Tier 1 · WWII Propeller Monoplane Fighters (distinct silhouettes, cowlings, radiators, wings & colors!)
  p51: makeAirframe('P-51D Mustang', 'Polished silver aluminum · Pointed V-12 nose · Bubble canopy · Huge boxy belly scoop', ['#cfd6dc', '#eff4f7', '#8b959e', '#324a56'], {
    body: [46, -41, 6.8], intake: 10, engines: [], prop: true, propShape: 'mustang', propBlades: 4, bellyScoop: 'mustang', antiGlare: true, canopyZ: 12, canopyY: -0.5,
    wing: { rootX: 4.5, rootY: 1.5, rootLeadZ: 18, rootTrailZ: -3, tipX: 49, tipY: 4.2, tipLeadZ: 11, tipTrailZ: 0 },
    hTail: [0, 19, 4.4, 4.4, -31, -35, -40, -39],
    vTail: { twin: false, x: 0, baseY: 4.0, topY: 22.5, leadZ: -22, tipLeadZ: -34, tipTrailZ: -41, trailZ: -41 },
  }),
  f4u: makeAirframe('F4U-4 Corsair', 'Huge long cigar radial nose · Inverted gull wings · Wing-root oil coolers · Aft cockpit', ['#1a2e4a', '#2b466b', '#101d30', '#2d4554'], {
    body: [50, -40, 8.8], intake: 10, engines: [], prop: true, propShape: 'corsair', propBlades: 4, radialCowling: true, wingRootIntakes: true, canopyZ: 3, canopyY: 0.4,
    wing: { rootX: 5.2, rootY: 2.4, rootLeadZ: 19, rootTrailZ: -4, tipX: 51, tipY: 5.4, tipLeadZ: 12, tipTrailZ: -1, kink: [19, -2.2, 17, -4] },
    hTail: [0, 19, 4.4, 4.4, -30, -34, -40, -39],
    vTail: { twin: false, x: 0, baseY: 4.0, topY: 23, leadZ: -24, tipLeadZ: -33, tipTrailZ: -41, trailZ: -41 },
  }),
  p38: makeAirframe('P-38J Lightning', 'Twin-boom WWII heavy fighter · Twin counter-rotating props · 5 nose guns', ['#555e45', '#768262', '#3c4332', '#2f4752'], {
    body: [37, -11, 6.2], intake: 10, engines: [], prop: true, propBlades: 3, twinBoom: 17.5, roundedFin: true, canopyZ: 19, canopyY: 0.4,
    wing: { rootX: 4.5, rootY: 3.4, rootLeadZ: 17, rootTrailZ: -4, tipX: 52, tipY: 5.4, tipLeadZ: 10, tipTrailZ: -1 },
    hTail: [0, 17.5, 4.6, 4.6, -37, -37, -44, -44],
    vTail: { twin: true, x: 17.5, cant: 0, baseY: 0.4, topY: 16.5, leadZ: -35, tipLeadZ: -40, tipTrailZ: -46, trailZ: -47 },
  }),
  yak3: makeAirframe('Yak-3', 'Tiny ultra-sleek Soviet grey-blue · Wing-root oil coolers · Razor-clean nose', ['#6b7e8c', '#92a6b5', '#a6c0cf', '#344c57'], {
    body: [40, -35, 5.9], intake: 10, engines: [], prop: true, propShape: 'yak3', propBlades: 3, wingRootIntakes: true, flushCanopy: true, canopyZ: 13, spine: [-2, -33, 7.2, 1.9],
    wing: { rootX: 3.8, rootY: 1.5, rootLeadZ: 16, rootTrailZ: -3, tipX: 41, tipY: 3.0, tipLeadZ: 9, tipTrailZ: 0, kink: [31, 2.4, 11, -1] },
    hTail: [0, 16, 4.0, 4.0, -27, -31, -36, -35],
    vTail: { twin: false, x: 0, baseY: 3.8, topY: 19, leadZ: -22, tipLeadZ: -30, tipTrailZ: -36, trailZ: -36 },
  }),
  yak9: makeAirframe('Yak-9T', 'Heavy cannon Yak · Protruding 37mm nose gun · Chin oil cooler & belly radiator · Razorback', ['#4e5d48', '#73826d', '#94b2c4', '#324a56'], {
    body: [47, -40, 6.9], intake: 10, engines: [], prop: true, propShape: 'yak9', hubCannon: true, propBlades: 3, bellyScoop: 'yak9', chinRadiator: 'slim', flushCanopy: true, canopyZ: 9, canopyY: 0.3, spine: [-6, -38, 8.6, 2.2],
    wing: { rootX: 4.0, rootY: 1.6, rootLeadZ: 17, rootTrailZ: -4, tipX: 46, tipY: 3.8, tipLeadZ: 10, tipTrailZ: 0 },
    hTail: [0, 17.5, 4.3, 4.3, -30, -34, -40, -39],
    vTail: { twin: false, x: 0, baseY: 4.0, topY: 21.5, leadZ: -24, tipLeadZ: -34, tipTrailZ: -41, trailZ: -41 },
  }),
  p40: makeAirframe('P-40E Warhawk', 'Flying Tigers · Massive gaping shark-jaw chin radiator · Tall narrow nose · Razorback', ['#5d6b47', '#967e54', '#a8b0a2', '#354b54'], {
    body: [48, -40, 5.8], tallBody: 8.1, canopyY: 1.1, intake: 10, engines: [], prop: true, propShape: 'p40', propBlades: 3, chinRadiator: 'shark', flushCanopy: true, canopyZ: 11, spine: [-7, -37, 10.6, 2.1],
    wing: { rootX: 4.2, rootY: 1.6, rootLeadZ: 17, rootTrailZ: -3, tipX: 47, tipY: 4.4, tipLeadZ: 10, tipTrailZ: 0 },
    hTail: [0, 18, 4.6, 4.6, -31, -35, -40, -39],
    vTail: { twin: false, x: 0, baseY: 4.4, topY: 22.5, leadZ: -24, tipLeadZ: -33, tipTrailZ: -41, trailZ: -41 },
  }),
  a6m5: makeAirframe('A6M5 Zero', 'IJN emerald green · Tapered dark Sakae radial cowl · Under-cowl carb scoop · Wide wings', ['#243d2a', '#395940', '#a6b0a4', '#334c57'], {
    body: [43, -40, 7.5], intake: 10, engines: [], prop: true, propShape: 'zero', propBlades: 3, radialCowling: true, chinRadiator: 'zero', flushCanopy: true, canopyZ: 15, spine: [-1, -37, 7.5, 2.1],
    wing: { rootX: 4.4, rootY: 1.5, rootLeadZ: 18, rootTrailZ: -4, tipX: 53, tipY: 4.4, tipLeadZ: 10, tipTrailZ: 2, kink: [40, 3.4, 13, 0] },
    hTail: [0, 19, 4.4, 4.4, -30, -34, -39, -38],
    vTail: { twin: false, x: 0, baseY: 4.0, topY: 20, leadZ: -24, tipLeadZ: -32, tipTrailZ: -39, trailZ: -40 },
  }),
  j22: makeAirframe('FFVS J 22', 'Short pudgy barrel radial · Top dorsal nose scoop · High-set mid wings', ['#485e42', '#688060', '#9ab0bd', '#334a54'], {
    body: [37, -33, 9.4], intake: 10, engines: [], prop: true, propShape: 'barrelProp', propBlades: 3, radialCowling: true, dorsalScoop: true, flushCanopy: true, canopyZ: 12, canopyY: 1.2, spine: [-2, -31, 9.2, 2.8],
    wing: { rootX: 5.4, rootY: 3.8, rootLeadZ: 15, rootTrailZ: -3, tipX: 42, tipY: 4.8, tipLeadZ: 10, tipTrailZ: 0 },
    hTail: [0, 16, 4.6, 4.6, -26, -30, -35, -34],
    vTail: { twin: false, x: 0, baseY: 4.4, topY: 21, leadZ: -20, tipLeadZ: -29, tipTrailZ: -34, trailZ: -34 },
  }),
  bf109: makeAirframe('Bf 109 G-6', 'Narrow angular DB 605 nose · Port supercharger snorkel · Beule gun bulges · Underwing coolers', ['#6f7c82', '#94a1a6', '#a3c2d4', '#354b54'], {
    body: [44, -39, 5.4], intake: 10, engines: [], prop: true, propShape: 'bf109', propBlades: 3, chinRadiator: 'slim', sideScoop: -1, beuleBulges: true, wingRadiators: true, flushCanopy: true, canopyZ: 13, spine: [-2, -36, 7.8, 1.9],
    wing: { rootX: 3.8, rootY: 1.4, rootLeadZ: 16, rootTrailZ: -2, tipX: 42, tipY: 3.6, tipLeadZ: 12, tipTrailZ: 1 },
    hTail: [0, 16, 7.6, 7.6, -30, -34, -39, -38],
    vTail: { twin: false, x: 0, baseY: 4.0, topY: 21.5, leadZ: -25, tipLeadZ: -33, tipTrailZ: -40, trailZ: -40 },
  }),
  fw190: makeAirframe('Fw 190 D-9', 'Compact Dora nose · Black & white spiral spinner · Annular radiator · Starboard scoop', ['#556046', '#98a4a6', '#3c4532', '#2f4550'], {
    body: [47, -40, 6.9], intake: 10, engines: [], prop: true, propShape: 'dora', spiralSpinner: true, propBlades: 3, radialCowling: true, sideScoop: 1, flushCanopy: true, canopyZ: 7, spine: [-6, -38, 7.6, 2.0],
    wing: { rootX: 4.6, rootY: 1.4, rootLeadZ: 16, rootTrailZ: -4, tipX: 46, tipY: 4.0, tipLeadZ: 11, tipTrailZ: -1 },
    hTail: [0, 18, 4.8, 4.8, -31, -35, -40, -39],
    vTail: { twin: false, x: 0, baseY: 4.0, topY: 22.5, leadZ: -25, tipLeadZ: -34, tipTrailZ: -41, trailZ: -41 },
  }),
  // Tier 2 · Early Gun-Only Jets (accurate silhouettes, open nose intakes, pod engines, solid T-tails!)
  f86: makeAirframe('F-86F Sabre', 'Open oval nose intake · 35° swept low wings · No afterburner', ['#c0c7cc', '#e4eaee', '#7d878f', '#344d59'], {
    body: [49, -40, 7.2], intake: 38, engines: [0], openNoseIntake: true,
    plainExhaust: { y: 3.7, r: 2.95 }, sections: sabreSections, canopyZ: 17, canopyY: 0.25, canopyScale: 0.90,
    wing: { rootX: 5.4, rootY: 1.8, rootLeadZ: 14, rootTrailZ: -9, tipX: 46, tipY: 4.0, tipLeadZ: -11, tipTrailZ: -22 },
    hTail: [0, 21.5, 4.8, 6.2, -28, -37, -43, -40],
    vTail: { twin: false, x: 0, baseY: 4.6, topY: 27.5, leadZ: -14, tipLeadZ: -33, tipTrailZ: -41.5, trailZ: -40 },
  }),
  f9f5: makeAirframe('F9F-5 Panther', 'Smooth cigar nose · Wing-root intakes · Cruciform tail · Small tailpipe', ['#24364e', '#3a5373', '#162333', '#334d5c'], {
    body: [50, -39, 8.2], intake: 14, engines: [0], intakeStyle: 'wingRootJet', tipTanks: true, roundedFin: true,
    plainExhaust: { y: 3.3, r: 2.25 }, sections: pantherSections, canopyZ: 24, canopyY: -0.85, canopyScale: 0.72,
    wing: { rootX: 5.0, rootY: 2.8, rootLeadZ: 13, rootTrailZ: -10, tipX: 45, tipY: 3.8, tipLeadZ: 7, tipTrailZ: -7 },
    hTail: [0, 21.5, 14.2, 14.2, -30, -34, -39.5, -39],
    vTail: { twin: false, x: 0, baseY: 4.4, topY: 25.0, leadZ: -15, tipLeadZ: -35, tipTrailZ: -41, trailZ: -39.5 },
  }),
  mig15: makeAirframe('MiG-15bis', 'Blunt open nose intake · 35° swept mid wings · High T-tail', ['#aeb4b8', '#d2d8dc', '#727a80', '#344c59'], {
    body: [44, -36, 8.8], intake: 34, engines: [0], openNoseIntake: true, canopyZ: 21,
    wing: { rootX: 5.2, rootY: 3.8, rootLeadZ: 13, rootTrailZ: -8, tipX: 43, tipY: 3.2, tipLeadZ: -11, tipTrailZ: -20 },
    hTail: [0, 19, 19.2, 19.2, -29, -36, -40, -37],
    vTail: { twin: false, x: 0, baseY: 4.4, topY: 26, leadZ: -14, tipLeadZ: -30, tipTrailZ: -39, trailZ: -37 },
  }),
  j5: makeAirframe('Shenyang J-5', 'MiG-17F · 45° swept wings · High T-tail · VK-1F afterburner', ['#9ca4a2', '#c4ccc9', '#66706d', '#344c59'], {
    body: [47, -38, 8.8], intake: 36, engines: [0], openNoseIntake: true, canopyZ: 22,
    wing: { rootX: 5.2, rootY: 3.8, rootLeadZ: 15, rootTrailZ: -9, tipX: 44, tipY: 3.2, tipLeadZ: -14, tipTrailZ: -23 },
    hTail: [0, 19, 20.0, 20.0, -31, -38, -42, -39],
    vTail: { twin: false, x: 0, baseY: 4.4, topY: 27, leadZ: -15, tipLeadZ: -32, tipTrailZ: -41, trailZ: -39 },
  }),
  f86jp: makeAirframe('F-86F-40 Sabre', 'JASDF Sabre · Extended 35° swept wings · No afterburner', ['#b4bcc2', '#dae0e6', '#727c85', '#344d59'], {
    body: [49, -40, 7.2], intake: 38, engines: [0], openNoseIntake: true,
    plainExhaust: { y: 3.7, r: 2.95 }, sections: sabreSections, canopyZ: 17, canopyY: 0.25, canopyScale: 0.90,
    wing: { rootX: 5.4, rootY: 1.8, rootLeadZ: 14, rootTrailZ: -9, tipX: 49, tipY: 4.2, tipLeadZ: -12, tipTrailZ: -23 },
    hTail: [0, 21.5, 4.8, 6.2, -28, -37, -43, -40],
    vTail: { twin: false, x: 0, baseY: 4.6, topY: 27.5, leadZ: -14, tipLeadZ: -33, tipTrailZ: -41.5, trailZ: -40 },
  }),
  j29: makeAirframe('Saab 29B Tunnan', 'Flying Barrel fuselage · Open nose · High swept tail', ['#98a09c', '#c2cac6', '#646d69', '#344c57'], {
    body: [44, -36, 10.6], intake: 34, engines: [0], openNoseIntake: true, barrel: true, canopyZ: 22,
    wing: { rootX: 6.2, rootY: 5.0, rootLeadZ: 12, rootTrailZ: -8, tipX: 44, tipY: 4.4, tipLeadZ: -9, tipTrailZ: -19 },
    hTail: [0, 19, 14.5, 14.5, -28, -34, -39, -37],
    vTail: { twin: false, x: 0, baseY: 4.6, topY: 26, leadZ: -15, tipLeadZ: -30, tipTrailZ: -39, trailZ: -37 },
  }),
  me262: makeAirframe('Me 262 A-1a', 'Twin underwing Jumo 004 pods · Swept wings · 4× 30mm', ['#6a736c', '#959e97', '#48504a', '#354b54'], {
    body: [50, -40, 7.8], intake: 10, engines: [], podEngines: { x: 17, y: 0.4, zFront: 14, zBack: -12, r: 3.9 }, canopyZ: 15,
    wing: { rootX: 4.6, rootY: 2.2, rootLeadZ: 14, rootTrailZ: -7, tipX: 48, tipY: 3.4, tipLeadZ: -3, tipTrailZ: -14 },
    hTail: [0, 20, 6.2, 6.2, -31, -36, -41, -39],
    vTail: { twin: false, x: 0, baseY: 4.2, topY: 24, leadZ: -21, tipLeadZ: -33, tipTrailZ: -41, trailZ: -40 },
  }),
  me163: makeAirframe('Me 163B Komet', 'WWII rocket interceptor · Tailless swept wing · Walter HWK rocket · 2× 30mm MK 108', ['#47523c', '#5e6b4f', '#b4c4cc', '#273a44'], {
    body: [31, -28.5, 8.5], intake: 0, engines: [0], roundedFin: true, flushCanopy: true, me163Details: true,
    plainExhaust: { y: 3.7, r: 2.35 }, sections: me163Sections, canopyZ: 12.5, canopyY: 0.7, canopyScale: 0.82,
    spine: [3, -16, 11.4, 4.8],
    wing: { rootX: 6.8, rootY: 3.8, rootLeadZ: 14, rootTrailZ: -11, tipX: 46, tipY: 4.1, tipLeadZ: -6, tipTrailZ: -19 },
    vTail: { twin: false, x: 0, baseY: 5.5, topY: 27.5, leadZ: -11, tipLeadZ: -17.5, tipTrailZ: -28.5, trailZ: -28.5 },
  }),
  // Germany Tier 3–4 jets (F-104G T-tail embedded at x=0 directly into vertical fin!)
  f104: makeAirframe('F-104G Starfighter', 'Needle pencil fuselage · Stubby anhedral wings · Solid T-tail', ['#7c8480', '#aab2ad', '#525a57', '#334c59'], {
    body: [66, -46, 7.8], intake: 18, engines: [0], intakeStyle: 'sideBox', shockIntakes: true, intakeSpread: 0.95, tipTanks: true, canopyZ: 31,
    wing: { rootX: 4.5, rootY: 3.6, rootLeadZ: 4, rootTrailZ: -14, tipX: 30, tipY: 1.0, tipLeadZ: -4, tipTrailZ: -15 },
    hTail: [0, 17, 26.8, 26.8, -36, -42, -47, -45],
    vTail: { twin: false, x: 0, baseY: 4.2, topY: 28, leadZ: -20, tipLeadZ: -36, tipTrailZ: -46, trailZ: -46 },
    ventralFins: [0, 0.4, -4.8, -28, -44],
  }),
  f4f: makeAirframe('F-4F Phantom', 'Luftwaffe agile Phantom · Drop tanks · Upturned wingtips · Anhedral tail', ['#747c78', '#a0a8a3', '#4e5652', '#344c57'], phantomProfile),
  mig29g: makeAirframe('MiG-29G', 'Luftwaffe Fulcrum · Sweeping LERX · Raised spine · Long-strake twin tails', ['#7a8488', '#a8b2b6', '#50595d', '#314954'], {
    body: [60, -43, 9.6], intake: 17, engines: [-10.5, 10.5], intakeStyle: 'underslung', flatBody: true, droopNose: true, noAntiGlare: true, noseProbe: true, canopyZ: 28, canopyY: 0.7,
    spine: [12, -32, 9.6, 3.8],
    lerx: [34, 18.5, 16],
    wing: { rootX: 13, rootY: 3.5, rootLeadZ: 14, rootTrailZ: -24, tipX: 50, tipY: 3.0, tipLeadZ: -14, tipTrailZ: -25 },
    hTail: [14, 33, 3.2, 3.0, -29, -39, -46, -42],
    vTail: { twin: true, x: 13.8, cant: 5.5, baseY: 5.0, topY: 27.5, leadZ: -7, tipLeadZ: -31, tipTrailZ: -41, trailZ: -41 },
  }),
  // Tier 5 · 5th-Gen Stealth & Thrust-Vectoring Top-Tier Fighters (distinct silhouettes & finishes!)
  f22: makeAirframe('F-22A Raptor', 'Diamond wings · Canted twin tails · Internal weapons bays', ['#788087', '#a7adb0', '#545c63', '#bf9142'], {
    raptor: true, body: [62, -45, 11], intake: 19, engines: [-7.3, 7.3], intakeStyle: 'raptor', intakeSpread: 1.63,
    flatBody: true, stealthNozzles: true, noAntiGlare: true, canopyZ: 37, canopyY: -1.1,
    sections: [
      [0, 3.1, 62, 0.18, 0.2], [0, 3.35, 57, 3.1, 2.3], [0, 3.8, 48, 5.55, 3.85],
      [0, 4.2, 36, 7.3, 4.7], [0, 4.3, 24, 8.8, 5.1], [0, 4.2, 16, 13.7, 5.5],
      [0, 4.1, 5, 17.2, 5.6], [0, 4, -14, 16.4, 5.1], [0, 3.9, -29, 13.3, 4],
      [0, 3.5, -40, 10.7, 2.8], [0, 3.1, -45, 5.6, 1.35],
    ],
    lerx: [32, 17, 20],
    wing: { rootX: 10, rootY: 4.7, rootLeadZ: 15, rootTrailZ: -24, tipX: 47, tipY: 4.0, tipLeadZ: -14, tipTrailZ: -20 },
    hTail: [12, 30, 3.5, 3.1, -25, -40, -46, -52],
    vTail: { twin: true, x: 11.2, cant: 9.5, baseY: 4, topY: 24, leadZ: -13, tipLeadZ: -30, tipTrailZ: -38, trailZ: -40 },
  }),
  su57: makeAirframe('Su-57 Felon', 'Extra-wide lifting body · Short sharp canted twin tails · Arctic grey-white', ['#e2e9ef', '#f4f7fa', '#8a9aa6', '#364d59'], {
    body: [66, -46, 12.2], intake: 22, engines: [-14, 14], intakeStyle: 'underslung', flatBody: true, wideNacelle: true, droopNose: true,
    wing: { rootX: 15, rootY: 4.0, rootLeadZ: 24, rootTrailZ: -25, tipX: 59, tipY: 3.6, tipLeadZ: -12, tipTrailZ: -27 },
    hTail: [16, 41, 3.8, 3.6, -28, -38, -47, -45],
    vTail: { twin: true, x: 16.5, cant: 10.5, baseY: 5.2, topY: 20.5, leadZ: -20, tipLeadZ: -33, tipTrailZ: -41, trailZ: -41 },
  }),
  j20: makeAirframe('Chengdu J-20', 'Extra-long dark stealth fuselage · Forward canards · Tailless delta + ventral strakes', ['#485159', '#6e7982', '#2f363c', '#465242'], {
    body: [74, -48, 9.6], intake: 26, engines: [-8.2, 8.2], intakeStyle: 'sideBox', intakeSpread: 1.38, flatBody: true,
    canards: [9.5, 26, 5.8, 32, 19, 17],
    wing: { rootX: 11.5, rootY: 3.6, rootLeadZ: 10, rootTrailZ: -34, tipX: 48, tipY: 3.2, tipLeadZ: -22, tipTrailZ: -36 },
    vTail: { twin: true, x: 13.5, cant: 9.0, baseY: 5.4, topY: 25, leadZ: -22, tipLeadZ: -38, tipTrailZ: -47, trailZ: -47 },
    ventralFins: [12, 0.2, -6.2, -26, -45],
  }),
  f35j: makeAirframe('F-35A Lightning II', 'Have Glass stealth grey · Wide DSI side intakes · Broad trapezoid wing · Gold canopy', ['#565e65', '#78828a', '#394047', '#584e38'], {
    body: [54, -41, 10.6], intake: 19, engines: [0], intakeStyle: 'sideBox', intakeX: 9.1, intakeScale: 0.79, flatBody: true, canopyZ: 31, noAntiGlare: true,
    spine: [14, -36, 10.6, 5.2],
    lerx: [24, 16, 12],
    wing: { rootX: 11.5, rootY: 3.8, rootLeadZ: 13, rootTrailZ: -19, tipX: 48, tipY: 3.4, tipLeadZ: -8, tipTrailZ: -21 },
    hTail: [11, 31, 3.6, 3.2, -27, -37, -43, -40],
    vTail: { twin: true, x: 11.5, cant: 11.0, baseY: 5.4, topY: 25.5, leadZ: -14, tipLeadZ: -30, tipTrailZ: -39, trailZ: -39 },
  }),
  f35g: makeAirframe('F-35A Luftwaffe', 'Have Glass gunmetal stealth · Wide DSI side intakes · Muscular dorsal spine', ['#525960', '#737c84', '#353b41', '#584e38'], {
    body: [54, -41, 10.6], intake: 19, engines: [0], intakeStyle: 'sideBox', intakeX: 9.1, intakeScale: 0.79, flatBody: true, canopyZ: 31, noAntiGlare: true,
    spine: [14, -36, 10.6, 5.2],
    lerx: [24, 16, 12],
    wing: { rootX: 11.5, rootY: 3.8, rootLeadZ: 13, rootTrailZ: -19, tipX: 48, tipY: 3.4, tipLeadZ: -8, tipTrailZ: -21 },
    hTail: [11, 31, 3.6, 3.2, -27, -37, -43, -40],
    vTail: { twin: true, x: 11.5, cant: 11.0, baseY: 5.4, topY: 25.5, leadZ: -14, tipLeadZ: -30, tipTrailZ: -39, trailZ: -39 },
  }),
  // France Tech Tree Additions (Tiers 1, 2, 5; Tiers 3–5 also feature Mirage III, Mirage 2000 & Rafale)
  d520: makeAirframe('Dewoitine D.520', 'Extra-long pointed French nose · Far-aft cockpit · Narrow deep belly cooler', ['#6e6850', '#4c5d4c', '#9eb4c2', '#334c57'], {
    body: [49, -39, 6.2], intake: 10, engines: [], prop: true, propShape: 'd520', propBlades: 3, bellyScoop: 'd520', canopyZ: 3, spine: [-9, -37, 7.6, 1.9],
    wing: { rootX: 4.0, rootY: 1.6, rootLeadZ: 16, rootTrailZ: -4, tipX: 43, tipY: 4.0, tipLeadZ: 9, tipTrailZ: -1 },
    hTail: [0, 17, 4.2, 4.2, -29, -33, -39, -38],
    vTail: { twin: false, x: 0, baseY: 4.0, topY: 21, leadZ: -23, tipLeadZ: -34, tipTrailZ: -40, trailZ: -40 },
  }),
  ouragan: makeAirframe('MD.450 Ouragan', 'French early jet · Straight wings · Nose intake · Tip tanks', ['#aeb6ba', '#d5dcdf', '#727b80', '#334c59'], {
    body: [47, -38, 8.2], intake: 36, engines: [0], openNoseIntake: true, tipTanks: true, canopyZ: 18,
    wing: { rootX: 6.5, rootY: 2.2, rootLeadZ: 12, rootTrailZ: -12, tipX: 45, tipY: 3.6, tipLeadZ: 2, tipTrailZ: -12 },
    hTail: [4, 21, 5.2, 5.2, -29, -34, -40, -38],
    vTail: { twin: false, x: 0, baseY: 5.5, topY: 26, leadZ: -18, tipLeadZ: -32, tipTrailZ: -40, trailZ: -39 },
  }),
  // Great Britain Tech Tree Additions (Tiers 1, 2, 3, 5; Tier 4 also features Tornado ADV)
  spitfire: makeAirframe('Spitfire Mk IX', 'Graceful slim Merlin nose · Curved elliptical wings · Underwing coolers & chin carb scoop · Oval fin', ['#56664f', '#7d8a90', '#9fb0ba', '#2e4652'], {
    body: [46, -42, 5.8], intake: 10, engines: [], prop: true, propShape: 'spitfire', propBlades: 4, ellipticalWing: true, roundedFin: true, chinRadiator: 'spitfire', wingRadiators: true, flushCanopy: true, canopyZ: 9, spine: [-6, -40, 7.6, 1.9],
    wing: { rootX: 4.0, rootY: 1.5, rootLeadZ: 21, rootTrailZ: -7, tipX: 52, tipY: 4.8, tipLeadZ: 8, tipTrailZ: -1 },
    hTail: [0, 18, 4.3, 4.3, -32, -36, -42, -41],
    vTail: { twin: false, x: 0, baseY: 4.0, topY: 21.5, leadZ: -26, tipLeadZ: -35, tipTrailZ: -43, trailZ: -43 },
  }),
  hunter: makeAirframe('Hawker Hunter F.6', 'RAF swept-wing jet · Flush wing-root intakes · Cruciform tail · 4× 30mm ADEN & Sabrinas', ['#4f5e4b', '#6d787e', '#9ba4aa', '#2d4452'], {
    body: [54, -43, 6.9], intake: 16, engines: [0], intakeStyle: 'wingRootJet', noseProbe: true, hunterDetails: true,
    plainExhaust: { y: 3.5, r: 2.55 }, sections: hunterSections, canopyZ: 24, canopyY: -0.65, canopyScale: 0.78,
    wing: { rootX: 5.8, rootY: 3.2, rootLeadZ: 15, rootTrailZ: -12, tipX: 43, tipY: 2.4, tipLeadZ: -11, tipTrailZ: -21 },
    hTail: [0, 19.5, 11.4, 11.2, -31, -38.5, -43.5, -40.5],
    vTail: { twin: false, x: 0, baseY: 5.2, topY: 27.5, leadZ: -18, tipLeadZ: -35, tipTrailZ: -43.5, trailZ: -42.5 },
  }),
  lightning: makeAirframe('EE Lightning F.6', 'Silver Mach 2 interceptor · Stacked twin Avon engines · Notched delta wing · Nose cone intake', ['#b4bec4', '#dce4e9', '#6e7880', '#334b57'], {
    body: [61, -45, 9.4], tallBody: 8.8, intake: 44, engines: [0], stackedEngines: [6.5, 0.3], noseIntake: true, wideNose: true, canopyZ: 28, canopyY: 1.5,
    spine: [6, -42, 12.2, 3.6],
    wing: { rootX: 8.8, rootY: 3.8, rootLeadZ: 16, rootTrailZ: -24, tipX: 44, tipY: 3.2, tipLeadZ: -24, tipTrailZ: -36 },
    hTail: [8, 25, 3.2, 2.8, -34, -44, -49, -46],
    vTail: { twin: false, x: 0, baseY: 7.4, topY: 32.5, leadZ: -16, tipLeadZ: -33, tipTrailZ: -44, trailZ: -44 },
    ventralFins: [0, -1.6, -6.2, -26, -43],
  }),
  harrier: makeAirframe('Sea Harrier FRS.1', 'Royal Navy V/STOL jump jet [H] · Huge curved side intakes · High drooping wings & drop tanks', ['#848f94', '#a5b0b5', '#5b656b', '#2e4049'], {
    body: [56, -50, 10.6], intake: 24, engines: [0], intakeStyle: 'harrierEars', harrierNose: true, vtolNozzles: true, outriggerPods: true, tanks: true, canopyZ: 32, canopyY: 1.8,
    lerx: [25, 15.2, 13],
    wing: { rootX: 8.6, rootY: 8.6, rootLeadZ: 16, rootTrailZ: -14, tipX: 48, tipY: 2.0, tipLeadZ: -8, tipTrailZ: -23 },
    hTail: [3.2, 21.5, 5.6, 5.2, -36, -44, -49, -47],
    vTail: { twin: false, x: 0, baseY: 5.8, topY: 30, leadZ: -24, tipLeadZ: -41, tipTrailZ: -47, trailZ: -48 },
  }),
  typhoonuk: makeAirframe('Typhoon FGR4', 'RAF pale barley-grey · Chin canards · Tall fin · Twin EJ200 engines', ['#8c959c', '#bac2c8', '#5c656c', '#334a57'], {
    body: [58, -43, 9.6], intake: 18, engines: [-6.5, 6.5], intakeStyle: 'chinRect', flatBody: true,
    canards: [6.5, 20, 5.8, 35, 25, 23],
    wing: { rootX: 10.5, rootY: 2.6, rootLeadZ: 12, rootTrailZ: -34, tipX: 47, tipY: 2.5, tipLeadZ: -22, tipTrailZ: -35 },
    vTail: { twin: false, x: 0, baseY: 6.2, topY: 32, leadZ: -15, tipLeadZ: -33, tipTrailZ: -42, trailZ: -42 },
  }),
  f35b: makeAirframe('F-35B Lightning', 'Royal Navy STOVL stealth · VTOL [H] · Wide DSI side intakes · Dorsal lift-fan hump', ['#5e6972', '#828e98', '#3e464e', '#584e38'], {
    body: [54, -41, 10.6], intake: 19, engines: [0], intakeStyle: 'sideBox', intakeX: 9.1, intakeScale: 0.79, flatBody: true, canopyZ: 31, noAntiGlare: true,
    spine: [16, -35, 11.4, 5.4],
    lerx: [24, 16, 12],
    wing: { rootX: 11.5, rootY: 3.8, rootLeadZ: 13, rootTrailZ: -19, tipX: 48, tipY: 3.4, tipLeadZ: -8, tipTrailZ: -21 },
    hTail: [11, 31, 3.6, 3.2, -27, -37, -43, -40],
    vTail: { twin: true, x: 11.5, cant: 11.0, baseY: 5.4, topY: 25.5, leadZ: -14, tipLeadZ: -30, tipTrailZ: -39, trailZ: -39 },
  }),
  // Special Gamemode: GROUND ATTACK FORCE (6 dedicated bombers & CAS aircraft)
  a10: makeAirframe('A-10 Warthog', 'USAF CAS tank-buster · Twin rear turbofans · H-tail · 30mm GAU-8 & 12× Mk 82', ['#6b7578', '#939da0', '#4d5659', '#314954'], {
    body: [54, -42, 7.6], intake: 0, engines: [], a10Details: true, canopyZ: 28, canopyY: 0.3,
    wing: { rootX: 6.4, rootY: 2.0, rootLeadZ: 14, rootTrailZ: -8, tipX: 54, tipY: 3.6, tipLeadZ: 10, tipTrailZ: -8 },
    hTail: [0, 24, 6.2, 6.2, -32, -33, -41, -41],
    vTail: { twin: true, x: 24, cant: 0, baseY: 4.5, topY: 24, leadZ: -30, tipLeadZ: -34, tipTrailZ: -42, trailZ: -42 },
  }),
  b2: makeAirframe('B-2 Spirit', 'USAF stealth flying wing · Sawtooth trailing edge · 24× Heavy JDAM Bombs', ['#3b4147', '#535b62', '#262b30', '#4d5a63'], {
    body: [42, -28, 12.0], intake: 0, engines: [], b2Details: true, flatBody: true, noAntiGlare: true, flushCanopy: true, canopyZ: 22, canopyY: -0.2,
    wing: { rootX: 9.0, rootY: 3.8, rootLeadZ: 34, rootTrailZ: -12, tipX: 66, tipY: 3.4, tipLeadZ: -18, tipTrailZ: -34 },
    vTail: null,
  }),
  tu95: makeAirframe('Tu-95 Bear', 'Soviet strategic turboprop bomber · 4× Swept NK-12 props · 20× FAB-500 Bombs', ['#a8b0b4', '#cfd7db', '#6e767b', '#2e4552'], {
    body: [72, -56, 8.2], intake: 0, engines: [], prop: true, propBlades: 4, tu95Details: true, canopyZ: 48, canopyY: -0.2,
    propPoints: [[-31.5, 4.0, 6.5], [-16.5, 4.6, 19.0], [16.5, 4.6, 19.0], [31.5, 4.0, 6.5]],
    wing: { rootX: 7.4, rootY: 5.0, rootLeadZ: 22, rootTrailZ: -6, tipX: 66, tipY: 4.0, tipLeadZ: -18, tipTrailZ: -30 },
    hTail: [0, 26, 5.2, 5.2, -39, -50, -56, -54],
    vTail: { twin: false, x: 0, baseY: 6.5, topY: 34, leadZ: -26, tipLeadZ: -46, tipTrailZ: -56, trailZ: -55 },
  }),
  su25: makeAirframe('Su-25 Frogfoot', 'Soviet armored CAS jet · Shoulder wings · Twin cheek engines · 12× FAB-250 Bombs', ['#5d6851', '#8b7d5c', '#6e8c9c', '#2e4552'], {
    body: [52, -40, 7.8], intake: 14, engines: [-5.8, 5.8], intakeStyle: 'sideBox', intakeX: 7.8, intakeScale: 0.72, canopyZ: 25,
    wing: { rootX: 6.6, rootY: 6.0, rootLeadZ: 14, rootTrailZ: -9, tipX: 46, tipY: 4.2, tipLeadZ: -3, tipTrailZ: -15 },
    hTail: [0, 21, 5.0, 5.0, -30, -37, -42, -40],
    vTail: { twin: false, x: 0, baseY: 5.4, topY: 26, leadZ: -18, tipLeadZ: -32, tipTrailZ: -41, trailZ: -40 },
  }),
  canberra: makeAirframe('EE Canberra', 'RAF twin-jet tactical bomber · Broad straight wings · 14× 1,000 lb Bombs', ['#b4bcc4', '#ced5dc', '#7d868e', '#2e4652'], {
    body: [58, -46, 7.8], intake: 0, engines: [], canberraDetails: true, roundedFin: true, canopyZ: 34, canopyY: 0.2,
    wing: { rootX: 6.6, rootY: 3.4, rootLeadZ: 18, rootTrailZ: -12, tipX: 54, tipY: 4.0, tipLeadZ: 10, tipTrailZ: -10 },
    hTail: [0, 22, 5.6, 7.2, -34, -39, -46, -45],
    vTail: { twin: false, x: 0, baseY: 5.4, topY: 27, leadZ: -24, tipLeadZ: -36, tipTrailZ: -46, trailZ: -46 },
  }),
  baeharrier: makeAirframe('BAE Harrier II', 'RAF V/STOL ground-attack jet [H] · Big curved intakes · 10× Paveway Bombs', ['#48525a', '#646e76', '#323a42', '#263640'], {
    body: [56, -50, 10.6], intake: 24, engines: [0], intakeStyle: 'harrierEars', harrierNose: true, vtolNozzles: true, outriggerPods: true, tanks: true, canopyZ: 32, canopyY: 1.8,
    lerx: [25, 15.2, 13],
    wing: { rootX: 8.6, rootY: 8.6, rootLeadZ: 16, rootTrailZ: -14, tipX: 50, tipY: 1.8, tipLeadZ: -9, tipTrailZ: -24 },
    hTail: [3.2, 21.5, 5.6, 5.2, -36, -44, -49, -47],
    vTail: { twin: false, x: 0, baseY: 5.8, topY: 30, leadZ: -24, tipLeadZ: -41, tipTrailZ: -47, trailZ: -48 },
  }),
};

const playerModelScale = 0.36;
// Approximate model targets in metres: length, extended span, propeller diameter.
// Dimensions vary by subvariant, probe and wingtip equipment.
const airframeDimensions = {
  p51: [9.83, 11.28, 3.40], f4u: [10.26, 12.50, 4.01], p38: [11.53, 15.85, 3.51],
  yak3: [8.49, 9.20, 3.0], yak9: [8.66, 9.74, 3.0], p40: [9.66, 11.38, 3.36],
  a6m5: [9.12, 11, 3.05], j22: [7.80, 10, 3.0], bf109: [8.95, 9.92, 3.0],
  fw190: [10.19, 10.51, 3.5], d520: [8.6, 10.2, 3.0], spitfire: [12.4, 14.5, 4.1],
  me262: [10.60, 12.60], me163: [17.20, 17.20], f86: [11.4, 11.31], f86jp: [11.4, 11.92],
  f9f5: [11.84, 11.58], mig15: [10.11, 10.08], j5: [11.36, 9.63], j29: [10.23, 11],
  ouragan: [10.74, 13.16], hunter: [13.98, 10.26], lightning: [16.84, 10.62],
  f104: [16.66, 6.68], f4: [19.2, 11.71], f4ej: [19.2, 11.71], f4f: [19.2, 11.71],
  mig21: [14.7, 7.15], j7: [14.89, 8.32], f5e: [14.68, 8.13], f1: [17.86, 7.88],
  mirage3: [15.03, 8.22], mirage2000: [14.36, 9.13], draken: [15.35, 9.42],
  viggen: [16.40, 10.60], harrier: [14.5, 9.6], mig23: [16.70, 13.97], tornado: [18.62, 13.91],
  f14: [19.10, 19.55], f15: [19.44, 13], f15j: [19.44, 13], f16: [14.8, 9.8],
  f2a: [15.52, 11.13], fa18: [18.31, 13.62], mig29: [17.32, 11.36], mig29g: [17.32, 11.36],
  su27: [21.9, 14.7], mig31: [22.69, 13.46], j10: [16.9, 9.75], j15: [21.9, 14.7],
  j16: [21.9, 14.7], gripen: [14.10, 8.40], gripenE: [15.2, 8.6], rafale: [15.30, 10.90],
  typhoon: [15.96, 10.95], typhoonuk: [15.96, 10.95], f22: [18.9, 13.6],
  su57: [20.1, 14.1], j20: [21.2, 13.01], f35j: [15.7, 10.7], f35g: [15.7, 10.7], f35b: [15.6, 10.7],
  a10: [16.26, 17.53], b2: [20.5, 34.0], tu95: [28.0, 32.0, 5.2], su25: [15.53, 14.36], canberra: [19.96, 19.51], baeharrier: [14.5, 10.6],
};
// Approximate parked heights, metres. Fit the fin and gear separately so
// a shorter aircraft keeps a full-size cockpit and a round engine outlet.
const jetHeightM = {
  me262: 3.83, me163: 4.15, f86: 4.49, f86jp: 4.49, f9f5: 4.65, mig15: 3.7,
  j5: 3.8, j29: 3.75, ouragan: 4.14, hunter: 4.01, lightning: 5.97,
  f104: 4.09, f4: 5.5, f4ej: 5.5, f4f: 5.5, mig21: 4.12, j7: 4.1,
  f5e: 4.08, f1: 4.48, mirage3: 4.5, mirage2000: 5.2, draken: 3.89,
  viggen: 5.9, harrier: 3.71, mig23: 4.82, tornado: 5.95, f14: 4.88,
  f15: 5.63, f15j: 5.63, f16: 4.8, f2a: 4.96, fa18: 4.88, mig29: 4.73,
  mig29g: 4.73, su27: 5.93, mig31: 6.15, j10: 5.7, j15: 5.92, j16: 5.93,
  gripen: 4.5, gripenE: 4.5, rafale: 5.3, typhoon: 5.28, typhoonuk: 5.28,
  f22: 5.08, su57: 4.6, j20: 4.69, f35j: 4.38, f35g: 4.38, f35b: 4.36,
  a10: 4.47, b2: 4.2, tu95: 6.2, su25: 4.80, canberra: 4.77, baeharrier: 3.71,
};

function fitGearAndTail(model, heightM) {
  const gear = model.gear;
  if (model.prop) {
    const hubY = model.propPoints[0][1];
    gear.drop = Math.max(gear.drop, model.propRadius - hubY - gear.wheelR + 1.5);
    return;
  }
  const height = heightM * 2.16 / model.flightScale;
  const tail = model.mesh.slice(model.tailStart, model.tailEnd);
  if (!tail.length) return;
  const top = Math.max(...tail.map(p => p[1]));
  const reduction = Math.max(0, top + gear.drop + gear.wheelR * 1.15 - height);
  const shorten = Math.min(gear.drop - 7.5, reduction * 0.36);
  gear.drop -= shorten;
  gear.noseDrop -= shorten;
  const root = 4.4;
  const ratio = clamp((height - gear.drop - gear.wheelR * 1.15 - root) / (top - root), 0.5, 1.1);
  for (const p of tail) if (p[1] > root) p[1] = root + (p[1] - root) * ratio;
}

const gearSpecs = {
  // Tier 1 · WWII Taildraggers (long forward main gear struts + small rear tailwheel)
  p51:   { drop: 12.2, mainX: 16, mainZ: 9,   noseZ: -35, taildragger: true, wheelR: 2.7, noseWheelR: 1.3 },
  f4u:   { drop: 10.4, mainX: 19, mainZ: 10, rootFrac: 0.96, rootY: -2.4, noseZ: -35, taildragger: true, wheelR: 2.8, noseWheelR: 1.3 },
  p38:   { drop: 11.4, noseDrop: 11.8, mainX: 17.5, mainZ: 4, noseZ: 28, wheelR: 2.7, noseWheelR: 2.2 },
  yak3:  { drop: 10.6, mainX: 13, mainZ: 8,   noseZ: -33, taildragger: true, wheelR: 2.5, noseWheelR: 1.2 },
  yak9:  { drop: 11.2, mainX: 14, mainZ: 9,   noseZ: -35, taildragger: true, wheelR: 2.6, noseWheelR: 1.2 },
  p40:   { drop: 11.4, mainX: 14, mainZ: 9,   noseZ: -35, taildragger: true, wheelR: 2.6, noseWheelR: 1.3 },
  a6m5:  { drop: 11.2, mainX: 15, mainZ: 9,   noseZ: -35, taildragger: true, wheelR: 2.5, noseWheelR: 1.2 },
  j22:   { drop: 4.8,  mainX: 8.2, mainZ: 7,  noseZ: -26, taildragger: true, wheelR: 1.75, noseWheelR: 0.95 },
  bf109: { drop: 11.8, mainX: 11, mainZ: 9,   noseZ: -34, taildragger: true, wheelR: 2.6, noseWheelR: 1.2 },
  fw190: { drop: 12.8, mainX: 16, mainZ: 9,   noseZ: -35, taildragger: true, wheelR: 2.8, noseWheelR: 1.3 },
  // Tier 2 · Early Jets (short-to-medium tricycle gear)
  me262: { drop: 9.0,  noseDrop: 9.6,  mainX: 11, mainZ: -4,  noseZ: 30, wheelR: 2.7, noseWheelR: 2.0 },
  j29:   { drop: 9.4,  noseDrop: 10.0, mainX: 10, mainZ: -6,  noseZ: 24, wheelR: 2.6, noseWheelR: 2.0 },
  mig15: { drop: 9.8,  noseDrop: 10.2, mainX: 14, mainZ: -6,  noseZ: 25, wheelR: 2.7, noseWheelR: 2.0 },
  j5:    { drop: 10.2, noseDrop: 10.5, mainX: 14, mainZ: -6,  noseZ: 27, wheelR: 2.7, noseWheelR: 2.0 },
  f86:   { drop: 10.4, noseDrop: 10.8, mainX: 13, mainZ: -6,  noseZ: 28, wheelR: 2.8, noseWheelR: 2.1 },
  f86jp: { drop: 10.4, noseDrop: 10.8, mainX: 13, mainZ: -6,  noseZ: 28, wheelR: 2.8, noseWheelR: 2.1 },
  me163: { drop: 5.0, mainX: 9.2, mainZ: 7, noseZ: -25, noGear: true, dollyWheels: true, wheelR: 4.4, noseWheelR: 1.5 },
  f9f5:  { drop: 10.8, noseDrop: 11.0, mainX: 14, mainZ: -5,  noseZ: 28, wheelR: 2.9, noseWheelR: 2.2 },
  // Tier 3 · Early Supersonics
  f5e:   { drop: 10.0, noseDrop: 10.4, mainX: 12, mainZ: -10, noseZ: 27, wheelR: 2.7, noseWheelR: 2.0 },
  f1:    { drop: 11.2, noseDrop: 11.5, mainX: 11, mainZ: -10, noseZ: 28, wheelR: 2.8, noseWheelR: 2.1 },
  draken:{ drop: 11.4, noseDrop: 12.2, mainX: 13, mainZ: -14, noseZ: 27, wheelR: 2.8, noseWheelR: 2.1 },
  mirage3:{ drop: 11.6, noseDrop: 12.0, mainX: 13, mainZ: -14, noseZ: 26, wheelR: 2.9, noseWheelR: 2.1 },
  mig21: { drop: 11.8, noseDrop: 12.0, mainX: 13, mainZ: -10, noseZ: 28, wheelR: 3.0, noseWheelR: 2.2 },
  j7:    { drop: 11.8, noseDrop: 12.0, mainX: 13, mainZ: -10, noseZ: 28, wheelR: 3.0, noseWheelR: 2.2 },
  f104:  { drop: 12.4, noseDrop: 12.6, mainX: 10, mainZ: -11, noseZ: 34, wheelR: 2.8, noseWheelR: 2.1 },
  f4:    { drop: 12.8, noseDrop: 13.8, mainX: 16, mainZ: -11, noseZ: 30, wheelR: 3.2, noseWheelR: 2.4 },
  f4ej:  { drop: 12.8, noseDrop: 13.8, mainX: 16, mainZ: -11, noseZ: 30, wheelR: 3.2, noseWheelR: 2.4 },
  f4f:   { drop: 12.8, noseDrop: 13.8, mainX: 16, mainZ: -11, noseZ: 30, wheelR: 3.2, noseWheelR: 2.4 },
  mig23: { drop: 13.4, noseDrop: 13.2, mainX: 12, mainZ: -11, noseZ: 30, wheelR: 3.2, noseWheelR: 2.3 },
  // Tier 4–5 · Modern & Advanced Fighters
  gripen:{ drop: 10.6, noseDrop: 11.0, mainX: 11, mainZ: -12, noseZ: 25, wheelR: 2.8, noseWheelR: 2.1 },
  gripenE:{ drop: 10.8, noseDrop: 11.2, mainX: 12, mainZ: -12, noseZ: 26, wheelR: 2.9, noseWheelR: 2.1 },
  f16:   { drop: 11.0, noseDrop: 11.2, mainX: 10, mainZ: -10, noseZ: 11, wheelR: 2.9, noseWheelR: 2.1 },
  f2a:   { drop: 11.2, noseDrop: 11.4, mainX: 10, mainZ: -10, noseZ: 21, wheelR: 2.9, noseWheelR: 2.1 },
  j10:   { drop: 11.5, noseDrop: 11.8, mainX: 12, mainZ: -12, noseZ: 22, wheelR: 3.0, noseWheelR: 2.2 },
  mirage2000:{ drop: 11.6, noseDrop: 12.0, mainX: 13, mainZ: -14, noseZ: 26, wheelR: 2.9, noseWheelR: 2.1 },
  typhoon:{ drop: 11.6, noseDrop: 12.0, mainX: 14, mainZ: -12, noseZ: 24, wheelR: 3.0, noseWheelR: 2.2 },
  rafale:{ drop: 11.8, noseDrop: 12.4, mainX: 13, mainZ: -12, noseZ: 26, wheelR: 3.0, noseWheelR: 2.2 },
  mig29: { drop: 12.2, noseDrop: 12.4, mainX: 13, mainZ: -10, noseZ: 26, wheelR: 3.1, noseWheelR: 2.3 },
  mig29g:{ drop: 12.2, noseDrop: 12.4, mainX: 13, mainZ: -10, noseZ: 26, wheelR: 3.1, noseWheelR: 2.3 },
  tornado:{ drop: 12.2, noseDrop: 12.5, mainX: 12, mainZ: -11, noseZ: 29, wheelR: 3.2, noseWheelR: 2.3 },
  f15:   { drop: 10.6, noseDrop: 11.4, mainX: 8.2, mainZ: -9, noseZ: 31, wheelR: 2.85, noseWheelR: 2.1 },
  f15j:  { drop: 10.6, noseDrop: 11.4, mainX: 8.2, mainZ: -9, noseZ: 31, wheelR: 2.85, noseWheelR: 2.1 },
  fa18:  { drop: 12.8, noseDrop: 13.0, mainX: 14, mainZ: -11, noseZ: 29, wheelR: 3.2, noseWheelR: 2.4 },
  viggen:{ drop: 13.0, noseDrop: 13.4, mainX: 15, mainZ: -13, noseZ: 27, wheelR: 3.2, noseWheelR: 2.3 },
  f14:   { drop: 13.4, noseDrop: 13.8, mainX: 19, mainZ: -11, noseZ: 29, wheelR: 3.4, noseWheelR: 2.5 },
  su27:  { drop: 14.2, noseDrop: 14.4, mainX: 16, mainZ: -12, noseZ: 31, wheelR: 3.5, noseWheelR: 2.5 },
  j15:   { drop: 14.2, noseDrop: 14.4, mainX: 16, mainZ: -12, noseZ: 31, wheelR: 3.5, noseWheelR: 2.5 },
  j16:   { drop: 14.4, noseDrop: 14.6, mainX: 16, mainZ: -12, noseZ: 31, wheelR: 3.6, noseWheelR: 2.5 },
  mig31: { drop: 14.8, noseDrop: 14.8, mainX: 15, mainZ: -13, noseZ: 34, wheelR: 3.6, noseWheelR: 2.6 },
  f22:   { drop: 12.4, noseDrop: 12.8, mainX: 14, mainZ: -11, noseZ: 28, wheelR: 3.2, noseWheelR: 2.4 },
  su57:  { drop: 13.6, noseDrop: 14.0, mainX: 16, mainZ: -12, noseZ: 30, wheelR: 3.4, noseWheelR: 2.5 },
  d520:      { drop: 11.2, mainX: 13, mainZ: 8,  noseZ: -34, taildragger: true, wheelR: 2.5, noseWheelR: 1.2 },
  ouragan:   { drop: 10.2, noseDrop: 10.6, mainX: 13, mainZ: -6, noseZ: 26, wheelR: 2.7, noseWheelR: 2.0 },
  spitfire:  { drop: 11.6, mainX: 12, mainZ: 9,  noseZ: -35, taildragger: true, wheelR: 2.6, noseWheelR: 1.2 },
  hunter:    { drop: 10.6, noseDrop: 11.0, mainX: 14, mainZ: -8, noseZ: 30, wheelR: 2.8, noseWheelR: 2.1 },
  lightning: { drop: 12.0, noseDrop: 12.4, mainX: 14, mainZ: -12, noseZ: 30, wheelR: 3.0, noseWheelR: 2.2 },
  harrier:   { drop: 11.2, noseDrop: 11.6, mainX: 18, mainZ: -8,  noseZ: 24, wheelR: 2.8, noseWheelR: 2.1 },
  typhoonuk: { drop: 11.6, noseDrop: 12.0, mainX: 14, mainZ: -12, noseZ: 24, wheelR: 3.0, noseWheelR: 2.2 },
  f35b:      { drop: 11.8, noseDrop: 12.2, mainX: 13, mainZ: -11, noseZ: 25, wheelR: 3.0, noseWheelR: 2.2 },
  j20:   { drop: 13.2, noseDrop: 13.6, mainX: 15, mainZ: -12, noseZ: 31, wheelR: 3.3, noseWheelR: 2.4 },
  f35j:  { drop: 12.0, noseDrop: 12.4, mainX: 13, mainZ: -10, noseZ: 26, wheelR: 3.1, noseWheelR: 2.3 },
  f35g:  { drop: 12.0, noseDrop: 12.4, mainX: 13, mainZ: -10, noseZ: 26, wheelR: 3.1, noseWheelR: 2.3 },
  a10:   { drop: 11.4, noseDrop: 11.6, mainX: 16, mainZ: -4,  noseZ: 30, wheelR: 3.2, noseWheelR: 2.4 },
  b2:    { drop: 11.8, noseDrop: 12.0, mainX: 18, mainZ: -6,  noseZ: 24, wheelR: 3.4, noseWheelR: 2.5 },
  tu95:  { drop: 13.8, noseDrop: 14.2, mainX: 17, mainZ: -4,  noseZ: 44, wheelR: 3.8, noseWheelR: 2.8 },
  su25:  { drop: 10.8, noseDrop: 11.2, mainX: 13, mainZ: -6,  noseZ: 26, wheelR: 3.0, noseWheelR: 2.2 },
  canberra:{ drop: 11.2, noseDrop: 11.4, mainX: 16, mainZ: -4, noseZ: 34, wheelR: 3.2, noseWheelR: 2.3 },
  baeharrier:{ drop: 11.2, noseDrop: 11.6, mainX: 18, mainZ: -8, noseZ: 24, wheelR: 2.8, noseWheelR: 2.1 },
};
  // Per-aircraft unique squadron stickers, nose art, checkerboards, & tactical stripes
  const planeStickers = {
    // Tier 1 · WWII Props
    p51:   { noseBand: ['#d92c28', '#d92c28'], bodyBand: ['#d92c28', '#d92c28'], tailBand: '#d92c28', wingStripe: '#d92c28' },
    f4u:   { noseBand: ['#f2f4f7', '#e8c43a'], bodyBand: ['#f2f4f7', '#f2f4f7'], tailBand: '#f2f4f7', wingStripe: '#e8c43a' },
    p38:   { noseBand: ['#f5c82e', '#1c1f22'], tailBand: '#f5c82e', wingStripe: '#f5c82e' },
    p40:   { sharkMouth: true, noseBand: ['#d9322c', '#f5f2e6'], bodyBand: ['#f5f2e6', '#d9322c'], tailBand: '#d9322c' },
    yak3:  { noseBand: ['#d63232', '#f2f4f5'], sideStripe: '#f2f4f5', tailBand: '#d63232', wingStripe: '#d63232' },
    yak9:  { noseBand: ['#d63232', '#f2f4f5'], sideStripe: '#d63232', lightningBolt: true, tailBand: '#d63232', wingStripe: '#f2f4f5' },
    a6m5:  { bodyBand: ['#d92b34', '#f2f4ee'], tailBand: '#d92b34', wingStripe: '#f2c835' },
    j22:   { noseBand: ['#2b63a8', '#f5ce38'], bodyBand: ['#f5ce38', '#2b63a8'], tailBand: '#f5ce38' },
    bf109: { noseBand: ['#f2c835', '#f2c835'], bodyBand: ['#f0f2f0', '#232629'], tailBand: '#f2c835', wingStripe: '#f2c835' },
    fw190: { noseBand: ['#f2c835', '#d9322c'], bodyBand: ['#d9322c', '#f2f4f5'], tailBand: '#d9322c', wingStripe: '#f2f4f5' },
    // Tier 2 · Early Jets
    f86:   { bodyBand: ['#f5c82e', '#1c1f22'], tailBand: '#f5c82e', wingStripe: '#f5c82e' },
    f86jp: { bodyBand: ['#d92b34', '#f2f4f0'], tailBand: '#d92b34', wingStripe: '#f5c82e' },
    me163: { noseBand: ['#f2c835', '#d9322c'], tailBand: '#d9322c', wingStripe: '#f2c835' },
    f9f5:  { noseBand: ['#f2f4f7', '#d9322c'], tailBand: '#f5c82e', wingStripe: '#f2f4f7' },
    mig15: { noseBand: ['#d63232', '#d63232'], sideStripe: '#d63232', tailBand: '#d63232' },
    j5:    { noseBand: ['#d63232', '#f2c835'], sideStripe: '#f2c835', tailBand: '#d63232' },
    j29:   { noseBand: ['#f2c835', '#2b63a8'], bodyBand: ['#f2c835', '#2b63a8'], tailBand: '#f2c835' },
    me262: { noseBand: ['#d9322c', '#f2f4f0'], bodyBand: ['#f2c835', '#222629'], tailBand: '#f2c835' },
    hunter:{ noseBand: ['#2b5ea8', '#d9322c'], tailBand: '#d9322c', wingStripe: '#f5c82e' },
    // Tier 3 · Early Supersonics
    f4:    { sharkMouth: true, noseChecker: ['#1c1f22', '#f5c82e'], tailBand: '#d9322c', wingStripe: '#f5c82e' },
    f4ej:  { bodyBand: ['#2b6cb0', '#f2f4f7'], tailBand: '#f5c82e', wingStripe: '#d92b34' },
    f4f:   { noseBand: ['#e87d2e', '#1e2226'], tailBand: '#e87d2e', wingStripe: '#f2f4f0' },
    mig21: { noseBand: ['#d63232', '#f2f4f0'], sideStripe: '#d63232', tailBand: '#f5c82e' },
    j7:    { noseBand: ['#d63232', '#f5c82e'], sideStripe: '#f5c82e', tailBand: '#d63232' },
    f104:  { noseBand: ['#e8682c', '#f2f4f0'], bodyBand: ['#e8682c', '#1f2326'], tailBand: '#e8682c', wingStripe: '#e8682c' },
    draken:{ bodyBand: ['#f2c835', '#2b63a8'], tailBand: '#f2c835', wingStripe: '#f2c835' },
    f1:    { noseBand: ['#d9322c', '#f2f4f0'], tailBand: '#2b6cb0', wingStripe: '#f2c835' },
    mirage3:{ noseBand: ['#2b5ea8', '#f2f4f7'], tailBand: '#d9322c', wingStripe: '#f2c835' },
    f5e:   { noseBand: ['#d9322c', '#f2f4f0'], sideStripe: '#f5c82e', tailBand: '#d9322c' },
    mig23: { noseBand: ['#d63232', '#f5c82e'], tailBand: '#d63232' },
    // Tier 4–5 · Modern & Advanced Fighters
    f16:   { noseBand: ['#d9322c', '#f2f4f7'], sideStripe: '#2b63a8', tailBand: '#d9322c', wingStripe: '#f2f4f7' },
    f14:   { noseChecker: ['#1a1d21', '#f5c82e'], tailBand: '#f5c82e', wingStripe: '#f5c82e' },
    f15:   { sideStripe: '#2b6cb0', tailBand: '#f5c82e', wingStripe: '#2b6cb0' },
    f15j:  { sideStripe: '#d92b34', tailBand: '#2b6cb0', wingStripe: '#f2f4f7' },
    f2a:   { noseBand: ['#f2f4f7', '#d92b34'], tailBand: '#f5c82e', wingStripe: '#f2f4f7' },
    mig29: { sideStripe: '#2b6cb0', tailBand: '#d63232', wingStripe: '#f2f4f0' },
    mig29g:{ noseBand: ['#f5c82e', '#1e2226'], tailBand: '#d9322c', wingStripe: '#f5c82e' },
    su27:  { noseBand: ['#f2f4f7', '#2b6cb0'], sideStripe: '#3a90d6', tailBand: '#d63232', wingStripe: '#f2f4f7' },
    mig31: { noseBand: ['#d63232', '#f2f4f7'], tailBand: '#d63232', wingStripe: '#d63232' },
    j10:   { noseBand: ['#d63232', '#f5c82e'], sideStripe: '#f5c82e', tailBand: '#d63232' },
    j15:   { noseBand: ['#f2f4f7', '#f5c82e'], sideStripe: '#2b6cb0', tailBand: '#f5c82e' },
    j16:   { sideStripe: '#d63232', tailBand: '#f5c82e', wingStripe: '#d63232' },
    viggen:{ bodyBand: ['#f2c835', '#2b63a8'], tailBand: '#f2c835', wingStripe: '#f2c835' },
    gripen:{ noseBand: ['#2b63a8', '#f2c835'], tailBand: '#f2c835', wingStripe: '#2b63a8' },
    gripenE:{ noseBand: ['#2b63a8', '#f2c835'], sideStripe: '#f2c835', tailBand: '#2b63a8', wingStripe: '#f2c835' },
    typhoon:{ noseBand: ['#1e2226', '#d9322c'], sideStripe: '#f5c82e', tailBand: '#d9322c', wingStripe: '#f5c82e' },
    mirage2000:{ sideStripe: '#2b5ea8', tailBand: '#d9322c', wingStripe: '#f2f4f7' },
    tornado:{ noseBand: ['#e87d2e', '#1e2226'], tailBand: '#d9322c', wingStripe: '#e87d2e' },
    rafale:{ noseBand: ['#2b5ea8', '#f2f4f7'], sideStripe: '#d9322c', tailBand: '#2b5ea8' },
    fa18:  { noseChecker: ['#1c1f22', '#f5c82e'], sideStripe: '#d9322c', tailBand: '#f5c82e', wingStripe: '#f2f4f7' },
    f22:   { sideStripe: '#95a5b2', tailBand: '#2b5ea8', wingStripe: '#d8e0e6' },
    su57:  { pixelCamo: ['#394f65', '#e4e9ed', '#94a8ba'] },
    j20:   { sideStripe: '#d63232', tailBand: '#f5c82e', wingStripe: '#d63232' },
    f35j:  { noseBand: ['#d92b34', '#f2f4f7'], tailBand: '#2b5ea8', wingStripe: '#f2f4f7' },
    f35g:  { noseBand: ['#1e2226', '#d9322c'], tailBand: '#f5c82e', wingStripe: '#d9322c' },
    a10:   { sharkMouth: true, tailBand: '#f5c82e', wingStripe: '#d9322c' },
    b2:    { tailBand: '#5e666e' },
    tu95:  { noseBand: ['#d63232', '#f2f4f7'], tailBand: '#d63232', wingStripe: '#d63232' },
    su25:  { sharkMouth: true, tailBand: '#d63232', wingStripe: '#f5c82e' },
    canberra:{ noseBand: ['#2b5ea8', '#d9322c'], tailBand: '#d9322c', wingStripe: '#f5c82e' },
    baeharrier:{ noseBand: ['#2b5ea8', '#d9322c'], tailBand: '#d9322c', wingStripe: '#f2f4f7' },
  };

  function shadeHex(hex, factor = 0.65) {
    const clean = /^#[0-9a-f]{6}$/i.test(hex) ? hex : '#f5ce38';
    const ch = i => clamp(Math.round(Number.parseInt(clean.slice(i, i + 2), 16) * factor), 0, 255).toString(16).padStart(2, '0');
    return `#${ch(1)}${ch(3)}${ch(5)}`;
  }

  const factoryPatterns = {
    su27: { name: 'Flanker Blue', spec: { flanker: '#547fa4' }, custom: 'flanker' },
    su57: { name: 'Blue/White Digital Camo', spec: planeStickers.su57, custom: 'pixelCustom' },
  };

  function customStickerSpec(id, preset, col) {
    const c = /^#[0-9a-f]{6}$/i.test(col) ? col : '#f5ce38';
    const darkC = shadeHex(c, 0.56);
    const customCol = c.toLowerCase() !== '#f5ce38';
    if (preset === 'none') return factoryPatterns[id]?.spec ?? null;
    // The reference scheme must not inherit a previous sticker's color.
    if (preset === 'pixelCustom') return id === 'su57' ? { pixelCamo: [c, '#eff5f8', darkC] } : null;
    if (preset === 'flanker') return id === 'su27' ? { flanker: customCol ? c : '#547fa4' } : null;
    if (!preset || preset === 'default') {
      const base = planeStickers[id];
      if (!base) return { noseBand: [c, '#f2f4f7'], sideStripe: c, tailBand: c, wingStripe: c };
      if (!customCol) return base;
      const tinted = { ...base };
      if (tinted.noseChecker) tinted.noseChecker = [c, tinted.noseChecker[1] === '#1a1d21' ? '#1a1d21' : '#f4f6f8'];
      if (tinted.noseBand) tinted.noseBand = [c, '#f4f6f8'];
      if (tinted.bodyBand) tinted.bodyBand = [c, darkC];
      if (tinted.sideStripe) tinted.sideStripe = c;
      if (tinted.tailBand) tinted.tailBand = c;
      if (tinted.wingStripe) tinted.wingStripe = c;
      if (tinted.tigerStripes) tinted.tigerStripes = ['#1b1e22', c];
      if (tinted.invasionStripes) tinted.invasionColor = c;
      return tinted;
    }
    if (preset === 'checkered') return { noseChecker: [c, '#f4f6f8'], bodyBand: [c, '#1c1f24'], tailBand: c, wingStripe: c };
    if (preset === 'shark') return { sharkMouth: true };
    if (preset === 'lightning') return { noseBand: [c, '#f2f4f7'], sideStripe: c, lightningBolt: true, tailBand: c, wingStripe: c };
    if (preset === 'invasion') return { invasionStripes: true, invasionColor: customCol ? c : null, tailBand: c, wingStripe: c };
    if (preset === 'ace') return { noseBand: [c, darkC], sideStripe: c, lightningBolt: true, tailBand: c, wingStripe: c };
    if (preset === 'tigers') return { tigerStripes: ['#1b1e22', c], tailBand: c, wingStripe: c };
    return planeStickers[id] ?? { sideStripe: c, tailBand: c, wingStripe: c };
  }

  function addPlaneStickers(model, id, overrideSpec = undefined, xScale = 1) {
    const st = overrideSpec === undefined ? planeStickers[id] : overrideSpec;
    const secs = model.bodySections;
    const prof = model.profile;
    if (!st || !secs || !prof) return;
    const sampleBody = zTarget => sampleSection(secs, zTarget);
    const pushStickerQuad = (pts, hex, wing = null) => {
      const s = model.mesh.length;
      for (const [px, py, pz] of pts) model.mesh.push([px * xScale, py, pz]);
      model.faces.push([[s, s + 1, s + 2, s + 3], 0, wing, 'sticker', false, hex]);
      model.faceColors.push(hex);
    };
    const addRingBand = (z1, z2, colA, colB = colA, checker = false) => {
      const r1 = sampleBody(z1), r2 = sampleBody(z2);
      const sides = 16;
      const pad = 1.032;
      const rows = checker ? 3 : 1;
      for (let row = 0; row < rows; row++) {
        const tA = row / rows, tB = (row + 1) / rows;
        const mix = (a, b, t) => a + (b - a) * t;
        const yA = mix(r1[1], r2[1], tA), zA = mix(z1, z2, tA), wA = mix(r1[3], r2[3], tA) * pad, hA = mix(r1[4], r2[4], tA) * pad;
        const yB = mix(r1[1], r2[1], tB), zB = mix(z1, z2, tB), wB = mix(r1[3], r2[3], tB) * pad, hB = mix(r1[4], r2[4], tB) * pad;
        for (let i = 0; i < sides; i++) {
          const a0 = (i + 0.5) * Math.PI * 2 / sides;
          const a1 = (i + 1.5) * Math.PI * 2 / sides;
          const hex = checker ? ((i + row) % 2 === 0 ? colA : colB) : (i % 2 === 0 ? colA : colB);
          pushStickerQuad([
            [Math.cos(a0) * wA, yA + Math.sin(a0) * hA, zA],
            [Math.cos(a0) * wB, yB + Math.sin(a0) * hB, zB],
            [Math.cos(a1) * wB, yB + Math.sin(a1) * hB, zB],
            [Math.cos(a1) * wA, yA + Math.sin(a1) * hA, zA],
          ], hex);
        }
      }
    };
    const surfBody = (z, ang, pad = 1.034) => {
      const r = sampleBody(z);
      return [Math.cos(ang) * r[3] * pad, r[1] + Math.sin(ang) * r[4] * pad, z];
    };
    const interpWing = t => {
      const w = prof.wing;
      if (w.kink) {
        const [kx, ky, kLead, kTrail] = w.kink;
        const kinkT = (kx - w.rootX) / Math.max(1, w.tipX - w.rootX);
        if (t <= kinkT) {
          const u = t / Math.max(0.01, kinkT);
          return [w.rootX + (kx - w.rootX) * u, w.rootY + (ky - w.rootY) * u, w.rootLeadZ + (kLead - w.rootLeadZ) * u, w.rootTrailZ + (kTrail - w.rootTrailZ) * u];
        }
        const u = (t - kinkT) / Math.max(0.01, 1 - kinkT);
        return [kx + (w.tipX - kx) * u, ky + (w.tipY - ky) * u, kLead + (w.tipLeadZ - kLead) * u, kTrail + (w.tipTrailZ - kTrail) * u];
      }
      return [w.rootX + (w.tipX - w.rootX) * t, w.rootY + (w.tipY - w.rootY) * t, w.rootLeadZ + (w.tipLeadZ - w.rootLeadZ) * t, w.rootTrailZ + (w.tipTrailZ - w.rootTrailZ) * t];
    };
    const [nose, tail] = prof.body;
    // Use the renderer's diagonal so the paint follows both triangles of a tapered panel.
    const panelPoint = face => {
      const [a, b, c, d] = face[0].map(i => model.mesh[i]);
      return (u, v) => a.map((x, k) => {
        const value = x * (1 - Math.max(u, v)) + c[k] * Math.min(u, v)
          + b[k] * Math.max(0, u - v) + d[k] * Math.max(0, v - u);
        if (k === 0) return (value + (face.finSide || 0) * 0.025) / xScale;
        return k === 1 && !face.finSide ? value + 0.025 : value;
      });
    };
    if (st.flanker) {
      const pale = '#bfd6de', blue = '#8aafc9';
      addRingBand(nose - 0.6, nose - 8, '#e1e7e5');
      for (const face of model.faces.slice(0, model.baseFaceLen)) {
        if (!face.wingTop) continue;
        const point = panelPoint(face);
        const edge = u => {
          const phase = u * 8 + (face[2] === 'leftWing' ? 0 : 2.1);
          return [0, 0.24 + 0.15 * Math.sin(phase), 0.49 + 0.16 * Math.sin(phase + 0.8),
            0.77 + 0.12 * Math.cos(phase * 1.6), 1];
        };
        for (let i = 0; i < 16; i++) {
          const u = i / 16, next = (i + 1) / 16;
          const l = edge(u), r = edge(next);
          [pale, st.flanker, blue, pale].forEach((color, j) => {
            pushStickerQuad([point(u, l[j]), point(next, r[j]), point(next, r[j + 1]), point(u, l[j + 1])], color, face[2]);
          });
        }
      }
      for (const [indices] of model.faces.slice(0, model.bodyFaceCount)) {
        if (indices.length !== 4) continue;
        const [x, y, z] = model.mesh[indices[0]];
        if (y < 3 || z > nose - 8) continue;
        const field = Math.sin(z * 0.18 + x * 0.22) + 0.55 * Math.cos(x * 0.43 - z * 0.12);
        const color = field > 0.55 ? st.flanker : field < -0.4 ? pale : blue;
        model.faces.push([indices, 0, null, 'sticker', true, color]);
        model.faceColors.push(color);
      }
      return;
    }
    if (st.pixelCamo) {
      const [blue, white, edge] = st.pixelCamo;
      const colors = [white, blue, edge];
      const finPattern = ['111220', '111100', '111010', '110000', '111200', '100000'];
      // Mirrored span stations trace the long stepped wedge in the overhead reference.
      const front = [22,22,21,19,16,19,13,10,14,8,5,8,2,4,0,-3,1,-5,-7,-3,-8,-10,-7,-12,-10,-14,-18,-18,-18,-18,-18,-18];
      const rear = [-26,-26,-26,-26,-26,-26,-26,-26,-26,-26,-26,-26,-26,-26,-25,-25,-24,-26,-23,-25,-22,-24,-23,-21,-22,-21,-18,-18,-18,-18,-18,-18];
      const photoScheme = id === 'su57';
      for (const face of model.faces.slice(0, model.baseFaceLen)) {
        if ((!face.wingTop && !face.finSide) || face[0].length !== 4) continue;
        if (face.wingTop) {
          const point = panelPoint(face);
          const [a, b, c, d] = face[0].map(i => model.mesh[i]);
          // Convert longitudinal distances to panel coordinates, including the
          // change of slope at the shared diagonal between the two triangles.
          const chord = (u, z) => {
            const lead = a[2] + u * (b[2] - a[2]), trail = d[2] + u * (c[2] - d[2]);
            const diagonal = a[2] + u * (c[2] - a[2]);
            return clamp(z >= diagonal ? (lead - z) / Math.max(0.01, b[2] - c[2])
              : 1 - (z - trail) / Math.max(0.01, a[2] - d[2]), 0, 1);
          };
          const steps = photoScheme ? front.length : 12;
          for (let i = 0; i < steps; i++) {
            const u = i / steps, next = (i + 1) / steps;
            const section = t => {
              const k = Math.floor(i * front.length / steps);
              const rim = photoScheme ? chord(t, a[2] + t * (b[2] - a[2]) - 1.6) : 0.06;
              const start = Math.max(rim, photoScheme ? chord(t, front[k]) : (22 - front[k]) / 46);
              const end = Math.max(start, photoScheme ? chord(t, rear[k]) : (22 - rear[k]) / 48);
              return [0, rim, start, end, 1];
            };
            const left = section(u), right = section(next);
            [edge, white, blue, white].forEach((color, j) => {
              if (left[j] === left[j + 1] && right[j] === right[j + 1]) return;
              pushStickerQuad([point(u, left[j]), point(next, right[j]), point(next, right[j + 1]),
                point(u, left[j + 1])], color, face[2]);
            });
          }
          if (photoScheme) {
            const center = 0.866;
            const starPoint = (dx, dz) => {
              const u = center + dx / Math.abs(b[0] - a[0]);
              const p = point(u, chord(u, -18.7 + dz));
              p[1] += 0.045;
              return model.mesh.push([p[0] * xScale, p[1], p[2]]) - 1;
            };
            const hub = starPoint(0, 0);
            const rays = Array.from({ length: 10 }, (_, i) => {
              const angle = i * Math.PI / 5, r = i % 2 ? 1.02 : 2.65;
              return starPoint(Math.sin(angle) * r, Math.cos(angle) * r);
            });
            for (let i = 0; i < rays.length; i++) {
              model.faces.push([[hub, rays[i], rays[(i + 1) % 10]], 0, face[2], 'sticker', false, '#b51c35']);
              model.faceColors.push('#b51c35');
            }
          }
          continue;
        }
        const pattern = finPattern;
        const n = pattern.length, start = model.mesh.length;
        const point = panelPoint(face);
        // Share adjacent corners; keep the same diagonal as the underlying mesh.
        for (let row = 0; row <= n; row++) {
          for (let col = 0; col <= n; col++) {
            const [x, y, z] = point(col / n, row / n);
            model.mesh.push([x * xScale, y, z]);
          }
        }
        for (let row = 0; row < n; row++) {
          for (let col = 0; col < n; col++) {
            const i = start + row * (n + 1) + col;
            const color = colors[pattern[face.finSide === 1 ? n - 1 - row : row][col]];
            model.faces.push([[i, i + 1, i + n + 2, i + n + 1], 0, face[2], 'sticker', false, color]);
            model.faceColors.push(color);
          }
        }
      }
      // Paint the original curved panels directly, without overlapping faces.
      for (let index = 0; index < model.bodyFaceCount; index++) {
        const indices = model.faces[index][0];
        if (indices.length !== 4) continue;
        const [x, y, z] = model.mesh[indices[0]].map((v, k) => (v + model.mesh[indices[2]][k]) / 2);
        const radome = z > nose - 11;
        if (!radome && y < 3) continue;
        const band = Math.floor((nose - z) / 4);
        const boundary = z > 12 ? 2.8 + (nose - 11 - z) * 0.13 + [0, 1, -0.6, 0.4][band % 4] : 20;
        const color = radome || Math.abs(x) > boundary ? white
          : z < tail + 5 && Math.abs(x) > 1.5 ? edge : blue;
        model.panelPaint[index] = color;
      }
      return;
    }
    // 1. Nose checkerboard (e.g., P-51D Mustang red & yellow nose, F-14/F-4 black & yellow)
    if (st.noseChecker) {
      addRingBand(nose - 2, nose - 12, st.noseChecker[0], st.noseChecker[1], true);
    }
    // 2. Nose solid/dual color band
    if (st.noseBand) {
      addRingBand(nose - 2.5, nose - 9.5, st.noseBand[0], st.noseBand[0], false);
      if (st.noseBand[1] && st.noseBand[1] !== st.noseBand[0]) {
        addRingBand(nose - 9.8, nose - 13.5, st.noseBand[1], st.noseBand[1], false);
      }
    }
    // 3. Unified F9F-5 / F/A-18 Side-Cheek Shark Mouth (crimson outer lips, jet-black mouth, upper & lower white teeth, slanted red/white eye!)
    if (st.sharkMouth) {
      const zFront = nose - 2.4, zBack = nose - 18.2;
      const surfPt = (z, ang, pad = 1.032) => {
        const r = sampleBody(z);
        return [Math.cos(ang) * r[3] * pad, r[1] + Math.sin(ang) * r[4] * pad, z];
      };
      for (const side of [-1, 1]) {
        const toAng = raw => (side > 0 ? raw : Math.PI - raw);
        const zSegs = 7;
        for (let zi = 0; zi < zSegs; zi++) {
          const u0 = zi / zSegs, u1 = (zi + 1) / zSegs;
          const z0 = zFront + (zBack - zFront) * u0, z1 = zFront + (zBack - zFront) * u1;
          const arch0 = Math.sin(u0 * Math.PI), arch1 = Math.sin(u1 * Math.PI);
          // Arched upper & lower lip angles on each cheek (identical silhouette to the F9F-5 side decal!)
          const top0 = -0.18 + arch0 * 0.28, top1 = -0.18 + arch1 * 0.28;
          const bot0 = -0.34 - arch0 * 0.42, bot1 = -0.34 - arch1 * 0.42;
          const lip = 0.085;
          // Crimson outer upper & lower lips + jet-black open mouth interior
          pushStickerQuad([
            surfPt(z0, toAng(top0 + lip), 1.030), surfPt(z1, toAng(top1 + lip), 1.030),
            surfPt(z1, toAng(bot1 - lip), 1.030), surfPt(z0, toAng(bot0 - lip), 1.030),
          ], '#c81e1c');
          pushStickerQuad([
            surfPt(z0, toAng(top0), 1.035), surfPt(z1, toAng(top1), 1.035),
            surfPt(z1, toAng(bot1), 1.035), surfPt(z0, toAng(bot0), 1.035),
          ], '#111518');
          // Sharp white upper tooth + lower interlocking tooth
          const zm = (z0 + z1) * 0.5;
          const topM = (top0 + top1) * 0.5, botM = (bot0 + bot1) * 0.5;
          const midA = topM + (botM - topM) * 0.50;
          pushStickerQuad([
            surfPt(z0, toAng(top0), 1.042), surfPt(z1, toAng(top1), 1.042),
            surfPt(zm, toAng(midA), 1.042), surfPt(z0, toAng(top0 + (bot0 - top0) * 0.10), 1.042),
          ], '#fafaf6');
          if (zi >= 1 && zi <= zSegs - 2) {
            const lowTip = botM + (topM - botM) * 0.42;
            pushStickerQuad([
              surfPt(z0, toAng(bot0), 1.042), surfPt(z1, toAng(bot1), 1.042),
              surfPt(zm, toAng(lowTip), 1.042), surfPt(z0, toAng(bot0 + (top0 - bot0) * 0.10), 1.042),
            ], '#fafaf6');
          }
        }
        // Narrow slanted fierce white-and-red shark eye above the upper lip
        const ze0 = zFront + (zBack - zFront) * 0.30, ze1 = zFront + (zBack - zFront) * 0.56;
        pushStickerQuad([
          surfPt(ze0, toAng(0.32), 1.038), surfPt(ze1, toAng(0.46), 1.038),
          surfPt(ze1, toAng(0.36), 1.038), surfPt(ze0, toAng(0.24), 1.038),
        ], '#fafaf6');
        const zp0 = zFront + (zBack - zFront) * 0.36, zp1 = zFront + (zBack - zFront) * 0.46;
        pushStickerQuad([
          surfPt(zp0, toAng(0.35), 1.045), surfPt(zp1, toAng(0.40), 1.045),
          surfPt(zp1, toAng(0.33), 1.045), surfPt(zp0, toAng(0.29), 1.045),
        ], '#c81e1c');
      }
    }
    // 4. Rear fuselage ID / racing bands or authentic 5-band WWII D-Day Invasion Stripes
    if (st.invasionStripes) {
      const midZ = tail + 20;
      const stripeA = st.invasionColor || '#f5f6f2';
      const cols = [stripeA, '#1a1d21', stripeA, '#1a1d21', stripeA];
      for (let i = 0; i < cols.length; i++) {
        addRingBand(midZ - i * 2.4, midZ - (i + 1) * 2.4 + 0.1, cols[i], cols[i], false);
      }
      if (prof.wing) {
        for (const [side, wingKey] of [[-1, 'leftWing'], [1, 'rightWing']]) {
          for (let i = 0; i < cols.length; i++) {
            const a = interpWing(0.24 + i * 0.055), b = interpWing(0.24 + (i + 1) * 0.055);
            pushStickerQuad([
              [side * a[0], a[1] + 0.94, a[2] - 0.4], [side * b[0], b[1] + 0.94, b[2] - 0.4],
              [side * b[0], b[1] + 0.94, b[3] + 0.8], [side * a[0], a[1] + 0.94, a[3] + 0.8],
            ], cols[i], wingKey);
          }
        }
      }
    } else if (st.bodyBand) {
      const midZ = tail + 14;
      addRingBand(midZ + 5.2, midZ + 1.8, st.bodyBand[0], st.bodyBand[0], false);
      addRingBand(midZ + 1.4, midZ - 1.6, st.bodyBand[1], st.bodyBand[1], false);
    }
    // 4b. Diagonal Tiger Stripes wrapping conformally across nose & fuselage
    if (st.tigerStripes) {
      const [darkC, brightC] = st.tigerStripes;
      for (let s = 0; s < 6; s++) {
        const zA = nose - 5 - s * 11, zB = zA - 4.2;
        const col = s % 2 === 0 ? darkC : brightC;
        for (const side of [-1, 1]) {
          const aTop = side > 0 ? 0.55 : Math.PI - 0.55;
          const aMid = side > 0 ? 0.05 : Math.PI - 0.05;
          const aBot = side > 0 ? -0.45 : Math.PI + 0.45;
          pushStickerQuad([surfBody(zA, aTop), surfBody(zB, aTop), surfBody(zB - 3.2, aMid), surfBody(zA - 3.2, aMid)], col);
          pushStickerQuad([surfBody(zA - 3.2, aMid), surfBody(zB - 3.2, aMid), surfBody(zB - 6.0, aBot), surfBody(zA - 6.0, aBot)], col);
        }
      }
    }
    // 5. Sleek tapered conformal side racing flash / jagged lightning bolt along fuselage flanks
    if (st.sideStripe) {
      const zStart = nose * 0.44, zEnd = tail + 11;
      const segs = st.lightningBolt ? 4 : 3;
      for (const side of [-1, 1]) {
        for (let i = 0; i < segs; i++) {
          const t0 = i / segs, t1 = (i + 1) / segs;
          const z0 = zStart + (zEnd - zStart) * t0, z1 = zStart + (zEnd - zStart) * t1;
          const zig0 = st.lightningBolt ? (i % 2 === 0 ? 0.14 : -0.10) : 0.08 * (1 - t0);
          const zig1 = st.lightningBolt ? ((i + 1) % 2 === 0 ? 0.14 : -0.10) : 0.08 * (1 - t1);
          const thick0 = 0.22 * (1 - t0 * 0.55), thick1 = 0.22 * (1 - t1 * 0.55);
          const aTop0 = side > 0 ? zig0 + thick0 : Math.PI - (zig0 + thick0);
          const aBot0 = side > 0 ? zig0 - thick0 : Math.PI - (zig0 - thick0);
          const aTop1 = side > 0 ? zig1 + thick1 : Math.PI - (zig1 + thick1);
          const aBot1 = side > 0 ? zig1 - thick1 : Math.PI - (zig1 - thick1);
          pushStickerQuad([
            surfBody(z0, aTop0), surfBody(z1, aTop1),
            surfBody(z1, aBot1), surfBody(z0, aBot0),
          ], st.sideStripe);
        }
      }
    }
    // 6. Swept angled squadron tail flash with crisp accent pinstripe (not a plain square!)
    if (st.tailBand && prof.vTail) {
      const vt = prof.vTail;
      const vxs = vt.twin ? [-vt.x, vt.x] : [0];
      const lerpZ = (zBot, zTop, frac) => zBot + (zTop - zBot) * frac;
      const fLead1 = 0.60, fLead2 = 0.84, fTrail1 = 0.52, fTrail2 = 0.76;
      const yL1 = vt.baseY + (vt.topY - vt.baseY) * fLead1, yL2 = vt.baseY + (vt.topY - vt.baseY) * fLead2;
      const yT1 = vt.baseY + (vt.topY - vt.baseY) * fTrail1, yT2 = vt.baseY + (vt.topY - vt.baseY) * fTrail2;
      const zL1 = lerpZ(vt.leadZ, vt.tipLeadZ, fLead1), zL2 = lerpZ(vt.leadZ, vt.tipLeadZ, fLead2);
      const zT1 = lerpZ(vt.trailZ, vt.tipTrailZ, fTrail1), zT2 = lerpZ(vt.trailZ, vt.tipTrailZ, fTrail2);
      for (const vx of vxs) {
        const cant = vt.twin ? Math.sign(vx) * (vt.cant ?? 0) : 0;
        for (const side of [-1, 1]) {
          const off = side * 0.68;
          pushStickerQuad([
            [vx + cant * fLead1 + off, yL1, zL1], [vx + cant * fLead2 + off, yL2, zL2],
            [vx + cant * fTrail2 + off, yT2, zT2], [vx + cant * fTrail1 + off, yT1, zT1],
          ], st.tailBand);
          // Thin crisp white/light trim pinstripe right beneath the angled tail flash
          pushStickerQuad([
            [vx + cant * (fLead1 - 0.05) + off, yL1 - 0.9, lerpZ(vt.leadZ, vt.tipLeadZ, fLead1 - 0.05)],
            [vx + cant * fLead1 + off, yL1 - 0.1, zL1],
            [vx + cant * fTrail1 + off, yT1 - 0.1, zT1],
            [vx + cant * (fTrail1 - 0.05) + off, yT1 - 0.9, lerpZ(vt.trailZ, vt.tipTrailZ, fTrail1 - 0.05)],
          ], '#eef2f5');
        }
      }
    }
    // 7. Swept wingtip tactical chevron flash (angled to match wing sweep!)
    if (st.wingStripe && prof.wing) {
      const a = interpWing(0.68), b = interpWing(0.84);
      const midA = a[2] + (a[3] - a[2]) * 0.42;
      const midB = b[2] + (b[3] - b[2]) * 0.68;
      for (const [side, wingKey] of [[-1, 'leftWing'], [1, 'rightWing']]) {
        pushStickerQuad([
          [side * a[0], a[1] + 0.94, a[2] - 0.4],
          [side * b[0], b[1] + 0.94, b[2] - 0.4],
          [side * b[0], b[1] + 0.94, midB],
          [side * a[0], a[1] + 0.94, midA],
        ], st.wingStripe, wingKey);
      }
    }
  }

  function rebuildSwingSets(model) {
    if (!model?.swingPivotX) return;
    model.swingLeftSet = new Set([4]);
    model.swingRightSet = new Set([5]);
    for (const [indices, , wing] of model.faces) {
      if (wing === 'leftWing') for (const idx of indices) model.swingLeftSet.add(idx);
      else if (wing === 'rightWing') for (const idx of indices) model.swingRightSet.add(idx);
    }
  }

  function applyCustomStickers(id, paint = liveries[id] ?? defaultLivery) {
    if (typeof resolveImportedId === 'function' && resolveImportedId(id)) return;
    const model = airframes[id];
    if (!model || model.baseMeshLen === undefined) return;
    model.mesh.length = model.baseMeshLen;
    model.faces.length = model.baseFaceLen;
    model.faceColors.length = model.baseFaceLen;
    model.panelPaint = [];
    const list = Array.isArray(paint?.stickers)
      ? paint.stickers.filter(s => s && s !== 'none')
      : (paint?.sticker && paint.sticker !== 'none' ? [paint.sticker] : []);
    let spec = null;
    if (list.length) {
      spec = {};
      for (const s of list) {
        const one = customStickerSpec(id, s, paint?.stickerColor ?? '#f5ce38');
        if (one) Object.assign(spec, one);
      }
    } else {
      spec = customStickerSpec(id, 'none', paint?.stickerColor ?? '#f5ce38');
    }
    addPlaneStickers(model, id, spec, model.spanScale ?? 1);
    model.hasWingStars = id === 'su57' && Boolean(spec?.pixelCamo) && model.faces.length > model.baseFaceLen;
    rebuildSwingSets(model);
  }

  // Per-plane gun port positions (local model coordinates before span scaling) — iconic 3+3 nose holes on Sabres, wing guns on WWII props, rotary ports on jets!
  function buildGunPorts(id, model) {
    const prof = model.profile;
    const [nose, , radius] = prof.body;
    const w = prof.wing;
    const rootX = prof.eagle ? w.rootX : Math.min(w.rootX, radius * 0.62);
    const wingLeadAt = frac => {
      const x = rootX + (w.tipX - rootX) * frac;
      if (w.kink) {
        const [kx, ky, klz] = w.kink;
        if (x <= kx) {
          const u = (x - rootX) / Math.max(0.01, kx - rootX);
          return [x, w.rootY + (ky - w.rootY) * u, w.rootLeadZ + (klz - w.rootLeadZ) * u];
        }
        const u = (x - kx) / Math.max(0.01, w.tipX - kx);
        return [x, ky + (w.tipY - ky) * u, klz + (w.tipLeadZ - klz) * u];
      }
      return [x, w.rootY + (w.tipY - w.rootY) * frac, w.rootLeadZ + (w.tipLeadZ - w.rootLeadZ) * frac];
    };
    const wPort = (side, frac) => {
      const [x, y, z] = wingLeadAt(frac);
      return [side * x, y, z];
    };
    if (id === 'f86' || id === 'f86jp') {
      // Iconic F-86 Sabre: 3 staggered .50 cal gun port holes on BOTH sides of the nose!
      return [
        [-6.6, 5.4, nose - 10], [-6.8, 3.8, nose - 13.5], [-6.6, 2.2, nose - 17],
        [ 6.6, 5.4, nose - 10], [ 6.8, 3.8, nose - 13.5], [ 6.6, 2.2, nose - 17],
      ];
    }
    if (id === 'p51' || id === 'f4u' || id === 'p40') {
      // 6x .50 cal M2 Browning wing-mounted ports (3 per wing leading edge, outboard of gull bend on F4U Corsair!)
      const fracs = id === 'f4u' ? [0.40, 0.49, 0.58] : [0.32, 0.42, 0.52];
      return [
        ...fracs.map(f => wPort(-1, f)),
        ...fracs.map(f => wPort(1, f)),
      ];
    }
    if (id === 'p38') {
      // P-38 Lightning iconic 5 concentrated center-nose guns (1x 20mm Hispano + 4x .50 cal)
      return [
        [0, 4.1, nose - 1.5],
        [-1.6, 4.7, nose - 3.0], [1.6, 4.7, nose - 3.0],
        [-1.5, 3.2, nose - 3.0], [1.5, 3.2, nose - 3.0],
      ];
    }
    if (id === 'yak9') {
      // Yak-9T: synchronized upper-nose cowling gun ports flush on the fuselage (37mm hub barrel is on spinner)
      return [[-2.0, 6.8, nose - 13], [2.0, 6.8, nose - 13]];
    }
    if (id === 'me262') {
      // Iconic 4x 30mm MK 108 nose cannons
      return [[-3.2, 5.2, nose - 6], [-2.2, 2.6, nose - 7], [2.2, 2.6, nose - 7], [3.2, 5.2, nose - 6]];
    }
    if (id === 'mig15' || id === 'j5') {
      // 3 lower-nose cannons (2x 23mm left + 1x 37mm right)
      return [[-3.2, 0.2, nose - 8], [-1.4, -0.3, nose - 9], [2.6, 0.0, nose - 8.5]];
    }
    if (id === 'f9f5' || id === 'j29') {
      // 4x 20mm nose cannons (2 per side)
      return [[-4.8, 3.2, nose - 9], [-4.2, 1.8, nose - 11], [4.2, 1.8, nose - 11], [4.8, 3.2, nose - 9]];
    }
    if (prof.prop) {
      // Twin wing-root / cowling guns (Zero, Yak-3, Bf 109, Fw 190, J 22)
      return [wPort(-1, 0.24), wPort(1, 0.24), [-2.6, 6.2, nose - 12], [2.6, 6.2, nose - 12]];
    }
    if (id === 'f4' || id === 'f4ej' || id === 'f4f') {
      // M61A1 Vulcan chin gun fairing right under the nose
      return [[0, 0.4, nose - 11]];
    }
    if (id === 'f16' || id === 'f2a' || id === 'mig29' || id === 'mig29g' || id === 'f14') {
      // Left LERX / cheek rotary or 30mm cannon port
      return [[-prof.body[2] * 0.92, 5.2, nose * 0.34]];
    }
    if (prof.eagle) return [wPort(1, 0.18)];
    if (id === 'f22' || id === 'su27' || id === 'su57' || id === 'j15' || id === 'j16') {
      // Right wing-root / LERX cannon port
      return [[prof.body[2] * 0.98, 5.2, nose * 0.30]];
    }
    // Single ventral/lower-side cannon port (MiG-21, J-7, Gripen, Typhoon, J-10, J-20, F-35, F-104, etc.)
    return [[prof.body[2] * 0.65, 1.4, nose * 0.38]];
  }

  function addGunPortGeometry(model, ports, xScale) {
    const secs = model.bodySections;
    const sampleBody = zTarget => sampleSection(secs, zTarget);
    const isWingPort = (x, z) => Math.abs(x) > (model.profile?.body?.[2] ?? 9) * 1.15;
    model.gunPorts = [];
    for (const [rawX, rawY, rawZ] of ports) {
      const wingMounted = isWingPort(rawX, rawZ);
      if (wingMounted) {
        // Wing leading-edge gun port conformed flush onto the exact wing leading edge (including kinked gull wings!)
        const w = model.profile?.wing;
        const side = rawX < 0 ? -1 : 1;
        const absX = Math.abs(rawX);
        let dzDx = 0, dyDx = 0;
        if (w) {
          const rootX = Math.min(w.rootX, (model.profile?.body?.[2] ?? 9) * 0.62);
          if (w.kink && absX > w.kink[0]) {
            const dx = Math.max(1, w.tipX - w.kink[0]);
            dzDx = (w.tipLeadZ - w.kink[2]) / dx;
            dyDx = (w.tipY - w.kink[1]) / dx;
          } else if (w.kink) {
            const dx = Math.max(1, w.kink[0] - rootX);
            dzDx = (w.kink[2] - w.rootLeadZ) / dx;
            dyDx = (w.kink[1] - w.rootY) / dx;
          } else {
            const dx = Math.max(1, w.tipX - rootX);
            dzDx = (w.tipLeadZ - w.rootLeadZ) / dx;
            dyDx = (w.tipY - w.rootY) / dx;
          }
        }
        const gx = rawX * xScale, gy = rawY, gz = rawZ + 0.08;
        model.gunPorts.push([gx, gy, gz]);
        const r = 0.56, sides = 8, holeIdx = [];
        for (let i = 0; i < sides; i++) {
          const a = i * Math.PI * 2 / sides;
          const offX = Math.cos(a) * r;
          const offY = Math.sin(a) * r * 0.64;
          const rawOffX = offX / Math.max(0.1, xScale);
          model.mesh.push([gx + offX, gy + offY + rawOffX * side * dyDx, gz + rawOffX * side * dzDx]);
          holeIdx.push(model.mesh.length - 1);
        }
        model.faces.push([holeIdx, 4, rawX < 0 ? 'leftWing' : 'rightWing', 'gunport', false, '#111417']);
        model.faceColors.push('#111417');
      } else {
        // Conformal fuselage/nose gun port wrapped flush onto the exact curved body ellipse!
        const sec = sampleBody(rawZ);
        const cy = sec[1], rx = sec[3], ry = sec[4];
        const dyClamped = clamp((rawY - cy) / Math.max(1, ry), -0.85, 0.85);
        const baseAng = rawX === 0
          ? -Math.PI / 2
          : (rawX > 0 ? Math.asin(dyClamped) : Math.PI - Math.asin(dyClamped));
        const cx = Math.cos(baseAng) * rx * 1.028 * xScale;
        const py = cy + Math.sin(baseAng) * ry * 1.028;
        model.gunPorts.push([cx, py, rawZ]);
        const dAng = 0.14, dZ = 0.95, sides = 8, holeIdx = [];
        for (let i = 0; i < sides; i++) {
          const a = i * Math.PI * 2 / sides;
          const zPt = rawZ + Math.cos(a) * dZ;
          const sPt = sampleBody(zPt);
          const angPt = baseAng + Math.sin(a) * dAng;
          model.mesh.push([
            Math.cos(angPt) * sPt[3] * 1.028 * xScale,
            sPt[1] + Math.sin(angPt) * sPt[4] * 1.028,
            zPt,
          ]);
          holeIdx.push(model.mesh.length - 1);
        }
        model.faces.push([holeIdx, 4, null, 'gunport', false, '#111417']);
        model.faceColors.push('#111417');
      }
    }
  }

for (const [id, model] of Object.entries(airframes)) {
  const [lengthM, spanM, propDiameter] = airframeDimensions[id];
  // Exclude the legacy damage anchors from physical dimensions.
  const skin = model.mesh.slice(jetMesh.length);
  const lengths = skin.map(point => point[2]);
  const length = Math.max(...lengths) - Math.min(...lengths);
  const span = 2 * Math.max(...skin.map(p => Math.abs(p[0])));
  model.flightScale = 2.16 * lengthM / length;
  if (propDiameter) model.propRadius = propDiameter * length / (2 * lengthM);
  model.tailZ = Math.min(...lengths);
  const scale = spanM * length / (lengthM * span);
  model.mesh = model.mesh.map(([x, y, z]) => [x * scale, y, z]);
  model.engines = model.engines.map(x => x * scale);
  model.nozzles = model.nozzles.map(({ point: [x, y, z], radius, collar, end }) => {
    // Keep round outlets circular after the span adjustment. Leave flat vectoring paddles alone.
    if (collar !== undefined) {
      const radialScale = model.engines.length === 1 && !model.profile.vtolNozzles ? 1 : scale;
      for (let i = collar; i < end; i++) {
        const p = model.mesh[i];
        p[0] = x * scale + (p[0] / scale - x) * radialScale;
        p[1] = y + (p[1] - y) * radialScale;
      }
      radius *= radialScale;
    }
    return { point: [x * scale, y, z], radius };
  });
  if (model.propPoints?.length) model.propPoints = model.propPoints.map(([x, y, z]) => [x * scale, y, z]);
  model.swingPivotX *= scale;
  model.spanScale = scale;
  addGunPortGeometry(model, buildGunPorts(id, model), scale);
  model.baseMeshLen = model.mesh.length;
  model.baseFaceLen = model.faces.length;
  rebuildSwingSets(model);
  const gs = gearSpecs[id];
  if (gs) {
    model.gear = {
      nose: [0, 0, gs.noseZ],
      mainX: gs.mainX * scale,
      mainZ: gs.mainZ,
      drop: gs.drop,
      noseDrop: gs.noseDrop ?? gs.drop,
      taildragger: Boolean(gs.taildragger),
      noGear: Boolean(gs.noGear),
      dollyWheels: Boolean(gs.dollyWheels),
      rootFrac: gs.rootFrac ?? 0.76,
      rootY: gs.rootY ?? 1.0,
      wheelR: gs.wheelR ?? 3.0,
      noseWheelR: gs.noseWheelR ?? 2.3,
    };
  } else {
    model.gear.mainX *= scale;
    model.gear.drop = 11.4;
    model.gear.noseDrop = 11.4;
    model.gear.wheelR = 3.0;
    model.gear.noseWheelR = 2.3;
  }
  fitGearAndTail(model, jetHeightM[id]);
  model.flapSet = new Set(model.flapVertices);
  model.aileronLeftSet = new Set(model.aileronLeft);
  model.aileronRightSet = new Set(model.aileronRight);
  model.rudderSet = new Set(model.rudderVertices);
  model.elevLeftSet = new Set(model.elevLeft);
  model.elevRightSet = new Set(model.elevRight);
  model.canardLeftSet = new Set(model.canardLeft);
  model.canardRightSet = new Set(model.canardRight);
}

function planeGearClearance(id = selectedJet) {
  const g = airframes[id]?.gear;
  if (!g) return gearClearance;
  return ((g.drop ?? 11.4) + (g.wheelR ?? 3.0) * 1.15) * airframes[id].flightScale;
}

const techTrees = {
  USA: [['p51', 'f4u', 'p38'], ['f86', 'f9f5'], ['f4'], ['f16', 'f14'], ['f15', 'f22']],
  'Soviet Union': [['yak3', 'yak9'], ['mig15'], ['mig21'], ['mig29'], ['su27', 'mig31', 'su57']],
  China: [['p40'], ['j5'], ['j7'], ['j10'], ['j15', 'j16', 'j20']],
  Japan: [['a6m5'], ['f86jp'], ['f1'], ['f4ej'], ['f2a', 'f15j', 'f35j']],
  Sweden: [['j22'], ['j29'], ['draken'], ['viggen'], ['gripen', 'gripenE']],
  Germany: [['bf109', 'fw190'], ['me262', 'me163'], ['f104'], ['f4f', 'mig29g'], ['typhoon', 'f35g']],
  France: [['d520'], ['ouragan'], ['mirage3'], ['mirage2000'], ['rafale']],
  'Great Britain': [['spitfire'], ['hunter'], ['lightning', 'harrier'], ['tornado'], ['typhoonuk', 'f35b']],
};
const aircraftInfo = Object.fromEntries(Object.entries(techTrees).flatMap(([nation, tiers]) =>
  tiers.flatMap((ids, index) => ids.map(id => [id, { nation, tier: index + 1 }]))));
const guestAircraft = { ir_f14: ['f14','Iran'], ua_su27: ['su27','Ukraine'], sa_f15: ['f15','Saudi Arabia'] };
for (const [id, [model, nation]] of Object.entries(guestAircraft)) {
  airframes[id] = airframes[model];
  aircraftInfo[id] = { nation, tier: aircraftInfo[model].tier, opponentOnly: true };
}
const extraOpponents = {
  f5e: ['Iran', 3], mig23: ['Syria', 3], fa18: ['Australia', 5],
};
for (const [id, [nation, tier]] of Object.entries(extraOpponents)) {
  aircraftInfo[id] = { nation, tier, opponentOnly: true };
}
const specialGroundAttackPlanes = {
  a10: ['USA', 4, 12, 'Mk 82 500lb', 150, 95],
  b2: ['USA', 5, 24, 'GBU-31 JDAM', 260, 145],
  tu95: ['Soviet Union', 4, 20, 'FAB-500', 220, 130],
  su25: ['Soviet Union', 4, 12, 'FAB-250', 145, 92],
  canberra: ['Great Britain', 3, 14, '1,000lb GP', 170, 105],
  baeharrier: ['Great Britain', 4, 10, 'Paveway II', 155, 95],
};
for (const [id, [nation, tier]] of Object.entries(specialGroundAttackPlanes)) {
  aircraftInfo[id] = { nation, tier, specialOnly: true };
}

function opponentPool(id) {
  const { nation, tier } = aircraftInfo[id];
  const ww2Axis = new Set(['Germany', 'Japan']);
  const ww2Allies = new Set(['USA', 'Great Britain', 'France', 'Soviet Union', 'China']);
  const eastBloc = new Set(['Soviet Union', 'China', 'Iran', 'Syria']);
  const westBloc = new Set(['USA', 'Great Britain', 'France', 'Germany', 'Japan', 'Sweden', 'UK', 'Australia', 'Saudi Arabia', 'Ukraine']);
  const isHostile = otherId => {
    const oNation = aircraftInfo[otherId].nation;
    if (oNation === nation) return false;
    if (tier === 1) {
      if (nation === 'Sweden') return oNation === 'Germany' || oNation === 'Soviet Union';
      if (ww2Allies.has(nation)) return ww2Axis.has(oNation);
      if (ww2Axis.has(nation)) return ww2Allies.has(oNation);
    }
    if (id === 'me262') return ww2Allies.has(oNation);
    if (eastBloc.has(nation)) return westBloc.has(oNation) && otherId !== 'me262';
    return eastBloc.has(oNation) || otherId === 'me262';
  };
  const pool = Object.keys(aircraftInfo).filter(other =>
    !aircraftInfo[other].specialOnly && aircraftInfo[other].tier === tier && isHostile(other) && airframes[other] !== airframes[id]);
  return pool.length ? pool : Object.keys(aircraftInfo).filter(other =>
    !aircraftInfo[other].specialOnly && aircraftInfo[other].nation !== nation && aircraftInfo[other].tier === tier && airframes[other] !== airframes[id]);
}

const guns = {
  rapid: { name: 'Rapid cannon', interval: 0.085, speed: 1600, damage: 1, weight: 1, ammo: 540, heat: 0.022, cool: 0.26 },
  vulcan: { name: '20mm M61 Vulcan', interval: 0.056, speed: 1660, damage: 1, weight: 1.05, ammo: 639, heat: 0.017, cool: 0.27 },
  gau8: { name: '30mm GAU-8 Avenger', interval: 0.024, speed: 1860, damage: 2, weight: 1.8, ammo: 1174, heat: 0.0085, cool: 0.30, brrrt: true },
  cannon: { name: 'Light cannon', interval: 0.18, speed: 1770, damage: 2, weight: 1.6, ammo: 260, heat: 0.048, cool: 0.24 },
  heavy: { name: 'Heavy cannon', interval: 0.33, speed: 1420, damage: 3, weight: 2.3, ammo: 160, heat: 0.095, cool: 0.21 },
};
const missileTypes = {
  aim9e: { name: 'AIM-9E', lockTime: 2.1, speed: 780, turn: 1.9, damage: 7, reload: 1.25 },
  aim9l: { name: 'AIM-9L', lockTime: 1.4, speed: 900, turn: 2.6, damage: 8, reload: 0.7 },
  aim9x: { name: 'AIM-9X', lockTime: 1.1, speed: 960, turn: 3.5, damage: 9, reload: 0.6 },
  aim54: { name: 'AIM-54', lockTime: 1.75, speed: 1020, turn: 2.2, damage: 10, reload: 1.05 },
  r3s: { name: 'R-3S', lockTime: 2.2, speed: 750, turn: 1.8, damage: 7, reload: 1.35 },
  r73: { name: 'R-73', lockTime: 1.25, speed: 920, turn: 3.1, damage: 8, reload: 0.65 },
  r33: { name: 'R-33', lockTime: 1.85, speed: 1080, turn: 2.1, damage: 11, reload: 1.15 },
  pl10: { name: 'PL-10', lockTime: 1.2, speed: 940, turn: 3.2, damage: 9, reload: 0.6 },
  aam3: { name: 'AAM-3', lockTime: 1.25, speed: 930, turn: 3.1, damage: 9, reload: 0.65 },
  irist: { name: 'IRIS-T', lockTime: 1.15, speed: 950, turn: 3.4, damage: 9, reload: 0.6 },
};
// Fact-checked aircraft specs: [topKmh, reference, hull, agility, gun, ammo, missiles, missileKey, wepCap, wepCool, flares, gunReload, missileReload, hasAfterburner, accel]
// Accurate turn rates: WWII props turn tightest (2.06–2.65), early jets solid (1.46–2.02), pencil/heavy interceptors turn widest (0.82–1.32), modern & 5th-gen jets balanced/super-maneuverable (1.42–2.18)
const flightProfiles = {
  // Tier 3 · Early Supersonics (pencil jets & heavy interceptors turn noticeably slower!)
  f104:       [2137, '2,137 km/h · Mach 2.0',  6, 0.88, 'rapid',  725, 4, 'aim9e', 60, 28, 24, 13, 22, true, 0.50],
  f4:         [2370, '2,370 km/h · Mach 2.23', 8, 1.06, 'vulcan', 639, 4, 'aim9e', 55, 32, 24, 14, 24, true, 0.46],
  f4ej:       [2370, '2,370 km/h · Mach 2.2',  8, 1.10, 'vulcan', 639, 4, 'aim9l', 60, 29, 32, 13, 21, true, 0.47],
  f4f:        [2370, '2,370 km/h · Mach 2.2',  8, 1.15, 'vulcan', 639, 4, 'aim9l', 60, 28, 36, 13, 20, true, 0.48],
  mig23:      [2499, '2,499 km/h · Mach 2.35', 7, 1.12, 'cannon', 200, 4, 'r3s',   60, 30, 24, 13, 24, true, 0.49],
  mig21:      [2175, '2,175 km/h · Mach 2.05', 6, 1.06, 'cannon', 200, 4, 'r3s',   45, 32, 16, 12, 25, true, 0.48],
  f1:         [1700, '1,700 km/h · Mach 1.6',  6, 1.30, 'rapid',  750, 4, 'aim9e', 55, 28, 24, 13, 22, true, 0.42],
  j7:         [2175, '2,175 km/h · Mach 2.0',  5, 1.10, 'cannon', 120, 4, 'r3s',   45, 30, 18, 11, 24, true, 0.47],
  mirage3:    [2350, '2,350 km/h · Mach 2.2',  5, 1.16, 'cannon', 250, 2, 'aim9e', 50, 30, 16, 12, 24, true, 0.45],
  draken:     [2125, '2,125 km/h · Mach 2.0',  5, 1.22, 'cannon', 200, 4, 'aim9e', 50, 29, 20, 12, 23, true, 0.46],
  f5e:        [1700, '1,700 km/h · Mach 1.6',  5, 1.84, 'rapid',  560, 2, 'aim9e', 50, 26, 20, 12, 22, true, 0.44],
  // Tier 4–5 · Modern, Advanced & 5th-Gen Fighters
  mig31:      [3000, '3,000 km/h · Mach 2.83', 8, 0.82, 'cannon', 260, 6, 'r33',   80, 28, 48, 15, 26, true, 0.55],
  tornado:    [2338, '2,338 km/h · Mach 2.2',  8, 1.14, 'cannon', 360, 4, 'aim9l', 65, 28, 44, 14, 21, true, 0.52],
  f14:        [2485, '2,485 km/h · Mach 2.34', 7, 1.42, 'rapid',  675, 6, 'aim54', 70, 28, 52, 14, 24, true, 0.56],
  f15:        [2655, '2,655 km/h · Mach 2.5',  7, 1.58, 'rapid',  940, 8, 'aim9l', 75, 26, 60, 15, 20, true, 0.67],
  f15j:       [2655, '2,655 km/h · Mach 2.5',  7, 1.60, 'rapid',  940, 8, 'aam3',  75, 25, 60, 14, 19, true, 0.67],
  j15:        [2550, '2,550 km/h · Mach 2.4',  8, 1.58, 'heavy',  150, 6, 'r73',   70, 27, 54, 13, 19, true, 0.60],
  j16:        [2125, '2,125 km/h · Mach 2.0',  7, 1.62, 'heavy',  150, 8, 'pl10',  75, 25, 64, 13, 18, true, 0.58],
  su27:       [2500, '2,500 km/h · Mach 2.35', 8, 1.66, 'heavy',  150, 6, 'r73',   75, 26, 56, 13, 19, true, 0.63],
  viggen:     [2231, '2,231 km/h · Mach 2.1',  7, 1.34, 'heavy',  150, 6, 'aim9l', 65, 26, 38, 13, 20, true, 0.56],
  fa18:       [1915, '1,915 km/h · Mach 1.8',  8, 1.74, 'rapid',  578, 6, 'aim9l', 65, 25, 48, 13, 20, true, 0.54],
  mirage2000: [2336, '2,336 km/h · Mach 2.2',  6, 1.42, 'cannon', 250, 4, 'aim9l', 55, 26, 32, 12, 20, true, 0.57],
  mig29:      [2400, '2,400 km/h · Mach 2.25', 6, 1.84, 'heavy',  150, 4, 'r73',   55, 26, 32, 13, 19, true, 0.65],
  mig29g:     [2400, '2,400 km/h · Mach 2.25', 6, 1.85, 'heavy',  150, 6, 'r73',   58, 25, 40, 13, 18, true, 0.65],
  f16:        [2120, '2,120 km/h · Mach 2.0',  5, 1.92, 'rapid',  511, 4, 'aim9l', 55, 25, 36, 12, 20, true, 0.64],
  f2a:        [2124, '2,124 km/h · Mach 2.0',  6, 1.96, 'rapid',  511, 6, 'aam3',  65, 24, 48, 12, 18, true, 0.62],
  rafale:     [1912, '1,912 km/h · Mach 1.8',  7, 1.54, 'heavy',  125, 6, 'pl10',  70, 24, 52, 12, 18, true, 0.62],
  j10:        [2327, '2,327 km/h · Mach 2.2',  5, 1.56, 'cannon', 200, 4, 'pl10',  60, 24, 40, 12, 18, true, 0.61],
  gripen:     [2130, '2,130 km/h · Mach 2.0',  5, 1.56, 'cannon', 120, 6, 'irist', 55, 24, 36, 11, 19, true, 0.58],
  typhoon:    [2125, '2,125 km/h · Mach 2.0',  7, 1.58, 'cannon', 150, 6, 'irist', 70, 24, 52, 12, 19, true, 0.68],
  gripenE:    [2130, '2,130 km/h · Mach 2.0',  6, 1.60, 'cannon', 120, 8, 'irist', 70, 23, 60, 11, 17, true, 0.63],
  // New Top-Tier 5th-Gen Stealth & Thrust-Vectoring Fighters
  f35j:       [1930, '1,930 km/h · Mach 1.6',  8, 1.82, 'rapid',  180, 8, 'aam3',  70, 24, 60, 12, 18, true, 0.66],
  f35g:       [1930, '1,930 km/h · Mach 1.6',  8, 1.82, 'rapid',  180, 8, 'irist', 70, 24, 60, 12, 18, true, 0.66],
  j20:        [2125, '2,125 km/h · Mach 2.0',  8, 1.52, 'cannon', 200, 8, 'pl10',  75, 24, 64, 12, 17, true, 0.69],
  su57:       [2135, '2,135 km/h · Mach 2.0',  8, 2.16, 'heavy',  150, 8, 'r73',   78, 24, 64, 12, 17, true, 0.71],
  f22:        [2414, '2,414 km/h · Mach 2.25', 8, 2.18, 'rapid',  480, 8, 'aim9x', 80, 23, 64, 12, 17, true, 0.72],
  // Tier 1 · WWII Prop Fighters (tightest turn rates in the game!)
  f4u:        [718,  '718 km/h · 446 mph', 6, 2.14, 'rapid',  2350, 0, null, 45, 25, 0, 12, 0, false, 0.24],
  p51:        [703,  '703 km/h · 437 mph', 5, 2.20, 'rapid',  1880, 0, null, 45, 26, 0, 12, 0, false, 0.25],
  p38:        [666,  '666 km/h · 414 mph', 7, 2.08, 'heavy',   550, 0, null, 48, 24, 0, 12, 0, false, 0.27],
  fw190:      [686,  '686 km/h · 426 mph', 6, 2.12, 'heavy',   480, 0, null, 45, 25, 0, 12, 0, false, 0.26],
  yak3:       [655,  '655 km/h · 407 mph', 4, 2.48, 'cannon',  340, 0, null, 40, 24, 0, 11, 0, false, 0.27],
  yak9:       [597,  '597 km/h · 371 mph', 6, 2.34, 'heavy',   180, 0, null, 42, 24, 0, 11, 0, false, 0.25],
  bf109:      [640,  '640 km/h · 398 mph', 5, 2.25, 'cannon',  500, 0, null, 42, 25, 0, 12, 0, false, 0.26],
  p40:        [582,  '582 km/h · 362 mph', 6, 2.06, 'rapid',  1410, 0, null, 45, 26, 0, 12, 0, false, 0.21],
  j22:        [575,  '575 km/h · 357 mph', 5, 2.28, 'rapid',  1000, 0, null, 42, 25, 0, 11, 0, false, 0.22],
  a6m5:       [565,  '565 km/h · 351 mph', 4, 2.65, 'cannon',  450, 0, null, 40, 24, 0, 11, 0, false, 0.23],
  // Tier 2 · Early Subsonic Jets (good turners except heavy Me 262)
  me262:      [870,  '870 km/h · 541 mph',   7, 1.46, 'heavy',   360, 0, null, 0,  0,  0, 13, 0, false, 0.26],
  f9f5:       [932,  '932 km/h · 579 mph',   7, 1.80, 'cannon',  760, 0, null, 0,  0,  0, 13, 0, false, 0.29],
  j29:        [1060, '1,060 km/h · 659 mph', 6, 1.78, 'cannon',  720, 0, null, 0,  0,  0, 12, 0, false, 0.30],
  mig15:      [1076, '1,076 km/h · 668 mph', 6, 1.94, 'heavy',   200, 0, null, 0,  0,  0, 12, 0, false, 0.34],
  f86jp:      [1102, '1,102 km/h · 685 mph', 6, 1.96, 'rapid',  1800, 0, null, 0,  0,  0, 13, 0, false, 0.31],
  f86:        [1106, '1,106 km/h · 687 mph', 6, 1.90, 'rapid',  1800, 0, null, 0,  0,  0, 13, 0, false, 0.32],
  me163:      [960,  '960 km/h · 596 mph',   5, 2.35, 'heavy',   120, 0, null, 20, 26, 0, 12, 0, true,  0.44],
  j5:         [1145, '1,145 km/h · 711 mph', 6, 2.02, 'heavy',   200, 0, null, 45, 28, 0, 12, 0, true,  0.35],
  // France & Great Britain Tech Tree Profiles
  d520:       [560,  '560 km/h · 348 mph',     5, 2.38, 'cannon',  420, 0, null, 42, 25, 0, 12, 0, false, 0.23],
  ouragan:    [940,  '940 km/h · 584 mph',     6, 1.84, 'cannon',  500, 0, null, 0,  0,  0, 12, 0, false, 0.30],
  spitfire:   [657,  '657 km/h · 408 mph',     5, 2.52, 'cannon',  540, 0, null, 45, 25, 0, 12, 0, false, 0.26],
  hunter:     [1150, '1,150 km/h · 715 mph',   7, 1.88, 'heavy',   600, 0, null, 0,  0,  0, 13, 0, false, 0.34],
  lightning:  [2414, '2,414 km/h · Mach 2.27', 7, 0.98, 'heavy',   240, 2, 'aim9e', 60, 28, 20, 13, 22, true, 0.56],
  harrier:    [1185, '1,185 km/h · 736 mph',   7, 1.94, 'heavy',   260, 4, 'aim9l', 55, 24, 36, 12, 19, false, 0.52],
  typhoonuk:  [2125, '2,125 km/h · Mach 2.0',  7, 1.60, 'cannon',  150, 6, 'irist', 70, 24, 52, 12, 18, true, 0.68],
  f35b:       [1930, '1,930 km/h · Mach 1.6',  8, 1.86, 'rapid',   220, 8, 'aim9x', 72, 24, 60, 12, 18, true, 0.67],
  // Special Gamemode: GROUND ATTACK FORCE aircraft
  a10:        [706,  '706 km/h · 439 mph',    10, 1.68, 'gau8',   1174, 2, 'aim9l', 50, 26, 60, 10, 18, false, 0.34],
  b2:         [1010, '1,010 km/h · 628 mph',   9, 1.05, 'cannon',    0, 0, null,   50, 28, 80, 12, 0,  false, 0.32],
  tu95:       [925,  '925 km/h · 575 mph',    10, 0.92, 'cannon',  400, 0, null,   45, 28, 50, 12, 0,  false, 0.28],
  su25:       [975,  '975 km/h · 606 mph',     9, 1.64, 'heavy',   250, 2, 'r73',   55, 25, 64, 11, 18, false, 0.38],
  canberra:   [933,  '933 km/h · 580 mph',     8, 1.38, 'cannon',  500, 0, null,   45, 26, 40, 12, 0,  false, 0.33],
  baeharrier: [1065, '1,065 km/h · 662 mph',   8, 1.92, 'heavy',   260, 2, 'aim9l', 55, 24, 60, 12, 19, false, 0.50],
};

function statsFor(id) {
  const baseId = guestAircraft[id]?.[0] ?? id;
  const [topKmh, reference, hull, agility, gun, ammo, missiles, missileKey, wepCap, wepCool, flares, gunReload, missileReload, hasAfterburner, accel] = flightProfiles[baseId];
  const gSpec = guns[gun];
  const isProp = Boolean(airframes[baseId]?.prop);
  let speed, wepBoost;
  if (isProp) {
    // Slower, authentic prop-plane flight pacing (~340–450 km/h cruise, up to ~500 km/h on WEP)
    speed = Math.round((topKmh * 0.62) / 3.6);
    wepBoost = Math.round((topKmh * 0.08) / 3.6);
  } else if (topKmh <= 1160) {
    // Early subsonic jets (853–1,145 km/h, never supersonic in level flight)
    speed = Math.round((topKmh * (hasAfterburner ? 0.91 : 0.98)) / 3.6);
    wepBoost = hasAfterburner ? Math.round((topKmh * 0.09) / 3.6) : 0;
  } else {
    // Supersonic jets: high subsonic / low supersonic at mil power, punch past Mach 1 (340 m/s = 1,225 km/h) on AB
    speed = Math.round(304 + (topKmh - 1600) * 0.044);
    wepBoost = Math.round(82 + (topKmh - 1600) * 0.078);
  }
  // Distinct per-plane barrel thermal capacity, cooling rate, & unique bullet ballistics/tracers
  const hashHeat = [...baseId].reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
  const heatScale = 0.82 + (hashHeat % 7) * 0.06;
  const coolScale = 0.88 + ((hashHeat >> 2) % 5) * 0.06;
  const tracerPalettes = [
    ['#ff993388', '#fff5cc'], // warm amber-gold (.50 cal / Vulcan)
    ['#ff4d3b99', '#ffd4b8'], // crimson-red (Soviet / German 30mm)
    ['#59e88c88', '#e6fff0'], // bright green-white (European / Chinese cannons)
    ['#5cd4ff88', '#e6fbff'], // high-velocity cyan-white (modern 5th-gen rotary)
    ['#ffd24c99', '#fffbe0'], // bright yellow-white (WWII 20mm)
  ];
  const isSabreOrSix = ['f86', 'f86jp', 'p51', 'f4u', 'p40'].includes(baseId);
  const isVulcan = ['f4', 'f4ej', 'f4f', 'f14', 'f15', 'f15j', 'f16', 'f2a', 'f104', 'f22'].includes(baseId);
  const isHeavy30 = gun === 'heavy';
  const palIdx = isVulcan ? (baseId === 'f22' ? 3 : 0)
    : isHeavy30 ? 1
    : isSabreOrSix ? 0
    : isProp ? 4
    : (['gripen', 'gripenE', 'typhoon', 'j10', 'j20'].includes(baseId) ? 2 : (hashHeat % tracerPalettes.length));
  const [tracerOuter, tracerCore] = tracerPalettes[palIdx];
  const customGun = {
    ...gSpec,
    interval: gSpec.interval * (0.90 + (hashHeat % 5) * 0.045),
    speed: Math.round(gSpec.speed * (0.92 + ((hashHeat >> 1) % 5) * 0.04)),
    weight: gSpec.weight * (isHeavy30 ? 1.15 : isSabreOrSix ? 0.88 : 1.0),
    salvo: isSabreOrSix ? 2 : (baseId === 'me262' || baseId === 'f9f5' || baseId === 'j29' || (isProp && !isSabreOrSix)) ? 2 : 1,
    spread: isSabreOrSix ? 0.008 : isVulcan ? 0.004 : isHeavy30 ? 0.007 : 0.005,
    tracerOuter, tracerCore,
  };
  const gafSpec = specialGroundAttackPlanes[baseId];
  const loList = gafLoadouts[baseId];
  const chosenLo = loList ? (loList.find(l => l.id === gafLoadoutSelection[baseId]) || loList[0]) : null;
  return {
    speed, wepBoost, topKmh, maxSpeed: topKmh / 3.6, accel: accel ?? 0.44, reference, hull, agility, gun: customGun,
    ammo, missiles, missile: missileKey ? missileTypes[missileKey] : null, wepCap, wepCool, flares, gunReload, missileReload,
    bombs: chosenLo ? chosenLo.bombs : (gafSpec ? gafSpec[2] : 0),
    bombName: chosenLo ? chosenLo.bombName : (gafSpec ? gafSpec[3] : null),
    bombDamage: chosenLo ? chosenLo.bombDamage : (gafSpec ? gafSpec[4] : 0),
    bombRadius: chosenLo ? chosenLo.bombRadius : (gafSpec ? gafSpec[5] : 0),
    isNuke: Boolean(chosenLo?.isNuke),
    rockets: chosenLo?.rockets ?? 0,
    rocketName: chosenLo?.rocketName ?? null,
    hasAfterburner: Boolean(hasAfterburner),
    heatPerShot: gSpec.heat * heatScale,
    coolRate: gSpec.cool * coolScale,
  };
}

const liveryPalettes = {
  stock: null, forest: ['#647255','#9b9c72','#424c3b'], desert: ['#b69b74','#dfc59a','#8b7054'],
  arctic: ['#b7c6cb','#e3ece7','#788f9d'], night: ['#363a49','#646b80','#242932'],
};
const validStickers = ['none', 'default', 'checkered', 'shark', 'lightning', 'invasion', 'ace', 'tigers'];
const validParts = ['body', 'nose', 'wings', 'flaps', 'tailFin', 'rudder'];
const defaultLivery = { preset: 'stock', accent: '#b8c4c3', sticker: 'none', stickers: [], stickerColor: '#f5ce38', partColors: {} };
const storageKey = 'vector-skies.hangar.v1';

function normalizePaint(id, paint) {
  const preset = paint && Object.hasOwn(liveryPalettes, paint.preset) ? paint.preset : defaultLivery.preset;
  const accent = paint && /^#[0-9a-f]{6}$/i.test(paint.accent) ? paint.accent : defaultLivery.accent;
  const stickerColor = paint && /^#[0-9a-f]{6}$/i.test(paint.stickerColor) ? paint.stickerColor : defaultLivery.stickerColor;
  const isOk = s => s && s !== 'none' && (validStickers.includes(s) || (factoryPatterns[id] && s === factoryPatterns[id].custom));
  let stickers = Array.isArray(paint?.stickers)
    ? [...new Set(paint.stickers.filter(isOk))]
    : (isOk(paint?.sticker) ? [paint.sticker] : []);
  const partColors = {};
  if (paint?.partColors && typeof paint.partColors === 'object') {
    for (const k of validParts) {
      if (/^#[0-9a-f]{6}$/i.test(paint.partColors[k])) partColors[k] = paint.partColors[k];
    }
  }
  return { preset, accent, sticker: stickers[0] ?? 'none', stickers, stickerColor, partColors };
}

function loadHangar() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (Object.hasOwn(aircraftInfo, saved?.selectedJet) && !aircraftInfo[saved.selectedJet].opponentOnly) selectedJet = saved.selectedJet;
    for (const id of Object.keys(aircraftInfo)) {
      const paint = saved?.liveries?.[id];
      if (paint && Object.hasOwn(liveryPalettes, paint.preset) && /^#[0-9a-f]{6}$/i.test(paint.accent)) {
        liveries[id] = normalizePaint(id, paint);
        applyCustomStickers(id, liveries[id]);
      }
    }
  } catch { /* Storage may be unavailable in a private or local browser session. */ }
}

function saveHangar() {
  try { localStorage.setItem(storageKey, JSON.stringify({ selectedJet, liveries })); return true; }
  catch { return false; }
}

const atlasPixels = new WeakMap();
function drawTexturedWingFace(surface, points, atlas) {
  // The Canvas fallback needs the whole texture, not a single sample at the triangle center.
  for (let i = 1; i < points.length - 1; i++) {
    const triangle = [points[0], points[i], points[i + 1]];
    const [a, b, c] = triangle;
    const au = (a.u / 128 + .5) * atlas.width, av = (a.v / 128 + .5) * atlas.height;
    const bu = (b.u - a.u) * atlas.width / 128, bv = (b.v - a.v) * atlas.height / 128;
    const cu = (c.u - a.u) * atlas.width / 128, cv = (c.v - a.v) * atlas.height / 128;
    const det = bu * cv - bv * cu;
    if (Math.abs(det) < 1e-6) continue;
    const axis = key => [
      ((b[key] - a[key]) * cv - (c[key] - a[key]) * bv) / det,
      ((c[key] - a[key]) * bu - (b[key] - a[key]) * cu) / det,
    ];
    const [xx, xy] = axis('x'), [yx, yy] = axis('y');
    surface.save();
    surface.beginPath();
    surface.moveTo(a.x, a.y);
    surface.lineTo(b.x, b.y);
    surface.lineTo(c.x, c.y);
    surface.closePath();
    surface.clip();
    surface.transform(xx, yx, xy, yy, a.x - xx * au - xy * av, a.y - yx * au - yy * av);
    surface.drawImage(atlas, 0, 0);
    surface.restore();
  }
}

function drawFaces(faces, surface = ctx, finish = null, atlas = null, depthMode = null) {
  const { grime = 0, dust = 0, wetness = 0 } = finish ?? {};
  const modeArg = depthMode ?? (surface === ctx ? 'overlay' : null);
  if (typeof renderDepth === 'function' && renderDepth(faces, surface, grime, dust, wetness, atlas, modeArg)) return;
  if (atlas && !atlasPixels.has(atlas)) {
    atlasPixels.set(atlas, atlas.getContext('2d').getImageData(0, 0, atlas.width, atlas.height).data);
  }
  for (const face of faces.sort((a, b) => b.depth - a.depth || (a.bias ?? 0) - (b.bias ?? 0))) {
    surface.globalAlpha = face.alpha ?? (face.mat >= 1 && face.mat < 1.5 ? .68 : 1);
    if (face.texturedWing && atlas) {
      drawTexturedWingFace(surface, face.points, atlas);
      continue;
    }
    let color = face.mat === 1.20 ? '#655748' : face.mat === 1.25 ? '#475657' : face.color;
    if ((face.mat === -1 || face.mat === -2) && atlas) {
      const [a,b,c] = face.points;
      const pixel = value => clamp(Math.floor((value / 384 + .5) * atlas.width), 0, atlas.width - 1);
      const i = 4 * (pixel(a.u+b.u+c.u) + atlas.width * pixel(a.v+b.v+c.v));
      const data = atlasPixels.get(atlas);
      if (face.mat === -2) {
        if (data[i+3] < 20) continue;
        surface.globalAlpha *= data[i+3]/255;
      }
      color = `rgb(${data[i]*face.shade},${data[i+1]*face.shade},${data[i+2]*face.shade})`;
    }
    polygon(face.points, color, surface);
    if (face.mat >= -1 && face.mat <= 0 && !face.bias) {
      const patch = Math.abs(Math.sin(face.index * 71));
      if (grime || dust) {
        surface.globalAlpha = Math.max(grime, dust) * (0.12 + 0.24 * patch);
        polygon(face.points, dust > grime ? '#987344' : '#37291e', surface);
      }
      if (wetness) {
        surface.globalAlpha = wetness * (0.05 + 0.13 * patch);
        polygon(face.points, '#b7e4ff', surface);
      }
    }
  }
  surface.globalAlpha = 1;
}

// Find the eight separate missile shells by their nose positions, then follow
// shared vertices to include fins without hiding the adjacent rails or pylons.
function eagleStations(vertices, triangles, local) {
  const parent = vertices.map((_, i) => i);
  function root(i) {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]];
    return i;
  }
  for (const [a,b,c] of triangles) {
    parent[root(a)] = root(b);
    parent[root(c)] = root(b);
  }
  const stations = new Map(), rails = [];
  for (const [x,y,z] of [[1.125,-1.561,-1.187],[1.227,-1.563,1.859],[1.931,-1.017,.882],[2.543,-1.004,.585]]) {
    for (const sign of [-1,1]) {
      const tip = vertices.findIndex(([a,b,c]) => Math.hypot(a-sign*x,b-y,c-z) < .008);
      if (tip < 0 || stations.has(root(tip))) return {};
      stations.set(root(tip), rails.length);
      rails.push(local(vertices[tip]));
    }
  }
  return { rails, station: vertices.map((_,i) => stations.get(root(i)) ?? -1) };
}

// Unit missile pointing forward, with the seeker at z=0 and the motor at -1.
// Cache the geometry so firing a missile only changes its pose and scale.
function missileShape(segments) {
  const vertices = [], panels = [];
  const point = (x,y,z) => vertices.push([x,y,z])-1;
  const ring = (z,r) => Array.from({length:segments}, (_,i) => {
    const a=i*2*Math.PI/segments;
    return point(r*Math.cos(a),r*Math.sin(a),z);
  });
  let last = ring(-1,.74);
  panels.push([last,'#272d30']);
  for (const [z,r,color] of [
    [-.975,1,'#515962'],[-.72,1,null],[-.699,1,'#895937'],
    [-.28,1,null],[-.258,1,'#dca733'],[-.125,1,null],
    [-.074,.93,'#59666c'],[-.031,.72,'#343f44'],[-.009,.41,'#263338'],[0,.08,'#78959a']
  ]) {
    const next=ring(z,r);
    for(let i=0;i<segments;i++) {
      const j=(i+1)%segments;
      const body=['#c4ced1','#e9edec','#a0adb2','#89979d'][Math.floor((i+.5)*4/segments)];
      panels.push([[last[i],last[j],next[j],next[i]],color ?? body]);
    }
    last=next;
  }
  panels.push([last,'#bbcacc']);
  for(let i=0;i<4;i++) {
    const a=(i+.5)*Math.PI/2;
    const fin=(r,z)=>point(r*Math.cos(a),r*Math.sin(a),z);
    panels.push([[fin(.9,-.98),fin(3.55,-.995),fin(3.55,-.937),fin(.9,-.79)],'#879498']);
    panels.push([[fin(.9,-.226),fin(2.24,-.239),fin(2.24,-.205),fin(.9,-.142)],'#566369']);
  }
  return {vertices,panels};
}
const detailedMissile = missileShape(12);
const standardMissile = missileShape(6);

// Build stores in aircraft coordinates so the airframe and missiles share
// one depth buffer and the projectile starts at the visible seeker tip.
function wingStores(skin, local) {
  const mig = skin.assetId === 'mig29';
  // [span, underside at center, longitudinal center, underside slope]
  const stations = mig
    ? [[2.7763,-.8593,-2.33,.0747],[3.3742,-.9086,-2.905,.0628]]
    : [[1.32,-1.35,0,0],[1.76,-1.35,0,0]];
  skin.rails = [];
  for (const side of [-1, 1]) {
    const wing = side < 0 ? 'leftWing' : 'rightWing';
    const vertex = (x,y,z) => {
      skin.uv.push([x*8,-z*8]);
      return skin.mesh.push(local([side*x,y,z])) - 1;
    };
    const panel = (ids, color, slot = -1) => {
      for (let i=2; i<ids.length; i++) {
        skin.faces.push([[ids[0],ids[i-1],ids[i]], 132, wing, slot<0 ? 'rack' : 'missile', false, null, slot]);
        skin.faceColors.push(color);
      }
    };
    const box = (x0,x1,y0,y1,z0,z1,slope=0) => {
      const corners = [z0,z1].flatMap(z => {
        const top = y1 + slope*(z-(z0+z1)/2);
        return [vertex(x0,y0,z),vertex(x1,y0,z),vertex(x1,top,z),vertex(x0,top,z)];
      });
      for (const face of [[0,1,2,3],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]])
        panel(face.map(i=>corners[i]), '#656962');
    };
    if (!mig) {
      // The Phantom has external tanks outboard and a twin inboard rack.
      box(1.49,1.59,-1.36,-1.01,-.77,.52);
      box(1.26,1.82,-1.35,-1.28,-.54,.38);
    }
    for (const [pair,[x,underside,center,slope]] of stations.entries()) {
      const slot = pair*2 + (side>0 ? 1 : 0);
      const y = underside - (mig ? .115 : .045);
      // The MiG GLB includes its pylons. Fit a short shoe to the sloping
      // underside without tilting the missile away from the launch vector.
      if (mig) box(x-.037,x+.037,y+.045,underside+.012,center-.57,center+.57,slope);
      const length = mig ? 2.55 : 2.28;
      const tip = center + length * (1.12/2.28);
      skin.rails[slot] = local([side*x,y,tip]);
      const ids = detailedMissile.vertices.map(([dx,dy,dz]) => vertex(x+.052*dx,y+.052*dy,tip+length*dz));
      for (const [face,color] of detailedMissile.panels) panel(face.map(i=>ids[i]),color,slot);
    }
  }
}

// Seal the F-15's hollow canopy shell with a smooth dark matte cockpit tub so
// transparent glass never reveals background or gear behind it.
function eagleCockpit(skin, local) {
  const vertex = (x, y, z) => {
    skin.uv.push([x * 8, -z * 8]);
    if (skin.vertexAO) skin.vertexAO.push(1);
    return skin.mesh.push(local([x, y, z])) - 1;
  };
  const panel = (ids, color, shade = 95) => {
    for (let i = 2; i < ids.length; i++) {
      skin.faces.push([[ids[0], ids[i - 1], ids[i]], shade, null, 'cockpit', true, null, -1]);
      skin.faceColors.push(color);
    }
  };
  // Tapered opaque floor deck & side skirts tucked below the canopy sill.
  const sections = [
    [2.02, 0.24, -0.14], [2.55, 0.30, -0.16], [3.15, 0.33, -0.18],
    [3.85, 0.34, -0.19], [4.26, 0.26, -0.22], [4.60, 0.12, -0.28],
  ];
  const rings = sections.map(([z, w, y]) => [
    vertex(-w, y - 0.18, z), vertex(-w, y, z), vertex(w, y, z), vertex(w, y - 0.18, z),
  ]);
  for (let i = 0; i < rings.length - 1; i++) {
    const a = rings[i], b = rings[i + 1];
    panel([a[1], b[1], b[2], a[2]], '#0e1217', 92);
    panel([a[0], b[0], b[1], a[1]], '#0b0f14', 85);
    panel([a[2], b[2], b[3], a[3]], '#0b0f14', 85);
  }
  const f = rings[0], l = rings[rings.length - 1];
  panel([f[0], f[1], f[2], f[3]], '#0b0f14', 85);
  panel([l[0], l[3], l[2], l[1]], '#0b0f14', 85);
  // Subtle dark sloped ejection seat silhouette (no blocky light-gray steps).
  const seat = [
    [2.86, 0.10, -0.18, -0.02], [2.98, 0.08, -0.18, 0.055],
    [3.12, 0.09, -0.18, -0.06], [3.42, 0.11, -0.18, -0.12],
  ].map(([z, w, y0, y1]) => [
    vertex(-w, y0, z), vertex(-w, y1, z), vertex(w, y1, z), vertex(w, y0, z),
  ]);
  for (let i = 0; i < seat.length - 1; i++) {
    const a = seat[i], b = seat[i + 1];
    panel([a[1], b[1], b[2], a[2]], '#14191f', 98);
    panel([a[0], b[0], b[1], a[1]], '#10151b', 90);
    panel([a[2], b[2], b[3], a[3]], '#10151b', 90);
  }
  // Yellow/black ejection-seat pull handle & glowing emerald-green HUD combiner glass on forward glareshield
  const pull = [vertex(-0.04, 0.065, 2.95), vertex(0.04, 0.065, 2.95), vertex(0.04, 0.085, 3.01), vertex(-0.04, 0.085, 3.01)];
  panel(pull, '#e8c42a', 140);
  const hud = [vertex(-0.08, -0.02, 3.88), vertex(0.08, -0.02, 3.88), vertex(0.07, 0.12, 3.74), vertex(-0.07, 0.12, 3.74)];
  for (let i = 2; i < hud.length; i++) {
    skin.faces.push([[hud[0], hud[i - 1], hud[i]], 160, null, 'glass', false, null, -1]);
    skin.faceColors.push('#38e882');
  }
}

// Seal the F-35's canopy with a smooth dark matte cockpit tub tucked below its frameless sill.
function f35Cockpit(skin, local) {
  const vertex = (x, y, z) => {
    skin.uv.push([x * 8, -z * 8]);
    if (skin.vertexAO) skin.vertexAO.push(1);
    return skin.mesh.push(local([x, y, z])) - 1;
  };
  const panel = (ids, color, shade = 95) => {
    for (let i = 2; i < ids.length; i++) {
      skin.faces.push([[ids[0], ids[i - 1], ids[i]], shade, null, 'cockpit', true, null, -1]);
      skin.faceColors.push(color);
    }
  };
  const sections = [
    [2.35, 0.16, 0.30], [2.85, 0.24, 0.29], [3.45, 0.26, 0.28],
    [4.05, 0.24, 0.26], [4.48, 0.16, 0.22], [4.75, 0.08, 0.16],
  ];
  const rings = sections.map(([z, w, y]) => [
    vertex(-w, y - 0.16, z), vertex(-w, y, z), vertex(w, y, z), vertex(w, y - 0.16, z),
  ]);
  for (let i = 0; i < rings.length - 1; i++) {
    const a = rings[i], b = rings[i + 1];
    panel([a[1], b[1], b[2], a[2]], '#0e1217', 92);
    panel([a[0], b[0], b[1], a[1]], '#0b0f14', 85);
    panel([a[2], b[2], b[3], a[3]], '#0b0f14', 85);
  }
  const f = rings[0], l = rings[rings.length - 1];
  panel([f[0], f[1], f[2], f[3]], '#0b0f14', 85);
  panel([l[0], l[3], l[2], l[1]], '#0b0f14', 85);
  const seat = [
    [3.05, 0.11, 0.33, 0.50], [3.18, 0.09, 0.33, 0.56],
    [3.34, 0.10, 0.33, 0.44], [3.65, 0.12, 0.33, 0.38],
  ].map(([z, w, y0, y1]) => [
    vertex(-w, y0, z), vertex(-w, y1, z), vertex(w, y1, z), vertex(w, y0, z),
  ]);
  for (let i = 0; i < seat.length - 1; i++) {
    const a = seat[i], b = seat[i + 1];
    panel([a[1], b[1], b[2], a[2]], '#14191f', 98);
    panel([a[0], b[0], b[1], a[1]], '#10151b', 90);
    panel([a[2], b[2], b[3], a[3]], '#10151b', 90);
  }
  // Ejection-seat pull handle & glowing emerald-green HUD combiner glass
  const pull = [vertex(-0.04, 0.565, 3.16), vertex(0.04, 0.565, 3.16), vertex(0.04, 0.585, 3.22), vertex(-0.04, 0.585, 3.22)];
  panel(pull, '#e8c42a', 140);
  const hud = [vertex(-0.08, 0.36, 4.18), vertex(0.08, 0.36, 4.18), vertex(0.07, 0.50, 4.04), vertex(-0.07, 0.50, 4.04)];
  for (let i = 2; i < hud.length; i++) {
    skin.faces.push([[hud[0], hud[i - 1], hud[i]], 160, null, 'glass', false, null, -1]);
    skin.faceColors.push('#38e882');
  }
}

// Mount sleek detailed missiles directly onto measured under-wing stations
// for imported jets so missiles sit flush under the real wings in one depth pass.
function autoWingStores(skin, local, pylons) {
  skin.rails = [];
  const length = 2.25;
  for (const side of [-1, 1]) {
    const wing = side < 0 ? 'leftWing' : 'rightWing';
    const vertex = (x, y, z) => {
      skin.uv.push([x * 8, -z * 8]);
      return skin.mesh.push(local([side * x, y, z])) - 1;
    };
    const panel = (ids, color, slot = -1) => {
      for (let i = 2; i < ids.length; i++) {
        skin.faces.push([[ids[0], ids[i - 1], ids[i]], 132, wing, slot < 0 ? 'rack' : 'missile', false, null, slot]);
        skin.faceColors.push(color);
      }
    };
    for (const [pair, [x, underside, center]] of pylons.entries()) {
      const slot = pair * 2 + (side > 0 ? 1 : 0);
      const y = underside - 0.14;
      // Short pylon strut connecting wing underside to missile body
      const c = [center - 0.55, center + 0.55].flatMap(z => [
        vertex(x - 0.032, y + 0.04, z), vertex(x + 0.032, y + 0.04, z),
        vertex(x + 0.032, underside + 0.03, z), vertex(x - 0.032, underside + 0.03, z),
      ]);
      for (const f of [[0,1,2,3],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]])
        panel(f.map(i => c[i]), '#5c6368');
      const tip = center + length * 0.5;
      skin.rails[slot] = local([side * x, y, tip]);
      const ids = detailedMissile.vertices.map(([dx, dy, dz]) => vertex(x + 0.052 * dx, y + 0.052 * dy, tip + length * dz));
      for (const [face, color] of detailedMissile.panels) panel(face.map(i => ids[i]), color, slot);
    }
  }
}

const importedSkins = new Map();
const flightMeshCache = new Map();
const loadingFlightMeshes = new Set();
const importedAliases = {
  f15j: 'f15', f4ej: 'f4', f4f: 'f4', mig29g: 'mig29', gripenE: 'gripen',
  f2a: 'f16', f35g: 'f35j', f35b: 'f35j', typhoonuk: 'typhoon', mig21: 'j7', baeharrier: 'harrier',
};
// Inclusive vertex ranges for the left and right canards in the dedicated meshes.
const importedCanards = {
  j10: { ranges: [[330, 365], [450, 485]], hingeY: .18, hingeZ: 2.60 },
  j15: { ranges: [[370, 389], [616, 635]], hingeY: .18, hingeZ: 2.55 },
  j20: { ranges: [[305, 340], [570, 605]], hingeY: .14, hingeZ: 2.25 },
};
const baseToId = new Map();
for (const [id, model] of Object.entries(airframes)) {
  if (!guestAircraft[id] && !baseToId.has(model)) baseToId.set(model, id);
}

function resolveImportedId(id) {
  if (!id) return null;
  if (id === 'su27' && VS.flightMeshes?.su27Blue) return 'su27Blue';
  if (VS.importedIds?.has(id) || flightMeshCache.has(id) || VS.flightMeshes?.[id]) return id;
  const alias = importedAliases[id];
  if (alias && (VS.importedIds?.has(alias) || flightMeshCache.has(alias) || VS.flightMeshes?.[alias])) return alias;
  return null;
}

function fitTomcatSweepSurfaces(skin, base, scale) {
  const vertexMap = new Map();
  skin.swingPivotX = base.swingPivotX;
  skin.swingPivotZ = base.swingPivotZ;
  for (const key of ['swingLeftSet', 'swingRightSet', 'flapSet', 'elevLeftSet', 'elevRightSet']) {
    skin[key] = new Set();
  }
  const panelFaces = new Set(base.tomcatFixedPanels);
  base.faces.forEach(([indices, tint, wing], faceIndex) => {
    if (!panelFaces.has(base.faces[faceIndex])
      && (faceIndex >= base.baseFaceLen || (wing !== 'leftWing' && wing !== 'rightWing'))) return;
    const mapped = indices.map(index => {
      if (vertexMap.has(index)) return vertexMap.get(index);
      const slot = skin.mesh.length;
      const [x, y, z] = base.mesh[index];
      skin.mesh.push([x, y, z]);
      skin.uv.push([x * 8 / scale, -z * 8 / scale]);
      for (const key of ['swingLeftSet', 'swingRightSet', 'flapSet', 'elevLeftSet', 'elevRightSet']) {
        if (base[key]?.has(index)) skin[key].add(slot);
      }
      vertexMap.set(index, slot);
      return slot;
    });
    const top = tint !== 2 && tint !== 4;
    const color = panelFaces.has(base.faces[faceIndex]) ? (top ? '#9ca5ac' : '#7a858d')
      : (top ? '#aab4bd' : '#839099');
    // Imported skin faces are triangles. Keep every corner of the procedural panels,
    // including the multi-sided fixed gloves, when transferring them to this skin.
    const detail = base.faces[faceIndex].wingTop ? 'tomcatWingPaint' : 'skin';
    for (let i = 1; i < mapped.length - 1; i++) {
      skin.faces.push([[mapped[0], mapped[i], mapped[i + 1]], 127, wing, detail, false]);
      skin.faceColors.push(color);
    }
  });
  // Fit six stores to the underside of the moving center panels.
  const leftWing = base.wingDecals.find(panel => panel.wing === 'leftWing');
  const a = base.mesh[leftWing.rootLead + 4], b = base.mesh[leftWing.tip + 4];
  const c = base.mesh[leftWing.tip + 5], d = base.mesh[leftWing.rootTrail + 4];
  const pylons = [.28, .46, .65].map(span => {
    const chord = .49;
    const underside = a.map((value, axis) => span >= chord
      ? value * (1 - span) + b[axis] * (span - chord) + c[axis] * chord
      : value * (1 - chord) + c[axis] * span + d[axis] * (chord - span));
    return [Math.abs(underside[0]) / scale, underside[1] / scale, underside[2] / scale];
  });
  const start = skin.mesh.length;
  autoWingStores(skin, point => point.map(axis => axis * scale), pylons);
  const firstBySide = [];
  for (let i = start; i < skin.mesh.length; i++) {
    const left = skin.mesh[i][0] < 0;
    const set = left ? skin.swingLeftSet : skin.swingRightSet;
    set.add(i);
    firstBySide[left ? 0 : 1] ??= i;
  }
  skin.railSweepVertices = skin.rails.map((_, i) => firstBySide[i % 2]);
}

function fitTomcatFrontDetails(skin, local) {
  const pushQuad = (pts, color, shade = 114, detail = 'skin') => {
    const start = skin.mesh.length;
    for (const [x, y, z] of pts) {
      skin.mesh.push(local([x, y, z]));
      skin.uv.push([x * 8, -z * 8]);
    }
    for (const tri of [[0, 1, 2], [0, 2, 3]]) {
      skin.faces.push([tri.map(i => start + i), shade, null, detail, false, null, -1]);
      skin.faceColors.push(color);
    }
  };
  const pushBox = (x0, x1, y0, y1, z0, z1, color, frontColor = color, shade = 110) => {
    pushQuad([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], color, shade + 12);
    pushQuad([[x0, y0, z1], [x1, y0, z1], [x1, y0, z0], [x0, y0, z0]], color, shade - 18);
    pushQuad([[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]], color, shade);
    pushQuad([[x0, y0, z1], [x0, y0, z0], [x0, y1, z0], [x0, y1, z1]], color, shade);
    pushQuad([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], frontColor, shade - 12, frontColor === '#0b0f14' ? 'exhaust' : 'skin');
    pushQuad([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], color, shade - 14);
  };
  // 1. Sharp nose radome pitot needle
  pushBox(-0.018, 0.018, -0.73, -0.69, 7.38, 8.12, '#cfd6dc', '#cfd6dc', 130);
  // 3. Signature F-14 angled rectangular side air intakes tucked directly under the wing-glove shoulders
  for (const side of [-1, 1]) {
    const ixIn = side * 0.78, ixOut = side * 1.66;
    const x0 = Math.min(ixIn, ixOut), x1 = Math.max(ixIn, ixOut);
    // Raked top intake lip aligned right under the horizontal F-14 wing-glove shoulder (z = 2.48)
    pushQuad([[x0, -0.22, 0.65], [x1, -0.24, 0.65], [x1, -0.26, 2.46], [x0, -0.24, 2.52]], '#9ba6b0', 124);
    // Lower intake floor (recessed behind top lip for authentic raked Tomcat profile)
    pushQuad([[x0, -1.12, 0.65], [x1, -1.08, 0.65], [x1, -1.06, 2.02], [x0, -1.10, 2.08]], '#798590', 84);
    // Outer intake cheek wall
    const xo = side > 0 ? x1 : x0;
    pushQuad([[xo, -1.08, 0.65], [xo, -1.06, 2.02], [xo, -0.26, 2.46], [xo, -0.24, 0.65]], '#8e99a3', 106);
    // Matte-black deep intake throat
    pushQuad([[x0 + 0.04, -1.04, 1.98], [x1 - 0.04, -1.04, 1.98], [x1 - 0.04, -0.30, 2.38], [x0 + 0.04, -0.30, 2.38]], '#0b0f14', 42, 'exhaust');
    // Signature US Navy red-and-white intake danger triangle/chevron on the outer duct wall
    const xMark = xo + side * 0.012;
    pushQuad([[xMark, -0.82, 1.15], [xMark, -0.80, 1.88], [xMark, -0.68, 1.96], [xMark, -0.70, 1.15]], '#e8ebee', 135);
    pushQuad([[xMark + side * 0.004, -0.79, 1.26], [xMark + side * 0.004, -0.77, 1.84], [xMark + side * 0.004, -0.71, 1.90], [xMark + side * 0.004, -0.73, 1.26]], '#c82624', 135);
  }
}

function fitPantherRackMounts(skin, local) {
  // Measured undersides at the rear and front feet of each existing rack.
  const stations = [[2.82, -1.674, -1.687], [3.61, -1.626, -1.633],
    [4.40, -1.578, -1.579], [5.19, -1.529, -1.521]];
  for (const side of [-1, 1]) {
    const wing = side < 0 ? 'leftWing' : 'rightWing';
    for (const [x, aftY, foreY] of stations) {
      const start = skin.mesh.length;
      for (const [z, surfaceY] of [[-.6, aftY], [.2, foreY]]) {
        for (const [dx, y] of [[-.058, -1.98], [.058, -1.98], [.058, surfaceY + .025], [-.058, surfaceY + .025]]) {
          const px = side * (x + dx);
          skin.mesh.push(local([px, y, z]));
          skin.uv.push([px * 8, -z * 8]);
        }
      }
      for (const [a, b, c, d] of [[0,1,2,3], [4,7,6,5], [0,4,5,1], [1,5,6,2], [2,6,7,3], [3,7,4,0]]) {
        for (const triangle of [[a,b,c], [a,c,d]]) {
          skin.faces.push([triangle.map(i => start + i), 114, wing, 'skin', false]);
          skin.faceColors.push('#ffffff');
        }
      }
    }
  }
}

function buildImportedSkin(id, assetId, vertices, triangles, bakedPalette = null, meta = null) {
  const base = airframes[id];
  if (!base) return null;
  // Register effects at the mesh lips, including the MiG-15's low tailpipe.
  if (assetId === 'a6m5') vertices = vertices.map(([x, y, z]) => [x, -y, -z]);
  const foxhound = assetId === 'mig31';
  const mig15 = assetId === 'mig15';
  const spirit = assetId === 'b2';
  const bear = assetId === 'tu95';
  const frogfoot = assetId === 'su25';
  const eeLightning = assetId === 'lightning';
  const gripen = assetId === 'gripen';
  const tunnan = assetId === 'j29';
  const tomcat = assetId === 'f14';
  if (tomcat) meta = { ...meta, yOff: .43 };
  if (foxhound) meta = {...meta, nozzles:[[-.478,-.714,-7.48,.407],[.48,-.714,-7.48,.407]]};
  if (mig15) meta = {...meta, nozzles:[[0,-1.238,-4.68,.38]]};
  if (frogfoot) meta = {...meta, nozzles:[[-0.78,-0.14,-4.352,0.32],[0.78,-0.14,-4.352,0.32]]};
  if (gripen) meta = {...meta, nozzles:[[0,-0.84,-7.46,0.36]]};
  if (assetId === 'f16') meta = {...meta, nozzles:[[0,-0.694,-7.136,0.315]]};
  if (assetId === 'me163') meta = {...meta, nozzles:[[0,-1.11,-5.00,0.33]]};
  const scale = 2.16 * (airframeDimensions[id]?.[0] ?? 17) / (15 * base.flightScale);
  const eagle = assetId === 'f15';
  const f35 = assetId === 'f35j';
  const phantom = assetId === 'f4';
  const mig29 = assetId === 'mig29';
  const hasBakedColors = Boolean(bakedPalette && bakedPalette.length > 1 && tomcat);
  const yOff = eagle ? .85 : phantom ? 1.05 : assetId === 'f16' ? 1.25 : assetId === 'mig15' ? 1.15 : (meta?.yOff ?? 0);
  const local = ([x,y,z]) => {
    // Sleek lower teardrop Spitfire bubble canopy following the fuselage dorsal line
    if (assetId === 'spitfire' && y > 0.92 && y < 1.56 && z > -1.58 && z < 1.32 && Math.abs(x) < 0.78) {
      const t = clamp((z + 1.58) / (1.32 + 1.58), 0, 1);
      const arch = Math.pow(Math.sin(Math.PI * t), 0.78);
      const lift = clamp((y - 0.92) / 0.34, 0, 1) * arch;
      y += lift * 0.24;
      x *= 1 + lift * 0.12;
    }
    if ((assetId === 'f86' || assetId === 'f86jp') && z > 3.6) {
      z = 3.6 + (z - 3.6) * 0.72;
    }
    return [x*scale, (y + yOff)*scale + 3, z*scale];
  };
  const mesh = vertices.map(local);
  const {rails, station} = eagle ? eagleStations(vertices, triangles, local) : {};
  const uv = vertices.map(([x,y,z], index) => {
    if (meta?.finUV?.[index]) return meta.finUV[index];
    if (spirit) return [x * 4.2, -z * 8];
    if (bear) return [x * 6.5, -z * 6.5];
    if (eagle && Math.abs(x) > 1 && Math.abs(x) < 1.6 && z < -4 && y > -.3)
      return [(6.7 - (z + 6)) * 8, (6 - y) * 8];
    if (phantom && Math.abs(x) < .16 && z < -4 && y > .18)
      return [(6.7 - (z + 6)) * 8, (6 - y) * 8];
    return [x*8,-z*8];
  });
  const tintHex = (hex, rM, gM, bM) => {
    const r = Math.min(255, Math.round(parseInt(hex.slice(1, 3), 16) * rM));
    const g = Math.min(255, Math.round(parseInt(hex.slice(3, 5), 16) * gM));
    const b = Math.min(255, Math.round(parseInt(hex.slice(5, 7), 16) * bM));
    return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
  };
  const variantPalette = hasBakedColors && id === 'gripenE'
    ? bakedPalette.map(h => tintHex(h, 0.72, 0.78, 0.88))
    : hasBakedColors && id === 'j15'
    ? bakedPalette.map(h => tintHex(h, 0.86, 0.90, 0.96))
    : bakedPalette;
  const eagleSill = z => -0.10 - 0.025 * Math.max(0, z - 2.1) - 0.11 * Math.max(0, z - 3.95) + 0.45 * Math.max(0, 2.30 - z);
  const f35Sill = (x, z) => 0.18 - 0.018 * Math.max(0, z - 2.30) - 0.20 * Math.max(0, z - 4.10) + 0.48 * Math.max(0, 2.35 - z) + 0.55 * Math.max(0, z - 5.48) + 0.38 * Math.max(0, Math.abs(x) - 0.48);
  const vertexAO = eagle ? vertices.map(([x, y, z]) => (Math.abs(x) < .55 && z > 1.8 && z < 5.0) ? (y - eagleSill(z)) : 1)
    : f35 ? vertices.map(([x, y, z]) => (Math.abs(x) < .95 && z > 1.4 && z < 5.8) ? (y - f35Sill(x, z)) : -1) : null;
  const nozzleSpecs = meta?.nozzles ?? (eagle ? [[-.538,-.988,-6.43,.268],[.538,-.988,-6.43,.268]]
    : phantom ? [[-.538,-.761,-5.24,.307],[.538,-.761,-5.23,.307]]
    : mig29 ? [[-.756,-.773,-6.12,.335],[.756,-.773,-6.12,.335]] : null);
  // Crease-angle smooth shading (38 deg split): smooths curved fuselages while keeping crisp sharp edges on wings & intakes!
  const vNormX = new Float32Array(vertices.length);
  const vNormY = new Float32Array(vertices.length);
  const vNormZ = new Float32Array(vertices.length);
  const fNorm = new Float32Array(triangles.length * 3);
  for (let ti = 0; ti < triangles.length; ti++) {
    const [a, b, c] = triangles[ti];
    const p0 = vertices[a], p1 = vertices[b], p2 = vertices[c];
    const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2];
    const wx = p2[0] - p0[0], wy = p2[1] - p0[1], wz = p2[2] - p0[2];
    let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len; ny /= len; nz /= len;
    fNorm[ti * 3] = nx; fNorm[ti * 3 + 1] = ny; fNorm[ti * 3 + 2] = nz;
    vNormX[a] += nx; vNormY[a] += ny; vNormZ[a] += nz;
    vNormX[b] += nx; vNormY[b] += ny; vNormZ[b] += nz;
    vNormX[c] += nx; vNormY[c] += ny; vNormZ[c] += nz;
  }
  // Find true fuselage nose tip (ignoring thin pitot tubes like MiG-21) so Shark Mouth fits identically on EVERY plane!
  let noseMaxZ = -Infinity;
  for (const [, , z] of vertices) if (z > noseMaxZ) noseMaxZ = z;
  let fuseMaxZ = noseMaxZ;
  for (let zProbe = noseMaxZ; zProbe > noseMaxZ * 0.4; zProbe -= 0.25) {
    let wideCnt = 0;
    for (const [x, , z] of vertices) {
      if (z >= zProbe - 0.35 && z <= zProbe + 0.15 && Math.abs(x) > 0.16 && Math.abs(x) < 0.95) wideCnt++;
    }
    if (wideCnt >= 6) { fuseMaxZ = zProbe; break; }
  }
  const noseZ1 = mig15 ? 6.97 : fuseMaxZ * (assetId === 'a10' ? 0.92 : assetId === 'j7' ? 0.95 : 0.88);
  const noseZ0 = mig15 ? 4.6 : fuseMaxZ * (assetId === 'a10' ? 0.50 : assetId === 'j7' ? 0.50 : 0.48);
  // First pass: mark ONLY outward-facing outer nose cheek triangles (fnx * x > 0 excludes hollow intakes like MiG-21/MiG-15!)
  const noseCheek = new Uint8Array(triangles.length);
  let noseMinY = Infinity, noseMaxY = -Infinity;
  for (let ti = 0; ti < triangles.length; ti++) {
    const [a, b, c] = triangles[ti];
    const cx = (vertices[a][0] + vertices[b][0] + vertices[c][0]) / 3;
    const cy = (vertices[a][1] + vertices[b][1] + vertices[c][1]) / 3;
    const cz = (vertices[a][2] + vertices[b][2] + vertices[c][2]) / 3;
    const fnx = fNorm[ti * 3];
    if (mig15) {
      // Keep the cheek projection off the intake duct, gun barrels and canopy.
      noseCheek[ti] = Math.abs(cx) > .48 && Math.abs(cx) < 1.15 && fnx*cx > .1
        && cz > 4.1 && cz < 7.25 && cy > -2.05 && cy < -.28;
      continue;
    }
    if (Math.abs(fnx) > 0.28 && fnx * cx > 0 && cz > noseZ0 && cz < noseZ1 && Math.abs(cx) > 0.06 && Math.abs(cx) < 0.96) {
      noseCheek[ti] = 1;
      if (cy < noseMinY) noseMinY = cy;
      if (cy > noseMaxY) noseMaxY = cy;
    }
  }
  if (!Number.isFinite(noseMinY)) { noseMinY = -0.8; noseMaxY = 0.2; }
  if (mig15) { noseMinY = -1.82; noseMaxY = -.28; }
  if (assetId === 'p51') noseMinY += (noseMaxY - noseMinY) * 0.22;
  const noseH = Math.max(0.42, (noseMaxY - noseMinY) * 0.82);
  const sharkUv = vertices.map(([x, y, z]) => [
    (-7.8 + clamp((z - noseZ0) / Math.max(0.5, noseZ1 - noseZ0), 0, 1) * 2.6) * 8,
    (-6.2 - clamp((y - noseMinY) / noseH, 0, 1) * 1.6) * 8,
  ]);
  const faceColors = [];
  const faces = [];
  const faceNoseCheek = [];
  triangles.forEach(([a, b, c, shade, colorIdx], ti) => {
    const [x,y,z] = vertices[a].map((v,i) => (v+vertices[b][i]+vertices[c][i])/3);
    // Strip baked static nose prop spikes & underwing rocket/gun pods from Bf 109 & Fw 190 so wings & nose are clean
    if (assetId === 'bf109') {
      if (z > 6.15 && Math.hypot(x, y + 0.438) > 0.72) return;
      if (Math.abs(x) > 1.35 && y < -1.37 && z > -2.2 && z < 3.6) return;
    } else if (assetId === 'fw190') {
      if (Math.abs(x) > 1.85 && y < -1.58 && z > -2.2 && z < 3.6) return;
    } else if (assetId === 'a6m5') {
      if (z > 5.45 && Math.hypot(x, y) > 0.56) return;
    } else if (assetId === 'p40') {
      if (z > 4.90 && Math.hypot(x, y - 0.567) > 0.48) return;
    } else if (assetId === 'j7') {
      // The shared J-7 export has a split fin and rudder. Replace those panels above the dorsal spine.
      const fin = [vertices[a], vertices[b], vertices[c]];
      if (fin.every(([vx, , vz]) => Math.abs(vx) < .26 && vz < -3.15)
        && fin.some(([, vy]) => vy > .38)) return;
    } else if (tomcat) {
      // Remove the baked swept wings, stabilators and stores. The detailed hull and fins stay fixed.
      const fixedHull = i => {
        const [vx, , vz] = vertices[i];
        const edge = vz > -2.7 ? 2.08 : vz > -3.3 ? 1.94 : 1.77;
        return i < 7204 && Math.abs(vx) < edge;
      };
      if (![a, b, c].every(fixedHull)) return;
    }
    // Blend face normal with vertex-averaged smooth normal whenever crease angle < 38 deg (cos > 0.788)
    let fnx = fNorm[ti * 3], fny = fNorm[ti * 3 + 1], fnz = fNorm[ti * 3 + 2];
    if (noseCheek[ti] && (y < noseMinY - 0.05 || y > noseMinY + noseH + 0.06)) noseCheek[ti] = 0;
    let sx = vNormX[a] + vNormX[b] + vNormX[c], sy = vNormY[a] + vNormY[b] + vNormY[c], sz = vNormZ[a] + vNormZ[b] + vNormZ[c];
    const slen = Math.hypot(sx, sy, sz) || 1;
    sx /= slen; sy /= slen; sz /= slen;
    const useSmooth = (fnx * sx + fny * sy + fnz * sz) > 0.788;
    const lx = useSmooth ? sx : fnx, ly = useSmooth ? sy : fny, lz = useSmooth ? sz : fnz;
    const smoothShade = Math.max(66, Math.min(168, Math.round(112 + 48 * (lx * 0.32 + ly * 0.86 + lz * 0.40))));
    const finalShade = shade < 0 ? -smoothShade : smoothShade;
    const baseRootX = spirit ? 4.6 : assetId === 'p38' ? 2.85 : (base.prop || assetId === 'me163' || assetId === 'f9f5') ? 1.45 : 1.95;
    // Jagged sawtooth break line slightly outboard of the fuselage so broken wings leave a small jagged stub instead of a hole!
    const jag = Math.sin(z * 5.7) * 0.24 + Math.cos(z * 11.3) * 0.14;
    const breakX = baseRootX + jag;
    const inWingSpan = spirit ? Math.abs(x) > breakX
      : (Math.abs(x) > breakX && z < 4.5 && (z > -4.5 || Math.abs(x) > 2.45));
    const wing = inWingSpan ? (x < 0 ? 'leftWing' : 'rightWing') : null;
    const tornEdge = !wing && Math.abs(x) > (breakX - 0.36) && (spirit || (z < 4.5 && (z > -4.5 || Math.abs(x) > 2.45)))
      ? (x < 0 ? 'leftWing' : 'rightWing') : null;
    // The Phantom has overlapping interior, window and outer shell surfaces.
    // Follow the sloping sill across all three so the nearest face is glass.
    const sill = .025 - .094*(z-2.1) - .19*Math.max(0,z-4.1);
    const eagleGlass = eagle && Math.min(Math.abs(vertices[a][0]), Math.abs(vertices[b][0]), Math.abs(vertices[c][0])) < .39
      && z > 2.02 && z < 4.78 && Math.max(vertexAO[a], vertexAO[b], vertexAO[c]) > -.03;
    const f35Glass = f35 && Math.min(Math.abs(vertices[a][0]), Math.abs(vertices[b][0]), Math.abs(vertices[c][0])) < .62
      && z > 1.85 && z < 5.62 && Math.max(vertexAO[a], vertexAO[b], vertexAO[c]) > -.03;
    const spitGlass = assetId === 'spitfire' && shade < 0 && y > 0.90 && y < 1.55 && z > -1.58 && z < 1.32;
    const glass = phantom ? z>2.09 && z<5.05 && Math.abs(x)<.345 && y>sill
      : eagle ? eagleGlass : f35 ? f35Glass : assetId === 'spitfire' ? spitGlass : shade<0;
    let nozzleZone = 0; // 0 = skin, 1 = titanium shroud collar, 2 = dark gunmetal nozzle petals
    if (!base.prop && nozzleSpecs) {
      for (const [nx, ny, nz, nr] of nozzleSpecs) {
        if (z < nz + 0.95 && Math.hypot(x - nx, y - ny) < Math.min(0.62, Math.max(0.32, nr * 1.18))) {
          nozzleZone = z < nz + 0.48 ? 2 : 1;
          break;
        }
      }
    }
    if (phantom && z < -3.7 && Math.abs(x) < .96 && y < -.58) nozzleZone = z < -4.55 ? 2 : 1;
    const intake = assetId === 'su27Blue' && Math.abs(z-.55)<.001 && y<0;
    const foxhoundEngine = foxhound && z < -6.19 && Math.hypot(Math.abs(x)-.48,y+.714)<.59;
    const blackPipe = mig15 && z < -4.23 && Math.hypot(x,y+1.238)<.405;
    const gripenEngine = gripen && z < -6.78 && Math.hypot(x, y + 0.84) < 0.48;
    const spiritCavity = spirit && shade >= 0 && shade <= 24;
    const frogCavity = frogfoot && shade >= 0 && shade <= 22;
    const bearDark = bear && shade >= 0 && shade <= 36;
    const lightCavity = eeLightning && shade >= 0 && shade <= 20;
    const tunnanCavity = tunnan && shade >= 0 && shade <= 18;
    const plaafCavity = ((assetId === 'j20' || assetId === 'j15' || assetId === 'j16' || assetId === 'j10' || assetId === 'j5' || assetId === 'yak3' || assetId === 'yak9' || assetId === 'f4u' || assetId === 'p38' || assetId === 'f1' || assetId === 'draken' || assetId === 'viggen' || assetId === 'f104' || assetId === 'd520' || assetId === 'ouragan' || assetId === 'mirage3' || assetId === 'mirage2000' || assetId === 'hunter' || assetId === 'harrier' || assetId === 'tornado' || assetId === 'canberra') && shade >= 0 && shade <= 18) || (assetId === 'f22' && shade >= 0 && shade <= 16);
    if (foxhound || mig15 || spirit || gripen || tunnan || assetId === 'f22') nozzleZone = 0;
    const nozzle = nozzleZone > 0 || intake;
    const store = station?.[a] ?? -1;
    const f35Weapon = (assetId === 'f35j' && Math.abs(x) > 1.05 && y < -0.62 && z > -3.4 && z < 1.2)
      || (assetId === 'mig31' && Math.abs(x) > 1.35 && y < -0.65 && z > -2.5 && z < 1.8)
      || (assetId === 'gripen' && ((Math.abs(x) > 4.25 && z > -5.75 && z < -1.90) || (Math.abs(x) > 1.55 && y < -1.24 && z > -4.8 && z < -0.4)))
      || (assetId === 'rafale' && ((Math.abs(x) > 4.80 && z > -5.15 && z < -2.30) || (Math.abs(x) > 2.55 && y < -1.42 && z > -4.6 && z < -0.6)))
      || (assetId === 'typhoon' && Math.abs(x) > 1.65 && y < -1.64 && z > -4.8 && z < -0.6)
      || (assetId === 'a10' && Math.abs(x) > 1.85 && y < -0.94 && z > -2.2 && z < 2.2);
    const bearGlass = bear && glass;
    const detail = blackPipe || foxhoundEngine || gripenEngine || spiritCavity || frogCavity || bearDark || lightCavity || tunnanCavity || plaafCavity ? 'exhaust' :
      bearGlass ? 'metal' : (store >= 0 || f35Weapon) ? 'missile' : glass ? 'glass' : nozzle ? 'metal' : 'skin';
    let missileHex = '#e6eae9';
    if (store >= 0) {
      const mLen = store < 4 ? 2.93 : 2.4;
      const frac = (rails[store][2] / scale - z) / mLen;
      missileHex = frac < 0.08 ? '#2c383d' : frac < 0.13 ? '#59666c'
        : (frac > 0.23 && frac < 0.29) ? '#dca733'
        : (frac > 0.67 && frac < 0.73) ? '#895937'
        : frac > 0.94 ? '#4c545d' : '#e6eae9';
    } else if (f35Weapon) {
      // Normalize longitudinal fraction along each jet's baked missile rails so seeker, yellow warhead band, brown motor band & dark tail fins line up crisply!
      const [zTip, zTail] = assetId === 'gripen' ? [-1.95, -5.35]
        : assetId === 'rafale' ? [-2.35, -5.05]
        : assetId === 'typhoon' ? [-1.65, -4.70]
        : assetId === 'a10' ? [1.75, -1.65]
        : [1.10, -2.80];
      const frac = clamp((zTip - z) / Math.max(0.5, zTip - zTail), 0, 1);
      missileHex = frac < 0.12 ? '#263038' : frac < 0.18 ? '#55626a'
        : (frac > 0.26 && frac < 0.34) ? '#e6b42c'
        : (frac > 0.64 && frac < 0.72) ? '#8c5834'
        : frac > 0.88 ? '#454e57' : '#e8eceb';
    }
    const bow = phantom && (Math.abs(z-3.13)<.09 || Math.abs(z-4.16)<.055);
    const windowColor = spirit ? '#161e26' : assetId === 'f22' ? '#b8842a' : bow ? '#252a2a' : Math.abs(x+.11)<.07 ? '#c7cec9' : '#65716e';
    const sourceHex = hasBakedColors && colorIdx != null ? variantPalette[colorIdx] : null;
    // The source Tomcat's paint varies sharply between adjacent triangles.
    // Retain some panel detail while bringing the airframe into the same naval gray as the new wings,
    // with the iconic matte-black anti-glare nose panel and light gull-gray radome cone.
    const tomcatAntiGlare = tomcat && !glass && z > 4.68 && z < 6.08 && y > -0.18 && Math.abs(x) < 0.36;
    const tomcatRadome = tomcat && !glass && z > 6.08;
    const bakedHex = tomcatAntiGlare ? '#20262c'
      : tomcatRadome ? '#bfc8cf'
      : tomcat && sourceHex
      ? '#' + [155, 165, 174].map((target, i) => {
        const channel = parseInt(sourceHex.slice(1 + i * 2, 3 + i * 2), 16);
        return Math.round(target * .80 + channel * .20).toString(16).padStart(2, '0');
      }).join('')
      : sourceHex ?? '#ffffff';
    const nozzleHex = bearGlass ? '#182632' : intake ? '#111b23' : nozzleZone === 2 ? '#363b42' : '#6d6963';
    const engineColor = blackPipe ? '#000000' : spirit ? (shade <= 16 ? '#0a0d11' : '#3a352e') : gripenEngine ? (z < -7.2 ? '#16191d' : '#3d4248') : (assetId === 'f22' && shade === 18) ? '#5a626a' : (assetId === 'f22' && shade === 17) ? '#3e454d' : (assetId === 'f22' && shade === 16) ? '#14181e' : (frogCavity || lightCavity || tunnanCavity || plaafCavity) ? '#14171a' : bearDark ? '#262c32' : z < -6.86 ? '#191b1e' : '#43464a';
    faceColors.push(detail === 'exhaust' ? engineColor : glass ? ((eagle || f35) ? '#ffffff' : windowColor) : nozzle ? nozzleHex : (store >= 0 || f35Weapon) ? missileHex : bakedHex);
    const doubleSided = tomcat || gripen || assetId === 'fw190' || assetId === 'su27' || assetId === 'j15' || assetId === 'j16' || assetId === 'j20' || assetId === 'j10' || assetId === 'j5' || assetId === 'f22' || assetId === 'p40' || assetId === 'f86' || assetId === 'f86jp' || assetId === 'yak3' || assetId === 'yak9' || assetId === 'f4u' || assetId === 'p38' || assetId === 'f1' || assetId === 'draken' || assetId === 'viggen' || assetId === 'f104' || assetId === 'd520' || assetId === 'ouragan' || assetId === 'mirage3' || assetId === 'mirage2000' || assetId === 'hunter' || assetId === 'harrier' || assetId === 'tornado' || assetId === 'canberra';
    const f22PaddleShade = assetId === 'f22' && (shade === 17 || shade === 18) ? (shade === 18 ? 96 : 84) : finalShade;
    faces.push([[a,b,c], f22PaddleShade, wing, detail, !doubleSided, tornEdge, store]);
    faceNoseCheek.push(noseCheek[ti] ? 1 : 0);
  });
  const skin = {
    id, assetId, mesh, uv, sharkUv, noseCheek: faceNoseCheek, vertexAO, faces, faceColors, rails,
    hasBakedColors,
    stockPalette: base.colors?.slice(0, 3) ?? null,
    imported: true, bodyFaceCount: faces.length,
  };
  if (tomcat) {
    fitTomcatSweepSurfaces(skin, base, scale);
    fitTomcatFrontDetails(skin, local);
    skin.bodyFaceCount = faces.length;
  }
  if (meta?.swingLeftRange && meta?.swingRightRange) {
    skin.swingPivotX = (meta.swingPivotX ?? 1.5) * scale;
    skin.swingPivotZ = (meta.swingPivotZ ?? -0.35) * scale;
    skin.swingLeftSet = new Set();
    skin.swingRightSet = new Set();
    skin.elevLeftSet = new Set();
    skin.elevRightSet = new Set();
    for (let i = meta.swingLeftRange[0]; i <= meta.swingLeftRange[1]; i++) skin.swingLeftSet.add(i);
    for (let i = meta.swingRightRange[0]; i <= meta.swingRightRange[1]; i++) skin.swingRightSet.add(i);
  }
  if (assetId === 'f9f5') fitPantherRackMounts(skin, local);
  if (assetId === 'j7') {
    // One closed fin, with the root sunk into the tail and a dedicated paint region for both sides.
    const outline = [[.125, -.12, -2.95], [.083, -.24, -6.04],
      [.023, 1.65, -7.42], [.034, 1.65, -6.92], [.046, 1.48, -6.43]];
    const start = mesh.length, count = outline.length;
    for (const side of [-1, 1]) {
      for (const [x, y, z] of outline) {
        mesh.push(local([side * x - .055, y, z]));
        uv.push([(4.8 + (-z - 2.7) * .6) * 8, (7.7 - (y + .24) * 1.45) * 8]);
      }
    }
    const addFinFace = (a, b, c, shade) => {
      faces.push([[start + a, start + b, start + c], shade, null, 'skin', false]);
      faceColors.push('#ffffff');
    };
    for (let i = 0; i < count; i++) {
      const next = (i + 1) % count;
      addFinFace(i, next, next + count, 103);
      addFinFace(i, next + count, i + count, 103);
    }
    for (let i = 1; i < count - 1; i++) {
      addFinFace(0, i, i + 1, 115);
      addFinFace(count, count + i + 1, count + i, 115);
    }
    skin.bodyFaceCount = faces.length;
  }
  if (eagle) {
    eagleCockpit(skin, local);
    skin.muzzle = local([1.164,-.504,1.735]);
    skin.nozzles = [-1,1].map(sign => ({point:local([sign*.538,-.988,-6.43]), radius:.268*scale}));
  } else if (phantom) {
    wingStores(skin, local);
    skin.muzzle = local([0, -1.15, 5.40]);
    // Inner lip centers measured on the two slightly staggered GLB outlets.
    skin.nozzles = [-1,1].map(side => ({
      point: local([side*.537562,-.760798,side<0 ? -5.240026 : -5.232035]), radius:.307*scale
    }));
  } else if (mig29) {
    wingStores(skin, local);
    skin.muzzle = local([-0.95, -0.45, 2.10]);
    // The outlet ring is canted: its outer edge sits 0.0221 units forward.
    skin.nozzles = [-1,1].map(side => ({
      point: local([side*.755746,-.773091,-6.120397]), radius:.335*scale, cant:side*.03114
    }));
  } else {
    if (f35) f35Cockpit(skin, local);
    if (meta?.nozzles?.length && !base.prop) {
      skin.nozzles = meta.nozzles.map(([nx, ny, nz, nr]) => ({
        point: local([nx, ny, nz]),
        radius: nr * scale,
      }));
    } else if (!base.prop && base.nozzles?.length) {
      let minZ = Infinity;
      for (const [, , z] of vertices) if (z < minZ) minZ = z;
      const aftZ = isFinite(minZ) ? minZ * scale : base.nozzles[0].point[2];
      skin.nozzles = base.nozzles.map(n => ({
        point: [n.point[0], n.point[1], Math.max(aftZ, n.point[2])],
        radius: n.radius,
      }));
    }
    const importedPylonMap = {
      su57: [[2.12, -0.07, -1.52], [2.93, -0.04, -2.35], [3.74, 0.00, -2.90]],
      su27: [[2.15, -0.80, -1.65], [3.00, -0.81, -2.15], [3.80, -0.82, -2.65]],
      j15:  [[2.05, -0.01, -0.95], [3.05, -0.03, -1.55], [4.05, -0.05, -2.15]],
      j16:  [[2.05, -0.01, -0.95], [3.05, -0.03, -1.55], [4.05, -0.05, -2.15]],
      j10:  [[1.95, -0.14, -1.65], [3.05, -0.16, -2.55]],
      f1:   [[2.10, 0.24, -1.65], [3.35, 0.12, -2.45]],
      draken: [[2.15, -0.06, -3.15], [3.35, -0.06, -4.15]],
      viggen: [[2.15, -0.14, -2.65], [3.45, -0.14, -3.65]],
      mirage3: [[2.05, -0.18, -2.45], [3.15, -0.18, -3.55]],
      mirage2000: [[2.15, -0.18, -2.45], [3.35, -0.18, -3.65]],
      harrier: [[2.15, 0.14, -1.05], [3.15, -0.12, -1.85]],
      canberra: [[3.55, -0.04, 0.05], [4.95, 0.02, -0.15]],
      f16:  [[2.13, -0.93, -1.66], [3.30, -0.94, -2.18]],
    };
    const pylons = meta?.pylons?.length ? meta.pylons : importedPylonMap[assetId];
    if (pylons?.length && !base.prop) {
      autoWingStores(skin, local, pylons);
    }
    const importedGunMap = {
      mig15:   [[-0.68, -1.68, 6.25], [0.68, -1.68, 6.25]],
      f86:     [[-0.88, 0.08, 5.85], [0.88, 0.08, 5.85], [-0.88, -0.12, 5.30], [0.88, -0.12, 5.30], [-0.88, -0.30, 4.75], [0.88, -0.30, 4.75]],
      f86jp:   [[-0.88, 0.08, 5.85], [0.88, 0.08, 5.85], [-0.88, -0.12, 5.30], [0.88, -0.12, 5.30], [-0.88, -0.30, 4.75], [0.88, -0.30, 4.75]],
      p51:     [[-2.6, -0.35, 1.35], [2.6, -0.35, 1.35], [-3.0, -0.32, 1.25], [3.0, -0.32, 1.25], [-3.4, -0.28, 1.15], [3.4, -0.28, 1.15]],
      f16:     [[-0.58, 0.05, 1.85]],
      f22:     [[0.92, 0.14, 1.85]],
      su27:    [[1.05, -0.35, 2.20]],
      su27Blue: [[.91, .07, 1.99]],
      j16:     [[1.05, -0.35, 2.20]],
      su57:    [[0.85, 0.15, 2.40]],
      gripen:  [[-0.45, -1.05, 1.80]],
      a10:     [[0.0, -0.65, 6.90]],
      me262:   [[-0.22, -0.20, 6.20], [0.22, -0.20, 6.20], [-0.14, -0.42, 6.10], [0.14, -0.42, 6.10]],
      f35j:    [[-0.65, -0.10, 2.20]],
      mig31:   [[0.70, -0.60, 2.00]],
      rafale:  [[0.55, -0.65, 1.90]],
      typhoon: [[0.65, -0.70, 1.80]],
      j7:      [[0.35, -0.45, 2.40]],
      j5:      [[-0.45, -0.78, 4.95], [0.45, -0.78, 4.95]],
      j10:     [[0.55, -0.25, 2.20]],
      p40:     [[-2.45, -0.40, 2.70], [2.45, -0.40, 2.70], [-2.85, -0.42, 2.65], [2.85, -0.42, 2.65], [-3.25, -0.44, 2.60], [3.25, -0.44, 2.60]],
      yak3:    [[0.0, 0.04, 6.25], [-0.22, 0.48, 4.65], [0.22, 0.48, 4.65]],
      yak9:    [[0.0, 0.04, 7.12], [-0.22, 0.50, 4.85]],
      f4u:     [[-3.05, -0.68, 2.75], [3.05, -0.68, 2.75], [-3.55, -0.54, 2.68], [3.55, -0.54, 2.68], [-4.05, -0.40, 2.60], [4.05, -0.40, 2.60]],
      p38:     [[0.0, 0.02, 5.75], [-0.14, 0.06, 5.65], [0.14, 0.06, 5.65], [-0.10, -0.06, 5.65], [0.10, -0.06, 5.65]],
      f1:      [[-0.42, -0.25, 3.60]],
      draken:  [[-1.35, -0.18, 0.65], [1.35, -0.18, 0.65]],
      viggen:  [[0.0, -0.68, 1.45]],
      f104:    [[-0.46, -0.14, 3.10]],
      d520:    [[0.0, 0.04, 6.25], [-2.25, -0.22, 2.25], [2.25, -0.22, 2.25]],
      ouragan: [[-0.42, -0.58, 4.45], [0.42, -0.58, 4.45]],
      mirage3: [[-0.46, -0.45, 2.45], [0.46, -0.45, 2.45]],
      mirage2000: [[-0.48, -0.48, 2.55], [0.48, -0.48, 2.55]],
      hunter:  [[-0.36, -0.58, 4.35], [0.36, -0.58, 4.35]],
      harrier: [[-0.48, -0.62, 1.25], [0.48, -0.62, 1.25]],
      tornado: [[0.48, -0.32, 3.85]],
      canberra: [[-0.32, -0.66, 3.60], [-0.12, -0.68, 3.65], [0.12, -0.68, 3.65], [0.32, -0.66, 3.60]],
    };
    if (importedGunMap[assetId]) {
      skin.muzzles = importedGunMap[assetId].map(local);
    }
    if ((meta?.propPoints?.length || meta?.propPoint) && base.prop) {
      skin.prop = true;
      const rawHubs = meta.propPoints?.length ? meta.propPoints : [meta.propPoint];
      // Place Tu-95 NK-12 propeller hubs cleanly just ahead of each spinner tip so blades never clip the nacelle
      const cleanHubs = bear
        ? rawHubs.map(([hx, hy, hz]) => [hx, hy, hz + 0.08])
        : rawHubs;
      skin.propPoints = cleanHubs.map(local);
      skin.propPoint = skin.propPoints[0];
      skin.propRadius = (bear ? 1.38 : (meta.propRadius ?? 1.8)) * scale;
      skin.propBlades = meta.propBlades ?? base.propBlades ?? 4;
    }
  }
  // The Tomcat uses its separate rotating panels instead of sampling the baked swept wings.
  if (!tomcat) {
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const [x, y, z] of vertices) {
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
      if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
    }
    const halfSpan = Math.max(Math.abs(minX), Math.abs(maxX)) || 1;
    const lenZ = (maxZ - minZ) || 1;
    // Measure local wing trailing-edge Z across span bins so flaps/ailerons track swept & delta wings accurately
    const bins = 24;
    const binMinZ = new Float32Array(bins).fill(Infinity);
    const binMaxZ = new Float32Array(bins).fill(-Infinity);
    const wingYBand = minY + (maxY - minY) * 0.58;
    for (const [x, y, z] of vertices) {
      const ax = Math.abs(x);
      if (ax < halfSpan * 0.22 || y > wingYBand) continue;
      if (z < minZ + lenZ * 0.22 && !spirit) continue; // exclude separate horizontal tailplane
      const b = Math.min(bins - 1, Math.floor((ax / halfSpan) * bins));
      if (z < binMinZ[b]) binMinZ[b] = z;
      if (z > binMaxZ[b]) binMaxZ[b] = z;
    }
    const canards = importedCanards[assetId];
    const hasCanards = Boolean(base.profile?.canards) || assetId === 'rafale' || assetId === 'typhoon' || assetId === 'gripen' || assetId === 'viggen' || assetId === 'j10';
    const canardZ0 = assetId === 'viggen' ? 0.05 : assetId === 'typhoon' ? 1.45 : maxZ * 0.12;
    const canardZ1 = assetId === 'viggen' ? 3.00 : assetId === 'typhoon' ? 4.05 : maxZ * 0.52;
    const canardPivotZ = assetId === 'typhoon' ? 2.95 : (canardZ0 + canardZ1) * 0.52;
    const canardMaxX = assetId === 'viggen' ? halfSpan * 0.58 : halfSpan * 0.48;
    const finMinY = minY + (maxY - minY) * 0.56;
    const ctrlVerts = [];
    if (canards) {
      const [, hingeY, hingeZ] = local([0, canards.hingeY, canards.hingeZ]);
      canards.ranges.forEach(([start, end], index) => {
        for (let i = start; i <= end; i++) {
          ctrlVerts.push({ i, t: 1, side: index === 0 ? -1 : 1, hingeY, hingeZ });
        }
      });
    } else if (hasCanards) for (let i = 0; i < vertices.length; i++) {
      const [x, y, z] = vertices[i];
      const ax = Math.abs(x);
      const side = x < 0 ? -1 : 1;
      if (ax > halfSpan * 0.14 && ax < canardMaxX && z >= canardZ0 && z <= canardZ1 && y < finMinY) {
        const w = clamp((ax - halfSpan * 0.14) / (halfSpan * 0.14), 0.25, 1);
        ctrlVerts.push({ i, t: 1, side, w, dz: (z - canardPivotZ) * scale });
      }
    }
    if (assetId === 'f22') {
      // Dedicated F-22A Raptor animated surfaces: all-moving stabilators, twin canted rudders, 2D thrust-vectoring nozzle paddles, plus hinged flaperons & ailerons!
      const [, stabHingeY, stabHingeZ] = local([0, -0.04, -5.15]);
      for (let i = 0; i < vertices.length; i++) {
        const [x, y, z] = vertices[i];
        const ax = Math.abs(x);
        const side = x < 0 ? -1 : 1;
        // 1. All-moving diamond horizontal stabilators (pitch + differential roll around pivot)
        if (ax > 1.32 && z < -3.75 && y < 0.25) {
          ctrlVerts.push({ i, t: 1, side, hingeY: stabHingeY, hingeZ: stabHingeZ });
        }
        // 2. Twin outward-canted rudders (trailing edge of vertical fins)
        if (y > 0.55 && z < -5.25 && ax > 1.10) {
          const w = clamp((-5.25 - z) / 0.85, 0.25, 1) * 0.42 * scale;
          ctrlVerts.push({ i, t: 3, side, w, dz: 0 });
        }
        // 3. 2D rectangular thrust-vectoring F119 exhaust paddles (pitch & roll vectoring!)
        if (z < -6.45 && ax > 0.16 && ax < 1.08 && Math.abs(y) < 0.34) {
          ctrlVerts.push({ i, t: 4, side, w: 0.22 * scale, dz: 0 });
        }
      }
      // Real 3D F-22 stabilators, twin canted rudders & 2D thrust-vectoring paddles animate cleanly on the mesh without flat dark quad strips.
    }
    skin.ctrlVerts = ctrlVerts;
    // Generic flat dark 2D hinged quad strips disabled to eliminate floating black lines across all aircraft models.
    if (false) {
      const tailless = spirit || assetId === 'j10' || assetId === 'rafale' || assetId === 'typhoon' || assetId === 'gripen' || assetId === 'j20' || assetId === 'me163' || assetId === 'draken' || assetId === 'viggen' || assetId === 'mirage3' || assetId === 'mirage2000';
      const sampleStation = targetAx => {
        if (assetId === 'typhoon') return { zT: -4.68, y: -1.42 };
        let teZ = Infinity, sumY = 0, cnt = 0;
        const tol = Math.max(0.45, halfSpan * 0.08);
        for (const [vx, vy, vz] of vertices) {
          if (Math.abs(Math.abs(vx) - targetAx) > tol || vy > wingYBand) continue;
          if (!tailless && vz < minZ + lenZ * 0.26) continue;
          if (vz < teZ) teZ = vz;
        }
        if (!Number.isFinite(teZ)) return null;
        for (const [vx, vy, vz] of vertices) {
          if (Math.abs(Math.abs(vx) - targetAx) > tol || vy > wingYBand) continue;
          if (vz >= teZ - 0.1 && vz <= teZ + 0.65) { sumY += vy; cnt++; }
        }
        return cnt ? { zT: teZ, y: sumY / cnt - 0.04 } : null;
      };
      // Use the J-10 mesh's wing stations so the inboard flap avoids the ventral fin by the nozzle.
      const xIn = assetId === 'j10' ? 2.35 : halfSpan * (spirit ? 0.34 : 0.26);
      const xOut = assetId === 'j10' ? 4.15 : halfSpan * (spirit ? 0.56 : 0.52);
      const sIn = sampleStation(xIn), sOut = sampleStation(xOut);
      if (sIn && sOut) {
        const flapChord = Math.min(0.68, lenZ * 0.055);
        for (const side of [-1, 1]) {
          const wingTag = side < 0 ? 'leftWing' : 'rightWing';
          const fi = skin.mesh.length;
          const x0 = side * xIn, x1 = side * xOut;
          const pts = side < 0
            ? [[x1, sOut.y, sOut.zT + flapChord], [x0, sIn.y, sIn.zT + flapChord], [x0, sIn.y, sIn.zT], [x1, sOut.y, sOut.zT]]
            : [[x0, sIn.y, sIn.zT + flapChord], [x1, sOut.y, sOut.zT + flapChord], [x1, sOut.y, sOut.zT], [x0, sIn.y, sIn.zT]];
          for (const [px, py, pz] of pts) {
            skin.mesh.push(local([px, py, pz]));
            skin.uv.push([px * 8, -pz * 8]);
          }
          skin.faces.push([[fi, fi + 1, fi + 2], 78, wingTag, 'metal', false, null, -1]);
          skin.faceColors.push('#4c545b');
          skin.faces.push([[fi, fi + 2, fi + 3], 78, wingTag, 'metal', false, null, -1]);
          skin.faceColors.push('#4c545b');
          skin.ctrlVerts.push({ i: fi + 2, t: 2, side, w: 0.58 * scale, dz: 0 });
          skin.ctrlVerts.push({ i: fi + 3, t: 2, side, w: 0.58 * scale, dz: 0 });
        }
      }
      // Outboard hinged Ailerons (t: 5) on EVERY imported 3D plane — deflect oppositely with roll & droop slightly with flaps!
      const aIn = halfSpan * (spirit ? 0.58 : 0.55);
      const aOut = halfSpan * (spirit ? 0.84 : 0.84);
      const saIn = sampleStation(aIn), saOut = sampleStation(aOut);
      if (saIn && saOut) {
        const ailChord = Math.min(0.56, lenZ * 0.046);
        for (const side of [-1, 1]) {
          const wingTag = side < 0 ? 'leftWing' : 'rightWing';
          const fi = skin.mesh.length;
          const x0 = side * aIn, x1 = side * aOut;
          const pts = side < 0
            ? [[x1, saOut.y, saOut.zT + ailChord], [x0, saIn.y, saIn.zT + ailChord], [x0, saIn.y, saIn.zT], [x1, saOut.y, saOut.zT]]
            : [[x0, saIn.y, saIn.zT + ailChord], [x1, saOut.y, saOut.zT + ailChord], [x1, saOut.y, saOut.zT], [x0, saIn.y, saIn.zT]];
          for (const [px, py, pz] of pts) {
            skin.mesh.push(local([px, py, pz]));
            skin.uv.push([px * 8, -pz * 8]);
          }
          skin.faces.push([[fi, fi + 1, fi + 2], 82, wingTag, 'metal', false, null, -1]);
          skin.faceColors.push('#525a62');
          skin.faces.push([[fi, fi + 2, fi + 3], 82, wingTag, 'metal', false, null, -1]);
          skin.faceColors.push('#525a62');
          skin.ctrlVerts.push({ i: fi + 2, t: 5, side, w: 0.52 * scale, dz: 0 });
          skin.ctrlVerts.push({ i: fi + 3, t: 5, side, w: 0.52 * scale, dz: 0 });
        }
      }
      // Separate hinged Elevators (t: 4) on horizontal tailplanes (zero tail distortion!)
      if (!tailless && !spirit && assetId !== 'ouragan') {
        const sampleTail = targetAx => {
          let teZ = Infinity, sumY = 0, cnt = 0;
          const tol = Math.max(0.35, halfSpan * 0.06);
          for (const [vx, vy, vz] of vertices) {
            if (Math.abs(Math.abs(vx) - targetAx) > tol || vz > minZ + lenZ * 0.24 || vy > finMinY + 0.4) continue;
            if (vz < teZ) teZ = vz;
          }
          if (!Number.isFinite(teZ)) return null;
          for (const [vx, vy, vz] of vertices) {
            if (Math.abs(Math.abs(vx) - targetAx) > tol || vz > minZ + lenZ * 0.24 || vy > finMinY + 0.4) continue;
            if (vz >= teZ - 0.1 && vz <= teZ + 0.45) { sumY += vy; cnt++; }
          }
          return cnt ? { zT: teZ, y: sumY / cnt } : null;
        };
        const eIn = assetId === 'su25' ? 1.35 : halfSpan * 0.12, eOut = halfSpan * 0.34;
        const seIn = sampleTail(eIn), seOut = sampleTail(eOut);
        if (seIn && seOut && Math.abs(seIn.zT - seOut.zT) < 1.5) {
          const eChord = Math.min(0.46, lenZ * 0.038);
          for (const side of [-1, 1]) {
            const fi = skin.mesh.length;
            const x0 = side * eIn, x1 = side * eOut;
            const pts = side < 0
              ? [[x1, seOut.y, seOut.zT + eChord], [x0, seIn.y, seIn.zT + eChord], [x0, seIn.y, seIn.zT], [x1, seOut.y, seOut.zT]]
              : [[x0, seIn.y, seIn.zT + eChord], [x1, seOut.y, seOut.zT + eChord], [x1, seOut.y, seOut.zT], [x0, seIn.y, seIn.zT]];
            for (const [px, py, pz] of pts) {
              skin.mesh.push(local([px, py, pz]));
              skin.uv.push([px * 8, -pz * 8]);
            }
            skin.faces.push([[fi, fi + 1, fi + 2], 82, null, 'metal', false, null, -1]);
            skin.faceColors.push('#525a62');
            skin.faces.push([[fi, fi + 2, fi + 3], 82, null, 'metal', false, null, -1]);
            skin.faceColors.push('#525a62');
            skin.ctrlVerts.push({ i: fi + 2, t: 4, side, w: 0.44 * scale, dz: 0 });
            skin.ctrlVerts.push({ i: fi + 3, t: 4, side, w: 0.44 * scale, dz: 0 });
          }
        }
      }
      // Separate hinged Rudder panel(s) (t: 3) on vertical tail fin trailing edge (never bends the fin!)
      if (!spirit && assetId !== 'ouragan' && maxY - minY > 1.5) {
        const yBot = minY + (maxY - minY) * 0.62;
        const yTop = minY + (maxY - minY) * 0.92;
        let finTeZ = Infinity, sumAbsX = 0, cntF = 0;
        for (const [vx, vy, vz] of vertices) {
          if (vy >= yBot && vy <= yTop && vz < minZ + lenZ * 0.30) {
            if (vz < finTeZ) finTeZ = vz;
            sumAbsX += Math.abs(vx); cntF++;
          }
        }
        if (Number.isFinite(finTeZ) && cntF > 0) {
          const avgX = sumAbsX / cntF;
          const finXs = avgX > 0.45 ? [-avgX, avgX] : [0];
          const rChord = Math.min(0.45, lenZ * 0.036);
          for (const fx of finXs) {
            const fi = skin.mesh.length;
            const pts = [
              [fx, yBot, finTeZ + rChord], [fx, yTop, finTeZ + rChord],
              [fx, yTop, finTeZ], [fx, yBot, finTeZ],
            ];
            for (const [px, py, pz] of pts) {
              skin.mesh.push(local([px, py, pz]));
              skin.uv.push([px * 8, -pz * 8]);
            }
            skin.faces.push([[fi, fi + 1, fi + 2], 84, null, 'metal', false, null, -1]);
            skin.faceColors.push('#525a62');
            skin.faces.push([[fi, fi + 2, fi + 3], 84, null, 'metal', false, null, -1]);
            skin.faceColors.push('#525a62');
            skin.ctrlVerts.push({ i: fi + 2, t: 3, side: 1, w: 0.40 * scale, dz: 0 });
            skin.ctrlVerts.push({ i: fi + 3, t: 3, side: 1, w: 0.40 * scale, dz: 0 });
          }
        }
      }
    }
  }
  if (assetId === 'spitfire') {
    // Seal the small cowling-to-spinner nose gap cleanly onto the fuselage without altering the existing Spitfire mesh
    const baseIdx = skin.mesh.length;
    const segs = 18;
    const rings = [[5.05, 0.56], [5.45, 0.52], [5.78, 0.46]];
    for (const [rz, rr] of rings) {
      for (let i = 0; i < segs; i++) {
        const a = (i * Math.PI * 2) / segs;
        const vx = Math.cos(a) * rr, vy = 0.41 + Math.sin(a) * rr;
        skin.mesh.push(local([vx, vy, rz]));
        skin.uv.push([vx * 8, -rz * 8]);
      }
    }
    for (let r = 0; r < rings.length - 1; r++) {
      for (let i = 0; i < segs; i++) {
        const j = (i + 1) % segs;
        const a0 = baseIdx + r * segs + i, a1 = baseIdx + r * segs + j;
        const b0 = baseIdx + (r + 1) * segs + i, b1 = baseIdx + (r + 1) * segs + j;
        skin.faces.push([[a0, a1, b1], 112, null, 'skin', true, null, -1]);
        skin.faceColors.push('#ffffff');
        skin.faces.push([[a0, b1, b0], 112, null, 'skin', true, null, -1]);
        skin.faceColors.push('#ffffff');
      }
    }
    // Hinged under-wing split flaps (separate panels so they swing down cleanly with [F] without bending the main wing!)
    for (const side of [-1, 1]) {
      const wingTag = side < 0 ? 'leftWing' : 'rightWing';
      const fi = skin.mesh.length;
      const x0 = side * 1.15, x1 = side * 3.60;
      const yH = -0.62, yT = -0.60, zH = 1.08, zT = 0.42;
      const pts = side < 0
        ? [[x1, yH, zH], [x0, yH, zH], [x0, yT, zT], [x1, yT, zT]]
        : [[x0, yH, zH], [x1, yH, zH], [x1, yT, zT], [x0, yT, zT]];
      for (const [px, py, pz] of pts) {
        skin.mesh.push(local([px, py, pz]));
        skin.uv.push([px * 8, -pz * 8]);
      }
      // Double-sided dark interior/underside split-flap panels
      skin.faces.push([[fi, fi + 1, fi + 2], 78, wingTag, 'metal', false, null, -1]);
      skin.faceColors.push('#4a5446');
      skin.faces.push([[fi, fi + 2, fi + 3], 78, wingTag, 'metal', false, null, -1]);
      skin.faceColors.push('#4a5446');
      // Animate ONLY the two trailing-edge vertices (fi+2, fi+3) around the fixed hinge!
      skin.ctrlVerts.push({ i: fi + 2, t: 2, side, w: 0.56 * scale, dz: 0 });
      skin.ctrlVerts.push({ i: fi + 3, t: 2, side, w: 0.56 * scale, dz: 0 });
    }
  }
  if (assetId === 'bf109' || assetId === 'fw190' || assetId === 'p40') {
    // Seal the cowling-to-spinner nose gap cleanly onto the fuselage without altering the existing mesh
    const baseIdx = skin.mesh.length;
    const segs = 18;
    const cy = assetId === 'bf109' ? -0.438 : assetId === 'p40' ? 0.567 : -0.322;
    const rings = assetId === 'bf109'
      ? [[5.35, 0.62], [5.72, 0.58], [6.08, 0.51], [6.42, 0.44]]
      : assetId === 'p40'
      ? [[4.65, 0.64], [5.00, 0.58], [5.32, 0.49], [5.56, 0.36]]
      : [[4.75, 0.72], [5.08, 0.69], [5.40, 0.63], [5.68, 0.54], [5.88, 0.42]];
    for (const [rz, rr] of rings) {
      for (let i = 0; i < segs; i++) {
        const a = (i * Math.PI * 2) / segs;
        const vx = Math.cos(a) * rr, vy = cy + Math.sin(a) * rr;
        skin.mesh.push(local([vx, vy, rz]));
        skin.uv.push([vx * 8, -rz * 8]);
      }
    }
    for (let r = 0; r < rings.length - 1; r++) {
      for (let i = 0; i < segs; i++) {
        const j = (i + 1) % segs;
        const a0 = baseIdx + r * segs + i, a1 = baseIdx + r * segs + j;
        const b0 = baseIdx + (r + 1) * segs + i, b1 = baseIdx + (r + 1) * segs + j;
        skin.faces.push([[a0, a1, b1], 112, null, 'skin', false, null, -1]);
        skin.faceColors.push('#ffffff');
        skin.faces.push([[a0, b1, b0], 112, null, 'skin', false, null, -1]);
        skin.faceColors.push('#ffffff');
      }
    }
  }
  if (assetId === 'p40') {
    // 1. Solid connected lower chin radiator scoop fairing + matte-black intake grille so it never disconnects or goes invisible
    const cBase = skin.mesh.length;
    const cSegs = 16;
    const chinRings = [
      [2.20, -0.76, 0.62, 0.44],
      [3.35, -0.90, 0.64, 0.52],
      [4.35, -0.88, 0.58, 0.50],
      [4.92, -0.74, 0.48, 0.42],
      [5.18, -0.64, 0.36, 0.32],
    ];
    for (const [rz, cy, rx, ry] of chinRings) {
      for (let i = 0; i < cSegs; i++) {
        const a = (i * Math.PI * 2) / cSegs;
        const vx = Math.cos(a) * rx, vy = cy + Math.sin(a) * ry;
        skin.mesh.push(local([vx, vy, rz]));
        skin.uv.push([vx * 8, -rz * 8]);
      }
    }
    for (let r = 0; r < chinRings.length - 1; r++) {
      for (let i = 0; i < cSegs; i++) {
        const j = (i + 1) % cSegs;
        const a0 = cBase + r * cSegs + i, a1 = cBase + r * cSegs + j;
        const b0 = cBase + (r + 1) * cSegs + i, b1 = cBase + (r + 1) * cSegs + j;
        skin.faces.push([[a0, a1, b1], 92, null, 'skin', false, null, -1]);
        skin.faceColors.push('#ffffff');
        skin.faces.push([[a0, b1, b0], 92, null, 'skin', false, null, -1]);
        skin.faceColors.push('#ffffff');
      }
    }
    // Dark radiator intake face inside the front of the chin scoop
    const rCenter = skin.mesh.length;
    const lastR = chinRings[chinRings.length - 1];
    skin.mesh.push(local([0, lastR[1], lastR[0]]));
    skin.uv.push([0, 0]);
    const lastStart = cBase + (chinRings.length - 1) * cSegs;
    for (let i = 0; i < cSegs; i++) {
      const j = (i + 1) % cSegs;
      skin.faces.push([[rCenter, lastStart + i, lastStart + j], 40, null, 'exhaust', false, null, -1]);
      skin.faceColors.push('#11151a');
    }
    // 2. Curved P-40 Warhawk greenhouse cockpit glass aligned exactly to the pitched canopy frame (z = -0.65..1.38)
    const gBase = skin.mesh.length;
    const gSegs = 12;
    const canopyRings = [
      [-0.65, 0.04, 0.22, 0.24],
      [-0.02, 0.20, 0.34, 0.32],
      [ 0.55, 0.28, 0.38, 0.42],
      [ 1.08, 0.34, 0.36, 0.42],
      [ 1.38, 0.26, 0.22, 0.20],
    ];
    for (const [rz, cy, rx, ry] of canopyRings) {
      for (let i = 0; i <= gSegs; i++) {
        const a = (i * Math.PI) / gSegs; // upper arch 0..PI
        const vx = Math.cos(a) * rx, vy = cy + Math.sin(a) * ry;
        skin.mesh.push(local([vx, vy, rz]));
        skin.uv.push([vx * 8, -rz * 8]);
      }
    }
    const stride = gSegs + 1;
    for (let r = 0; r < canopyRings.length - 1; r++) {
      for (let i = 0; i < gSegs; i++) {
        const a0 = gBase + r * stride + i, a1 = a0 + 1;
        const b0 = gBase + (r + 1) * stride + i, b1 = b0 + 1;
        skin.faces.push([[a0, a1, b1], -128, null, 'glass', false, null, -1]);
        skin.faceColors.push('#21303c');
        skin.faces.push([[a0, b1, b0], -128, null, 'glass', false, null, -1]);
        skin.faceColors.push('#21303c');
      }
    }
    // Close the opening in the imported fuselage sides below the canopy sill.
    // The top edge shares the glass vertices and the lower edge sits inside the fuselage.
    const lowerWidths = [.39, .54, .62, .58, .43];
    for (const side of [-1, 1]) {
      let previous = null;
      canopyRings.forEach(([z, sillY, sillWidth], ring) => {
        const lowerWidth = lowerWidths[ring];
        const mid = skin.mesh.length;
        const midX = side * (sillWidth + lowerWidth) * .53;
        skin.mesh.push(local([midX, (sillY - .46) * .5, z]));
        skin.uv.push([midX * 8, -z * 8]);
        skin.mesh.push(local([side * lowerWidth, -.46, z]));
        skin.uv.push([side * lowerWidth * 8, -z * 8]);
        const edge = [gBase + ring * stride + (side < 0 ? gSegs : 0), mid, mid + 1];
        if (previous) {
          for (let i = 0; i < 2; i++) {
            skin.faces.push([[previous[i], edge[i], edge[i + 1]], 111, null, 'skin', false]);
            skin.faceColors.push('#ffffff');
            skin.faces.push([[previous[i], edge[i + 1], previous[i + 1]], 111, null, 'skin', false]);
            skin.faceColors.push('#ffffff');
          }
        }
        previous = edge;
      });
    }
  }
  if (assetId === 'f86' || assetId === 'f86jp') {
    // Recess a solid matte-black backing disk inside the open F-86 Sabre nose intake so it never looks hollow/invisible
    const start = skin.mesh.length;
    skin.mesh.push(local([0, -0.22, 6.95]));
    skin.uv.push([0, 0]);
    for (let i = 0; i <= 24; i++) {
      const a = (i * Math.PI * 2) / 24;
      skin.mesh.push(local([0.64 * Math.cos(a), -0.22 + 0.56 * Math.sin(a), 6.95]));
      skin.uv.push([0, 0]);
      if (i >= 1) {
        skin.faces.push([[start, start + i, start + i + 1], 100, null, 'exhaust', false, null, -1]);
        skin.faceColors.push('#080a0d');
      }
    }
  }
  if (mig15) {
    // Recess a black disk just behind the open tailpipe lip.
    const start = skin.mesh.length;
    for (let i=0; i<40; i++) {
      const angle = i*Math.PI/20;
      skin.mesh.push(local([.383*Math.cos(angle),-1.238+.383*Math.sin(angle),-4.665]));
      skin.uv.push([0,0]);
      if (i>=2) {
        skin.faces.push([[start,start+i,start+i-1],100,null,'exhaust',true]);
        skin.faceColors.push('#000000');
      }
    }
  }
  if (skin.rails) skin.railRadius = .052 * scale * base.flightScale;
  if (skin.rails) skin.railLengths = skin.rails.map((_,i) =>
    (phantom ? 2.28 : mig29 ? 2.55 : eagle ? (i<4 ? 2.93 : 2.4) : 2.25) * scale * base.flightScale);
  return skin;
}

VS.registerFlightMesh = (assetId, data) => {
  flightMeshCache.set(assetId, data);
  loadingFlightMeshes.delete(assetId);
  for (const [id, base] of Object.entries(airframes)) {
    if (guestAircraft[id]) continue;
    if (resolveImportedId(id) === assetId) {
      const skin = buildImportedSkin(id, assetId, data[0], data[1], data[2], data[3]);
      if (skin) importedSkins.set(base, skin);
    }
  }
};

for (const [id, data] of Object.entries(VS.flightMeshes ?? {})) {
  VS.registerFlightMesh(id, data);
}

function displayModel(base) {
  const cached = importedSkins.get(base);
  if (cached) return cached;
  const id = baseToId.get(base);
  const assetId = resolveImportedId(id);
  if (!assetId) return base;
  const data = flightMeshCache.get(assetId);
  if (data) {
    const skin = buildImportedSkin(id, assetId, data[0], data[1], data[2], data[3]);
    if (skin) { importedSkins.set(base, skin); return skin; }
  } else if (typeof document !== 'undefined' && !loadingFlightMeshes.has(assetId)) {
    loadingFlightMeshes.add(assetId);
    const script = document.createElement('script');
    script.src = `assets/models/flight/${assetId}.js?v=53`;
    script.async = true;
    document.head.appendChild(script);
  }
  return base;
}

function drawMesh(model, vertices, surface = ctx, actor = null, paint = null, cameraSpace = false, nation = null, topView = true, effects = []) {
  const faces = [];
  // Imported meshes share thousands of vertices. Project each one just once.
  const projected = model.imported && vertices.map((pt, i) => {
    [pt.u, pt.v] = model.uv[i];
    if (model.vertexAO) pt.ao = model.vertexAO[i];
    return cameraSpace ? (pt.depth >= nearPlane ? project(pt) : null) : pt;
  });
  const palette = liveryPalettes[paint?.preset];
  const customAccent = Boolean(paint?.accent && paint.accent.toLowerCase() !== defaultLivery.accent);
  const hasStickers = Boolean(paint?.stickers?.length || (paint?.sticker && paint.sticker !== 'none'));
  const hasPartColors = Boolean(paint?.partColors && Object.keys(paint.partColors).length);
  const useBaked = Boolean(projected && model.hasBakedColors && !palette && !customAccent && !hasStickers && !hasPartColors);
  const tomcat = model.assetId === 'f14';
  const atlas = projected && (!useBaked || tomcat)
    ? VS.aircraftFinish(model.id, paint, palette, defaultLivery.accent, model.stockPalette, tomcat ? nation : null) : null;
  model.faces.forEach(([indices, tint, wing, detailType, closed, customHex, store], index) => {
    // The digital panels cover these entire surfaces. Avoid drawing competing
    // plain panels over them, especially in the canvas fallback.
    if (model.hasWingStars && (model.faces[index].wingTop || model.faces[index].finSide)) return;
    if (actor && wing && (broken(actor, wing) || (!detailType && broken(actor, 'flaps')))) return;
    if (projected) {
      if (detailType === 'missile' && store >= (actor?.missiles ?? 8)) return;
      const a = projected[indices[0]], b = projected[indices[1]], c = projected[indices[2]];
      if (!a && !b && !c) return;
      let points = a && b && c ? [a, b, c] : clipGround(indices.map(i => vertices[i])).map(project);
      if (points.length < 3) return;
      const [p, q, r] = points;
      if (closed && (q.x - p.x) * (r.y - p.y) <= (q.y - p.y) * (r.x - p.x)) return;
      const useSharkSide = detailType === 'skin' && !useBaked && model.noseCheek?.[index]
        && (model.assetId === 'a10' || paint?.stickers?.includes('shark') || paint?.sticker === 'shark');
      const isTornStub = Boolean(actor && customHex && broken(actor, customHex));
      const paintedSkin = detailType === 'tomcatWingPaint' || (detailType === 'skin' && !useBaked);
      const mat = isTornStub ? 5 : detailType === 'exhaust' ? -3 : detailType === 'glass' ? (model.assetId === 'f4' ? 1.4 : (model.assetId === 'b2' || model.assetId === 'spitfire') ? 1.38 : model.assetId === 'j7' ? 1.35 : model.assetId === 'f15' ? 1.25 : model.assetId === 'f35j' ? 1.20 : 1)
        : detailType === 'metal' ? 5 : paintedSkin ? -1 : 0;
      const faceColor = isTornStub ? '#2e3338' : paintedSkin ? '#ffffff' : model.faceColors[index];
      const faceShade = (detailType === 'missile' || (detailType === 'glass' && model.assetId !== 'f15' && model.assetId !== 'f35j')) ? 1 : .53 + Math.abs(tint)/300;
      const depth = (p.depth + q.depth + r.depth) / 3;
      faces.push({ points, color: faceColor, mat, shade: faceShade, depth, index,
        texturedWing: detailType === 'tomcatWingPaint' });
      // Overlay the 100% transparent Shark Mouth + eyes decal cleanly on top of the intact nose skin!
      if (useSharkSide && a && b && c && indices.every(vi => model.sharkUv?.[vi])) {
        const decPts = indices.map((vi, k) => {
          const pt = points[k];
          const [su, sv] = model.sharkUv[vi];
          return { x: pt.x, y: pt.y, depth: pt.depth, u: su, v: sv, ao: pt.ao };
        });
        const decalBias = model.assetId === 'mig15' ? .025 : .45;
        faces.push({ points: decPts, color: '#ffffff', mat: -2, shade: faceShade, alpha: 1, bias: decalBias, depth, index });
      }
      // Progressive Antarctica frost: aircraft gradually freezes into a snowy-white jet over ~30s while keeping windows clear (just slightly foggy)!
      if (cameraSpace && actor === player && currentMap.arcticFrost && detailType !== 'exhaust') {
        const frost = clamp(actor.frost ?? 0, 0, 1);
        if (frost > 0.01) {
          if (detailType === 'glass') {
            faces.push({ points, color: '#a8c4d8', mat: 0, shade: 0.94, alpha: Math.min(0.20, frost * 0.22), bias: 0.42, depth, index });
          } else {
            const mAvgY = (model.mesh[indices[0]][1] + model.mesh[indices[1]][1] + model.mesh[indices[2]][1]) / 3;
            const skinAlpha = clamp(frost * (mAvgY > 0 ? 0.88 : 0.72), 0, 0.88);
            faces.push({ points, color: '#eef7fc', mat: 0, shade: 1.02, alpha: skinAlpha, bias: 0.42, depth, index });
          }
        }
      }
      return;
    }
    const raw = indices.map(idx => {
      const pt = vertices[idx];
      const m = model.mesh[idx];
      return { ...pt, u: m[0] + m[1] * 0.48, v: m[2] + m[1] * 0.36, ao: model.vertexAO?.[idx] ?? 1 };
    });
    const clipped = cameraSpace ? clipGround(raw) : raw;
    if (clipped.length < 3) return;
    const points = cameraSpace ? clipped.map(project) : clipped;
    if (closed) {
      let area = 0;
      for (let i = 0; i < points.length; i++) {
        const a = points[i], b = points[(i + 1) % points.length];
        area += a.x * b.y - a.y * b.x;
      }
      if (area <= 0) return;
    }
    const isSticker = (detailType === 'sticker' || detailType === 'gunport') && customHex;
    const useTrim = detailType === 'trim' && paint?.accent && paint.accent.toLowerCase() !== defaultLivery.accent;
    const metal = detailType === 'nozzle';
    let partHex = null;
    const pc = paint?.partColors;
    if (pc && !isSticker && !metal && tint !== 3 && tint !== 5 && tint !== 4) {
      let cx = 0, cy = 0, cz = 0;
      for (const idx of indices) { cx += model.mesh[idx][0]; cy += model.mesh[idx][1]; cz += model.mesh[idx][2]; }
      cx /= indices.length; cy /= indices.length; cz /= indices.length;
      const bodyNose = model.profile?.body?.[0] ?? 50, bodyTail = model.profile?.body?.[1] ?? -42;
      if (pc.rudder && cy > 8 && cz < bodyTail + 11 && Math.abs(cx) < 16) partHex = pc.rudder;
      else if (pc.tailFin && cy > 8 && cz < bodyTail + 24 && Math.abs(cx) < 18) partHex = pc.tailFin;
      else if (pc.flaps && wing && cz < (model.profile?.wing?.rootTrailZ ?? -15) + 9) partHex = pc.flaps;
      else if (pc.wings && wing) partHex = pc.wings;
      else if (pc.nose && !wing && cz > bodyNose - 20) partHex = pc.nose;
      else if (pc.body) partHex = pc.body;
    }
    const color = metal ? model.faceColors[index] : partHex ?? model.panelPaint?.[index] ?? (isSticker ? customHex : useTrim ? paint.accent : (liveryPalettes[paint?.preset]?.[tint] ?? model.faceColors[index]));
    const mat = isSticker ? 0 : metal || tint === 4 ? 5 : (tint === 3 || tint === 5) ? (model.id === 'j5' ? 1.35 : 1) : 0;
    faces.push({ points, raw, color, mat, bias: detailType === 'gunport' ? 0.28 : isSticker ? 0.22 : 0, depth: raw.reduce((sum, point) => sum + point.depth, 0) / raw.length, index });
    if (cameraSpace && actor === player && currentMap.arcticFrost && !metal) {
      const frost = clamp(actor.frost ?? 0, 0, 1);
      if (frost > 0.01) {
        const isWin = tint === 3 || tint === 5;
        faces.push({ points, raw, color: isWin ? '#a8c4d8' : '#eef7fc', mat: 0, shade: isWin ? 0.94 : 1.02, alpha: isWin ? Math.min(0.20, frost * 0.22) : frost * 0.84, bias: 0.42, depth: raw.reduce((sum, point) => sum + point.depth, 0) / raw.length, index });
      }
    }
  });
  const markings = [];
  const decal = (points, color, _surface, layer = 0) => markings.push({ points, color, mat: 0, bias: 0.85 + layer * 0.18,
    depth: points.reduce((sum, point) => sum + point.depth, 0) / points.length });
  if (nation && model.wingDecals) {
    for (const { wing, rootLead, tip, rootTrail } of model.wingDecals) {
      if (actor && broken(actor, wing)) continue;
      const rootA = vertices[rootLead], tipV = vertices[tip], rootB = vertices[rootTrail];
      if (!rootA || !tipV || !rootB) continue;
      const place = (u, v) => {
        const t = 0.5 + u * 0.14, chord = 0.5 + v * 0.28;
        const blend = axis => tipV[axis] * t + (rootA[axis] * (1 - chord) + rootB[axis] * chord) * (1 - t);
        const point = { x: blend('x'), y: blend('y'), depth: blend('depth'), u: u * 12, v: v * 12 };
        return cameraSpace ? (point.depth > nearPlane ? project(point) : null) : point;
      };
      const seam = [[-2.3, 0.72], [0.55, 0.72], [1.55, 0.44], [1.55, 0.5], [0.55, 0.78], [-2.3, 0.78]].map(([u, v]) => place(u, v));
      if (seam.every(Boolean)) decal(seam, '#555e61', surface);
      if (paint && (paint.preset !== 'stock' || paint.accent !== defaultLivery.accent)) {
        const band = [[0.92, -1.25], [1.2, -1.25], [1.2, 1.3], [0.92, 1.3]].map(([u, v]) => place(u, v));
        if (band.every(Boolean)) decal(band, paint.accent, surface);
      }
      if (model.profile.usEagle && nation === 'USA') {
        if (wing === 'leftWing') {
          // Keep the low-visibility marking inside the inboard wing triangle.
          const eagleMark = (u, v) => {
            const t = 0.54 + u * 0.071;
            const aft = 0.21 + v * 0.056 - (t - 0.54) * 0.78;
            const blend = axis => rootA[axis] * (1 - t - aft) + tipV[axis] * t + rootB[axis] * aft;
            const p = { x: blend('x'), y: blend('y'), depth: blend('depth') };
            return cameraSpace ? (p.depth > nearPlane ? project(p) : null) : p;
          };
          drawInsignia('EagleGray', eagleMark, surface, decal);
        }
      } else if (!model.hasWingStars) drawInsignia(nation, place, surface, decal);
    }
  }
  if (actor?.bulletHoles) {
    for (const hole of actor.bulletHoles) {
      if (hole.wing && broken(actor, hole.wing)) continue;
      const [a, b, c] = hole.indices.map(i => vertices[i]);
      const place = ([u, v]) => {
        const blend = key => a[key] + u * (b[key] - a[key]) + v * (c[key] - a[key]);
        return project({ x: blend('x'), y: blend('y'), depth: blend('depth') });
      };
      if (Math.min(a.depth, b.depth, c.depth) <= nearPlane) continue;
      decal(hole.rim.map(place), '#adaba0', surface, 5);
      decal(hole.core.map(place), '#100f0e', surface, 6);
    }
  }
  drawFaces(faces.concat(markings, effects), surface, actor, atlas);
}

// Anchor each puncture to a skin triangle so it moves with the animated mesh.
function markBulletHit(model, zone) {
  const pose = aircraftPose(player);
  const candidates = [];
  for (const [index, face] of model.faces.entries()) {
    const [ids, , wing, detail] = face;
    if (detail === 'missile' || detail === 'rack') continue;
    if ((wing ?? null) !== (zone.wing ?? null)) continue;
    if (!model.imported) {
      if (ids.length !== 4 || (wing && !face.wingTop)) continue;
      if (!wing && (zone.part === 'rudder' ? detail !== 'trim' : index >= model.bodyFaceCount)) continue;
    }
    for (const indices of model.imported ? [ids] : [[ids[0], ids[1], ids[2]], [ids[0], ids[2], ids[3]]]) {
      const [a, b, c] = indices.map(i => model.mesh[i]);
      const ab = b.map((x, i) => x - a[i]), ac = c.map((x, i) => x - a[i]);
      const len = Math.hypot(...ab);
      if (len < 1) continue;
      const along = ab.reduce((sum, x, i) => sum + x * ac[i], 0) / len;
      const height = Math.sqrt(Math.max(0, Math.hypot(...ac) ** 2 - along ** 2));
      if (height < 1) continue;
      const center = a.map((x, i) => x + (ab[i] + ac[i]) / 3);
      if (zone.part === 'rudder' && center[1] < 9) continue;
      if (!wing && zone.part !== 'rudder' && center[1] < 5) continue;
      const distance = range(pose(center), zone);
      candidates.push({ indices, wing, len, along, height, distance });
    }
  }
  candidates.sort((a, b) => a.distance - b.distance);
  if (!candidates.length) return;
  const { indices, wing, len, along, height } = candidates[Math.floor(Math.random() * Math.min(6, candidates.length))];
  const u = 0.24 + Math.random() * 0.19, v = 0.24 + Math.random() * 0.15;
  // Limit the radius to the distance from the chosen point to each edge.
  const clearance = Math.min(v * height, u * len * height / Math.hypot(along, height),
    (1 - u - v) * len * height / Math.hypot(len - along, height));
  const rim = [], core = [];
  for (let i = 0; i < 9; i++) {
    const angle = i * Math.PI * 2 / 9;
    const radius = Math.min(0.59, clearance) * (0.72 + Math.random() * 0.28);
    const dv = Math.sin(angle) * radius / height;
    const du = (Math.cos(angle) * radius - along * dv) / len;
    rim.push([u + du, v + dv]);
    core.push([u + du * 0.74, v + dv * 0.74]);
  }
  player.bulletHoles.push({ indices, wing, rim, core });
}

function aircraftPose(actor, size = airframes[actor.jetId ?? selectedJet]?.flightScale ?? playerModelScale) {
  const forward = heading(actor.yaw, actor.pitch);
  const right = { x: Math.cos(actor.yaw), y: 0, z: -Math.sin(actor.yaw) };
  const up = heading(actor.yaw + Math.PI, Math.PI / 2 - actor.pitch);
  const sine = Math.sin(actor.bank), cosine = Math.cos(actor.bank);
  return ([x, y, z]) => offset(offset(offset(actor, forward, z * size), right, (x * cosine + y * sine) * size),
    up, (y * cosine - x * sine) * size);
}

function wingHalfSpan(actor, model) {
  return model.swingPivotX ? Math.abs(damagedVertex(actor, model.mesh[5], 5, model)[0]) : model.mesh[5][0];
}

function aircraftZones(actor, model) {
  const pose = aircraftPose(actor);
  const zones = [];
  const add = (part, point, radius, wing = null) => zones.push({ ...pose(point), radius, part, wing });
  add('hull', [0, 3, 30], 5.2);
  add('hull', [0, 5, 10], 6.0);
  add('hull', [0, 4, -12], 5.5);
  for (const hub of model.propPoints) {
    add('propeller', hub, 5.6);
    add('engine', [hub[0], hub[1], hub[2] - 10], 4.8);
  }
  for (const { point: [x, y, z] } of model.nozzles) add('engine', [x, y, z + 9], 4.8);
  for (const index of model.rudderVertices) add('rudder', model.mesh[index], 3.6);
  for (const [index, wing] of [[4, 'leftWing'], [5, 'rightWing']]) {
    if (broken(actor, wing)) continue;
    const [x, y, z] = model.mesh[index];
    if (model.swingPivotX) {
      const at = (span, chord) => {
        const w = model.profile.wing;
        const lead = w.rootLeadZ + span * (z - w.rootLeadZ);
        const trail = w.rootTrailZ + span * (w.tipTrailZ - w.rootTrailZ);
        const lateral = Math.sign(x) * w.rootX * model.spanScale * (1 - span) + x * span;
        return damagedVertex(actor, [lateral, y, lead + chord * (trail - lead)], index, model);
      };
      add(wing, at(0.82, 0.45), 4.8, wing);
      add(wing, at(0.36, 0.35), 4.4, wing);
      add('flaps', at(0.35, 1), 4.2, wing);
      continue;
    }
    add(wing, [x * 0.85, y, z], 4.8, wing);
    add(wing, [x * 0.55, y, z + 5], 4.4, wing);
    add('flaps', [x * 0.45, y, z - 10], 4.2, wing);
  }
  return zones;
}

function damagedVertex(actor, vertex, index, model = null) {
  let [x, y, z] = vertex;
  if ((index === 4 && broken(actor, 'leftWing')) || (index === 5 && broken(actor, 'rightWing'))) return [x * 0.32, y, z + 7];
  if (y > 15 && z < -21 && broken(actor, 'rudder')) return [x, y * 0.52, z];
  const cYaw = actor === player ? (actor.ctrlYaw ?? 0) : clamp(actor.bank ?? 0, -1, 1) * 0.5;
  const cPitch = actor === player ? (actor.ctrlPitch ?? 0) : clamp(actor.pitch ?? 0, -0.6, 0.6);
  const cRoll = actor === player ? (actor.ctrlRoll ?? 0) : clamp(actor.bank ?? 0, -1, 1);
  // Animated flaps: manual deployment (F) + subtle dynamic maneuvering combat flap deflection on pull-up!
  const dynFlap = clamp((actor.flapDeploy ?? 0) + Math.max(0, cPitch) * 0.28, 0, 1.05);
  if (model?.flapSet?.has(index) && dynFlap > 0.01 && !broken(actor, 'flaps')) {
    const angle = dynFlap * 0.78;
    const chord = 5.2;
    y -= Math.sin(angle) * chord;
    z += (1 - Math.cos(angle)) * chord * 0.85 - dynFlap * 1.1;
  }
  // Animated outboard ailerons: deflect opposite to roll/turn direction
  const rollCmd = clamp(cRoll + cYaw * 0.45, -1, 1);
  if (model?.aileronLeftSet?.has(index) && Math.abs(rollCmd) > 0.02) {
    y += rollCmd * 2.2;
  } else if (model?.aileronRightSet?.has(index) && Math.abs(rollCmd) > 0.02) {
    y -= rollCmd * 2.2;
  }
  // Animated vertical rudder(s): swing into the yaw/turn direction
  if (model?.rudderSet?.has(index) && !broken(actor, 'rudder') && Math.abs(cYaw) > 0.02) {
    x += cYaw * 2.9;
  }
  // Animated horizontal elevators / stabilators: pitch up/down + subtle differential roll
  if (model?.elevLeftSet?.has(index) && (Math.abs(cPitch) > 0.02 || Math.abs(cRoll) > 0.02)) {
    y += cPitch * 2.6 + cRoll * 0.85;
  } else if (model?.elevRightSet?.has(index) && (Math.abs(cPitch) > 0.02 || Math.abs(cRoll) > 0.02)) {
    y += cPitch * 2.6 - cRoll * 0.85;
  }
  // Animated forward canards (J-10, Gripen, Typhoon, Rafale, Viggen, J-15, J-20): pitch & roll around pivot!
  if (model?.canardLeftSet?.has(index) || model?.canardRightSet?.has(index)) {
    const side = model.canardLeftSet.has(index) ? -1 : 1;
    const dz = z - (model.canardPivotZ ?? 16);
    y += dz * (cPitch * 0.34 + side * cRoll * 0.14);
  }
  if (model?.swingPivotX && (model.swingLeftSet?.has(index) || model.swingRightSet?.has(index))) {
    const sweep = actor === player ? (actor.wingSweep ?? 0) : clamp((actor.speed / actor.stats.speed - 0.45) / 0.55, 0, 1);
    if (sweep > 0.005) {
      // Rigid 2D pivot rotation around each wing's glove hinge (zero shearing or distortion!)
      const side = model.swingLeftSet.has(index) ? -1 : 1;
      const px = model.swingPivotX;
      const pz = model.swingPivotZ ?? 2;
      const theta = sweep * 48 * Math.PI / 180;
      const dx = (x - side * px) * side;
      const dz = z - pz;
      const cos = Math.cos(theta), sin = Math.sin(theta);
      const rx = dx * cos + dz * sin;
      const rz = -dx * sin + dz * cos;
      return [side * (px + rx), y, pz + rz];
    }
  }
  return [x, y, z];
}

function sweptGroundContact(before, after, model, scale = model.flightScale) {
  const points = new Map();
  for (const [indices, , wing, detail] of model.faces) {
    if (wing && (broken(after, wing) || (!detail && broken(after, 'flaps')))) continue;
    for (const index of indices) points.set(index, damagedVertex(after, model.mesh[index], index, model));
  }
  const poseAt = fraction => ({
    x: before.x + (after.x - before.x) * fraction,
    y: before.y + (after.y - before.y) * fraction,
    z: before.z + (after.z - before.z) * fraction,
    yaw: before.yaw + wrapAngle(after.yaw - before.yaw) * fraction,
    pitch: before.pitch + wrapAngle(after.pitch - before.pitch) * fraction,
    bank: before.bank + wrapAngle(after.bank - before.bank) * fraction,
  });
  const contactAt = fraction => {
    const pose = poseAt(fraction);
    const transform = aircraftPose(pose, scale);
    for (const vertex of points.values()) {
      const point = transform(vertex);
      if (point.y <= terrainHeight(point.x, point.z)) return { pose, point };
    }
    return null;
  };
  for (let step = 0; step <= 4; step++) {
    let high = step / 4;
    let contact = contactAt(high);
    if (!contact) continue;
    let low = Math.max(0, high - 0.25);
    for (let i = 0; i < 5; i++) {
      const middle = (low + high) / 2;
      const earlier = contactAt(middle);
      if (earlier) { high = middle; contact = earlier; } else low = middle;
    }
    return contact;
  }
  return null;
}

const insignia = {
  USA: ['#244571', '#f0f0e4'], 'Soviet Union': ['#f2d6b9', '#b92d37'], China: ['#b83038', '#ffcc64'],
  Iran: ['#387c50', '#f1e8da'], Ukraine: ['#3568a4', '#f4ca50'], 'Saudi Arabia': ['#2b6c4c', '#eeeeda'],
  France: ['#2c518a', '#d64545'], Sweden: ['#2b5f9e', '#f5cc45'], UK: ['#29497a', '#d44242'], 'Great Britain': ['#29497a', '#d44242'],
  Syria: ['#2b2f30', '#488c58'], Australia: ['#244575', '#e8ece6'], Japan: ['#f0f1ea', '#c92a35'], Germany: ['#f0f1ea', '#1d2024'],
};

const roundels = {
  France: ['#d63333', '#f4f6f8', '#1f4fa3'],          // Red outer · White middle · Blue center
  'Great Britain': ['#1c3f7a', '#f4f6f8', '#c92a2a'], // Dark Blue outer · White middle · Red center
  UK: ['#1c3f7a', '#f4f6f8', '#c92a2a'],
  Japan: ['#f0f1ea', '#f0f1ea', '#c92a2a'],           // White disc · Red Hinomaru center
};

function drawInsignia(nation, place, surface = ctx, paint = polygon) {
  const ring = (radius) => Array.from({ length: 16 }, (_, i) => place(Math.cos(i * Math.PI / 8) * radius, Math.sin(i * Math.PI / 8) * radius));
  const poly = (coords, color, layer) => {
    const pts = coords.map(([u, v]) => place(u, v));
    if (pts.every(Boolean)) paint(pts, color, surface, layer);
  };
  const drawStar = (outerR, innerR, color, layer) => {
    const center = place(0, 0);
    const pts = Array.from({ length: 10 }, (_, i) => {
      const a = i * Math.PI / 5 - Math.PI / 2;
      const r = i % 2 === 0 ? outerR : innerR;
      return place(Math.cos(a) * r, Math.sin(a) * r);
    });
    if (!center || pts.some(p => !p)) return;
    for (let i = 0; i < pts.length; i++) paint([center, pts[i], pts[(i + 1) % pts.length]], color, surface, layer);
  };

  if (nation === 'EagleGray') {
    const dark = '#465460', light = '#adb8bf';
    const circle = ring(1);
    if (circle.some(p => !p)) return;
    poly([[-1.84, -0.42], [1.84, -0.42], [1.84, 0.42], [-1.84, 0.42]], dark, 0);
    for (const side of [-1, 1]) {
      for (const y of [-0.29, 0.09]) {
        poly([[side * 0.94, y], [side * 1.72, y], [side * 1.72, y + 0.2], [side * 0.94, y + 0.2]], light, 1);
      }
    }
    paint(circle, dark, surface, 2);
    drawStar(0.9, 0.35, light, 3);
    return;
  }

  if (nation === 'Germany') {
    // Authentic flared Iron Cross (Eisernes Kreuz): thin black rim -> white border -> bold flared black cross
    const drawCross = (wBase, wMid, wTip, len, color, layer) => {
      poly([[-wBase, -wBase], [wBase, -wBase], [wBase, wBase], [-wBase, wBase]], color, layer);
      const mid = len * 0.54;
      for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
        const px = -dy, py = dx;
        const pt = (along, side) => [dx * along + px * side, dy * along + py * side];
        poly([pt(0, -wBase), pt(0, wBase), pt(mid, wMid), pt(mid, -wMid)], color, layer);
        poly([pt(mid, -wMid), pt(mid, wMid), pt(len, wTip), pt(len, -wTip)], color, layer);
      }
    };
    drawCross(0.32, 0.42, 0.64, 1.04, '#141619', 0);
    drawCross(0.27, 0.35, 0.55, 0.99, '#f4f6f5', 1);
    drawCross(0.20, 0.26, 0.41, 0.97, '#141619', 2);
    return;
  }

  if (nation === 'Soviet Union') {
    // Authentic Soviet Red Star: thin red outer border -> white border -> solid bright red star
    drawStar(1.06, 0.42, '#d41919', 0);
    drawStar(0.92, 0.36, '#f6f7f8', 1);
    drawStar(0.74, 0.29, '#d41919', 2);
    return;
  }

  if (nation === 'China') {
    // Authentic PLAAF insignia: yellow-bordered red winged bars + yellow-bordered red star + gold 八一
    for (const s of [-1, 1]) {
      poly([[s * 0.42, -0.34], [s * 1.56, -0.34], [s * 1.56, 0.34], [s * 0.42, 0.34]], '#f7d417', 0);
      poly([[s * 0.46, -0.25], [s * 1.48, -0.25], [s * 1.48, 0.25], [s * 0.46, 0.25]], '#d92018', 1);
    }
    drawStar(1.08, 0.44, '#f7d417', 2);
    drawStar(0.84, 0.34, '#d92018', 3);
    // Gold "八一" strokes inside the star
    poly([[-0.18, 0.08], [-0.04, -0.16], [0.02, -0.12], [-0.10, 0.08]], '#f7d417', 4);
    poly([[0.02, -0.16], [0.18, 0.08], [0.10, 0.08], [-0.02, -0.10]], '#f7d417', 4);
    poly([[-0.18, 0.16], [0.18, 0.16], [0.18, 0.24], [-0.18, 0.24]], '#f7d417', 4);
    return;
  }

  const rings = roundels[nation];
  if (rings) {
    const outer = ring(1), mid = ring(0.66), inner = ring(0.34);
    if ([...outer, ...mid, ...inner].some(p => !p)) return;
    paint(outer, rings[0], surface, 0);
    paint(mid, rings[1], surface, 1);
    paint(inner, rings[2], surface, 2);
    return;
  }
  const [field, star] = insignia[nation] || insignia.USA;
  const circle = ring(1);
  if (circle.some(p => !p)) return;
  paint(circle, field, surface, 0);
  drawStar(0.86, 0.35, star, 1);
}

// Submit the burner with the airframe so the tail and fuselage occlude it.
function engineExhaust(modelPoint, skin, actor) {
  const effects = [];
  if (!actor.hp || broken(actor,'engine')) return effects;
  const burning = actor.wep && actor.stats.hasAfterburner;
  const power = actor === player ? actor.throttle : clamp(actor.speed/actor.stats.speed,0,1);
  const emit = (vertices, color, alpha, mat) => {
    const points = clipGround(vertices).map(project);
    if (points.length < 3) return;
    effects.push({points, color, alpha, mat, depth: points.reduce((d,p)=>d+p.depth,0)/points.length});
  };
  for (const {point:[x,y,z], radius, cant=0} of skin.nozzles) {
    const at = (dx,dy,d,u,v) => {
      const p = modelPoint([x+radius*(dx+cant*d), y+radius*dy, z+radius*(cant*dx-d)]);
      p.u=u; p.v=v;
      return p;
    };
    const isRect2D = skin.assetId === 'f22';
    const rimScale = 0.78;
    const rim = isRect2D
      ? [[-1.08, -0.38], [1.08, -0.38], [1.14, 0], [1.08, 0.38], [-1.08, 0.38], [-1.14, 0]].map(([u, v]) => at(u, v, .016, u, v))
      : Array.from({length:24},(_,i)=>{
        const a=i*Math.PI/12, u=Math.cos(a), v=Math.sin(a);
        return at(u * rimScale, v * rimScale, .015, u, v);
      });
    const nonAbHot = !actor.stats.hasAfterburner && skin.assetId !== 'b2' && (actor.wep || power >= 0.96);
    if (nonAbHot) {
      const pulse = 0.86 + 0.14 * Math.sin(elapsed * 26 + x);
      const innerCore = Array.from({length: 20}, (_, i) => {
        const a = i * Math.PI / 10, u = Math.cos(a), v = Math.sin(a);
        return at(u * 0.56, v * 0.56, .018, u, v);
      });
      emit(rim, '#d93214', 0.82 * pulse, 11);
      emit(innerCore, '#ff7e24', 0.92 * pulse, 11);
    } else if (isRect2D) {
      // Iconic F-22A glowing orange-gold recessed 2D thrust-vectoring F119 exhaust core (3 layered flame lobes!)
      const pulse = 0.88 + 0.12 * Math.sin(elapsed * 34 + x);
      const glowA = burning ? 0.98 : (0.36 + 0.60 * power * power) * pulse;
      emit(rim, burning ? '#d94c14' : '#a83c10', glowA * 0.88, 11);
      const midRect = [[-0.94, -0.28], [0.94, -0.28], [0.98, 0], [0.94, 0.28], [-0.94, 0.28], [-0.98, 0]].map(([u, v]) => at(u, v, .020, u, v));
      emit(midRect, burning ? '#ff9426' : '#e66c1a', glowA * 0.94, 11);
      // Twin hot flame-holder bright amber-yellow cores inside each rectangular nozzle (matches rear photo!)
      for (const lx of [-0.42, 0.42]) {
        const lobe = [[lx - 0.34, -0.17], [lx + 0.34, -0.17], [lx + 0.34, 0.17], [lx - 0.34, 0.17]].map(([u, v]) => at(u, v, .026, u, v));
        emit(lobe, burning ? '#ffec98' : '#ffbf48', glowA * 0.96, 11);
      }
    } else if (skin.assetId !== 'mig15' && skin.assetId !== 'b2' && skin.assetId !== 'f9f5' && skin.assetId !== 'j29' && skin.assetId !== 'me163' && (skin.assetId !== 'mig31' || burning)) {
      emit(rim, burning ? '#ffbe4d' : '#c86424', burning ? .98 : .18 + .52 * power * power, 11);
    }
    if (!burning) {
      // Ultra-transparent straight shimmering jetwash air at high/100% throttle (no twirl, no creamy color)
      if (power > 0.55) {
        const heatFactor = clamp((power - 0.55) / 0.45, 0, 1);
        const hLen = (4.2 + 3.8 * heatFactor) * (1 + 0.05 * Math.sin(elapsed * 48 + x));
        for (let i = 0; i < 3; i++) {
          const a = i * Math.PI / 3, dx = Math.cos(a), dy = Math.sin(a);
          let last;
          for (const [t, w] of [[0, 0.64], [0.32, 0.72], [0.72, 0.54], [1, 0.16]]) {
            const edge = [-1, 1].map(s => at(s * w * dx, s * w * dy, t * hLen + 0.02, 0.5 + s * 0.45, 0.5));
            if (last) {
              const pulse = 0.80 + 0.20 * Math.sin(elapsed * 55 - t * 12 + i);
              emit([last[0], last[1], edge[1], edge[0]], '#e8f5ff', (0.042 * heatFactor * pulse) * (1 - t * 0.90), 9);
            }
            last = edge;
          }
        }
      }
      continue;
    }
    const length = (skin.assetId === 'f4' ? 22 : 26) * (1 + .042 * Math.sin(elapsed * 31 + x));
    const plume = [
      [0, .88], [.10, 1.46, '#fff0c9'], [.25, 1.72, '#c894ff'],
      [.48, 1.75, '#728fff'], [.70, 1.48, '#7e8dff'], [.88, .99, '#7778d9'],
      [1, .16, '#7679c2'],
    ];
    // Crossed axial sheets taper independently of the fixed nozzle diameter.
    for (let i=0;i<4;i++) {
      const a=i*Math.PI/4, dx=Math.cos(a), dy=Math.sin(a);
      let last;
      for (const [t,w,color] of plume) {
        const edge = [-1,1].map(s=>at(s*w*dx,s*w*dy,t*length+.015,s,t));
        if (last) emit([last[0],last[1],edge[1],edge[0]],color,.68 * (1 - t * .97),12);
        last=edge;
      }
    }
  }
  return effects;
}

function heatExhaust(modelPoint, model, actor) {
  if (!actor.hp || broken(actor, 'engine')) return;
  const throttle = actor === player ? actor.throttle : clamp(actor.speed / actor.stats.speed, 0.2, 1);
  const heat = 0.35 + throttle * 0.65;
  const shimmer = 1 + Math.sin(elapsed * 34 + actor.x * 0.1) * 0.08;
  const segments = 6;
  for (const { point: [x, y, z], radius } of model.nozzles) {
    // Glowing hot inner turbine disc inside nozzle
    const core = Array.from({ length: segments }, (_, i) => {
      const a = i * Math.PI * 2 / segments;
      return modelPoint([x + Math.cos(a) * radius * 0.76, y + Math.sin(a) * radius * 0.76, z - 0.5]);
    });
    const clippedCore = clipGround(core);
    if (clippedCore.length >= 3) {
      polygon(clippedCore.map(project), `rgba(255,${Math.round(145 + heat * 55)},72,${(0.38 + heat * 0.36).toFixed(2)})`);
    }
    // Translucent fast-streaming jetwash air shimmer trailing behind engine (cool clear air, never cream)
    const rings = [
      [0, 0.72], [9, 0.80], [21, 0.64], [34, 0.30],
    ].map(([dist, w]) => Array.from({ length: segments }, (_, i) => {
      const a = i * Math.PI * 2 / segments;
      const wobble = 1 + Math.sin(elapsed * 54 - dist * 0.45 + i * 1.3) * 0.08;
      return modelPoint([x + Math.cos(a) * radius * w * wobble, y + Math.sin(a) * radius * w * wobble, z - dist * (0.80 + heat * 0.50) * shimmer]);
    }));
    const hazeColors = [
      `rgba(232,246,255,${(0.055 * heat).toFixed(3)})`,
      `rgba(220,240,255,${(0.032 * heat).toFixed(3)})`,
      `rgba(210,234,252,${(0.015 * heat).toFixed(3)})`,
    ];
    for (let r = 0; r < rings.length - 1; r++) {
      for (let i = 0; i < segments; i++) {
        const next = (i + 1) % segments;
        const pts = [rings[r][i], rings[r][next], rings[r + 1][next], rings[r + 1][i]];
        const clipped = clipGround(pts);
        if (clipped.length >= 3) polygon(clipped.map(project), hazeColors[r]);
      }
    }
  }
}

const gearFitCache = new WeakMap();
function getGearFit(skin, model) {
  const cached = gearFitCache.get(skin);
  if (cached) return cached;
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const [x, , z] of skin.mesh) {
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
  }
  const halfSpan = Math.max(Math.abs(minX), Math.abs(maxX)) || 30;
  const noseLen = Math.max(12, maxZ);
  const tailLen = Math.max(12, -minZ);
  const g = model.gear;
  const rootFrac = g.rootFrac ?? 0.76;
  const nx = g.nose?.[0] ?? 0;
  let nz = g.nose?.[2] ?? 24;
  let mx = g.mainX ?? 13;
  let mz = g.mainZ ?? -8;
  if (g.taildragger) {
    nz = clamp(nz, -tailLen * 0.88, -tailLen * 0.55);
    mz = clamp(mz, noseLen * 0.08, noseLen * 0.34);
  } else {
    nz = clamp(nz, noseLen * 0.34, noseLen * 0.72);
    mz = clamp(mz, -tailLen * 0.28, noseLen * 0.10);
  }
  mx = clamp(mx, halfSpan * 0.14, halfSpan * 0.36);
  const sampleBelly = (tx, tz, fallback) => {
    const rad = skin.imported ? Math.max(4.5, halfSpan * 0.16) : Math.max(14, halfSpan * 0.28);
    const ys = [];
    for (const [x, y, z] of skin.mesh) {
      if (Math.hypot(x - tx, z - tz) <= rad) ys.push(y);
    }
    if (ys.length < 3) return { attach: fallback + 0.8, door: fallback };
    ys.sort((a, b) => a - b);
    const rawLow = ys[Math.floor(ys.length * (skin.imported ? 0.12 : 0.06))];
    const low = skin.imported ? rawLow : Math.min(2.0, rawLow);
    const high = ys[Math.floor(ys.length * 0.88)];
    const attach = Math.min(high - 0.5, low + Math.max(0.65, (high - low) * 0.20));
    return { attach, door: low + 0.12 };
  };
  const noseSample = sampleBelly(nx, nz, 1.0);
  const mainSample = sampleBelly(mx * rootFrac, mz, 1.2);
  const id = skin.id ?? model.id;
  const isHeavyBogie = id === 'tu95' || id === 'b2';
  const isDualNose = isHeavyBogie || id === 'f14' || id === 'fa18' || id === 'su27' || id === 'j15' || id === 'j16'
    || id === 'mig31' || id === 'su57' || id === 'f4' || id === 'f4ej' || id === 'f4f' || id === 'tornado' || id === 'canberra';
  const isHarrierGear = id === 'harrier' || id === 'baeharrier';
  const fit = {
    nx, nz, mx, mz, rootFrac, halfSpan,
    noseAttachY: noseSample.attach,
    noseDoorY: noseSample.door,
    mainAttachY: mainSample.attach,
    mainDoorY: mainSample.door,
    outriggerX: halfSpan * 0.82,
    outriggerZ: mz - 6,
    outriggerY: isHarrierGear ? sampleBelly(halfSpan * 0.82, mz - 6, 2.2).attach : 2.0,
    isHeavyBogie, isDualNose, isHarrierGear,
  };
  gearFitCache.set(skin, fit);
  return fit;
}

function drawGear(actor, modelPoint, model, surface = ctx, projectFn = project, cameraSpace = true, measureOnly = false) {
  if (model.gear?.noGear && (cameraSpace || !model.gear?.dollyWheels)) return measureOnly ? -Infinity : undefined;
  const deploy = actor.gearDeploy ?? 0;
  if (deploy < 0.03) return measureOnly ? -Infinity : undefined;
  const skin = displayModel(model);
  const fit = getGearFit(skin, model);
  // Realistic mechanical sequencing: bay doors open first, then full-size struts & wheels pivot rigidly out (never shrinking!)
  const doorOpen = clamp(deploy * 2.2, 0, 1);
  const doorSmooth = doorOpen * doorOpen * (3 - 2 * doorOpen);
  const swingRaw = clamp((deploy - 0.1) / 0.9, 0, 1);
  const swing = swingRaw * swingRaw * (3 - 2 * swingRaw);
  const compress = (actor.gearCompression ?? 0) * 2.4 * swing;
  const faces = [];
  const pushFace = (pts, color, bias = 0, mat = 5) => {
    if (cameraSpace) {
      const local = pts.map(modelPoint);
      const clipped = clipGround(local);
      if (clipped.length < 3) return;
      faces.push({ points: clipped.map(projectFn), color, bias, mat, depth: local.reduce((s, p) => s + p.depth, 0) / local.length });
    } else {
      const projected = pts.map(projectFn);
      faces.push({ points: projected, color, bias, mat, depth: projected.reduce((s, p) => s + p.depth, 0) / projected.length });
    }
  };
  // Rigid-body rotation helpers so struts & tires keep exact real size while folding into wheel wells
  const rotX = (pt, pivot, ang) => {
    const dy = pt[1] - pivot[1], dz = pt[2] - pivot[2];
    const c = Math.cos(ang), s = Math.sin(ang);
    return [pt[0], pivot[1] + dy * c - dz * s, pivot[2] + dy * s + dz * c];
  };
  const rotZ = (pt, pivot, ang) => {
    const dx = pt[0] - pivot[0], dy = pt[1] - pivot[1];
    const c = Math.cos(ang), s = Math.sin(ang);
    return [pivot[0] + dx * c - dy * s, pivot[1] + dx * s + dy * c, pt[2]];
  };
  // Sleek 6-sided cylindrical hydraulic oleo strut (far cleaner than flat cross-plates)
  const strut = (p1, p2, r, color, xform) => {
    const a = xform(p1), b = xform(p2);
    const vx = b[0] - a[0], vy = b[1] - a[1], vz = b[2] - a[2];
    const len = Math.hypot(vx, vy, vz);
    if (len < 0.05) return;
    const ux = vx / len, uy = vy / len, uz = vz / len;
    const ref = Math.abs(uy) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    let tx = uy * ref[2] - uz * ref[1], ty = uz * ref[0] - ux * ref[2], tz = ux * ref[1] - uy * ref[0];
    const tl = Math.hypot(tx, ty, tz) || 1;
    tx /= tl; ty /= tl; tz /= tl;
    const bx = uy * tz - uz * ty, by = uz * tx - ux * tz, bz = ux * ty - uy * tx;
    const sides = 6;
    const ringA = [], ringB = [];
    for (let i = 0; i < sides; i++) {
      const ang = i * Math.PI * 2 / sides;
      const ca = Math.cos(ang) * r, sa = Math.sin(ang) * r;
      const ox = tx * ca + bx * sa, oy = ty * ca + by * sa, oz = tz * ca + bz * sa;
      ringA.push([a[0] + ox, a[1] + oy, a[2] + oz]);
      ringB.push([b[0] + ox, b[1] + oy, b[2] + oz]);
    }
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      pushFace([ringA[i], ringA[j], ringB[j], ringB[i]], color, 0, 5);
    }
  };
  // Slim, accurate 16-sided aircraft rubber tire with machined alloy hub & brake assembly (never shrinks!)
  const wheel = (cx, cy, cz, radius, widthW, xform) => {
    const sides = 16;
    const left = [], right = [];
    for (let i = 0; i < sides; i++) {
      const a = i * Math.PI * 2 / sides;
      left.push(xform([cx - widthW, cy + Math.sin(a) * radius, cz + Math.cos(a) * radius]));
      right.push(xform([cx + widthW, cy + Math.sin(a) * radius, cz + Math.cos(a) * radius]));
    }
    pushFace(left, '#1e2124', 0, 3); pushFace(right, '#1e2124', 0, 3);
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      pushFace([left[i], left[j], right[j], right[i]], i % 2 ? '#151719' : '#1b1e21', 0, 3);
    }
    const rimSides = 12;
    for (const sideDir of [-1, 1]) {
      const hub = Array.from({ length: rimSides }, (_, i) => {
        const a = i * Math.PI * 2 / rimSides;
        return xform([cx + sideDir * (widthW + 0.08), cy + Math.sin(a) * radius * 0.52, cz + Math.cos(a) * radius * 0.52]);
      });
      pushFace(hub, '#c4cbd0', 0.05, 5);
      const cap = Array.from({ length: 8 }, (_, i) => {
        const a = i * Math.PI / 4;
        return xform([cx + sideDir * (widthW + 0.14), cy + Math.sin(a) * radius * 0.24, cz + Math.cos(a) * radius * 0.24]);
      });
      pushFace(cap, '#4c5459', 0.08, 5);
    }
  };
  // Me 163B Komet jettisonable takeoff dolly (big black wheels in Main Menu only; zero gear in flight!)
  if (model.gear?.dollyWheels && !cameraSpace) {
    const idXf = p => p;
    const mx = model.gear.mainX ?? 9.2, mz = model.gear.mainZ ?? 7;
    const wr = model.gear.wheelR ?? 4.4;
    const axleY = -(model.gear.drop ?? 5.0) - wr * 0.45;
    strut([-mx, axleY, mz], [mx, axleY, mz], 0.55, '#3b4146', idXf);
    for (const side of [-1, 1]) {
      strut([side * mx * 0.55, axleY, mz], [side * 1.4, -3.2, mz + 1.5], 0.38, '#4a5157', idXf);
      strut([side * mx * 0.55, axleY, mz], [side * 1.4, -3.2, mz - 1.5], 0.38, '#4a5157', idXf);
      wheel(side * mx, axleY, mz, wr, 1.55, idXf);
    }
    const [, , tz] = model.gear.nose;
    strut([0, -2.5, tz], [0, -4.8, tz - 0.6], 0.28, '#4a5157', idXf);
    wheel(0, -5.6, tz - 0.7, model.gear.noseWheelR ?? 1.5, 0.5, idXf);
    drawFaces(faces, surface);
    return;
  }
  const baseDrop = Math.max(3.4, (model.gear.drop ?? 11.4) - compress);
  const baseNoseDrop = Math.max(3.4, (model.gear.noseDrop ?? baseDrop) - compress);
  const { nx, nz, mx, mz, rootFrac, noseAttachY, noseDoorY, mainAttachY, mainDoorY, isHeavyBogie, isDualNose, isHarrierGear } = fit;
  // Measure wheel ground contact relative to the actual belly height so planes with higher belly Y never get giraffe-long struts!
  const mainEndY = Math.min(mainDoorY - baseDrop * 0.86, mainAttachY - 3.2);
  const noseEndY = Math.min(noseDoorY - baseNoseDrop * 0.86, noseAttachY - 3.2);
  const midDrop = mainAttachY + (mainEndY - mainAttachY) * 0.58;
  const midNoseDrop = noseAttachY + (noseEndY - noseAttachY) * 0.58;
  const wheelR = (model.gear.wheelR ?? 3.05) * 0.88;
  const noseWheelR = (model.gear.noseWheelR ?? 2.35) * 0.86;
  const stScale = clamp(wheelR / 2.75, 0.52, 1.45);
  const skinColor = model.base?.[2] ?? '#5a6368';

  if (model.gear.taildragger) {
    // WWII taildragger: short steerable tailwheel measured cleanly from the real tail belly
    if (swing > 0.04) {
      const tailPivot = [nx, noseAttachY, nz];
      const tailAng = -(1 - swing) * (Math.PI * 0.48);
      const tailXf = p => rotX(p, tailPivot, tailAng);
      const tailEndY = noseDoorY - Math.max(1.6, Math.min(3.4, baseDrop * 0.42) - compress * 0.35);
      strut([nx, noseAttachY, nz], [nx, tailEndY, nz - 0.9], 0.26 * stScale, '#a6aeb3', tailXf);
      wheel(nx, tailEndY - noseWheelR * 0.62, nz - 1.0, noseWheelR, 0.36 * stScale, tailXf);
    }
  } else {
    // Tricycle nose landing gear anchored directly into the real forward fuselage belly
    const nosePivot = [nx, noseAttachY, nz];
    const noseAng = -(1 - swing) * (Math.PI * 0.52);
    const noseXf = p => rotX(p, nosePivot, noseAng);
    if (swing > 0.04) {
      strut([nx, noseAttachY, nz], [nx, midNoseDrop, nz + 0.5], 0.44 * stScale, '#cfd5d9', noseXf);
      strut([nx, midNoseDrop, nz + 0.5], [nx, noseEndY, nz + 0.8], 0.29 * stScale, '#e8eef2', noseXf);
      strut([nx, noseAttachY - 0.1, nz - 4.2], [nx, midNoseDrop - 0.8, nz + 0.45], 0.21 * stScale, '#7d868c', noseXf);
      const nScisY = midNoseDrop + (noseEndY - midNoseDrop) * 0.52;
      strut([nx, midNoseDrop, nz + 0.1], [nx, nScisY, nz - 0.7], 0.15 * stScale, '#5c6469', noseXf);
      strut([nx, nScisY, nz - 0.7], [nx, noseEndY + 0.4, nz + 0.5], 0.15 * stScale, '#5c6469', noseXf);
      const axleY = noseEndY - noseWheelR * 0.55;
      const nwW = 0.48 * stScale;
      if (isDualNose) {
        const sep = 0.78 * stScale;
        strut([nx - sep - 0.35, axleY, nz + 0.85], [nx + sep + 0.35, axleY, nz + 0.85], 0.20 * stScale, '#8a9399', noseXf);
        wheel(nx - sep, axleY, nz + 0.85, noseWheelR, nwW, noseXf);
        wheel(nx + sep, axleY, nz + 0.85, noseWheelR, nwW, noseXf);
      } else {
        strut([nx - 0.75 * stScale, axleY, nz + 0.85], [nx + 0.75 * stScale, axleY, nz + 0.85], 0.19 * stScale, '#8a9399', noseXf);
        wheel(nx, axleY, nz + 0.85, noseWheelR, nwW, noseXf);
      }
    }
    const noseDoorAng = doorSmooth * (Math.PI * 0.48);
    const ndPivot = [nx + 1.35 * stScale, noseDoorY, nz];
    const ndPts = [
      [nx + 1.35 * stScale, noseDoorY, nz + 2.6 * stScale],
      [nx + 1.35 * stScale, noseDoorY, nz - 4.2 * stScale],
      [nx - 1.25 * stScale, noseDoorY, nz - 4.2 * stScale],
      [nx - 1.25 * stScale, noseDoorY, nz + 2.6 * stScale],
    ].map(p => rotZ(p, ndPivot, noseDoorAng));
    pushFace(ndPts, skinColor, 0, 0);
  }

  // Harrier iconic bicycle center main gear + wingtip outrigger struts
  if (isHarrierGear) {
    const cPivot = [0, mainAttachY, mz];
    const cXf = p => rotX(p, cPivot, (1 - swing) * (Math.PI * 0.52));
    if (swing > 0.04) {
      strut([0, mainAttachY, mz], [0, midDrop, mz], 0.56 * stScale, '#cfd5d9', cXf);
      strut([0, midDrop, mz], [0, mainEndY, mz], 0.40 * stScale, '#e8eef2', cXf);
      const axleY = mainEndY - wheelR * 0.52;
      strut([-1.35, axleY, mz], [1.35, axleY, mz], 0.24 * stScale, '#8a9399', cXf);
      wheel(-0.95, axleY, mz, wheelR, 0.65 * stScale, cXf);
      wheel(0.95, axleY, mz, wheelR, 0.65 * stScale, cXf);
      for (const side of [-1, 1]) {
        const ox = side * fit.outriggerX, oz = fit.outriggerZ, oy = fit.outriggerY;
        const oXf = p => rotX(p, [ox, oy, oz], (1 - swing) * (Math.PI * 0.52));
        strut([ox, oy, oz], [ox, mainEndY - 0.3, oz], 0.30 * stScale, '#bfc6cc', oXf);
        wheel(ox, mainEndY - noseWheelR * 0.48, oz, noseWheelR * 0.78, 0.38 * stScale, oXf);
      }
    }
    drawFaces(faces, surface);
    return;
  }

  // Main landing gear (left & right): anchored directly into real wing/fuselage underside
  for (const side of [-1, 1]) {
    const gx = side * mx;
    const pivot = [gx * rootFrac, mainAttachY, mz];
    const foldAng = side * (1 - swing) * (Math.PI * 0.53);
    const mainXf = p => rotZ(p, pivot, foldAng);
    if (swing > 0.04) {
      strut([gx * rootFrac, mainAttachY, mz], [gx * 0.94, midDrop, mz], 0.52 * stScale, '#cfd5d9', mainXf);
      strut([gx * 0.94, midDrop, mz], [gx, mainEndY, mz], 0.35 * stScale, '#e8eef2', mainXf);
      strut([gx * rootFrac * 0.63, mainAttachY, mz + 3.8], [gx * 0.92, midDrop - 0.7, mz], 0.24 * stScale, '#7d868c', mainXf);
      const mScisY = midDrop + (mainEndY - midDrop) * 0.52;
      strut([gx * 0.95, midDrop, mz - 0.35], [gx, mScisY, mz - 1.25], 0.16 * stScale, '#5c6469', mainXf);
      strut([gx, mScisY, mz - 1.25], [gx, mainEndY + 0.4, mz - 0.2], 0.16 * stScale, '#5c6469', mainXf);
      const axleY = mainEndY - wheelR * 0.52;
      if (isHeavyBogie) {
        // 4-wheel heavy bomber bogie truck (Tu-95 Bear / B-2 Spirit)
        const bogieZ = wheelR * 1.15;
        strut([gx, axleY, mz - bogieZ], [gx, axleY, mz + bogieZ], 0.28 * stScale, '#7d868c', mainXf);
        for (const bz of [-bogieZ, bogieZ]) {
          strut([gx - 1.15 * stScale, axleY, mz + bz], [gx + 1.15 * stScale, axleY, mz + bz], 0.22 * stScale, '#8a9399', mainXf);
          wheel(gx - 0.92 * stScale, axleY, mz + bz, wheelR * 0.92, 0.58 * stScale, mainXf);
          wheel(gx + 0.92 * stScale, axleY, mz + bz, wheelR * 0.92, 0.58 * stScale, mainXf);
        }
      } else {
        strut([gx, axleY, mz], [gx + side * 0.85 * stScale, axleY, mz], 0.23 * stScale, '#8a9399', mainXf);
        wheel(gx + side * 0.65 * stScale, axleY, mz, wheelR, 0.68 * stScale, mainXf);
      }
    }
    const doorX = gx * (rootFrac - 0.02), doorY = mainDoorY;
    const doorPivot = [doorX, doorY, mz];
    const doorAng = -side * doorSmooth * (Math.PI * 0.48);
    const dPts = [
      [doorX, doorY, mz + 4.2],
      [doorX, doorY, mz - 4.2],
      [doorX - side * 3.2, doorY, mz - 4.2],
      [doorX - side * 3.2, doorY, mz + 4.2],
    ].map(p => rotZ(p, doorPivot, doorAng));
    pushFace(dPts, skinColor, 0, 0);
  }
  if (measureOnly) {
    let maxY = -Infinity;
    for (const f of faces) {
      for (const pt of f.points) {
        if (pt && Number.isFinite(pt.y) && pt.y > maxY) maxY = pt.y;
      }
    }
    return maxY;
  }
  drawFaces(faces, surface);
}

function drawPropeller(actor, modelPoint, model) {
  const hubs = model.propPoints?.length ? model.propPoints : (model.propPoint ? [model.propPoint] : []);
  if (!model.prop || !hubs.length || !actor.hp) return;
  if (broken(actor, 'propeller')) {
    const faces = [];
    for (const [px, py, pz] of hubs) {
      for (const [ang, len, bend] of [[0.45, 6.2, -1.6], [2.75, 4.4, -1.2]]) {
        const ca = Math.cos(ang), sa = Math.sin(ang);
        const nx = -sa * 0.95, ny = ca * 0.95;
        const pts = [
          [px + nx * 0.45, py + ny * 0.45, pz],
          [px - nx * 0.45, py - ny * 0.45, pz],
          [px + ca * len - nx * 0.8, py + sa * len - ny * 0.8, pz + bend],
          [px + ca * len + nx * 0.8, py + sa * len + ny * 0.8, pz + bend],
        ].map(modelPoint);
        const clipped = clipGround(pts);
        if (clipped.length >= 3) {
          faces.push({ points: clipped.map(project), color: '#2b2f33', mat: 5, depth: pts.reduce((s, p) => s + p.depth, 0) / 4 });
        }
      }
    }
    drawFaces(faces);
    return;
  }
  const throttle = actor === player ? actor.throttle : 0.8;
  const spin = elapsed * (18 + throttle * 28);
  const radius = model.propRadius;
  const blades = model.propBlades ?? 3;
  const faces = [];
  const bw = Math.min(1.15, radius * 0.13);
  for (let hi = 0; hi < hubs.length; hi++) {
    const [px, py, pz] = hubs[hi];
    const dir = (hi % 2 ? -1 : 1) * (px < 0 ? -1 : 1);
    const disc = Array.from({ length: 12 }, (_, i) => {
      const a = i * Math.PI * 2 / 12;
      return modelPoint([px + Math.cos(a) * radius, py + Math.sin(a) * radius, pz]);
    });
    const clippedDisc = clipGround(disc);
    if (clippedDisc.length >= 3) polygon(clippedDisc.map(project), 'rgba(210,218,220,0.16)');
    for (let b = 0; b < blades; b++) {
      const a = spin * dir + b * Math.PI * 2 / blades;
      const ca = Math.cos(a), sa = Math.sin(a);
      const nx = -sa * bw, ny = ca * bw;
      const pts = [
        [px + nx * 0.5, py + ny * 0.5, pz],
        [px - nx * 0.5, py - ny * 0.5, pz],
        [px + ca * radius - nx, py + sa * radius - ny, pz],
        [px + ca * radius + nx, py + sa * radius + ny, pz],
      ].map(modelPoint);
      const clipped = clipGround(pts);
      if (clipped.length >= 3) {
        faces.push({ points: clipped.map(project), color: '#222629', mat: 5, depth: pts.reduce((s, p) => s + p.depth, 0) / 4 });
      }
    }
  }
  drawFaces(faces);
}

function drawSonicCone(actor, modelPoint) {
  const coneAlpha = actor.vaporCone ?? 0;
  const boomT = actor.sonicBoomTime ?? 0;
  if (coneAlpha < 0.04 && boomT < 0.04) return;
  const segs = 14;
  // Prandtl-Glauert 3D conical condensation cloud wrapping around fuselage/wings near Mach 1
  if (coneAlpha >= 0.04) {
    const apexZ = 18, baseZ = -22, baseR = 30 + coneAlpha * 16;
    const midZ = -4, midR = baseR * 0.56;
    const apex = modelPoint([0, 4.2, apexZ]);
    const midRing = [], baseRing = [];
    for (let i = 0; i < segs; i++) {
      const a = i * Math.PI * 2 / segs;
      const wobble = 1 + Math.sin(elapsed * 24 + i * 1.7) * 0.05;
      midRing.push(modelPoint([Math.cos(a) * midR * wobble, 4.2 + Math.sin(a) * midR * 0.86 * wobble, midZ]));
      baseRing.push(modelPoint([Math.cos(a) * baseR * wobble, 4.2 + Math.sin(a) * baseR * 0.86 * wobble, baseZ]));
    }
    const faces = [];
    for (let i = 0; i < segs; i++) {
      const j = (i + 1) % segs;
      const c1 = clipGround([apex, midRing[i], midRing[j]]);
      if (c1.length >= 3) {
        faces.push({ points: c1.map(project), color: `rgba(244,250,255,${(coneAlpha * 0.34).toFixed(2)})`, depth: (apex.depth + midRing[i].depth + midRing[j].depth) / 3 });
      }
      const c2 = clipGround([midRing[i], baseRing[i], baseRing[j], midRing[j]]);
      if (c2.length >= 3) {
        faces.push({ points: c2.map(project), color: `rgba(225,242,255,${(coneAlpha * 0.22).toFixed(2)})`, depth: (midRing[i].depth + baseRing[i].depth + baseRing[j].depth + midRing[j].depth) / 4 });
      }
    }
    for (const f of faces.sort((a, b) => b.depth - a.depth)) polygon(f.points, f.color);
  }
  // Expanding supersonic shockwave ring right after breaking Mach 1.0
  if (boomT > 0.04) {
    const progress = 1 - boomT / 1.35;
    const ringR = 16 + progress * 95;
    const ringZ = 8 - progress * 44;
    const ringPts = [];
    for (let i = 0; i < 20; i++) {
      const a = i * Math.PI * 2 / 20;
      const pt = modelPoint([Math.cos(a) * ringR, 4.2 + Math.sin(a) * ringR, ringZ]);
      if (pt.depth > nearPlane) ringPts.push(project(pt));
    }
    if (ringPts.length >= 6) {
      ctx.save();
      ctx.strokeStyle = `rgba(235,248,255,${((1 - progress) * 0.72).toFixed(2)})`;
      ctx.lineWidth = Math.max(1.5, (1 - progress) * 6.5);
      ctx.beginPath();
      ctx.moveTo(ringPts[0].x, ringPts[0].y);
      for (let i = 1; i < ringPts.length; i++) ctx.lineTo(ringPts[i].x, ringPts[i].y);
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }
  }
}

function drawWingAirflow(actor, modelPoint, model) {
  const intensity = actor.wingVapor ?? 0;
  if (intensity < 0.14 || !actor.hp || actor.grounded) return;
  const flutter = 1 + Math.sin(elapsed * 32) * 0.08;
  for (const [rootIdx, tipIdx, trailIdx, wingKey] of [[1, 4, 6, 'leftWing'], [2, 5, 7, 'rightWing']]) {
    if (broken(actor, wingKey)) continue;
    const rLead = damagedVertex(actor, model.mesh[rootIdx], rootIdx, model);
    const tip = damagedVertex(actor, model.mesh[tipIdx], tipIdx, model);
    const rTrail = damagedVertex(actor, model.mesh[trailIdx], trailIdx, model);
    // Translucent over-wing condensation sheet hugging the upper wing surface when pulling up / high G
    const sheet = [
      [rLead[0] * 0.95, rLead[1] + 1.1, rLead[2] - 2],
      [rLead[0] + (tip[0] - rLead[0]) * 0.72, rLead[1] + (tip[1] - rLead[1]) * 0.72 + 1.2, rLead[2] + (tip[2] - rLead[2]) * 0.72 - 1],
      [rTrail[0] + (tip[0] - rTrail[0]) * 0.76, rTrail[1] + (tip[1] - rTrail[1]) * 0.76 + 1.5, rTrail[2] + (tip[2] - rTrail[2]) * 0.76 - 10 * flutter],
      [rTrail[0] * 0.95, rTrail[1] + 1.4, rTrail[2] - 12 * flutter],
    ].map(modelPoint);
    const clippedSheet = clipGround(sheet);
    if (clippedSheet.length >= 3) {
      polygon(clippedSheet.map(project), `rgba(240,248,255,${(intensity * 0.28).toFixed(2)})`);
    }
    // Crisp aerodynamic airflow streaks sweeping back across the wing
    for (const frac of [0.28, 0.56, 0.84]) {
      const sx = rLead[0] + (tip[0] - rLead[0]) * frac;
      const sy = rLead[1] + (tip[1] - rLead[1]) * frac + 1.0;
      const sz = rLead[2] + (tip[2] - rLead[2]) * frac;
      const ez = rTrail[2] + (tip[2] - rTrail[2]) * frac - (10 + intensity * 16) * flutter;
      const p1 = modelPoint([sx, sy, sz]);
      const p2 = modelPoint([sx, sy + 0.7, ez]);
      if (p1.depth > nearPlane && p2.depth > nearPlane) {
        const s1 = project(p1), s2 = project(p2);
        ctx.strokeStyle = `rgba(245,252,255,${(intensity * 0.42).toFixed(2)})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(s1.x, s1.y); ctx.lineTo(s2.x, s2.y); ctx.stroke();
      }
    }
  }
}

function drawWingTrails(camera) {
  if (wingTrails.length < 2) return;
  for (const side of ['left', 'right']) {
    for (let i = 1; i < wingTrails.length; i++) {
      const prev = wingTrails[i - 1], curr = wingTrails[i];
      if (!prev || !curr || !prev[side] || !curr[side]) continue;
      const a = cameraPoint(prev[side], camera);
      const b = cameraPoint(curr[side], camera);
      if (a.depth <= nearPlane || b.depth <= nearPlane) continue;
      const pa = project(a), pb = project(b);
      const fade = clamp(curr.life / curr.duration, 0, 1) * curr.alpha;
      ctx.strokeStyle = `rgba(242,248,255,${fade.toFixed(2)})`;
      ctx.lineWidth = clamp(2.6 * fade + 0.7, 0.8, 3.2);
      ctx.beginPath();
      ctx.moveTo(pa.x, pa.y);
      ctx.lineTo(pb.x, pb.y);
      ctx.stroke();
    }
  }
}

function drawMountedMissiles(count, projectPt, model, surface = ctx, cameraSpace = true, actor = null) {
  if (importedSkins.get(model)?.imported) return;
  if (model?.profile?.raptor) return;
  if (!count || count <= 0 || !model?.profile?.wing) return;
  const w = model.profile.wing;
  const xScale = model.spanScale ?? 1;
  const shown = Math.min(count, 8);
  const faces = [];
  const pushMsl = (pts, color, mat = 0) => {
    const mapped = pts.map(projectPt);
    const clipped = cameraSpace ? clipGround(mapped) : mapped;
    if (clipped.length < 3) return;
    const screenPts = cameraSpace ? clipped.map(project) : clipped;
    faces.push({ points: screenPts, color, mat, depth: mapped.reduce((s, p) => s + p.depth, 0) / mapped.length });
  };
  const isSwingWing = Boolean(model.swingPivotX);
  for (let i = 0; i < shown; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const wingKey = side < 0 ? 'leftWing' : 'rightWing';
    const slot = Math.floor(i / 2); // 0..3
    const fuselageStore = model.profile.eagle && slot >= 2;
    if (!isSwingWing && !fuselageStore && actor && broken(actor, wingKey)) continue;
    let mx, my, mz, pylonTopY;
    if (model.profile.eagle) {
      // Two rails beside each drop tank and two tandem stations per intake tunnel.
      const [hx, hy, hz, topY] = [
        [21, 2.3, -4, 5.9], [15, 2.3, -4, 6.1],
        [10.6, -2.6, 6.5, 0.6], [9.8, -2.5, -19, 1.1],
      ][slot];
      mx = side * hx * xScale;
      my = hy;
      mz = hz;
      pylonTopY = topY;
    } else if (isSwingWing) {
      // Real F-14 Tomcat loadout: fixed under-fuselage Phoenix pallets + fixed inboard wing-glove pylons (never detaches on wing sweep!)
      const f14Hardpoints = [
        [15.5, 0.2, 6.0, 3.8],   // Fixed wing-glove Sidewinder/Sparrow pylon
        [6.8, -2.4, 8.5, 0.5],   // Forward under-fuselage Phoenix tunnel pallet
        [6.8, -2.4, -10.5, 0.5], // Rear under-fuselage Phoenix tunnel pallet
        [13.0, -1.2, -3.5, 2.2], // Mid-glove inboard pylon
      ];
      const [hx, hy, hz, topY] = f14Hardpoints[slot % f14Hardpoints.length];
      mx = side * hx * xScale;
      my = hy;
      mz = hz;
      pylonTopY = topY;
    } else {
      const frac = 0.28 + slot * 0.19;
      mx = side * (w.rootX + (w.tipX - w.rootX) * frac) * xScale;
      my = (w.rootY + (w.tipY - w.rootY) * frac) - 2.4;
      mz = (w.rootLeadZ + (w.tipLeadZ - w.rootLeadZ) * frac) - 5.5;
      pylonTopY = my + 2.4;
    }
    // Pylon connecting missile cleanly to underside of wing / fuselage glove
    pushMsl([[mx - 0.35, pylonTopY, mz + 3.2], [mx + 0.35, pylonTopY, mz + 3.2], [mx + 0.35, my + 0.7, mz + 2.8], [mx - 0.35, my + 0.7, mz + 2.8]], '#5b6368', 5);
    pushMsl([[mx, pylonTopY, mz + 3.5], [mx, pylonTopY, mz - 3.5], [mx, my + 0.6, mz - 3.0], [mx, my + 0.6, mz + 3.0]], '#4e5559', 5);
    const points = standardMissile.vertices.map(([x,y,z]) => [mx+.66*x,my+.66*y,mz+9.4+17.4*z]);
    for (const [ids,color] of standardMissile.panels) pushMsl(ids.map(i=>points[i]),color);
  }
  drawFaces(faces, surface);
}

function jet(actor, camera, model) {
  const pose = aircraftPose(actor);
  const modelPoint = vertex => cameraPoint(pose(vertex), camera);
  const paint = actor === player ? liveries[selectedJet] : null;
  const skin = displayModel(model);
  const integrated = !model.prop && skin.nozzles?.length && (skin.imported || (actor.wep && actor.stats.hasAfterburner));
  const animImported = skin.imported && skin.ctrlVerts?.length;
  let points;
  if (skin.swingPivotX && skin.imported) {
    points = skin.mesh.map((vertex, index) => {
      const moves = skin.swingLeftSet.has(index) || skin.swingRightSet.has(index)
        || skin.elevLeftSet.has(index) || skin.elevRightSet.has(index);
      return modelPoint(moves ? damagedVertex(actor, vertex, index, skin) : vertex);
    });
  } else if (skin.imported && !broken(actor, 'rudder')) {
    if (animImported) {
      const cYaw = actor === player ? (actor.ctrlYaw ?? 0) : clamp(actor.bank ?? 0, -1, 1) * 0.5;
      const cPitch = actor === player ? (actor.ctrlPitch ?? 0) : clamp(actor.pitch ?? 0, -0.6, 0.6);
      const cRoll = actor === player ? (actor.ctrlRoll ?? 0) : clamp(actor.bank ?? 0, -1, 1);
      const dynFlap = !broken(actor, 'flaps') ? clamp((actor.flapDeploy ?? 0) + Math.max(0, cPitch) * 0.28, 0, 1.05) : 0;
      const rollCmd = clamp(cRoll + cYaw * 0.45, -1, 1);
      const hasMotion = dynFlap > 0.015 || Math.abs(cYaw) > 0.02 || Math.abs(cPitch) > 0.02 || Math.abs(rollCmd) > 0.02;
      points = skin.mesh.map(modelPoint);
      if (hasMotion) {
        for (const cv of skin.ctrlVerts) {
          let [vx, vy, vz] = skin.mesh[cv.i];
          if (cv.t === 1) {
            const angle = cPitch * 0.46 + cv.side * rollCmd * 0.20;
            if (cv.hingeY !== undefined) {
              const dy = vy - cv.hingeY, dz = vz - cv.hingeZ;
              const cos = Math.cos(angle), sin = Math.sin(angle);
              vy = cv.hingeY + dy * cos + dz * sin;
              vz = cv.hingeZ + dz * cos - dy * sin;
            } else {
              vy += cv.dz * angle * cv.w;
            }
          } else if (cv.t === 2 && dynFlap > 0.015) {
            vy -= dynFlap * cv.w * 1.15;
            vz += dynFlap * cv.w * 0.22;
          } else if (cv.t === 5) {
            vy += (-cv.side * rollCmd * 0.85 - dynFlap * 0.35) * cv.w;
          } else if (cv.t === 3 && Math.abs(cYaw) > 0.02) {
            vx += cYaw * cv.w * 1.25;
          } else if (cv.t === 4) {
            vy += (cPitch * 0.95 - cv.side * rollCmd * 0.35) * cv.w;
          }
          points[cv.i] = modelPoint([vx, vy, vz]);
        }
      }
    } else {
      points = skin.mesh.map(modelPoint);
    }
  } else {
    points = skin.mesh.map((vertex, index) => modelPoint(damagedVertex(actor, vertex, skin.imported ? -1 : index, skin)));
  }
  const forward = heading(actor.yaw, actor.pitch);
  const rearView = (camera.x - actor.x) * forward.x + (camera.y - actor.y) * forward.y + (camera.z - actor.z) * forward.z < 0;
  const propModel = skin.propPoint ? skin : model;
  if (!integrated && actor.hp && !model.prop && !rearView) heatExhaust(modelPoint, model, actor);
  if (model.prop && (!skin.imported || skin.propPoint) && actor.hp && rearView) drawPropeller(actor, modelPoint, propModel);
  if ((actor.gearDeploy ?? 0) > 0.04 && actor.hp && camera.y >= actor.y - 2) drawGear(actor, modelPoint, model);
  if (actor.hp && (actor.missiles ?? 0) > 0 && camera.y >= actor.y - 2) drawMountedMissiles(actor.missiles, modelPoint, model, ctx, true, actor);
  const nation = aircraftInfo[actor === player ? selectedJet : actor.jetId].nation;
  drawMesh(skin, points, ctx, actor, paint, true, nation,
    camera.y > actor.y + 5 && Math.cos(actor.bank) > 0.35,
    integrated ? engineExhaust(modelPoint, skin, actor) : []);
  if (actor.hp && (actor.missiles ?? 0) > 0 && camera.y < actor.y - 2) drawMountedMissiles(actor.missiles, modelPoint, model, ctx, true, actor);
  if ((actor.gearDeploy ?? 0) > 0.04 && actor.hp && camera.y < actor.y - 2) drawGear(actor, modelPoint, model);
  if (model.prop && (!skin.imported || skin.propPoint) && actor.hp && !rearView) drawPropeller(actor, modelPoint, propModel);
  if (!integrated && actor.hp && !model.prop && rearView) heatExhaust(modelPoint, model, actor);
  if (actor === player && actor.hp) {
    drawWingAirflow(actor, modelPoint, model);
    drawSonicCone(actor, modelPoint);
  }
}

let hangarPbr = null;
let menuPbr = null;

function ensurePbrShowcases() {
  if (!VS.createPbrShowcase) return;
  if (!hangarPbr && ui.hangarPbrCanvas) {
    hangarPbr = VS.createPbrShowcase({ canvas: ui.hangarPbrCanvas, isMainMenu: false, liveryPalettes });
  }
  if (!menuPbr && ui.menuPbrCanvas) {
    menuPbr = VS.createPbrShowcase({ canvas: ui.menuPbrCanvas, isMainMenu: true, liveryPalettes });
  }
}

let hangarPitch = 0.42, hangarDragging = false, hangarManualOrbit = false, hangarDragX = 0, hangarDragY = 0;

function isImportedPending(id) {
  const assetId = resolveImportedId(id);
  return Boolean(assetId && !flightMeshCache.has(assetId));
}

function drawHangar(dt) {
  if (!hangarManualOrbit) previewAngle += dt * 0.65;
  hangarZoom += (hangarZoomTarget - hangarZoom) * (1 - Math.exp(-12 * dt));
  const model = airframes[previewJet];
  ensurePbrShowcases();
  const skin = displayModel(model);
  const pendingImport = isImportedPending(previewJet);
  if (!pendingImport && hangarPbr && !skin.imported && hangarPbr.render(dt, previewJet, model, draftLivery, hangarZoom, previewAngle, hangarPitch)) {
    if (ui.hangarPbrCanvas) ui.hangarPbrCanvas.hidden = false;
    if (ui.preview) ui.preview.hidden = true;
    return;
  }
  if (ui.hangarPbrCanvas) ui.hangarPbrCanvas.hidden = true;
  if (ui.preview) ui.preview.hidden = false;
  const rect = ui.preview.getBoundingClientRect?.();
  if (rect && rect.width > 60 && rect.height > 60) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const pw = Math.round(rect.width * dpr), ph = Math.round(rect.height * dpr);
    if (ui.preview.width !== pw || ui.preview.height !== ph) {
      ui.preview.width = pw;
      ui.preview.height = ph;
    }
  }
  const { width: w, height: h } = ui.preview;
  const scaleUI = Math.min(w / 480, h / 200);
  preview.clearRect(0, 0, w, h);
  preview.strokeStyle = '#6ca6bc50'; preview.lineWidth = 1.5 * scaleUI;
  preview.beginPath(); preview.ellipse(w / 2, h * 0.74, 140 * scaleUI, Math.max(8, 25 * Math.abs(Math.sin(hangarPitch)) * 2.2) * scaleUI, 0, 0, Math.PI * 2); preview.stroke();
  if (pendingImport) return;
  const sin = Math.sin(previewAngle), cos = Math.cos(previewAngle);
  const sp = Math.sin(hangarPitch), cp = Math.cos(hangarPitch);
  const planeHangarBoost = (previewJet === 'mig21' || previewJet === 'j7') ? 1.38 : previewJet === 'me163' ? 1.48 : previewJet === 'spitfire' ? 1.25 : 1;
  const projectHangarPt = ([x, y, z]) => {
    const rx = x * cos + z * sin;
    const rz0 = z * cos - x * sin;
    // Positive hangarPitch looks down from ABOVE the plane; negative looks up from underneath!
    const ry = y * cp + rz0 * sp;
    const rz = rz0 * cp - y * sp;
    const depth = 260 + rz;
    const zoom = (525 * scaleUI * hangarZoom * planeHangarBoost) / Math.max(40, depth);
    return { x: w / 2 + rx * zoom, y: h * 0.51 - ry * zoom, depth };
  };
  const vertices = skin.mesh.map(projectHangarPt);
  const drawHangarProp = () => {
    const pm = skin.propPoint ? skin : model;
    const hubs = pm.propPoints?.length ? pm.propPoints : (pm.propPoint ? [pm.propPoint] : []);
    if (!model.prop || !hubs.length) return;
    const projectH = projectHangarPt;
    const r = pm.propRadius;
    const spin = previewAngle * 9;
    const blades = pm.propBlades ?? 3;
    const bw = Math.min(1.1, r * 0.13);
    for (let hi = 0; hi < hubs.length; hi++) {
      const [px, py, pz] = hubs[hi];
      const dir = (hi % 2 ? -1 : 1) * (px < 0 ? -1 : 1);
      const disc = Array.from({ length: 16 }, (_, i) => {
        const a = i * Math.PI * 2 / 16;
        return projectH([px + Math.cos(a) * r, py + Math.sin(a) * r, pz]);
      });
      polygon(disc, 'rgba(210,218,220,0.18)', preview);
      for (let b = 0; b < blades; b++) {
        const a = spin * dir + b * Math.PI * 2 / blades;
        const ca = Math.cos(a), sa = Math.sin(a);
        const nx = -sa * bw, ny = ca * bw;
        polygon([
          projectH([px + nx * 0.5, py + ny * 0.5, pz]),
          projectH([px - nx * 0.5, py - ny * 0.5, pz]),
          projectH([px + ca * r - nx, py + sa * r - ny, pz]),
          projectH([px + ca * r + nx, py + sa * r + ny, pz]),
        ], '#222629', preview);
      }
    }
  };
  const showHangarProp = !skin.imported || Boolean(skin.propPoint);
  const pmHangar = skin.propPoint ? skin : model;
  const noseBehind = model.prop && showHangarProp && pmHangar.propPoint && (pmHangar.propPoint[2] * cos - pmHangar.propPoint[0] * sin) > 0;
  if (noseBehind) drawHangarProp();
  const hangarMissiles = statsFor(previewJet).missiles;
  if (hangarMissiles > 0) drawMountedMissiles(hangarMissiles, projectHangarPt, model, preview, false, null);
  drawMesh(skin, vertices, preview, null, draftLivery, false, aircraftInfo[previewJet].nation);
  if (!noseBehind && showHangarProp) drawHangarProp();
  drawInsignia(aircraftInfo[previewJet].nation, (x, y) => ({ x: 39 * scaleUI + x * 15 * scaleUI, y: h - 33 * scaleUI + y * 15 * scaleUI }), preview);
}

let menuHangarTime = 0;
function drawMenuHangar(dt) {
  if (!menuHangarCtx || !ui.menuHangarCanvas) return;
  menuHangarTime += dt;
  menuZoom += (menuZoomTarget - menuZoom) * (1 - Math.exp(-12 * dt));
  ensurePbrShowcases();
  const menuModel = airframes[selectedJet];
  const menuPaint = liveries[selectedJet] || defaultLivery;
  const skin = displayModel(menuModel);
  const pendingMenuImport = isImportedPending(selectedJet);
  if (!pendingMenuImport && menuPbr && !skin.imported && menuPbr.render(dt, selectedJet, menuModel, menuPaint, menuZoom)) {
    if (ui.menuPbrCanvas) ui.menuPbrCanvas.hidden = false;
    ui.menuHangarCanvas.hidden = true;
    return;
  }
  if (ui.menuPbrCanvas) ui.menuPbrCanvas.hidden = true;
  ui.menuHangarCanvas.hidden = false;
  const rect = ui.menuHangarCanvas.getBoundingClientRect?.();
  if (rect && rect.width > 80 && rect.height > 80) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cw = Math.round(rect.width * dpr), ch = Math.round(rect.height * dpr);
    if (ui.menuHangarCanvas.width !== cw || ui.menuHangarCanvas.height !== ch) {
      ui.menuHangarCanvas.width = cw;
      ui.menuHangarCanvas.height = ch;
    }
  }
  const c = menuHangarCtx;
  const { width: w, height: h } = ui.menuHangarCanvas;
  const s = Math.min(w / 960, h / 640);
  c.clearRect(0, 0, w, h);

  // Open hangar doorway sky & distant runway backdrop
  const sky = c.createLinearGradient(0, 0, 0, h * 0.68);
  sky.addColorStop(0, '#2e5575');
  sky.addColorStop(0.55, '#6d99b8');
  sky.addColorStop(1, '#c9d7d4');
  c.fillStyle = sky;
  c.fillRect(0, 0, w, h * 0.68);

  // Distant airfield horizon outside the hangar doors
  c.fillStyle = '#4e634b';
  c.fillRect(0, h * 0.60, w, h * 0.12);
  c.fillStyle = '#6c7375';
  c.fillRect(0, h * 0.65, w, h * 0.05);

  // Concrete hangar floor
  const floorY = h * 0.67;
  const floor = c.createLinearGradient(0, floorY, 0, h);
  floor.addColorStop(0, '#3a4247');
  floor.addColorStop(0.45, '#2b3237');
  floor.addColorStop(1, '#1c2226');
  c.fillStyle = floor;
  c.fillRect(0, floorY, w, h - floorY);

  // Pitched aircraft hangar bay silhouette (walls, pitched roof & structural steel trusses)
  const bayL = w * 0.08, bayR = w * 0.94, wallTop = h * 0.27, peakX = w * 0.51, peakY = h * 0.07;
  const innerL = w * 0.19, innerR = w * 0.83, innerTop = h * 0.36, innerPeakY = h * 0.20;

  // Outer hangar shell framing (dark military steel)
  c.fillStyle = '#182026';
  c.beginPath();
  c.moveTo(0, 0); c.lineTo(w, 0); c.lineTo(w, h); c.lineTo(bayR, h);
  c.lineTo(bayR, wallTop); c.lineTo(peakX, peakY); c.lineTo(bayL, wallTop);
  c.lineTo(bayL, h); c.lineTo(0, h); c.closePath();
  c.fill();

  // Left & right angled interior hangar walls with corrugated ribbing
  const leftWall = c.createLinearGradient(bayL, 0, innerL, 0);
  leftWall.addColorStop(0, '#222c33'); leftWall.addColorStop(1, '#313d45');
  c.fillStyle = leftWall;
  c.beginPath();
  c.moveTo(bayL, h * 0.88); c.lineTo(bayL, wallTop); c.lineTo(innerL, innerTop); c.lineTo(innerL, floorY); c.closePath();
  c.fill();

  const rightWall = c.createLinearGradient(bayR, 0, innerR, 0);
  rightWall.addColorStop(0, '#1d262c'); rightWall.addColorStop(1, '#2c373f');
  c.fillStyle = rightWall;
  c.beginPath();
  c.moveTo(bayR, h * 0.88); c.lineTo(bayR, wallTop); c.lineTo(innerR, innerTop); c.lineTo(innerR, floorY); c.closePath();
  c.fill();

  // Pitched hangar ceiling interior panels
  c.fillStyle = '#1c242b';
  c.beginPath();
  c.moveTo(bayL, wallTop); c.lineTo(peakX, peakY); c.lineTo(innerL + (innerR - innerL) * 0.5, innerPeakY); c.lineTo(innerL, innerTop); c.closePath();
  c.fill();
  c.fillStyle = '#161e24';
  c.beginPath();
  c.moveTo(bayR, wallTop); c.lineTo(peakX, peakY); c.lineTo(innerL + (innerR - innerL) * 0.5, innerPeakY); c.lineTo(innerR, innerTop); c.closePath();
  c.fill();

  // Steel roof truss beams & side stanchions
  c.strokeStyle = '#3f4e58';
  c.lineWidth = Math.max(1.5, 3 * s);
  for (let i = 0; i <= 4; i++) {
    const t = i / 4;
    const lx = bayL + (innerL - bayL) * t, rx = bayR + (innerR - bayR) * t;
    const ty = wallTop + (innerTop - wallTop) * t, py = peakY + (innerPeakY - peakY) * t;
    const by = h * 0.88 + (floorY - h * 0.88) * t;
    c.beginPath();
    c.moveTo(lx, by); c.lineTo(lx, ty); c.lineTo(peakX, py); c.lineTo(rx, ty); c.lineTo(rx, by);
    c.stroke();
  }

  // Warm overhead hangar bay spotlight cones
  for (const fx of [0.36, 0.51, 0.66]) {
    const lx = w * fx, ly = peakY + (wallTop - peakY) * Math.abs(fx - 0.51) * 2 + 16 * s;
    const glow = c.createRadialGradient(lx, ly, 2 * s, lx, ly + h * 0.34, h * 0.42);
    glow.addColorStop(0, 'rgba(255,244,210,0.34)');
    glow.addColorStop(0.35, 'rgba(200,228,240,0.09)');
    glow.addColorStop(1, 'rgba(200,228,240,0)');
    c.fillStyle = glow;
    c.beginPath();
    c.moveTo(lx - 18 * s, ly); c.lineTo(lx + 18 * s, ly);
    c.lineTo(lx + 170 * s, h * 0.92); c.lineTo(lx - 170 * s, h * 0.92);
    c.closePath();
    c.fill();
    c.fillStyle = '#fff5d6';
    c.fillRect(lx - 14 * s, ly - 3 * s, 28 * s, 5 * s);
  }

  // Painted yellow hangar parking guide lines on the concrete floor
  c.strokeStyle = 'rgba(232,196,74,0.58)';
  c.lineWidth = Math.max(1.5, 2.5 * s);
  c.beginPath();
  c.moveTo(innerL + 20 * s, floorY + 8 * s); c.lineTo(bayL + 46 * s, h * 0.95);
  c.moveTo(innerR - 20 * s, floorY + 8 * s); c.lineTo(bayR - 46 * s, h * 0.95);
  c.stroke();

  // Current equipped 3D plane FACING the player (front 3/4 view) and standing on its deployed landing gear!
  const model = airframes[selectedJet];
  const paint = liveries[selectedJet] || defaultLivery;
  const angle = Math.PI + 0.54 + Math.sin(menuHangarTime * 0.40) * 0.15;
  const sin = Math.sin(angle), cos = Math.cos(angle);
  const groundPitch = model.gear?.taildragger ? 0.14 : 0;
  const sp = Math.sin(groundPitch), cp = Math.cos(groundPitch);
  const cx = w * 0.53;
  const floorStandY = h * 0.80;
  const camScale = Math.min(w / 430, h / 290) * menuZoom;
  const menuBoost = selectedJet === 'me163' ? 1.48 : selectedJet === 'spitfire' ? 1.25 : 1;
  const projectProbe = ([x, y, z]) => {
    const py = y * cp + z * sp;
    const pz = z * cp - y * sp;
    const rz = pz * cos - x * sin;
    const depth = 250 + rz * 0.80;
    const zoom = (510 * camScale * menuBoost) / depth;
    return { x: cx + (x * cos + pz * sin) * zoom, y: -(py + rz * 0.22) * zoom, depth };
  };
  // Measure exact lowest projected tire/skid pixel so EVERY plane sits dead-flush on the hangar floor!
  const gearLowestY = drawGear({ gearDeploy: 1, gearCompression: 0.12 }, null, model, c, projectProbe, false, true);
  let meshLowestY = -Infinity;
  for (const v of skin.mesh) {
    const p = projectProbe(v);
    if (p.y > meshLowestY) meshLowestY = p.y;
  }
  const contactY = Number.isFinite(gearLowestY) && gearLowestY > -1e8 ? gearLowestY : meshLowestY;
  const cy = floorStandY - contactY;
  const projectMenu = ([x, y, z]) => {
    const py = y * cp + z * sp;
    const pz = z * cp - y * sp;
    const rz = pz * cos - x * sin;
    const depth = 250 + rz * 0.80;
    const zoom = (510 * camScale * menuBoost) / depth;
    return { x: cx + (x * cos + pz * sin) * zoom, y: cy - (py + rz * 0.22) * zoom, depth };
  };

  // Soft cast floor shadow directly beneath the parked aircraft's tires
  const sh = c.createRadialGradient(cx, floorStandY + 4 * s, 10 * s, cx, floorStandY + 4 * s, 210 * s);
  sh.addColorStop(0, 'rgba(5,8,12,0.74)');
  sh.addColorStop(0.55, 'rgba(5,8,12,0.32)');
  sh.addColorStop(1, 'rgba(5,8,12,0)');
  c.fillStyle = sh;
  c.beginPath();
  c.ellipse(cx, floorStandY + 4 * s, 225 * s, 38 * s, 0, 0, Math.PI * 2);
  c.fill();

  if (pendingMenuImport) return;
  const vertices = skin.mesh.map(projectMenu);
  // Draw deployed landing gear first so fuselage/wings sit naturally on top of the struts
  drawGear({ gearDeploy: 1, gearCompression: 0.12 }, null, model, c, projectMenu, false);
  const menuMissiles = statsFor(selectedJet).missiles;
  if (menuMissiles > 0) drawMountedMissiles(menuMissiles, projectMenu, model, c, false, null);
  drawMesh(skin, vertices, c, null, paint, false, aircraftInfo[selectedJet].nation);
  // Nose is facing the player, so draw parked/idle propeller(s) in front of the nose/booms!
  const menuPropModel = skin.propPoint ? skin : model;
  const menuHubs = menuPropModel.propPoints?.length ? menuPropModel.propPoints : (menuPropModel.propPoint ? [menuPropModel.propPoint] : []);
  if (model.prop && (!skin.imported || skin.propPoint) && menuHubs.length) {
    const r = menuPropModel.propRadius;
    const spin = menuHangarTime * 2.2;
    const blades = menuPropModel.propBlades ?? 3;
    const bw = Math.min(1.1, r * 0.13);
    for (let hi = 0; hi < menuHubs.length; hi++) {
      const [px, py, pz] = menuHubs[hi];
      const dir = (hi % 2 ? -1 : 1) * (px < 0 ? -1 : 1);
      for (let b = 0; b < blades; b++) {
        const a = spin * dir + b * Math.PI * 2 / blades;
        const ca = Math.cos(a), sa = Math.sin(a);
        const nx = -sa * bw, ny = ca * bw;
        polygon([
          projectMenu([px + nx * 0.5, py + ny * 0.5, pz]),
          projectMenu([px - nx * 0.5, py - ny * 0.5, pz]),
          projectMenu([px + ca * r - nx, py + sa * r - ny, pz]),
          projectMenu([px + ca * r + nx, py + sa * r + ny, pz]),
        ], '#222629', c);
      }
    }
  }
}

const fieldColors = ['#687b51', '#888e63', '#a29869', '#788b59', '#526e4a', '#879465'];
const terrainCell = 360;
const sectorSize = 6400;

function siteKey(site) {
  return `${site.x}:${site.z}`;
}

function isBaseDestroyed(site) {
  return Boolean((site?.base || site?.outpost) && destroyedBases.has(siteKey(site)));
}

function dryAirfield(x, z) {
  // Keep the entire runway, approaches and terrain interpolation cells in one
  // sector. Lakes and landmarks are then generated around this reserved site.
  const sx = Math.floor(x / sectorSize) * sectorSize;
  const sz = Math.floor(z / sectorSize) * sectorSize;
  x = clamp(x, sx + 1450, sx + sectorSize - 1450);
  z = clamp(z, sz + 1450, sz + sectorSize - 1450);
  // Bound every bend of riverCenter, including the bridges and sloping banks.
  const riverAxis = terrainCell * 0.5;
  const offsetX = terrainCell * 2.1 + 1150;
  x = x < riverAxis ? Math.min(x, riverAxis - offsetX) : Math.max(x, riverAxis + offsetX);
  return { x, z };
}

function sectorSite(x, z) {
  if (homeBase && Math.floor(homeBase.x / sectorSize) === x && Math.floor(homeBase.z / sectorSize) === z) {
    return homeBase;
  }
  const code = Math.abs((x + mapSeed) * 37 + (z - mapSeed) * 71 + x * z * 11 + mapSeed * 17);
  const base = code % 4 === 3;
  const outpost = !base && code % 4 === 2 && currentMap.id !== 'city';
  const allied = (base || outpost) && (diffCfg().freeFlight || (code >> 2) % 3 === 0);
  const name = base ? (allied ? 'ALLIED AIRBASE' : 'ENEMY AIRBASE')
    : outpost ? (allied ? 'ALLIED MILITARY BASE' : 'ENEMY MILITARY BASE')
    : (currentMap.id === 'city' ? 'DOWNTOWN' : 'TOWN');
  const center = { x: x * sectorSize + 1450 + code % 3000, z: z * sectorSize + 2550 + code % 1700 };
  return { ...(base ? dryAirfield(center.x, center.z) : center), base, outpost, allied, seed: code, name };
}

function sitesAround(origin) {
  const x = Math.floor(origin.x / sectorSize), z = Math.floor(origin.z / sectorSize);
  const key = `${x}:${z}`;
  let cached = siteSectorCache.get(key);
  if (!cached) {
    cached = [];
    for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) cached.push(sectorSite(x + dx, z + dz));
    if (siteSectorCache.size > 64) siteSectorCache.clear();
    siteSectorCache.set(key, cached);
  }
  return cached;
}

function nearestBase(origin, maxDistance, alliedFilter = null, includeDestroyed = false) {
  let base = null, closest = maxDistance;
  for (const site of sitesAround(origin)) {
    if (!site.base) continue;
    if (alliedFilter !== null && site.allied !== alliedFilter) continue;
    if (!includeDestroyed && isBaseDestroyed(site)) continue;
    const distance = Math.hypot(site.x - origin.x, site.z - origin.z);
    if (distance < closest) { base = site; closest = distance; }
  }
  return base;
}

function airbaseAt(point, margin = 0) {
  for (const site of sitesAround(point)) {
    if (!site.base) continue;
    if (Math.abs(point.x - site.x) < 220 + margin && Math.abs(point.z - site.z) < 560 + margin) return site;
  }
  return null;
}

function siteStructures(site) {
  const bKey = siteKey(site);
  const cached = structureCache.get(bKey);
  if (cached) return cached;
  const { x, z, seed } = site;
  const list = [];
  if (site.base) {
    const roofTint = site.allied ? '#4b7fa8' : '#8b9695';
    for (let i = 0; i < 3; i++) {
      list.push({ id: `${bKey}:hangar${i}`, baseKey: bKey, kind: 'Hangar', x: x + 115, z: z - 112 + i * 74,
        w: 25, d: 24, h: 20, wall: '#879590', roof: null, flatRoof: roofTint, maxHp: 36, points: 250, allied: site.allied, critical: true, wallMat: 5 });
      // Parked unready enemy jets sitting on the enemy airbase tarmac apron (destructible!)
      if (!site.allied) {
        list.push({ id: `${bKey}:parkedJet${i}`, baseKey: bKey, kind: 'Parked Enemy Jet', x: x + 68, z: z - 112 + i * 74,
          w: 13, d: 14, h: 7, wall: '#7a8488', roof: null, flatRoof: '#545d61', maxHp: 18, points: 240, allied: false, critical: false, isParkedPlane: true, wallMat: 5 });
      }
    }
    list.push({ id: `${bKey}:aaa`, baseKey: bKey, kind: 'AAA Bunker', x: x + 100, z: z + 115,
      w: 8, d: 8, h: 15, wall: site.allied ? '#4f6e82' : '#6f775d', roof: null, flatRoof: roofTint, maxHp: 22, points: 180, allied: site.allied, critical: true, isAAA: true, wallMat: 3 });
    list.push({ id: `${bKey}:tower`, baseKey: bKey, kind: 'Control Tower', x: x + 175, z: z + 155,
      w: 10, d: 11, h: 37, wall: '#9fa8a5', roof: null, flatRoof: roofTint, maxHp: 44, points: 300, allied: site.allied, critical: true, wallMat: 4 });
  } else if (site.outpost) {
    // Destroyable Allied & Enemy Forward Military Base (command bunker, ammo depot, barracks & fuel silos)
    const accent = site.allied ? '#4b7fa8' : '#9e6244';
    const wall = site.allied ? '#788d9c' : '#7b7868';
    list.push({ id: `${bKey}:cmd`, baseKey: bKey, kind: 'Command Bunker', x: x - 26, z: z - 24,
      w: 24, d: 22, h: 18, wall, roof: null, flatRoof: accent, maxHp: 42, points: 280, allied: site.allied, critical: true, wallMat: 3 });
    list.push({ id: `${bKey}:ammo`, baseKey: bKey, kind: 'Ammo Depot', x: x + 36, z: z - 26,
      w: 22, d: 18, h: 15, wall: '#858374', roof: null, flatRoof: accent, maxHp: 30, points: 240, allied: site.allied, critical: true, wallMat: 5 });
    list.push({ id: `${bKey}:fuel1`, baseKey: bKey, kind: 'Fuel Depot', x: x - 34, z: z + 38,
      w: 14, d: 14, h: 22, wall: '#aeb5b8', roof: null, flatRoof: accent, maxHp: 24, points: 200, allied: site.allied, critical: true, wallMat: 5 });
    list.push({ id: `${bKey}:fuel2`, baseKey: bKey, kind: 'Fuel Depot', x: x + 6, z: z + 38,
      w: 14, d: 14, h: 22, wall: '#aeb5b8', roof: null, flatRoof: accent, maxHp: 24, points: 200, allied: site.allied, critical: true, wallMat: 5 });
    list.push({ id: `${bKey}:comm`, baseKey: bKey, kind: 'Comms Tower', x: x + 48, z: z + 34,
      w: 9, d: 9, h: 36, wall: '#959d9f', roof: null, flatRoof: accent, maxHp: 28, points: 220, allied: site.allied, critical: true, wallMat: 4 });
  } else if (currentMap.id === 'city' || currentMap.id === 'manhattan' || currentMap.id === 'taipei' || (currentMap.id === 'tokyo' && ((Math.floor(x / sectorSize) + Math.floor(z / sectorSize)) & 1) === 0)) {
    if (isOverOcean(x, z)) {
      if (structureCache.size > 80) structureCache.clear();
      structureCache.set(bKey, list);
      return list;
    }
    // Massive metropolitan skyline: supertall towers (up to 350m with spires), mid-rises & street shops
    let idx = 0;
    const shopAwnings = currentMap.id === 'tokyo' ? ['#c93a32', '#2f5fa8', '#e6b83a', '#2e7d52'] : ['#c94a3d', '#3a78a8', '#d49a3a', '#3f8a5c'];
    const gridR = (currentMap.id === 'manhattan' || currentMap.id === 'taipei') ? 6 : 5;
    for (let gx = -gridR; gx <= gridR; gx++) {
      for (let gz = -gridR; gz <= gridR; gz++) {
        // Wide main avenues + Central Park rectangle in Midtown
        if (gx === 0 || gz === 0 || (gx === 1 && gz >= -1 && gz <= 1) || (gx === -3 && gz === 2)) continue;
        const bx = x + gx * 96 + ((seed + idx * 17) % 13) - 6;
        const bz = z + gz * 98 + ((seed + idx * 23) % 13) - 6;
        if (isOverOcean(bx, bz)) continue;
        const distCore = Math.hypot(gx, gz);
        const centerFactor = 1 - Math.min(1, distCore / 7.2);
        const isShop = (Math.abs(gx) === 1 || Math.abs(gz) === 1) && (idx % 4 === 0);
        const isSupertall = !isShop && distCore < 3.6 && ((seed + idx * 13) % (currentMap.id === 'manhattan' ? 4 : 5) === 0);
        const tall = isShop ? 15 + (idx % 4) * 2
          : isSupertall ? Math.round((currentMap.id === 'manhattan' ? 275 : 230) + ((seed + idx * 31) % 130))
          : Math.round(48 + centerFactor * 155 + ((seed + idx * 29) % 92));
        const w = isShop ? 14 : isSupertall ? 24 + ((idx + seed) % 8) : 16 + ((idx + seed) % 12);
        const d = isShop ? 13 : isSupertall ? 24 + ((idx * 3 + seed) % 8) : 16 + ((idx * 3 + seed) % 12);
        const wall = isShop ? '#d4cab8'
          : isSupertall ? (idx % 2 === 0 ? '#7993a8' : '#8ea2b2')
          : idx % 4 === 0 ? '#8a98a6' : idx % 4 === 1 ? '#a4acb2' : idx % 4 === 2 ? '#747f8a' : '#969da1';
        list.push({ id: `${bKey}:city${idx}`, baseKey: bKey, kind: isShop ? 'Shop' : tall > 130 ? 'Skyscraper' : 'Building', x: bx, z: bz,
          w, d, h: tall, wall, roof: null, flatRoof: isShop ? shopAwnings[idx % shopAwnings.length] : '#58626b',
          awning: isShop ? shopAwnings[idx % shopAwnings.length] : null,
          spire: isSupertall ? 48 + (idx % 3) * 18 : tall > 175 ? 24 : 0,
          maxHp: isShop ? 16 : isSupertall ? 68 : tall > 110 ? 46 : 26,
          points: isShop ? 80 : isSupertall ? 320 : tall > 110 ? 180 : 110,
          allied: false, critical: false, wallMat: 4 });
        idx++;
      }
    }
  } else if (currentMap.id === 'florida') {
    if (!isOverOcean(x, z)) {
      // Miami Beach-style white coastal condo skyline + pastel resorts!
      const resortCols = ['#f4f7f9', '#edf2f6', '#e6eef2', '#f5eee4'];
      for (let i = 0; i < 24; i++) {
        const side = i % 2 ? -1 : 1;
        const bx = x + side * (24 + (i % 4) * 38);
        const bz = z - 220 + Math.floor(i / 2) * 42;
        if (isOverOcean(bx, bz)) continue;
        const isTower = i % 3 !== 2;
        const tall = isTower ? 72 + (i % 5) * 28 : 18 + (i % 3) * 6;
        list.push({ id: `${bKey}:fl${i}`, baseKey: bKey, kind: isTower ? 'Miami Condo Tower' : 'Beach Villa', x: bx, z: bz,
          w: isTower ? 20 : 12, d: isTower ? 18 : 12, h: tall, wall: resortCols[i % resortCols.length],
          roof: isTower ? null : currentMap.roofA, flatRoof: '#58b4c4', maxHp: isTower ? 38 : 16, points: isTower ? 175 : 90, allied: false, critical: false, wallMat: 4 });
      }
    }
  } else {
    if (!isOverOcean(x, z)) {
      const bldgCount = currentMap.id === 'battlefield' ? 16 : 22;
      for (let i = 0; i < bldgCount; i++) {
        const side = i % 2 ? -1 : 1;
        const bx = x + side * (22 + (i % 4) * 32);
        const bz = z - 165 + Math.floor(i / 2) * 36;
        if (isOverOcean(bx, bz)) continue;
        const tall = (i % 5 === 0) ? 26 + (i % 3) * 8 : 12 + (i % 4) * 3;
        list.push({ id: `${bKey}:bldg${i}`, baseKey: bKey, kind: tall > 24 ? 'Mid-Rise' : 'Building', x: bx, z: bz,
          w: 10 + (i + seed) % 6, d: 12, h: tall, wall: currentMap.wall,
          roof: tall > 24 ? null : (i % 3 ? currentMap.roofA : currentMap.roofB), flatRoof: '#7a8488', maxHp: tall > 24 ? 24 : 18, points: tall > 24 ? 120 : 90, allied: false, critical: false, wallMat: 4 });
      }
    }
  }
  if (structureCache.size > 80) structureCache.clear();
  // Universal dry-land & zero-overlap filter: never spawn buildings on water (ocean/river/lake) or overlapping each other / landmarks!
  const filtered = [];
  const lms = (!site.base && !site.outpost) ? sectorLandmarks(Math.floor(x / sectorSize), Math.floor(z / sectorSize)) : [];
  for (const s of list) {
    if (!site.base && !site.outpost) {
      if (!isDryLand(s.x, s.z, Math.max(s.w, s.d) + 12)) continue;
      if (airbaseAt({ x: s.x, z: s.z }, Math.max(s.w, s.d) + 80)) continue;
      let overlaps = false;
      for (const o of filtered) {
        if (Math.abs(s.x - o.x) < s.w + o.w + 8 && Math.abs(s.z - o.z) < s.d + o.d + 8) { overlaps = true; break; }
      }
      if (overlaps) continue;
      for (const lm of lms) {
        const clearR = lm.type === 'taipei101' ? 320 : Math.max(lm.w, lm.d) + Math.max(s.w, s.d) + 28;
        if (Math.hypot(s.x - lm.x, s.z - lm.z) < clearR) { overlaps = true; break; }
      }
      if (overlaps) continue;
    }
    filtered.push(s);
  }
  structureCache.set(bKey, filtered);
  return filtered;
}

function isDryLand(wx, wz, margin = 24) {
  if (isOverOcean(wx, wz) || isOverRiver(wx, wz) || isOverLake(wx, wz)) return false;
  if (terrainHeight(wx, wz) < 5) return false;
  if (margin > 0) {
    for (const [dx, dz] of [[margin, 0], [-margin, 0], [0, margin], [0, -margin]]) {
      if (isOverOcean(wx + dx, wz + dz) || isOverRiver(wx + dx, wz + dz) || isOverLake(wx + dx, wz + dz)) return false;
      if (terrainHeight(wx + dx, wz + dz) < 4) return false;
    }
  }
  return true;
}

function snapToDryLand(wx, wz, margin = 60, airbasePad = 140) {
  if (isDryLand(wx, wz, margin) && !airbaseAt({ x: wx, z: wz }, airbasePad)) return [wx, wz];
  // Probe nearby dry spots away from airfields so hero landmarks always sit on clear dry land!
  for (let step = 1; step <= 8; step++) {
    const t = step / 8;
    const tx = wx * (1 - t), tz = wz * (1 - t);
    if (isDryLand(tx, tz, margin) && !airbaseAt({ x: tx, z: tz }, airbasePad)) return [Math.round(tx), Math.round(tz)];
  }
  for (const [ox, oz] of [[950, 0], [-950, 0], [0, 950], [0, -950], [1100, 1100], [-1100, -1100]]) {
    if (isDryLand(wx + ox, wz + oz, margin) && !airbaseAt({ x: wx + ox, z: wz + oz }, airbasePad)) return [Math.round(wx + ox), Math.round(wz + oz)];
  }
  return null;
}

function sectorLandmarks(sx, sz) {
  const out = [];
  const pushClean = (lm) => {
    const isIce = lm.type === 'glacier' || lm.type === 'icefloe';
    const basePad = lm.type === 'taipei101' ? 320 : Math.max(lm.w, lm.d) + 100;
    if (!isIce) {
      const snapped = snapToDryLand(lm.x, lm.z, Math.min(75, lm.w), basePad);
      if (!snapped) return;
      lm.x = snapped[0]; lm.z = snapped[1];
    } else if (airbaseAt({ x: lm.x, z: lm.z }, basePad)) {
      return;
    }
    for (const o of out) {
      const minSep = (lm.type === 'taipei101' || o.type === 'taipei101' ? 340 : lm.w + o.w + 50);
      if (Math.hypot(lm.x - o.x, lm.z - o.z) < minSep) return;
    }
    out.push(lm);
  };
  const baseCode = Math.abs((sx + mapSeed) * 83 + (sz - mapSeed) * 41 + sx * sz * 23);
  const site = sectorSite(sx, sz);
  // Guaranteed signature hero landmark near the center sector so players see it right away!
  if (sx === 0 && sz === 0) {
    const hx = homeBase ? homeBase.x + 1150 : 950;
    const hz = homeBase ? homeBase.z + 950 : 950;
    if (currentMap.id === 'india') {
      pushClean({ id: 'lm:hero:tajmahal', type: 'tajmahal', kind: 'Taj Mahal', x: hx, z: hz, sc: 101, rot: 0, w: 120, d: 120, h: 110, maxHp: 180, points: 600, wall: '#f4f0e8', flatRoof: '#e8e2d6', allied: false });
    } else if (currentMap.id === 'manhattan') {
      pushClean({ id: 'lm:hero:empirestate', type: 'empirestate', kind: 'Empire State Building', x: hx, z: hz, sc: 102, rot: 0, w: 68, d: 68, h: 440, maxHp: 220, points: 700, wall: '#c6bfb2', flatRoof: '#dce2e6', allied: false });
      pushClean({ id: 'lm:hero:onewtc', type: 'onewtc', kind: 'One World Trade Center', x: hx - 1150, z: hz - 950, sc: 112, rot: 0, w: 42, d: 42, h: 520, maxHp: 240, points: 750, wall: '#789cb8', flatRoof: '#c8dce8', allied: false });
    } else if (currentMap.id === 'taipei') {
      pushClean({ id: 'lm:hero:taipei101', type: 'taipei101', kind: 'Taipei 101', x: hx, z: hz, sc: 103, rot: 0, w: 64, d: 64, h: 480, maxHp: 220, points: 750, wall: '#5e968f', flatRoof: '#82bab2', allied: false });
    } else if (currentMap.id === 'tokyo') {
      pushClean({ id: 'lm:hero:palace', type: 'imperialPalace', kind: 'Tokyo Imperial Palace', x: hx, z: hz, sc: 104, rot: 0, w: 110, d: 110, h: 95, maxHp: 160, points: 550, wall: '#f0ece2', flatRoof: '#2e383e', allied: false });
      pushClean({ id: 'lm:hero:tokyotower', type: 'tokyotower', kind: 'Tokyo Tower', x: hx - 1450, z: hz + 950, sc: 105, rot: 0, w: 58, d: 58, h: 340, maxHp: 140, points: 500, wall: '#e04235', flatRoof: '#f4f6f8', allied: false });
      pushClean({ id: 'lm:hero:mtfuji', type: 'mtfuji', kind: 'Mount Fuji', x: hx + 2200, z: hz - 2100, sc: 115, rot: 0, w: 680, d: 680, h: 720, maxHp: 9999, points: 0, wall: '#3e4c62', flatRoof: '#f4f8fc', allied: false });
    } else if (currentMap.id === 'volcanic') {
      pushClean({ id: 'lm:hero:volcano', type: 'volcano', kind: 'Active Volcano', x: 0, z: 0, sc: 106, rot: 0, w: 260, d: 260, h: 380, maxHp: 9999, points: 0, wall: '#3a3430', flatRoof: '#ff521a', allied: false });
    } else if (currentMap.id === 'cherryblossom') {
      pushClean({ id: 'lm:hero:temple', type: 'imperialPalace', kind: 'Sakura Grand Temple', x: hx, z: hz, sc: 107, rot: 0, w: 96, d: 96, h: 88, maxHp: 120, points: 420, wall: '#f2ece2', flatRoof: '#a8342a', allied: false });
    } else if (currentMap.id === 'battlefield') {
      pushClean({ id: 'lm:hero:trench', type: 'trench', kind: 'Frontline Trenches', x: hx, z: hz, sc: 108, rot: 0.4, w: 120, d: 80, h: 14, maxHp: 80, points: 240, wall: '#4d4638', flatRoof: '#383228', allied: false });
      pushClean({ id: 'lm:hero:ebase', type: 'enemyBase', kind: 'Enemy Forward Base', x: hx - 1200, z: hz + 950, sc: 109, rot: 0, w: 95, d: 95, h: 42, maxHp: 140, points: 420, wall: '#6e6a5c', flatRoof: '#4a4e42', allied: false });
    }
  }
  const slotCount = 5;
  for (let slot = 0; slot < slotCount; slot++) {
    const sc = Math.abs(baseCode * (slot + 1) + slot * 919);
    const x = sx * sectorSize + 700 + (sc % 5000);
    const z = sz * sectorSize + 700 + ((sc * 11) % 5000);
    const overOcean = isOverOcean(x, z);
    if (currentMap.id === 'antarctica') {
      if (homeBase && Math.hypot(x - homeBase.x, z - homeBase.z) < 900) continue;
      const id = `lm:${sx}:${sz}:${slot}`;
      const rot = (sc % 628) / 100;
      if (overOcean && slot % 2 === 1) {
        // Flat drifting polar sea-ice floes floating in the dark Antarctic ocean!
        out.push({ id, type: 'icefloe', kind: 'Sea Ice Floe', x, z, sc, rot, w: 85, d: 85, h: 3, maxHp: 40, points: 60, wall: '#eaf6fc', flatRoof: '#f4fbff', allied: false });
      } else {
        out.push({ id, type: 'glacier', kind: overOcean ? 'Ocean Iceberg' : 'Ice Glacier', x, z, sc, rot, w: 78, d: 78, h: overOcean ? 95 : 165, maxHp: 90, points: 180, wall: '#d8f1ff', flatRoof: '#f2fbff', allied: false });
      }
      continue;
    }
    if (overOcean || !isDryLand(x, z, 55) || airbaseAt({ x, z }, 160)) continue;
    if (Math.abs(x - riverCenter(z)) < 420 || isOverLake(x, z)) continue;
    if (Math.hypot(x - site.x, z - site.z) < (site.base ? 1150 : 1050)) continue;
    if (homeBase && Math.hypot(x - homeBase.x, z - homeBase.z) < 1050) continue;
    if (out.some(o => Math.hypot(x - o.x, z - o.z) < (o.type === 'taipei101' ? 380 : o.w + 140))) continue;
    const id = `lm:${sx}:${sz}:${slot}`;
    const rot = (sc % 628) / 100;
    if (currentMap.id === 'tokyo') {
      if (slot === 0) out.push({ id, type: 'imperialPalace', kind: 'Japanese Temple', x, z, sc, rot, w: 84, d: 84, h: 78, maxHp: 110, points: 320, wall: '#f0ece2', flatRoof: '#2f3a40', allied: false });
      else if (slot === 1) out.push({ id, type: 'tokyotower', kind: 'Tokyo Tower', x, z, sc, rot, w: 54, d: 54, h: 310, maxHp: 130, points: 420, wall: '#e04235', flatRoof: '#f4f6f8', allied: false });
      else out.push({ id, type: 'radar', kind: 'Radar Station', x, z, sc, rot, w: 28, d: 22, h: 88, maxHp: 24, points: 160, wall: '#dce2e6', flatRoof: '#d4483b', allied: false });
    } else if (currentMap.id === 'cherryblossom') {
      if (slot <= 1) out.push({ id, type: 'imperialPalace', kind: 'Sakura Shrine', x, z, sc, rot, w: 78, d: 78, h: 72, maxHp: 90, points: 260, wall: '#f2ece2', flatRoof: '#b8382c', allied: false });
      else out.push({ id, type: 'windmill', kind: 'Wind Turbine', x, z, sc, rot, w: 16, d: 16, h: 110, maxHp: 16, points: 140, wall: '#e2e8ec', flatRoof: '#f2f6f8', allied: false });
    } else if (currentMap.id === 'india') {
      if (slot === 0) out.push({ id, type: 'tajmahal', kind: 'Taj Mahal Monument', x, z, sc, rot, w: 108, d: 108, h: 98, maxHp: 160, points: 480, wall: '#f4f0e8', flatRoof: '#e8e2d6', allied: false });
      else if (slot === 1) out.push({ id, type: 'radar', kind: 'Radar Station', x, z, sc, rot, w: 28, d: 22, h: 88, maxHp: 24, points: 160, wall: '#dce2e6', flatRoof: '#d4483b', allied: false });
      else out.push({ id, type: 'wreck', kind: 'Plane Wreck', x, z, sc, rot, w: 26, d: 26, h: 16, maxHp: 12, points: 90, wall: '#4d5459', flatRoof: '#33383b', allied: false });
    } else if (currentMap.id === 'manhattan') {
      if (slot === 0) out.push({ id, type: 'empirestate', kind: 'Empire State Tower', x, z, sc, rot, w: 62, d: 62, h: 410, maxHp: 200, points: 600, wall: '#c6bfb2', flatRoof: '#dce2e6', allied: false });
      else if (slot === 1) out.push({ id, type: 'radar', kind: 'Radar Station', x, z, sc, rot, w: 28, d: 22, h: 88, maxHp: 24, points: 160, wall: '#dce2e6', flatRoof: '#d4483b', allied: false });
      else out.push({ id, type: 'wreck', kind: 'Plane Wreck', x, z, sc, rot, w: 26, d: 26, h: 16, maxHp: 12, points: 90, wall: '#4d5459', flatRoof: '#33383b', allied: false });
    } else if (currentMap.id === 'taipei') {
      if (slot === 0) out.push({ id, type: 'taipei101', kind: 'Taipei 101', x, z, sc, rot, w: 60, d: 60, h: 450, maxHp: 200, points: 650, wall: '#5e968f', flatRoof: '#82bab2', allied: false });
      else if (slot === 1) out.push({ id, type: 'imperialPalace', kind: 'Taiwan Temple', x, z, sc, rot, w: 72, d: 72, h: 64, maxHp: 90, points: 260, wall: '#f0e6d2', flatRoof: '#c4462c', allied: false });
      else out.push({ id, type: 'radar', kind: 'Radar Station', x, z, sc, rot, w: 28, d: 22, h: 88, maxHp: 24, points: 160, wall: '#dce2e6', flatRoof: '#d4483b', allied: false });
    } else if (currentMap.id === 'volcanic') {
      if (slot === 0) out.push({ id, type: 'volcano', kind: 'Volcanic Cone', x, z, sc, rot, w: 180, d: 180, h: 260, maxHp: 9999, points: 0, wall: '#3a3430', flatRoof: '#ff521a', allied: false });
      else if (slot === 1) out.push({ id, type: 'radar', kind: 'Radar Station', x, z, sc, rot, w: 28, d: 22, h: 88, maxHp: 24, points: 160, wall: '#dce2e6', flatRoof: '#d4483b', allied: false });
      else out.push({ id, type: 'wreck', kind: 'Plane Wreck', x, z, sc, rot, w: 26, d: 26, h: 16, maxHp: 12, points: 90, wall: '#4d5459', flatRoof: '#33383b', allied: false });
    } else if (currentMap.id === 'battlefield') {
      if (slot <= 1) out.push({ id, type: 'trench', kind: 'Frontline Trench', x, z, sc, rot, w: 110, d: 70, h: 12, maxHp: 60, points: 190, wall: '#4d4638', flatRoof: '#383228', allied: false });
      else if (slot <= 3) out.push({ id, type: 'enemyBase', kind: 'Enemy Bunker Base', x, z, sc, rot, w: 88, d: 88, h: 38, maxHp: 120, points: 340, wall: '#6e6a5c', flatRoof: '#4a4e42', allied: false });
      else out.push({ id, type: 'wreck', kind: 'Plane Wreck', x, z, sc, rot, w: 26, d: 26, h: 16, maxHp: 12, points: 90, wall: '#4d5459', flatRoof: '#33383b', allied: false });
    } else if (slot === 0) {
      out.push({ id, type: 'wreck', kind: 'Plane Wreck', x, z, sc, rot, w: 26, d: 26, h: 16, maxHp: 12, points: 90, wall: '#4d5459', flatRoof: '#33383b', allied: false });
    } else if (slot === 1) {
      out.push({ id, type: 'radar', kind: 'Radar Station', x, z, sc, rot, w: 28, d: 22, h: 88, maxHp: 24, points: 160, wall: '#dce2e6', flatRoof: '#d4483b', allied: false });
    } else if (currentMap.id === 'desert') {
      out.push({ id, type: 'pyramid', kind: 'Desert Pyramid', x, z, sc, rot, w: 62, d: 62, h: 86, maxHp: 52, points: 220, wall: '#c4a26d', flatRoof: '#d2b27c', allied: false });
    } else {
      out.push({ id, type: 'windmill', kind: 'Wind Turbine', x, z, sc, rot, w: 16, d: 16, h: 110, maxHp: 16, points: 140, wall: '#e2e8ec', flatRoof: '#f2f6f8', allied: false });
    }
  }
  return out;
}

function nearbyDestructibles(origin, onlyAllied = false, includeAllied = false) {
  const targets = [];
  for (const site of sitesAround(origin)) {
    if (Math.hypot(site.x - origin.x, site.z - origin.z) > 2600) continue;
    for (const s of siteStructures(site)) {
      if (destroyedObjects.has(s.id)) continue;
      if (onlyAllied ? !s.allied : (!includeAllied && s.allied)) continue;
      const hp = objectHealth.get(s.id) ?? s.maxHp;
      const frac = hp / s.maxHp;
      const stageH = frac > 0.75 ? s.h : frac > 0.5 ? s.h * 0.78 : frac > 0.25 ? s.h * 0.52 : s.h * 0.28;
      const ground = terrainHeight(s.x, s.z);
      targets.push({
        ...s, site,
        minX: s.x - s.w - 1.5, maxX: s.x + s.w + 1.5,
        minY: ground - 2, maxY: ground + stageH + 2,
        minZ: s.z - s.d - 1.5, maxZ: s.z + s.d + 1.5,
      });
    }
  }
  if (!onlyAllied) {
    // Destructible map landmarks (wind turbines, radar stations, pyramids, plane wrecks)
    const sx0 = Math.floor(origin.x / sectorSize), sz0 = Math.floor(origin.z / sectorSize);
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        for (const lm of sectorLandmarks(sx0 + dx, sz0 + dz)) {
          if (destroyedObjects.has(lm.id)) continue;
          if (Math.hypot(lm.x - origin.x, lm.z - origin.z) > 2400) continue;
          const ground = terrainHeight(lm.x, lm.z);
          if (lm.type === 'volcano' || lm.type === 'pyramid' || lm.type === 'glacier') {
            const r = lm.type === 'volcano' ? lm.w * 0.72 : lm.w * 0.68;
            targets.push({
              ...lm, site: null,
              minX: lm.x - r, maxX: lm.x + r,
              minY: ground - 2, maxY: ground + lm.h * 0.85,
              minZ: lm.z - r, maxZ: lm.z + r,
            });
          } else {
            const cs = Math.cos(lm.rot), sn = Math.sin(lm.rot);
            for (const [cx, cz, hw, hd, y0, y1] of landmarkLocalBoxes(lm)) {
              const wx = lm.x + cx * cs + cz * sn, wz = lm.z + cz * cs - cx * sn;
              const rx = Math.abs(hw * cs) + Math.abs(hd * sn) + 1.5;
              const rz = Math.abs(hw * sn) + Math.abs(hd * cs) + 1.5;
              targets.push({
                ...lm, site: null,
                minX: wx - rx, maxX: wx + rx,
                minY: ground + y0 - 1, maxY: ground + y1 + 1.5,
                minZ: wz - rz, maxZ: wz + rz,
              });
            }
          }
        }
      }
    }
    // Destructible trees within gun/missile range!
    const tx0 = Math.floor(origin.x / terrainCell), tz0 = Math.floor(origin.z / terrainCell);
    for (let dz = -2; dz <= 2; dz++) {
      for (let dx = -2; dx <= 2; dx++) {
        for (const tree of tileTrees(tx0 + dx, tz0 + dz)) {
          if (Math.hypot(tree.x - origin.x, tree.z - origin.z) > 1050) continue;
          const ground = terrainHeight(tree.x, tree.z);
          const r = tree.size * 0.34;
          targets.push({
            id: tree.id, kind: 'Tree', x: tree.x, z: tree.z, h: tree.size,
            w: r, d: r, maxHp: 3, points: 25, wall: currentMap.treeCanopy[0], flatRoof: currentMap.treeTrunk,
            allied: false, critical: false, site: null,
            minX: tree.x - r - 1.5, maxX: tree.x + r + 1.5,
            minY: ground - 1, maxY: ground + tree.size + 1,
            minZ: tree.z - r - 1.5, maxZ: tree.z + r + 1.5,
          });
        }
      }
    }
  }
  return targets;
}

function firstStructureHit(start, end, targets) {
  let closest = Infinity, hit = null;
  for (const obj of targets) {
    const entry = segmentBoxEntry(start, end, obj);
    if (entry < closest) { closest = entry; hit = obj; }
  }
  return hit;
}

function damageStructure(obj, damage, impactPoint, byPlayer = true) {
  if (destroyedObjects.has(obj.id)) return;
  const currentHp = objectHealth.get(obj.id) ?? obj.maxHp;
  const prevFrac = currentHp / obj.maxHp;
  const nextHp = Math.max(0, currentHp - damage);
  const nextFrac = nextHp / obj.maxHp;
  objectHealth.set(obj.id, nextHp);
  const baseY = terrainHeight(obj.x, obj.z);
  const pct = Math.ceil(nextFrac * 100);
  if (nextHp > 0) {
    burst(impactPoint, '#ffdbc2', 6, false);
    spawnBuildingDebris(impactPoint.x, impactPoint.y, impactPoint.z, obj.wall, 2, false);
    if (obj.allied) {
      if (byPlayer) {
        const penalty = Math.max(15, Math.round(damage * 15));
        score = Math.max(0, score - penalty);
        hud();
        showNotice(`FRIENDLY FIRE! DAMAGED ALLIED ${obj.kind.toUpperCase()} (${pct}%)  -${penalty}`, 2.2, '#ff6e5e');
      } else {
        showNotice(`ALLIED ${obj.kind.toUpperCase()} UNDER ATTACK (${pct}%)`, 2.2, '#ff6e5e');
      }
      return;
    }
    if (prevFrac > 0.75 && nextFrac <= 0.75) {
      burst({ x: obj.x, y: baseY + obj.h * 0.9, z: obj.z }, '#ff9d4f', 20, true);
      spawnBuildingDebris(obj.x, baseY + obj.h * 0.88, obj.z, obj.roof ?? obj.flatRoof, 8, true);
      hitNotice = { text: `${obj.kind.toUpperCase()} ROOF COLLAPSED (${pct}%)`, until: elapsed + 2.0 };
    } else if (prevFrac > 0.5 && nextFrac <= 0.5) {
      burst({ x: obj.x, y: baseY + obj.h * 0.65, z: obj.z }, '#ff8d3d', 26, true);
      spawnBuildingDebris(obj.x, baseY + obj.h * 0.65, obj.z, obj.wall, 11, true);
      hitNotice = { text: `${obj.kind.toUpperCase()} UPPER SECTION COLLAPSED (${pct}%)`, until: elapsed + 2.0 };
    } else if (prevFrac > 0.25 && nextFrac <= 0.25) {
      burst({ x: obj.x, y: baseY + obj.h * 0.4, z: obj.z }, '#ff7b2e', 30, true);
      spawnBuildingDebris(obj.x, baseY + obj.h * 0.42, obj.z, obj.wall, 13, true);
      hitNotice = { text: `${obj.kind.toUpperCase()} CRITICAL (${pct}%)`, until: elapsed + 2.0 };
    } else {
      hitNotice = { text: `${obj.kind.toUpperCase()} HIT (${pct}%)`, until: elapsed + 1.3 };
    }
    return;
  }
  destroyedObjects.add(obj.id);
  burst({ x: obj.x, y: baseY + obj.h * 0.35, z: obj.z }, '#ff9442', 48, true);
  playExplosion(true);
  spawnBuildingDebris(obj.x, baseY + obj.h * 0.35, obj.z, obj.wall, 16, true);
  if (obj.allied) {
    if (byPlayer) {
      score = Math.max(0, score - obj.points);
      killNotice = { text: `FRIENDLY FIRE! ALLIED ${obj.kind.toUpperCase()} DESTROYED  -${obj.points}`, until: elapsed + 3.2 };
      showNotice(`PENALTY -${obj.points} PTS · DON'T SHOOT ALLIED AIRBASE!`, 3.2, '#ff5c5c');
    } else {
      showNotice(`ALLIED ${obj.kind.toUpperCase()} DESTROYED!`, 3.0, '#ff7d6b');
    }
    const baseLabel = obj.site?.outpost ? 'MILITARY BASE' : 'AIRBASE';
    if ((obj.site?.base || obj.site?.outpost) && !destroyedBases.has(obj.baseKey)) {
      const remaining = siteStructures(obj.site).filter(s => s.critical && !destroyedObjects.has(s.id));
      if (remaining.length === 0) {
        destroyedBases.add(obj.baseKey);
        if (byPlayer) {
          score = Math.max(0, score - 500);
          killNotice = { text: `ALLIED ${baseLabel} DESTROYED BY FRIENDLY FIRE!  -500`, until: elapsed + 4.5 };
          showNotice(`ALLIED ${baseLabel} DESTROYED — -500 PTS PENALTY!`, 4.5, '#ff4757');
        } else {
          showNotice(`ALLIED ${baseLabel} DESTROYED BY ENEMY!`, 4.5, '#ff5c5c');
        }
      }
    }
    hud();
    return;
  }
  score += obj.points;
  killNotice = { text: `${obj.kind.toUpperCase()} DESTROYED  +${obj.points}`, until: elapsed + 2.6 };
  if ((obj.site?.base || obj.site?.outpost) && !obj.site.allied && !destroyedBases.has(obj.baseKey)) {
    const baseLabel = obj.site?.outpost ? 'MILITARY BASE' : 'AIRBASE';
    const remaining = siteStructures(obj.site).filter(s => s.critical && !destroyedObjects.has(s.id));
    if (remaining.length === 0) {
      destroyedBases.add(obj.baseKey);
      score += 600;
      killNotice = { text: `ENEMY ${baseLabel} DESTROYED  +600`, until: elapsed + 4.2 };
      showNotice(`ENEMY ${baseLabel} NEUTRALIZED`, 3.6, '#ffe08a');
    }
  }
  hud();
}

function updateGroundFire(dt) {
  if (diffCfg().freeFlight) return;
  groundFire -= dt;
  if (groundFire <= 0) {
    const base = nearestBase(player, 1050, false);
    const aaaDead = base && destroyedObjects.has(`${siteKey(base)}:aaa`);
    const origin = base && !aaaDead && { x: base.x + 100, y: terrainHeight(base.x + 100, base.z + 115) + 15, z: base.z + 115 };
    if (!origin || range(origin, player) > 1120) { groundFire = 0.2; }
    else {
      const aim = offset(player, heading(player.yaw, player.pitch), 96);
      const bearing = Math.atan2(aim.x - origin.x, aim.z - origin.z);
      const pitch = Math.atan2(aim.y - origin.y, Math.hypot(aim.x - origin.x, aim.z - origin.z));
      shots.push({ ...origin, direction: heading(bearing, pitch), speed: 1150, life: 1.6, friendly: false, ground: true, gun: guns.cannon });
      groundFire = 2.6;
    }
  }
  alliedFire -= dt;
  if (alliedFire <= 0) {
    let fired = false;
    for (const enemy of enemies) {
      if (!enemy.hp || enemy.falling) continue;
      const base = nearestBase(enemy, 1250, true);
      if (!base || destroyedObjects.has(`${siteKey(base)}:aaa`)) continue;
      const origin = { x: base.x + 100, y: terrainHeight(base.x + 100, base.z + 115) + 15, z: base.z + 115 };
      const aim = offset(enemy, heading(enemy.yaw, enemy.pitch), 90);
      const bearing = Math.atan2(aim.x - origin.x, aim.z - origin.z);
      const pitch = Math.atan2(aim.y - origin.y, Math.hypot(aim.x - origin.x, aim.z - origin.z));
      shots.push({ ...origin, direction: heading(bearing, pitch), speed: 1280, life: 1.6, friendly: true, ground: true, gun: guns.cannon });
      fired = true;
      break;
    }
    alliedFire = fired ? 2.1 : 0.3;
  }
}

function riverColumn(z) {
  return Math.round(Math.sin(z * 0.25 + mapSeed * 0.13) * 2.1);
}

function oceanCoastRadius(worldX, worldZ) {
  if (!currentMap.oceanRadius) return Infinity;
  const ang = Math.atan2(worldZ, worldX);
  return currentMap.oceanRadius + Math.sin(ang * 5 + mapSeed * 0.13) * 560 + Math.cos(ang * 3 - mapSeed * 0.09) * 410;
}

function isOverOcean(worldX, worldZ) {
  if (!currentMap.oceanRadius) return false;
  return Math.hypot(worldX, worldZ) > oceanCoastRadius(worldX, worldZ);
}

function hill(x, z) {
  const key = x * 100003 + z;
  const cached = hillCache.get(key);
  if (cached !== undefined) return cached;
  const worldX = x * terrainCell, worldZ = z * terrainCell;
  // Ocean border maps (Taiwan, Florida, Manhattan, Volcanic Island, Tokyo Bay, Antarctica)
  let coastFade = 1;
  if (currentMap.oceanRadius) {
    const coastR = oceanCoastRadius(worldX, worldZ);
    const distC = Math.hypot(worldX, worldZ);
    if (distC >= coastR) {
      if (hillCache.size > 35000) hillCache.clear();
      hillCache.set(key, 0);
      return 0;
    }
    coastFade = clamp((coastR - distC) / 960, 0, 1);
  }
  // Carve a wide, clean riverbed valley & smooth lake basins so terrain never pokes into water
  const distFromRiver = Math.abs(worldX - riverCenter(worldZ));
  let valley = (currentMap.oceanRadius ? 1 : (distFromRiver <= 480 ? 0 : clamp((distFromRiver - 480) / 760, 0, 1))) * coastFade;
  const sx = Math.floor(worldX / sectorSize), sz = Math.floor(worldZ / sectorSize);
  const lake = sectorLake(sx, sz);
  if (lake && !currentMap.oceanRadius) {
    const ld = Math.hypot((worldX - lake.x) / lake.rx, (worldZ - lake.z) / lake.rz);
    const lakeValley = ld <= 1.15 ? 0 : clamp((ld - 1.15) / 0.85, 0, 1);
    valley = Math.min(valley, lakeValley);
  }
  const site = sectorSite(sx, sz);
  const rolling = 72 + Math.sin(x * 0.52 + z * 0.28 + mapSeed * 0.11) * 44 + Math.cos(z * 0.48 - x * 0.31 + mapSeed * 0.07) * 32;
  // Dramatic higher alpine mountain ranges rising naturally out of the rolling hills
  const ridgeWave = Math.abs(Math.sin(x * 0.13 + z * 0.09 + mapSeed * 0.03) * Math.cos(z * 0.11 - x * 0.08 + mapSeed * 0.05));
  const mountain = ridgeWave > 0.36 ? Math.pow((ridgeWave - 0.36) / 0.64, 1.48) * 760 : 0;
  const rawHeight = valley * (rolling + mountain) * currentMap.hillScale;
  const flattenSite = (site.base || site.outpost) ? 1 - clamp((Math.hypot(worldX - site.x, worldZ - site.z) - (site.base ? 1100 : 320)) / 620, 0, 1) : 0;
  const flattenHome = homeBase ? 1 - clamp((Math.hypot(worldX - homeBase.x, worldZ - homeBase.z) - 1100) / 690, 0, 1) : 0;
  const flatten = (!currentMap.oceanRadius && distFromRiver <= 440) ? 0 : Math.max(flattenSite, flattenHome) * coastFade;
  const baseElevation = (currentMap.urban || currentMap.coastal) ? 20 : 42;
  const val = rawHeight + (baseElevation - rawHeight) * flatten;
  if (hillCache.size > 35000) hillCache.clear();
  hillCache.set(key, val);
  return val;
}

function terrainHeight(worldX, worldZ) {
  const x = Math.floor(worldX / terrainCell), z = Math.floor(worldZ / terrainCell);
  const u = worldX / terrainCell - x, v = worldZ / terrainCell - z;
  const a = hill(x,z), b = hill(x+1,z), c = hill(x+1,z+1), d = hill(x,z+1);
  return u >= v ? a + u * (b-a) + v * (c-b) : a + v * (d-a) + u * (c-d);
}

function addWorldFace(faces, vertices, color, camera, alpha = 1, shade = 1, bias = 0, mat = 2, shadow = false) {
  if (shadow && !settings.shadows) return;
  const vertical = Math.abs(vertices[0].y - (vertices[2]?.y ?? vertices[1].y)) > 2.5;
  let minY = Infinity, maxY = -Infinity;
  if (vertical && !shadow && mat !== 7) {
    for (const v of vertices) {
      if (v.y < minY) minY = v.y;
      if (v.y > maxY) maxY = v.y;
    }
  }
  const spanY = Math.max(1, maxY - minY);
  const local = vertices.map((vertex, i) => {
    const p = cameraPoint(vertex, camera);
    if (shadow) {
      p.u = vertex.u ?? (i === 1 || i === 2 ? 1 : 0);
      p.v = vertex.v ?? (i >= 2 ? 1 : 0);
      p.ao = 1;
    } else if (vertex.u !== undefined) {
      p.u = vertex.u; p.v = vertex.v; p.ao = vertex.ao ?? 1;
    } else if (vertical) {
      p.u = vertex.x + vertex.z; p.v = vertex.y;
      // Ground-contact Ambient Occlusion darkening at building/tower/tree bases
      const hFrac = clamp((vertex.y - minY) / spanY, 0, 1);
      p.ao = vertex.ao ?? (mat !== 7 ? 0.58 + 0.42 * Math.pow(hFrac, 0.55) : 1);
    } else {
      p.u = vertex.x; p.v = vertex.z; p.ao = vertex.ao ?? 1;
    }
    return p;
  });
  const clipped = clipGround(local);
  if (clipped.length < 3) return;
  faces.push({ points: clipped.map(project), color, alpha, shade, bias, mat, shadow, depth: local.reduce((sum, p) => sum + p.depth, 0) / local.length });
}

const treeRing = [
  { x: 1, z: 0 }, { x: 0, z: 1 }, { x: -1, z: 0 }, { x: 0, z: -1 },
];

function treeAt(x, z, size, camera, faces) {
  const y = terrainHeight(x, z);
  const foot = cameraPoint({ x, y, z }, camera);
  if (foot.depth < 38 || foot.depth > 4600 || Math.abs(foot.x) > foot.depth * 1.42 + size) return;
  const span = size * 0.27;
  const base = y + size * 0.30;
  // Distant tree LOD: fast 2-triangle pine silhouette (4x fewer faces for distant forests, smoother FPS at long range!)
  if (foot.depth > 820) {
    addWorldFace(faces, [
      { x: x - span, y: base, z }, { x: x + span, y: base, z }, { x, y: base + size * 0.85, z },
    ], currentMap.treeCanopy[0], camera, 1, 1, 0, 6);
    addWorldFace(faces, [
      { x, y: base, z: z - span }, { x, y: base, z: z + span }, { x, y: base + size * 0.85, z },
    ], currentMap.treeCanopy[1], camera, 1, 1, 0, 6);
    return;
  }
  const ground = y - 1.2;
  // Soft directional ground cast shadow for near trees
  const sdx = size * 0.48, sdz = -size * 0.36;
  addWorldFace(faces, [
    { x: x - span * 0.65, y: y + 0.9, z, u: 0.2, v: 0.5 },
    { x: x + span * 0.65, y: y + 0.9, z, u: 0.8, v: 0.5 },
    { x: x + sdx + span * 0.25, y: y + 0.9, z: z + sdz, u: 0.5, v: 0.95 },
    { x: x + sdx - span * 0.25, y: y + 0.9, z: z + sdz, u: 0.5, v: 0.05 },
  ], '#0e1314', camera, 0.38, 1, 0.14, 9, true);
  for (let i = 0; i < 4; i++) {
    const a = treeRing[i], b = treeRing[(i + 1) & 3];
    const trunk = (p, h) => ({ x: x + p.x * 2.1, y: h, z: z + p.z * 2.1 });
    addWorldFace(faces, [trunk(a, ground), trunk(b, ground), trunk(b, base + 3), trunk(a, base + 3)], currentMap.treeTrunk, camera, 1, 1, 0, 6);
    for (const [lift, flare, height] of [[0, 1, 0.56], [0.24, 0.78, 0.50], [0.46, 0.52, 0.42]]) {
      const edge = p => ({ x: x + p.x * span * flare, y: base + size * lift, z: z + p.z * span * flare });
      addWorldFace(faces, [edge(a), edge(b), { x, y: base + size * (lift + height), z }], i < 2 ? currentMap.treeCanopy[0] : currentMap.treeCanopy[1], camera, 1, 1, 0, 6);
    }
    // Distinct 3D overhanging leaf clusters jutting out around the crown
    if (foot.depth < 720) {
      const lx = x + a.x * span * 0.85, lz = z + a.z * span * 0.85, ly = base + size * 0.22;
      const lr = span * 0.36;
      addWorldFace(faces, [
        { x: lx - lr, y: ly, z: lz }, { x: lx + lr, y: ly, z: lz }, { x: lx, y: ly + lr * 1.15, z: lz + lr * 0.6 },
      ], currentMap.treeCanopy[i % 2], camera, 1, 1.05, 0, 6);
    }
  }
}

function grassAt(x, z, seed, camera, faces) {
  const y = terrainHeight(x, z);
  const foot = cameraPoint({ x, y, z }, camera);
  if (foot.depth < 30 || foot.depth > 1150 || Math.abs(foot.x) > foot.depth * 1.42 + 12) return;
  const palette = currentMap.grass;
  const h = 5.0 + (seed % 5);
  const w = 3.2 + (seed % 3) * 0.6;
  const col = palette[seed % palette.length];
  const col2 = palette[(seed + 1) % palette.length];
  const gy = y + 0.2;
  addWorldFace(faces, [
    { x: x - w, y: gy, z }, { x: x + w, y: gy, z }, { x: x + 0.8, y: gy + h, z: z + 0.9 },
  ], col, camera, 1, 1, 0.04, 6);
  addWorldFace(faces, [
    { x, y: gy, z: z - w }, { x, y: gy, z: z + w }, { x: x - 0.7, y: gy + h * 0.92, z: z + 0.6 },
  ], col2, camera, 1, 0.94, 0.04, 6);
}

function drawGroundTargets(camera, faces) {
  for (const unit of groundTargets) {
    if (unit.hp <= 0) continue;
    const dist = Math.hypot(unit.x - camera.x, unit.z - camera.z);
    if (dist > 3400) continue;
    const localPt = cameraPoint(unit, camera);
    if (localPt.depth < nearPlane) continue;
    const { x, y, z, hullYaw, turretYaw } = unit;
    const hc = Math.cos(hullYaw), hs = Math.sin(hullYaw);
    const tc = Math.cos(turretYaw), ts = Math.sin(turretYaw);
    const hullBox = (cx, cy, cz, hx, hy, hz, color, mat = 5) => {
      const p = (lx, ly, lz) => ({ x: x + (cx + lx) * hc + (cz + lz) * hs, y: y + cy + ly, z: z + (cz + lz) * hc - (cx + lx) * hs });
      addWorldFace(faces, [p(-hx, hy, -hz), p(hx, hy, -hz), p(hx, hy, hz), p(-hx, hy, hz)], color, camera, 1, 1.06, 0, mat);
      addWorldFace(faces, [p(-hx, -hy, hz), p(hx, -hy, hz), p(hx, hy, hz), p(-hx, hy, hz)], color, camera, 1, 0.92, 0, mat);
      addWorldFace(faces, [p(-hx, -hy, -hz), p(-hx, -hy, hz), p(-hx, hy, hz), p(-hx, hy, -hz)], color, camera, 1, 0.85, 0, mat);
      addWorldFace(faces, [p(hx, -hy, hz), p(hx, -hy, -hz), p(hx, hy, -hz), p(hx, hy, hz)], color, camera, 1, 0.96, 0, mat);
    };
    const turretBox = (cx, cy, cz, hx, hy, hz, color, mat = 5) => {
      const p = (lx, ly, lz) => ({ x: x + (cx + lx) * tc + (cz + lz) * ts, y: y + cy + ly, z: z + (cz + lz) * tc - (cx + lx) * ts });
      addWorldFace(faces, [p(-hx, hy, -hz), p(hx, hy, -hz), p(hx, hy, hz), p(-hx, hy, hz)], color, camera, 1, 1.08, 0, mat);
      addWorldFace(faces, [p(-hx, -hy, hz), p(hx, -hy, hz), p(hx, hy, hz), p(-hx, hy, hz)], color, camera, 1, 0.92, 0, mat);
      addWorldFace(faces, [p(-hx, -hy, -hz), p(-hx, -hy, hz), p(-hx, hy, hz), p(-hx, hy, -hz)], color, camera, 1, 0.85, 0, mat);
      addWorldFace(faces, [p(hx, -hy, hz), p(hx, -hy, -hz), p(hx, hy, -hz), p(hx, hy, hz)], color, camera, 1, 0.96, 0, mat);
    };
    // Cast shadow beneath vehicle
    addWorldFace(faces, [
      { x: x - 11, y: y + 0.9, z: z - 14, u: 0.1, v: 0.1 }, { x: x + 13, y: y + 0.9, z: z - 14, u: 0.9, v: 0.1 },
      { x: x + 15, y: y + 0.9, z: z + 12, u: 0.9, v: 0.9 }, { x: x - 9, y: y + 0.9, z: z + 12, u: 0.1, v: 0.9 },
    ], '#0d1214', camera, 0.45, 1, 0.14, 9, true);
    if (unit.kind === 'supplyTruck') {
      // Moving 6-wheel Military Supply Truck (Allied blue-stripe or Enemy olive-drab cargo truck)
      const cabCol = unit.allied ? '#476e8c' : '#55614a';
      const tarpCol = unit.allied ? '#6e94ad' : '#787e64';
      const stripeCol = unit.allied ? '#5ec2ff' : '#d68f45';
      for (const wz of [-8.5, -1.5, 6.5]) {
        hullBox(-5.6, 1.8, wz, 1.2, 1.8, 2.0, '#1e2022', 3);
        hullBox(5.6, 1.8, wz, 1.2, 1.8, 2.0, '#1e2022', 3);
      }
      hullBox(0, 3.2, 0, 5.2, 1.2, 11.8, '#2d3133', 5);          // chassis
      hullBox(0, 6.0, 7.6, 4.8, 2.4, 3.6, cabCol, 5);           // armored cab
      hullBox(0, 6.8, 10.6, 4.2, 1.3, 0.9, '#7a9ab0', 1);       // windshield
      hullBox(0, 7.2, -3.2, 5.1, 3.3, 7.4, tarpCol, 0);         // covered cargo bed
      hullBox(0, 10.7, -3.2, 5.15, 0.35, 2.2, stripeCol, 0);    // IFF Allied/Enemy roof stripe
    } else if (unit.kind === 'tank') {
      // Main Battle Tank: armored tracks, sloped hull, rotating turret, long main gun barrel
      const hullCol = unit.allied ? '#426b8c' : '#55614a';
      const turCol = unit.allied ? '#5686ab' : '#626f55';
      hullBox(-7.5, 2.2, 0, 2.3, 2.2, 12.5, '#2b2d2a', 3);
      hullBox(7.5, 2.2, 0, 2.3, 2.2, 12.5, '#2b2d2a', 3);
      hullBox(0, 3.6, 0, 6.2, 2.2, 11.8, hullCol, 5);
      turretBox(0, 7.2, -0.5, 4.8, 2.0, 5.8, turCol, 5);
      turretBox(0, 7.6, 11.5, 0.75, 0.75, 8.5, '#3b4236', 5);
      if (unit.allied) turretBox(0, 9.3, -0.5, 2.8, 0.25, 2.8, '#5ee8ff', 0);
    } else if (unit.kind === 'aaBoat') {
      // Ocean AA Naval Warship / Corvette: pointed naval gray hull, white foam wake, armored bridge & rotating twin AA deck gun!
      const pHull = (lx, ly, lz) => ({ x: x + lx * hc + lz * hs, y: y + ly, z: z + lz * hc - lx * hs });
      // White frothy ocean wake trailing behind stern
      addWorldFace(faces, [pHull(-6.5, 0.3, -24), pHull(6.5, 0.3, -24), pHull(12, 0.3, -58), pHull(-12, 0.3, -58)], '#d8eef8', camera, 0.58, 1.08, 0.14, 7);
      // Pointed naval bow wedge + main steel hull
      hullBox(0, 3.2, -3, 7.6, 3.2, 22.0, '#4f5a64', 5);
      addWorldFace(faces, [pHull(-7.6, 6.4, 19), pHull(7.6, 6.4, 19), pHull(0, 7.4, 34)], '#64707a', camera, 1, 1.06, 0, 5);
      addWorldFace(faces, [pHull(-7.6, 0, 19), pHull(-7.6, 6.4, 19), pHull(0, 7.4, 34), pHull(0, 0.5, 34)], '#424c55', camera, 1, 0.90, 0, 5);
      addWorldFace(faces, [pHull(7.6, 6.4, 19), pHull(7.6, 0, 19), pHull(0, 0.5, 34), pHull(0, 7.4, 34)], '#55606a', camera, 1, 0.96, 0, 5);
      // Bridge superstructure + radar mast
      hullBox(0, 9.8, -4, 5.2, 3.8, 7.8, '#6e7a84', 5);
      hullBox(0, 14.8, -5, 2.2, 3.2, 2.2, '#5a656e', 5);
      hullBox(0, 18.2, -5, 4.4, 0.8, 0.6, '#d0d8de', 5);
      // Rotating forward twin-barrel AA deck turret
      turretBox(0, 8.2, 10.5, 3.2, 2.0, 3.6, '#3e4750', 5);
      turretBox(-1.1, 9.6, 16.5, 0.42, 0.42, 5.2, '#23282e', 5);
      turretBox(1.1, 9.6, 16.5, 0.42, 0.42, 5.2, '#23282e', 5);
    } else if (unit.kind === 'samSite') {
      // Battlefield Mobile SAM Missile Battery: armored tracked chassis, radar dish & elevated quad SAM missile rails!
      hullBox(-6.8, 2.2, 0, 2.0, 2.2, 12.2, '#262925', 3);
      hullBox(6.8, 2.2, 0, 2.0, 2.2, 12.2, '#262925', 3);
      hullBox(0, 4.6, 0, 5.8, 2.6, 11.8, '#4e5942', 5);
      turretBox(0, 8.4, -1.0, 4.2, 1.8, 4.6, '#5c664d', 5);
      // Quad white/red-tipped SAM missiles angled skyward
      for (const mx of [-2.4, -0.8, 0.8, 2.4]) {
        turretBox(mx, 11.6, 2.8, 0.55, 0.55, 6.2, '#e6ecee', 5);
        turretBox(mx, 12.0, 9.2, 0.48, 0.48, 1.1, '#d63a2e', 5);
      }
      turretBox(0, 12.2, -4.6, 3.8, 1.8, 0.5, '#96a098', 5);
    } else {
      // Mobile AA Gun Vehicle: armored carrier, radar dish & twin AA autocannons
      hullBox(-6.2, 2.0, 0, 1.8, 2.0, 11.5, '#292b28', 3);
      hullBox(6.2, 2.0, 0, 1.8, 2.0, 11.5, '#292b28', 3);
      hullBox(0, 4.2, 0, 5.4, 2.6, 11.0, '#636954', 5);
      turretBox(0, 8.0, -1.5, 3.8, 1.8, 4.0, '#505645', 5);
      turretBox(-1.4, 9.2, 5.8, 0.45, 0.45, 5.2, '#343830', 5);
      turretBox(1.4, 9.2, 5.8, 0.45, 0.45, 5.2, '#343830', 5);
      turretBox(0, 11.2, -3.5, 3.2, 1.4, 0.45, '#8b948c', 5);
    }
  }
}

function drawAircraftShadow(actor, model, camera, faces) {
  if (!actor.hp) return;
  const agl = actor.y - terrainHeight(actor.x, actor.z);
  if (agl > 740 || agl < -10) return;
  const alpha = clamp(0.52 * (1 - agl / 740), 0.06, 0.52);
  const sunShift = Math.max(0, agl) * 0.28;
  const sx = actor.x + sunShift * 0.48, sz = actor.z - sunShift * 0.36;
  const size = model.flightScale;
  const spread = 1 + agl / 1500;
  const bankSquash = Math.max(0.32, Math.abs(Math.cos(actor.bank)));
  const span = wingHalfSpan(actor, model) * size * spread * bankSquash;
  const nose = model.mesh[0][2] * size * spread;
  const tail = model.tailZ * size * spread;
  const sinY = Math.sin(actor.yaw), cosY = Math.cos(actor.yaw);
  const pt = (lx, lz, u, v) => {
    const wx = sx + lx * cosY + lz * sinY;
    const wz = sz + lz * cosY - lx * sinY;
    return { x: wx, y: terrainHeight(wx, wz) + 1.25, z: wz, u, v };
  };
  // Fuselage shadow
  addWorldFace(faces, [
    pt(0, nose, 0.5, 0.08), pt(5.5 * size, 10 * size, 0.65, 0.35),
    pt(6.5 * size, tail, 0.65, 0.92), pt(-6.5 * size, tail, 0.35, 0.92), pt(-5.5 * size, 10 * size, 0.35, 0.35),
  ], '#0b0f12', camera, alpha, 1, 0.32, 9, true);
  // Swept wing shadow
  addWorldFace(faces, [
    pt(-5 * size, 12 * size, 0.4, 0.35), pt(5 * size, 12 * size, 0.6, 0.35),
    pt(span, -16 * size, 0.95, 0.65), pt(span * 0.92, -25 * size, 0.92, 0.72),
    pt(-span * 0.92, -25 * size, 0.08, 0.72), pt(-span, -16 * size, 0.05, 0.65),
  ], '#0b0f12', camera, alpha * 0.92, 1, 0.31, 9, true);
  // Horizontal tail shadow
  const tSpan = span * 0.52;
  addWorldFace(faces, [
    pt(-5 * size, -30 * size, 0.4, 0.75), pt(5 * size, -30 * size, 0.6, 0.75),
    pt(tSpan, tail - 4 * size, 0.85, 0.92), pt(-tSpan, tail - 4 * size, 0.15, 0.92),
  ], '#0b0f12', camera, alpha * 0.85, 1, 0.3, 9, true);
}

function drawBuildingDebris(camera, faces) {
  for (const p of buildingDebris) {
    if (cameraPoint(p, camera).depth < nearPlane) continue;
    const s = p.size, c = Math.cos(p.yaw), sn = Math.sin(p.yaw);
    const v = (dx, dy, dz) => ({ x: p.x + dx * c - dz * sn, y: p.y + dy, z: p.z + dz * c + dx * sn });
    addWorldFace(faces, [v(-s, s, -s), v(s, s, -s), v(s, s, s), v(-s, s, s)], p.color, camera, 1, 1, 0, 8);
    addWorldFace(faces, [v(-s, -s, -s), v(s, -s, -s), v(s, s, -s), v(-s, s, -s)], '#383532', camera, 1, 0.85, 0, 8);
    addWorldFace(faces, [v(s, -s, -s), v(s, -s, s), v(s, s, s), v(s, s, -s)], p.color, camera, 1, 0.92, 0, 8);
  }
}

function siteRand(seed, index) {
  const v = Math.sin(seed * 12.9898 + index * 78.233) * 43758.5453;
  return v - Math.floor(v);
}

function drawSites(camera, faces) {
  const face = (vertices, color, bias = 0, mat = 3) => addWorldFace(faces, vertices, color, camera, 1, 1, bias, mat);
  const surface = (x, z, w, d, color, bias = 0.06, lift = 0.9, mat = 3) => face([[-w, -d], [w, -d], [w, d], [-w, d]].map(([a, b]) => ({ x: x + a, y: terrainHeight(x + a, z + b) + lift, z: z + b })), color, bias, mat);
  const patch = (cx, cz, radiusX, radiusZ, sides, color, seed, bias = 0.16, lift = 1.05, mat = 3) => {
    const pts = [];
    for (let i = 0; i < sides; i++) {
      const a = i * Math.PI * 2 / sides;
      const jitter = 0.65 + siteRand(seed, i + 1) * 0.65;
      const px = cx + Math.cos(a) * radiusX * jitter;
      const pz = cz + Math.sin(a) * radiusZ * jitter;
      pts.push({ x: px, y: terrainHeight(px, pz) + lift, z: pz });
    }
    face(pts, color, bias, mat);
  };
  const building = (s) => {
    const { x, z, w, d, h, wall, roof, flatRoof } = s;
    const ground = terrainHeight(x, z) - 5;
    const hp = objectHealth.get(s.id) ?? s.maxHp;
    const frac = destroyedObjects.has(s.id) ? 0 : hp / s.maxHp;
    if (frac <= 0) {
      // Charred crater & glowing smoldering rubble pile
      patch(x, z, w * 1.18, d * 1.18, 7, '#22211e', x * 13 + z * 7, 0.14, 1.0, 8);
      patch(x - w * 0.25, z + d * 0.15, w * 0.58, d * 0.52, 5, '#474540', x * 7 + z * 11, 0.18, 3.0, 8);
      patch(x + w * 0.3, z - d * 0.2, w * 0.48, d * 0.44, 5, '#595650', x * 19 + z * 3, 0.18, 2.4, 8);
      return;
    }
    if (s.isParkedPlane) {
      const ty = terrainHeight(x, z), py = ty + 3.0;
      const pBox = (bx, by, bz, hx, hy, hz, cTop, cSide, mat = 5) => {
        const pt = (lx, ly, lz) => ({ x: bx + lx, y: by + ly, z: bz + lz });
        addWorldFace(faces, [pt(-hx, hy, -hz), pt(hx, hy, -hz), pt(hx, hy, hz), pt(-hx, hy, hz)], cTop, camera, 1, 1.08, 0, mat);
        addWorldFace(faces, [pt(-hx, -hy, hz), pt(hx, -hy, hz), pt(hx, hy, hz), pt(-hx, hy, hz)], cSide, camera, 1, 0.94, 0, mat);
        addWorldFace(faces, [pt(hx, -hy, -hz), pt(-hx, -hy, -hz), pt(-hx, hy, -hz), pt(hx, hy, -hz)], cSide, camera, 1, 0.84, 0, mat);
        addWorldFace(faces, [pt(-hx, -hy, -hz), pt(-hx, -hy, hz), pt(-hx, hy, hz), pt(-hx, hy, -hz)], cSide, camera, 1, 0.88, 0, mat);
        addWorldFace(faces, [pt(hx, -hy, hz), pt(hx, -hy, -hz), pt(hx, hy, -hz), pt(hx, hy, hz)], cSide, camera, 1, 0.98, 0, mat);
      };
      addWorldFace(faces, [
        { x: x - 14, y: ty + 0.9, z: z - 14 }, { x: x + 14, y: ty + 0.9, z: z - 14 },
        { x: x + 14, y: ty + 0.9, z: z + 14 }, { x: x - 14, y: ty + 0.9, z: z + 14 },
      ], '#14181a', camera, 0.45, 1, 0.08, 9, true);
      // Parked enemy fighter facing the runway (-X)
      pBox(x, py, z, 12.5, 1.5, 2.2, wall, flatRoof, 5);
      pBox(x - 4.5, py + 2.0, z, 3.6, 1.2, 1.3, '#314954', '#263a44', 1);
      pBox(x + 1.5, py - 0.1, z, 3.8, 0.45, 13.5, wall, flatRoof, 5);
      pBox(x + 10.5, py + 0.2, z, 2.2, 0.4, 6.2, wall, flatRoof, 5);
      pBox(x + 10.0, py + 3.8, z, 2.8, 3.2, 0.45, flatRoof, wall, 5);
      return;
    }
    // Progressive structural height & jagged break profile as parts fall away
    const stageH = frac > 0.75 ? h : frac > 0.5 ? h * 0.78 : frac > 0.25 ? h * 0.52 : h * 0.28;
    const sdx = stageH * 0.5, sdz = -stageH * 0.38;
    const shadowPts = [
      { x: x - w, z: z - d, u: 0.15, v: 0.15 }, { x: x + w, z: z - d, u: 0.5, v: 0.15 },
      { x: x + w + sdx, z: z - d + sdz, u: 0.9, v: 0.35 }, { x: x + w + sdx, z: z + d + sdz, u: 0.9, v: 0.85 },
      { x: x - w + sdx, z: z + d + sdz, u: 0.45, v: 0.9 }, { x: x - w, z: z + d, u: 0.15, v: 0.75 },
    ].map(p => ({ x: p.x, y: terrainHeight(p.x, p.z) + 0.9, z: p.z, u: p.u, v: p.v }));
    addWorldFace(faces, shadowPts, '#0d1214', camera, 0.44, 1, 0.14, 9, true);
    const outline = [[-w, -d], [w, -d], [w, d], [-w, d]];
    const bottom = outline.map(([a, b]) => ({ x: x + a, y: ground, z: z + b }));
    // Uneven broken heights on damaged upper corners
    const cornerDrop = frac > 0.75 ? [0, 0, 0, 0] : [0, stageH * 0.18, stageH * 0.08, stageH * 0.24];
    const top = bottom.map((p, i) => ({ ...p, y: p.y + stageH - cornerDrop[i] }));
    const wallMat = frac <= 0.25 ? 8 : (s.wallMat ?? 4);
    const sideTint = frac <= 0.5 ? '#59554d' : wall;
    const shadedTint = frac <= 0.5 ? '#423f3a' : '#6d6c59';
    for (let i = 0; i < 4; i++) face([bottom[i], bottom[(i + 1) % 4], top[(i + 1) % 4], top[i]], i % 2 ? shadedTint : sideTint, 0, wallMat);
    if (frac > 0.75) {
      if (roof) {
        const ridge = [{ x, y: ground + stageH + 7, z: z - d }, { x, y: ground + stageH + 7, z: z + d }];
        face([top[0], top[3], ridge[1], ridge[0]], roof, 0, 5);
        face([ridge[0], ridge[1], top[2], top[1]], '#795647', 0, 5);
        face([top[0], ridge[0], top[1]], wall, 0, wallMat); face([top[3], top[2], ridge[1]], wall, 0, wallMat);
      } else {
        face(top, flatRoof, 0, 5);
        if (s.spire) {
          // Stepped Manhattan skyscraper crown + illuminated spire antenna
          const cw = w * 0.56, cd = d * 0.56, ch = 18;
          const cTopY = ground + stageH + ch;
          const cBase = [[-cw, -cd], [cw, -cd], [cw, cd], [-cw, cd]].map(([a, b]) => ({ x: x + a, y: ground + stageH, z: z + b }));
          const cTop = cBase.map(p => ({ ...p, y: cTopY }));
          for (let i = 0; i < 4; i++) face([cBase[i], cBase[(i + 1) % 4], cTop[(i + 1) % 4], cTop[i]], i % 2 ? '#596773' : '#8596a6', 0.04, 4);
          face(cTop, '#46525c', 0.04, 5);
          const sw = 1.6, tipY = cTopY + s.spire;
          face([{ x: x - sw, y: cTopY, z }, { x: x + sw, y: cTopY, z }, { x, y: tipY, z }], '#cbd6de', 0.06, 5);
          face([{ x, y: cTopY, z: z - sw }, { x, y: cTopY, z: z + sw }, { x, y: tipY, z }], '#aebac2', 0.06, 5);
          if (Math.sin(elapsed * 4 + x) > 0) {
            face([{ x: x - 2.2, y: tipY - 2, z }, { x: x + 2.2, y: tipY - 2, z }, { x, y: tipY + 2.8, z }], '#ff4a4a', 0.1, 5);
          }
        }
        if (s.awning) {
          // Colorful shop storefront awning projecting over the sidewalk
          const awY = ground + 9.5;
          face([{ x: x - w - 3.5, y: awY - 1.5, z: z - d - 3.5 }, { x: x + w + 3.5, y: awY - 1.5, z: z - d - 3.5 },
            { x: x + w + 3.5, y: awY + 1.2, z: z - d }, { x: x - w - 3.5, y: awY + 1.2, z: z - d }], s.awning, 0.08, 5);
          face([{ x: x - w - 3.5, y: awY + 1.2, z: z + d }, { x: x + w + 3.5, y: awY + 1.2, z: z + d },
            { x: x + w + 3.5, y: awY - 1.5, z: z + d + 3.5 }, { x: x - w - 3.5, y: awY - 1.5, z: z + d + 3.5 }], s.awning, 0.08, 5);
        }
      }
    } else {
      // Exposed scorched interior floor & fallen rubble apron around damaged building
      face(top, '#2d2b28', 0, 8);
      patch(x + w * 0.75, z + d * 0.4, w * 0.45, d * 0.35, 5, '#4c4944', x * 5 + z * 9, 0.17, 1.4, 8);
    }
  };
  const slabTones = ['#585d5c', '#505657', '#616460', '#4b5154', '#5c5e58'];
  for (const site of sitesAround(camera)) {
    const dist = Math.hypot(site.x - camera.x, site.z - camera.z);
    if (dist > (site.base ? 5600 : 8400)) continue;
    if (!site.home && !isDryLand(site.x, site.z, 35)) continue;
    if (cameraPoint({ x: site.x, y: 0, z: site.z }, camera).depth < -650) continue;
    const { x, z, seed } = site;
    if (site.base) {
      // Weathered concrete tarmac shoulder border
      surface(x, z, 42, 498, '#3f4445', 0.04, 0.85);
      // Segmented weathered concrete runway slabs with expansion seams
      const rows = 20, slabD = 490 / rows;
      for (let r = 0; r < rows; r++) {
        const cz = z - 490 + (r + 0.5) * slabD * 2;
        for (const col of [-1, 1]) {
          const cx = x + col * 18.5;
          const tone = slabTones[Math.floor(siteRand(seed, r * 3 + col + 7) * slabTones.length)];
          surface(cx, cz, 18.1, slabD - 0.55, tone, 0.08, 0.92);
        }
        // Dark expansion joint seam across runway
        surface(x, z - 490 + r * slabD * 2, 37, 0.45, '#2b2f31', 0.11, 0.96);
      }
      // Center longitudinal expansion joint
      surface(x, z, 0.45, 490, '#2b2f31', 0.11, 0.96);

      // Apron & taxiway concrete slabs
      surface(x + 98, z + 150, 66, 92, '#4a5051', 0.05, 0.88);
      surface(x + 48, z + 150, 18, 28, '#5a5f5d', 0.07, 0.92);
      for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 3; c++) {
          const tone = slabTones[(r * 3 + c + seed) % slabTones.length];
          surface(x + 56 + c * 42, z + 76 + r * 37, 20.3, 17.8, tone, 0.08, 0.93);
        }
      }

      // Faded runway markings (threshold piano keys, aiming bars, centerline, edge lines)
      for (const end of [-458, 458]) {
        for (let k = -3; k <= 3; k++) {
          if (k === 0) continue;
          surface(x + k * 9.2, z + end, 1.9, 17, '#c7cac0', 0.13, 1.0);
        }
      }
      for (const aimZ of [-355, 355]) {
        surface(x - 16, z + aimZ, 4.2, 20, '#c2c5ba', 0.13, 1.0);
        surface(x + 16, z + aimZ, 4.2, 20, '#c2c5ba', 0.13, 1.0);
      }
      for (let i = -4; i <= 4; i++) surface(x, z + i * 98, 1.35, 16, '#cccfc3', 0.13, 1.0);
      for (const side of [-34.5, 34.5]) surface(x + side, z, 0.85, 486, '#b8bcb2', 0.12, 0.98);

      // Dark rubber tire skid marks in both touchdown zones & centerline tracks
      for (const zoneZ of [-365, 365]) {
        for (let i = 0; i < 14; i++) {
          const sx = x + (siteRand(seed + 11, i * 3) - 0.5) * 32;
          const sz = z + zoneZ + (siteRand(seed + 11, i * 3 + 1) - 0.5) * 145;
          const len = 12 + siteRand(seed + 11, i * 3 + 2) * 32;
          const dark = i % 2 ? '#1c1f21' : '#26292c';
          surface(sx - 2.6, sz, 1.15, len, dark, 0.16, 1.04);
          surface(sx + 2.6, sz, 1.15, len, dark, 0.16, 1.04);
        }
      }

      // Oil stains on apron, taxiway, and runway
      for (let i = 0; i < 11; i++) {
        const onApron = i < 7;
        const ox = onApron ? x + 46 + siteRand(seed + 23, i * 4) * 102 : x + (siteRand(seed + 23, i * 4) - 0.5) * 44;
        const oz = onApron ? z + 72 + siteRand(seed + 23, i * 4 + 1) * 155 : z + (siteRand(seed + 23, i * 4 + 1) - 0.5) * 760;
        const r = 3.8 + siteRand(seed + 23, i * 4 + 2) * 6.5;
        patch(ox, oz, r, r * 0.85, 7, i % 3 === 0 ? '#1b1915' : '#29241d', seed + 300 + i * 17, 0.17, 1.06);
      }

      // Close-up surface weathering: pavement cracks, weeds in cracks, scattered pebbles & FOD debris
      if (dist < 3200) {
        for (let i = 0; i < 18; i++) {
          const onApron = i >= 14;
          const cx = onApron ? x + 50 + siteRand(seed + 41, i * 5) * 95 : x + (siteRand(seed + 41, i * 5) - 0.5) * 68;
          const cz = onApron ? z + 70 + siteRand(seed + 41, i * 5 + 1) * 160 : z + (siteRand(seed + 41, i * 5 + 1) - 0.5) * 920;
          const ang = siteRand(seed + 41, i * 5 + 2) * Math.PI;
          const len = 12 + siteRand(seed + 41, i * 5 + 3) * 24;
          const dx = Math.cos(ang) * len, dz = Math.sin(ang) * len;
          const nx = -Math.sin(ang) * 0.45, nz = Math.cos(ang) * 0.45;
          const midX = cx + dx * 0.5 + nx * 5, midZ = cz + dz * 0.5 + nz * 5;
          const y0 = terrainHeight(cx, cz) + 1.05;
          face([
            { x: cx - nx, y: y0, z: cz - nz }, { x: cx + nx, y: y0, z: cz + nz },
            { x: midX + nx, y: y0, z: midZ + nz }, { x: midX - nx, y: y0, z: midZ - nz },
          ], '#222526', 0.16);
          face([
            { x: midX - nx, y: y0, z: midZ - nz }, { x: midX + nx, y: y0, z: midZ + nz },
            { x: cx + dx + nx, y: y0, z: cz + dz + nz }, { x: cx + dx - nx, y: y0, z: cz + dz - nz },
          ], '#222526', 0.16);
          // Weeds sprouting directly out of the pavement cracks
          if (dist < 2600 && i % 2 === 0) {
            const wy = y0;
            for (const [ox, oz, h, col] of [[0, 0, 2.6, '#4f6635'], [1.2, 0.8, 2.0, '#667a42'], [-1.1, 0.5, 1.8, '#77854b']]) {
              face([
                { x: midX + ox - 0.9, y: wy, z: midZ + oz },
                { x: midX + ox + 0.9, y: wy, z: midZ + oz },
                { x: midX + ox + 0.3, y: wy + h, z: midZ + oz + 0.4 },
              ], col, 0.22, 6);
            }
          }
        }
      }
      if (dist < 2400) {
        // Weeds along runway expansion joints and weathered tarmac edges
        for (let i = 0; i < 24; i++) {
          const edge = i % 2 === 0 ? -37.5 : 37.5;
          const wx = x + edge + (siteRand(seed + 77, i * 3) - 0.5) * 4.5;
          const wz = z + (siteRand(seed + 77, i * 3 + 1) - 0.5) * 940;
          const wy = terrainHeight(wx, wz) + 0.95;
          const h = 1.8 + siteRand(seed + 77, i * 3 + 2) * 2.4;
          face([{ x: wx - 1.1, y: wy, z: wz }, { x: wx + 1.1, y: wy, z: wz }, { x: wx + 0.2, y: wy + h, z: wz + 0.6 }], i % 3 ? '#556c39' : '#6f7e46', 0.22, 6);
        }
        // Scattered pebbles & FOD debris along shoulders, cracks, and apron
        const fodColors = ['#8f887a', '#6b665d', '#a8a091', '#4a4743', '#9d7d5b'];
        for (let i = 0; i < 36; i++) {
          const onApron = i >= 26;
          const px = onApron ? x + 42 + siteRand(seed + 91, i * 4) * 112
            : x + (i % 3 === 0 ? (siteRand(seed + 91, i * 4) - 0.5) * 70 : (i % 2 ? 1 : -1) * (31 + siteRand(seed + 91, i * 4) * 11));
          const pz = onApron ? z + 65 + siteRand(seed + 91, i * 4 + 1) * 165
            : z + (siteRand(seed + 91, i * 4 + 1) - 0.5) * 950;
          const sz = 0.65 + siteRand(seed + 91, i * 4 + 2) * 1.15;
          patch(px, pz, sz, sz * 0.8, 5, fodColors[i % fodColors.length], seed + 500 + i * 13, 0.25, 1.08);
        }
      }

      // Hangars, AAA bunker, control tower (Allied bases get blue roof accents & blue edge beacons)
      const beaconTint = site.allied ? '#5ec2ff' : isBaseDestroyed(site) ? '#55524d' : '#ebb562';
      for (const s of siteStructures(site)) building(s);
      for (const bz of [-490, 490]) {
        for (const bx of [-40, 40]) surface(x + bx, z + bz, 2.2, 2.2, beaconTint, 0.24, 1.3);
      }
    } else {
      if (currentMap.id === 'city') {
        // Massive Manhattan-style 13x13 metropolitan grid, Central Park + pond & animated avenue traffic
        const roadCol = '#3b4046';
        for (const offsetR of [-576, -480, -384, -288, -192, -96, 0, 96, 192, 288, 384, 480, 576]) {
          const w = offsetR === 0 ? 18 : 8.5;
          surface(x + offsetR, z, w, 650, roadCol, 0.06, 0.9, 3);
          surface(x, z + offsetR, 650, w, roadCol, 0.06, 0.9, 3);
        }
        // Central avenue dashed lane markings
        for (let i = -13; i <= 13; i++) {
          surface(x, z + i * 46, 0.9, 10, '#c4c1ad', 0.11, 0.96, 3);
          surface(x + i * 46, z, 10, 0.9, '#c4c1ad', 0.11, 0.96, 3);
        }
        // Manhattan Central Park greenbelt + shimmering park pond
        surface(x + 96, z, 42, 138, '#4a6e39', 0.08, 0.94, 2);
        surface(x + 96, z + 18, 22, 44, currentMap.water, 0.12, 0.98, 7);
        surface(x - 288, z + 196, 40, 40, '#4e6f3d', 0.08, 0.94, 2);
        // Animated 3D cars cruising along the city avenues
        if (dist < 3000) {
          const carColors = ['#c9443a', '#3d6ea3', '#e0d8c8', '#2c3238', '#d9a43b', '#4b8058'];
          const drawCar = (cx, cz, alongZ, color) => {
            const cy = terrainHeight(cx, cz) + 0.9;
            const hw = alongZ ? 2.4 : 4.8, hd = alongZ ? 4.8 : 2.4;
            const box3d = (y0, y1, bx, bz, col, mat = 0) => {
              face([{ x: cx - bx, y: y1, z: cz - bz }, { x: cx + bx, y: y1, z: cz - bz }, { x: cx + bx, y: y1, z: cz + bz }, { x: cx - bx, y: y1, z: cz + bz }], col, 0.14, mat);
              face([{ x: cx - bx, y: y0, z: cz + bz }, { x: cx + bx, y: y0, z: cz + bz }, { x: cx + bx, y: y1, z: cz + bz }, { x: cx - bx, y: y1, z: cz + bz }], col, 0.14, mat);
              face([{ x: cx + bx, y: y0, z: cz - bz }, { x: cx - bx, y: y0, z: cz - bz }, { x: cx - bx, y: y1, z: cz - bz }, { x: cx + bx, y: y1, z: cz - bz }], col, 0.14, mat);
              face([{ x: cx - bx, y: y0, z: cz - bz }, { x: cx - bx, y: y0, z: cz + bz }, { x: cx - bx, y: y1, z: cz + bz }, { x: cx - bx, y: y1, z: cz - bz }], '#2a2f33', 0.14, mat);
              face([{ x: cx + bx, y: y0, z: cz + bz }, { x: cx + bx, y: y0, z: cz - bz }, { x: cx + bx, y: y1, z: cz - bz }, { x: cx + bx, y: y1, z: cz + bz }], '#363c42', 0.14, mat);
            };
            box3d(cy + 0.4, cy + 2.6, hw, hd, color, 0);
            box3d(cy + 2.6, cy + 4.3, hw * 0.78, hd * 0.56, '#7f99a8', 1);
          };
          for (let c = 0; c < 18; c++) {
            const lane = c % 2 ? 1 : -1;
            const pos = (((elapsed * (34 + (c % 4) * 9) * lane + c * 151) % 1200) + 1200) % 1200 - 600;
            const col = carColors[(c + seed) % carColors.length];
            if (c < 9) drawCar(x + (c % 5 - 2) * 96 + lane * 5.2, z + pos, true, col);
            else drawCar(x + pos, z + ((c - 9) % 5 - 2) * 96 + lane * 5.2, false, col);
          }
        }
      } else if (site.outpost) {
        // Military Base concrete compound, perimeter road & IFF beacon lights
        surface(x, z, 95, 95, '#4c5250', 0.05, 0.88, 3);
        surface(x, z, 9, 130, '#6a6d68', 0.08, 0.92, 3);
        surface(x, z, 130, 9, '#6a6d68', 0.08, 0.92, 3);
        const bTint = site.allied ? '#5ec2ff' : isBaseDestroyed(site) ? '#55524d' : '#ff9c49';
        for (const bx of [-86, 86]) for (const bz of [-86, 86]) surface(x + bx, z + bz, 2.6, 2.6, bTint, 0.24, 1.3);
      } else {
        surface(x, z, 6, 145, '#818077', 0.06, 0.9, 3);
        surface(x, z, 146, 6, '#818077', 0.06, 0.9, 3);
      }
      for (const s of siteStructures(site)) building(s);
    }
  }
}

function drawRiver(camera, faces) {
  const step = 90;
  const flow = elapsed * 42;
  const waterY = 2.4;
  const start = Math.floor((camera.z - 4550) / step) * step;
  for (let z = start; z < camera.z + 4550; z += step) {
    const next = z + step, middle = riverCenter(z);
    const distant = Math.hypot(middle - camera.x, z - camera.z);
    if (distant > 4800) continue;
    const shore = (a, side, band) => {
      const x = riverCenter(a) + side * (riverHalfWidth(a) + band);
      return { x, z: a, y: band > 0 ? waterY - 0.25 : waterY };
    };
    const fog = Math.max(0.22, 1 - distant / 6000);
    addWorldFace(faces, [shore(z, -1, 14), shore(z, 1, 14), shore(next, 1, 14), shore(next, -1, 14)], currentMap.shore, camera, fog, 1, 0.14, 2);
    const water = [shore(z, -1, 0), shore(z, 1, 0), shore(next, 1, 0), shore(next, -1, 0)];
    const shimmer = 0.92 + Math.sin(z / 110 - elapsed * 3.8) * 0.08;
    const beforeLen = faces.length;
    addWorldFace(faces, water, currentMap.water, camera, fog, shimmer, 0.22, 7);
    // Scroll water texture UVs downstream so the river surface visibly flows
    if (faces.length > beforeLen) {
      for (const pt of faces[beforeLen].points) {
        if (pt.v !== undefined) pt.v -= flow;
      }
    }
    // Animated flowing current foam streaks drifting downstream
    if (distant < 2600) {
      const streamPhase = ((flow + (z * 0.37)) % step + step) % step;
      const sz = z + streamPhase;
      const hw = riverHalfWidth(sz);
      for (const lane of [-0.45, 0.05, 0.48]) {
        const sx = riverCenter(sz) + lane * hw + Math.sin(sz * 0.02 + elapsed * 2.2) * 3.5;
        const sy = waterY + 0.12;
        const len = 18 + Math.sin(sz * 0.05 + lane * 4) * 5;
        addWorldFace(faces, [
          { x: sx - 1.1, y: sy, z: sz - len * 0.5 },
          { x: sx + 1.1, y: sy, z: sz - len * 0.5 },
          { x: sx + 0.8, y: sy, z: sz + len * 0.5 },
          { x: sx - 0.8, y: sy, z: sz + len * 0.5 },
        ], '#d8eef7', camera, fog * 0.32, 1, 0.28, 7);
      }
    }
  }
  // Engine-wash track / wake on the river surface that spreads and recovers back to calm water
  for (let i = 1; i < waterWakes.length; i++) {
    const a = waterWakes[i - 1], b = waterWakes[i];
    if (Math.hypot(b.x - a.x, b.z - a.z) > 130) continue;
    const dist = Math.hypot(b.x - camera.x, b.z - camera.z);
    if (dist > 3400) continue;
    const fade = clamp(b.life / b.duration, 0, 1);
    const ra = { x: Math.cos(a.yaw), z: -Math.sin(a.yaw) };
    const rb = { x: Math.cos(b.yaw), z: -Math.sin(b.yaw) };
    // Darker churned engine-wash trough in the center
    const coreW = 0.48;
    addWorldFace(faces, [
      { x: a.x - ra.x * a.halfW * coreW, y: a.y + 0.04, z: a.z - ra.z * a.halfW * coreW },
      { x: a.x + ra.x * a.halfW * coreW, y: a.y + 0.04, z: a.z + ra.z * a.halfW * coreW },
      { x: b.x + rb.x * b.halfW * coreW, y: b.y + 0.04, z: b.z + rb.z * b.halfW * coreW },
      { x: b.x - rb.x * b.halfW * coreW, y: b.y + 0.04, z: b.z - rb.z * b.halfW * coreW },
    ], '#2b4f61', camera, fade * 0.58, 1, 0.08, 7);
    // Twin bright white foamy wake edges that widen and gradually disappear
    for (const side of [-1, 1]) {
      const innerA = a.halfW * 0.45, outerA = a.halfW;
      const innerB = b.halfW * 0.45, outerB = b.halfW;
      addWorldFace(faces, [
        { x: a.x + ra.x * side * innerA, y: a.y + 0.08, z: a.z + ra.z * side * innerA },
        { x: a.x + ra.x * side * outerA, y: a.y + 0.08, z: a.z + ra.z * side * outerA },
        { x: b.x + rb.x * side * outerB, y: b.y + 0.08, z: b.z + rb.z * side * outerB },
        { x: b.x + rb.x * side * innerB, y: b.y + 0.08, z: b.z + rb.z * side * innerB },
      ], '#e8f7ff', camera, fade * 0.72, 1, 0.10, 7);
    }
  }
}

function clipGround(points) {
  const clipped = [];
  let previous = points.at(-1);
  for (const point of points) {
    const inside = point.depth >= nearPlane, previousInside = previous.depth >= nearPlane;
    if (inside !== previousInside) {
      const fraction = (nearPlane - previous.depth) / (point.depth - previous.depth);
      clipped.push({ x: previous.x + (point.x - previous.x) * fraction,
        y: previous.y + (point.y - previous.y) * fraction, depth: nearPlane,
        u: previous.u !== undefined && point.u !== undefined ? previous.u + (point.u - previous.u) * fraction : undefined,
        v: previous.v !== undefined && point.v !== undefined ? previous.v + (point.v - previous.v) * fraction : undefined,
        ao: previous.ao !== undefined && point.ao !== undefined ? previous.ao + (point.ao - previous.ao) * fraction : (previous.ao ?? point.ao) });
    }
    if (inside) clipped.push(point);
    previous = point;
  }
  return clipped;
}

function drawLandmarks(camera, faces) {
  const sx0 = Math.floor(camera.x / sectorSize), sz0 = Math.floor(camera.z / sectorSize);
  const waterY = 2.4;
  const fogMax = currentWeather.id === 'foggy' ? 3200 : 7800;

  // 0. Broken Bridges spanning the river every 2,400 m (concrete piers + collapsed center span into water)
  const bridgeStep = 2400;
  const bz0 = Math.floor((camera.z - 4200) / bridgeStep) * bridgeStep;
  for (let bz = bz0; bz <= camera.z + 4200; bz += bridgeStep) {
    const bx = riverCenter(bz);
    const bDist = Math.hypot(bx - camera.x, bz - camera.z);
    if (bDist > 4600 || cameraPoint({ x: bx, y: 12, z: bz }, camera).depth < -260) continue;
    const hw = riverHalfWidth(bz);
    const fog = clamp(1 - bDist / fogMax, 0.16, 1);
    const deckY = 24;
    const bw = 18;
    // Left & right intact approach decks
    const addDeck = (x1, y1, x2, y2, col) => {
      addWorldFace(faces, [
        { x: x1, y: y1, z: bz - bw }, { x: x2, y: y2, z: bz - bw },
        { x: x2, y: y2, z: bz + bw }, { x: x1, y: y1, z: bz + bw },
      ], col, camera, fog, 1, 0.18, 3);
      // Side steel girder railings
      for (const sz of [-bw, bw]) {
        addWorldFace(faces, [
          { x: x1, y: y1, z: bz + sz }, { x: x2, y: y2, z: bz + sz },
          { x: x2, y: y2 + 5.5, z: bz + sz }, { x: x1, y: y1 + 5.5, z: bz + sz },
        ], '#5d666b', camera, fog, 0.92, 0.2, 5);
      }
    };
    addDeck(bx - hw - 110, deckY, bx - 36, deckY, '#52575a');
    addDeck(bx + 42, deckY, bx + hw + 110, deckY, '#52575a');
    // Collapsed broken center deck slabs tilting sharply down into the river water!
    addDeck(bx - 36, deckY, bx - 8, waterY + 2.5, '#3f4346');
    addDeck(bx + 14, waterY + 4.0, bx + 42, deckY, '#3f4346');
    // Concrete bridge piers rising out of the river
    for (const px of [bx - hw * 0.72, bx - 42, bx + 46, bx + hw * 0.72]) {
      const pw = 7.5;
      addWorldFace(faces, [{ x: px - pw, y: waterY, z: bz - bw }, { x: px + pw, y: waterY, z: bz - bw }, { x: px + pw, y: deckY, z: bz - bw }, { x: px - pw, y: deckY, z: bz - bw }], '#8c8f8a', camera, fog, 0.95, 0.16, 3);
      addWorldFace(faces, [{ x: px + pw, y: waterY, z: bz + bw }, { x: px - pw, y: waterY, z: bz + bw }, { x: px - pw, y: deckY, z: bz + bw }, { x: px + pw, y: deckY, z: bz + bw }], '#727670', camera, fog, 0.88, 0.16, 3);
      addWorldFace(faces, [{ x: px - pw, y: waterY, z: bz + bw }, { x: px - pw, y: waterY, z: bz - bw }, { x: px - pw, y: deckY, z: bz - bw }, { x: px - pw, y: deckY, z: bz + bw }], '#7e827d', camera, fog, 0.9, 0.16, 3);
    }
  }

  for (let dz = -1; dz <= 1; dz++) {
    for (let dx = -1; dx <= 1; dx++) {
      const sx = sx0 + dx, sz = sz0 + dz;
      // 1. Scenic Lakes with shorelines & animated shimmer
      const lake = sectorLake(sx, sz);
      if (lake) {
        const lDist = Math.hypot(lake.x - camera.x, lake.z - camera.z);
        if (lDist < 5400) {
          const fog = clamp(1 - lDist / fogMax, 0.16, 1);
          const sides = 16;
          const shorePts = [], waterPts = [];
          for (let i = 0; i < sides; i++) {
            const a = (i / sides) * Math.PI * 2;
            const wob = 1 + Math.sin(a * 3 + lake.seed) * 0.14;
            const ca = Math.cos(a) * wob, sa = Math.sin(a) * wob;
            shorePts.push({ x: lake.x + ca * (lake.rx + 28), y: waterY - 0.15, z: lake.z + sa * (lake.rz + 28) });
            waterPts.push({ x: lake.x + ca * lake.rx, y: waterY + 0.05, z: lake.z + sa * lake.rz });
          }
          addWorldFace(faces, shorePts, currentMap.shore, camera, fog, 0.96, 0.14, 2);
          addWorldFace(faces, waterPts, currentMap.water, camera, fog, 0.95 + Math.sin(elapsed * 2.5 + lake.seed) * 0.06, 0.22, 7);
        }
      }

      // 2. Destructible Plane Wrecks, Radar Stations, Wind Turbines & Desert Pyramids
      for (const lm of sectorLandmarks(sx, sz)) {
        const lx = lm.x, lz = lm.z, sc = lm.sc, rot = lm.rot;
        const dist = Math.hypot(lx - camera.x, lz - camera.z);
        if (dist > 7200) continue;
        if (cameraPoint({ x: lx, y: 0, z: lz }, camera).depth < -120) continue;

        const gy = terrainHeight(lx, lz);
        const fog = clamp(1 - dist / fogMax, 0.18, 1);
        const cs = Math.cos(rot), sn = Math.sin(rot);
        const rp = (px, py, pz) => ({ x: lx + px * cs + pz * sn, y: gy + py, z: lz + pz * cs - px * sn });

        if (destroyedObjects.has(lm.id)) {
          // Scorched rubble crater where the landmark was destroyed
          addWorldFace(faces, [rp(-18, 0.5, -18), rp(18, 0.5, -18), rp(18, 0.5, 18), rp(-18, 0.5, 18)], '#242220', camera, fog * 0.9, 1, 0.12, 8);
          continue;
        }

        if (lm.type === 'wreck') {
          // Smoking Crashed Plane Wreck (charred crater, tilted fuselage, snapped wing & tail fin)
          const crater = [];
          for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2;
            crater.push({ x: lx + Math.cos(a) * 38, y: terrainHeight(lx + Math.cos(a) * 38, lz + Math.sin(a) * 38) + 0.55, z: lz + Math.sin(a) * 38 });
          }
          addWorldFace(faces, crater, '#252320', camera, fog * 0.9, 1, 0.12, 8);
          addWorldFace(faces, [rp(-5, 0, -24), rp(5, 0, -24), rp(4, 11, 22), rp(-4, 11, 22)], '#4d5459', camera, fog, 0.95, 0.18, 8);
          addWorldFace(faces, [rp(5, 0, -24), rp(7, 4, -24), rp(6, 13, 22), rp(4, 11, 22)], '#33383b', camera, fog, 0.9, 0.18, 8);
          addWorldFace(faces, [rp(4, 5, 4), rp(30, 12, -14), rp(28, 10, -22), rp(4, 2, -14)], '#5d656b', camera, fog, 1, 0.18, 0);
          addWorldFace(faces, [rp(-26, 0.8, 12), rp(-8, 2.2, 18), rp(-10, 1.4, 4), rp(-28, 0.8, 2)], '#464d52', camera, fog, 0.92, 0.16, 8);
          addWorldFace(faces, [rp(-1, 2, -14), rp(1, 2, -24), rp(3, 18, -28), rp(-1, 16, -20)], '#703d32', camera, fog, 1, 0.19, 8);
          for (let k = 0; k < 3; k++) {
            const ph = ((elapsed * 0.45 + k * 0.33 + sc * 0.01) % 1);
            const sy = gy + 6 + ph * 68;
            const sw = 7 + ph * 22;
            const sxW = lx + ph * 22;
            addWorldFace(faces, [
              { x: sxW - sw, y: sy, z: lz }, { x: sxW + sw, y: sy, z: lz },
              { x: sxW + sw * 0.8, y: sy + sw * 0.9, z: lz + 2 }, { x: sxW - sw * 0.8, y: sy + sw * 0.9, z: lz + 2 },
            ], '#2b2d2e', camera, fog * (1 - ph) * 0.58, 1, 0.25, 9, true);
          }
        } else if (lm.type === 'radar') {
          const r = 18;
          for (let i = 0; i < 6; i++) {
            const a1 = (i / 6) * Math.PI * 2, a2 = ((i + 1) / 6) * Math.PI * 2;
            addWorldFace(faces, [
              rp(Math.cos(a1) * r, 0, Math.sin(a1) * r), rp(Math.cos(a2) * r, 0, Math.sin(a2) * r),
              rp(Math.cos(a2) * r * 0.85, 16, Math.sin(a2) * r * 0.85), rp(Math.cos(a1) * r * 0.85, 16, Math.sin(a1) * r * 0.85),
            ], i % 2 ? '#c4cbd0' : '#dce2e6', camera, fog, 1, 0.16, 5);
            addWorldFace(faces, [
              rp(Math.cos(a1) * r * 0.85, 16, Math.sin(a1) * r * 0.85), rp(Math.cos(a2) * r * 0.85, 16, Math.sin(a2) * r * 0.85),
              rp(0, 27, 0),
            ], i % 2 ? '#e4eaee' : '#f2f6f8', camera, fog, 1.05, 0.16, 5);
          }
          const mh = 88;
          addWorldFace(faces, [rp(26, 0, -4), rp(34, 0, -4), rp(31, mh, -1), rp(29, mh, -1)], '#d4483b', camera, fog, 1, 0.16, 5);
          addWorldFace(faces, [rp(30, 0, -8), rp(30, 0, 0), rp(30, mh, -2), rp(30, mh, 0)], '#eef2f5', camera, fog, 1, 0.16, 5);
        } else if (lm.type === 'pyramid') {
          const pw = 68, ph = 86;
          const b0 = rp(-pw, 0, -pw), b1 = rp(pw, 0, -pw), b2 = rp(pw, 0, pw), b3 = rp(-pw, 0, pw), apex = rp(0, ph, 0);
          addWorldFace(faces, [b0, b1, apex], '#d2b27c', camera, fog, 1.06, 0.14, 3);
          addWorldFace(faces, [b1, b2, apex], '#b3905c', camera, fog, 0.92, 0.14, 3);
          addWorldFace(faces, [b2, b3, apex], '#c4a26d', camera, fog, 0.98, 0.14, 3);
          addWorldFace(faces, [b3, b0, apex], '#9e7d4e', camera, fog, 0.85, 0.14, 3);
        } else if (lm.type === 'tajmahal') {
          // Iconic Taj Mahal: white marble plinth, central mausoleum with arched iwan, grand onion dome, 4 slender minarets & reflecting pool!
          const box = (cx, cy, cz, hx, hy, hz, col, topCol = col, mat = 4) => {
            const p = (dx, dy, dz) => rp(cx + dx, cy + dy, cz + dz);
            addWorldFace(faces, [p(-hx, hy, -hz), p(hx, hy, -hz), p(hx, hy, hz), p(-hx, hy, hz)], topCol, camera, fog, 1.06, 0.16, mat);
            addWorldFace(faces, [p(-hx, 0, hz), p(hx, 0, hz), p(hx, hy, hz), p(-hx, hy, hz)], col, camera, fog, 0.96, 0.16, mat);
            addWorldFace(faces, [p(hx, 0, -hz), p(-hx, 0, -hz), p(-hx, hy, -hz), p(hx, hy, -hz)], col, camera, fog, 0.90, 0.16, mat);
            addWorldFace(faces, [p(-hx, 0, -hz), p(-hx, 0, hz), p(-hx, hy, hz), p(-hx, hy, -hz)], col, camera, fog, 0.88, 0.16, mat);
            addWorldFace(faces, [p(hx, 0, hz), p(hx, 0, -hz), p(hx, hy, -hz), p(hx, hy, hz)], col, camera, fog, 0.98, 0.16, mat);
          };
          // Long turquoise reflecting pool & manicured symmetrical Charbagh garden leading up to the Taj Mahal
          addWorldFace(faces, [rp(-110, 0.6, -240), rp(110, 0.6, -240), rp(110, 0.6, 110), rp(-110, 0.6, 110)], '#4b7a42', camera, fog, 0.96, 0.12, 2);
          addWorldFace(faces, [rp(-16, 1.1, -225), rp(16, 1.1, -225), rp(16, 1.1, -78), rp(-16, 1.1, -78)], '#46a4bd', camera, fog, 1.04, 0.18, 7);
          // Elevated white marble plinth
          box(0, 0, 0, 86, 14, 86, '#ede8dc', '#f7f4ec', 3);
          // Central white marble mausoleum body + dark arched central iwan
          box(0, 14, 0, 44, 42, 44, '#f5f1e8', '#faf7f0', 4);
          addWorldFace(faces, [rp(-14, 16, -44.6), rp(14, 16, -44.6), rp(10, 48, -44.6), rp(-10, 48, -44.6)], '#b8b0a0', camera, fog, 0.82, 0.22, 4);
          addWorldFace(faces, [rp(-14, 16, 44.6), rp(14, 16, 44.6), rp(10, 48, 44.6), rp(-10, 48, 44.6)], '#b8b0a0', camera, fog, 0.82, 0.22, 4);
          // Grand white marble onion dome (multi-ring faceted dome + golden finial spire)
          const domeRings = [[56, 28], [68, 32], [82, 26], [96, 14], [108, 2]];
          for (let r = 0; r < domeRings.length - 1; r++) {
            const [y0, rad0] = domeRings[r], [y1, rad1] = domeRings[r + 1];
            for (let i = 0; i < 8; i++) {
              const a1 = (i / 8) * Math.PI * 2, a2 = ((i + 1) / 8) * Math.PI * 2;
              addWorldFace(faces, [
                rp(Math.cos(a1) * rad0, y0, Math.sin(a1) * rad0), rp(Math.cos(a2) * rad0, y0, Math.sin(a2) * rad0),
                rp(Math.cos(a2) * rad1, y1, Math.sin(a2) * rad1), rp(Math.cos(a1) * rad1, y1, Math.sin(a1) * rad1),
              ], i % 2 ? '#f7f4ec' : '#e8e2d6', camera, fog, 1.04, 0.18, 4);
            }
          }
          box(0, 108, 0, 1.8, 16, 1.8, '#d4a846', '#f2cf6d', 5);
          // Four slender white marble corner minarets
          for (const mx of [-74, 74]) for (const mz of [-74, 74]) {
            box(mx, 14, mz, 5.2, 66, 5.2, '#f2eee4', '#faf8f2', 4);
            box(mx, 80, mz, 6.2, 4, 6.2, '#e2dbd0', '#f7f4ec', 4);
            addWorldFace(faces, [rp(mx - 4, 84, mz - 4), rp(mx + 4, 84, mz - 4), rp(mx, 95, mz)], '#faf7f0', camera, fog, 1.06, 0.18, 4);
            addWorldFace(faces, [rp(mx + 4, 84, mz + 4), rp(mx - 4, 84, mz + 4), rp(mx, 95, mz)], '#e6e0d4', camera, fog, 0.94, 0.18, 4);
          }
        } else if (lm.type === 'onewtc') {
          // Iconic One World Trade Center (Freedom Tower, Manhattan): faceted blue-glass tapered octagonal obelisk + spire!
          const w0 = 32, w1 = 22, hMain = 420;
          addWorldFace(faces, [rp(-w1, hMain, -w1), rp(w1, hMain, -w1), rp(w1, hMain, w1), rp(-w1, hMain, w1)], '#b6d0e4', camera, fog, 1.08, 0.16, 4);
          addWorldFace(faces, [rp(-w0, 0, w0), rp(w0, 0, w0), rp(w1, hMain, w1), rp(-w1, hMain, w1)], '#6d94b4', camera, fog, 0.98, 0.16, 4);
          addWorldFace(faces, [rp(w0, 0, -w0), rp(-w0, 0, -w0), rp(-w1, hMain, -w1), rp(w1, hMain, -w1)], '#5c82a2', camera, fog, 0.88, 0.16, 4);
          addWorldFace(faces, [rp(-w0, 0, -w0), rp(-w0, 0, w0), rp(-w1, hMain, w1), rp(-w1, hMain, -w1)], '#82a8c8', camera, fog, 0.92, 0.16, 4);
          addWorldFace(faces, [rp(w0, 0, w0), rp(w0, 0, -w0), rp(w1, hMain, -w1), rp(w1, hMain, w1)], '#789ebc', camera, fog, 1.02, 0.16, 4);
          // Tall communications ring & silver spire reaching 520m
          addWorldFace(faces, [rp(-4, hMain, 0), rp(4, hMain, 0), rp(0, 520, 0)], '#e8f2f8', camera, fog, 1.12, 0.2, 5);
          addWorldFace(faces, [rp(0, hMain, -4), rp(0, hMain, 4), rp(0, 520, 0)], '#c4d6e4', camera, fog, 0.98, 0.2, 5);
        } else if (lm.type === 'mtfuji') {
          // Iconic Mount Fuji (Tokyo backdrop): symmetrical 720m indigo-slate volcanic cone with crisp snow-capped summit!
          const rBase = lm.w * 0.95, rMid = lm.w * 0.44, rTop = lm.w * 0.16, hMid = lm.h * 0.56, vh = lm.h;
          const sides = 12;
          for (let i = 0; i < sides; i++) {
            const a1 = (i / sides) * Math.PI * 2, a2 = ((i + 1) / sides) * Math.PI * 2;
            const c1 = Math.cos(a1), s1 = Math.sin(a1), c2 = Math.cos(a2), s2 = Math.sin(a2);
            // Lower indigo-slate volcanic flanks
            addWorldFace(faces, [
              rp(c1 * rBase, -12, s1 * rBase), rp(c2 * rBase, -12, s2 * rBase),
              rp(c2 * rMid, hMid, s2 * rMid), rp(c1 * rMid, hMid, s1 * rMid),
            ], i % 2 ? '#3d4d63' : '#4a5c74', camera, fog, 0.92 + (i % 3) * 0.05, 0.14, 2);
            // Upper crisp white snow-draped summit cone
            addWorldFace(faces, [
              rp(c1 * rMid, hMid, s1 * rMid), rp(c2 * rMid, hMid, s2 * rMid),
              rp(c2 * rTop, vh, s2 * rTop), rp(c1 * rTop, vh, s1 * rTop),
            ], i % 2 ? '#f4f8fc' : '#dce8f4', camera, fog, 1.06, 0.15, 2);
          }
        } else if (lm.type === 'icefloe') {
          // Flat floating polar sea-ice floes drifting in dark Antarctic ocean water!
          const pts = [];
          for (let i = 0; i < 7; i++) {
            const a = (i / 7) * Math.PI * 2;
            const rad = (52 + ((sc * (i + 3)) % 42));
            pts.push(rp(Math.cos(a) * rad, 1.8, Math.sin(a) * rad));
          }
          addWorldFace(faces, pts, '#ecf7fc', camera, fog, 1.06, 0.24, 2);
        } else if (lm.type === 'empirestate') {
          // Iconic Empire State Building (Manhattan, NYC): stepped Art Deco limestone tower + observation deck + tall silver spire!
          const tier = (y0, h, hw, hd, col, topCol = '#9aa2a8') => {
            const p = (dx, dy, dz) => rp(dx, y0 + dy, dz);
            addWorldFace(faces, [p(-hw, h, -hd), p(hw, h, -hd), p(hw, h, hd), p(-hw, h, hd)], topCol, camera, fog, 1.05, 0.16, 4);
            addWorldFace(faces, [p(-hw, 0, hd), p(hw, 0, hd), p(hw, h, hd), p(-hw, h, hd)], col, camera, fog, 0.96, 0.16, 4);
            addWorldFace(faces, [p(hw, 0, -hd), p(-hw, 0, -hd), p(-hw, h, -hd), p(hw, h, -hd)], col, camera, fog, 0.88, 0.16, 4);
            addWorldFace(faces, [p(-hw, 0, -hd), p(-hw, 0, hd), p(-hw, h, hd), p(-hw, h, -hd)], col, camera, fog, 0.85, 0.16, 4);
            addWorldFace(faces, [p(hw, 0, hd), p(hw, 0, -hd), p(hw, h, -hd), p(hw, h, hd)], col, camera, fog, 1.0, 0.16, 4);
          };
          tier(0, 46, 52, 34, '#c2bbb0', '#8c9298');     // 5-story Art Deco podium base
          tier(46, 175, 34, 24, '#cbc4b8', '#969ca2');   // Main soaring limestone shaft
          tier(221, 78, 25, 18, '#d2cbc0', '#a0a6ac');   // Upper setback tier
          tier(299, 54, 17, 13, '#d8d2c8', '#b0b8be');   // 86th-floor observation setback
          tier(353, 38, 10, 10, '#cfd8de', '#e2eaef');   // 102nd-floor cylindrical/Art Deco mooring mast
          // Iconic needle spire rising to 445m
          addWorldFace(faces, [rp(-3.5, 391, 0), rp(3.5, 391, 0), rp(0, 452, 0)], '#e6eef4', camera, fog, 1.1, 0.2, 5);
          addWorldFace(faces, [rp(0, 391, -3.5), rp(0, 391, 3.5), rp(0, 452, 0)], '#c4cfd8', camera, fog, 0.98, 0.2, 5);
        } else if (lm.type === 'taipei101') {
          // Iconic Taipei 101 (Taiwan): tapered podium + 8 stacked flared blue-green glass bamboo/pagoda segments + pinnacle spire!
          const seg = (y0, y1, w0, w1, col) => {
            addWorldFace(faces, [rp(-w1, y1, -w1), rp(w1, y1, -w1), rp(w1, y1, w1), rp(-w1, y1, w1)], '#7cb0a8', camera, fog, 1.06, 0.16, 4);
            addWorldFace(faces, [rp(-w0, y0, w0), rp(w0, y0, w0), rp(w1, y1, w1), rp(-w1, y1, w1)], col, camera, fog, 0.98, 0.16, 4);
            addWorldFace(faces, [rp(w0, y0, -w0), rp(-w0, y0, -w0), rp(-w1, y1, -w1), rp(w1, y1, -w1)], col, camera, fog, 0.88, 0.16, 4);
            addWorldFace(faces, [rp(-w0, y0, -w0), rp(-w0, y0, w0), rp(-w1, y1, w1), rp(-w1, y1, -w1)], col, camera, fog, 0.86, 0.16, 4);
            addWorldFace(faces, [rp(w0, y0, w0), rp(w0, y0, -w0), rp(w1, y1, -w1), rp(w1, y1, w1)], col, camera, fog, 1.02, 0.16, 4);
          };
          // Tapered 25-floor trapezoidal base
          seg(0, 96, 40, 26, '#50847e');
          // 8 unmistakable flared pagoda/bamboo modules (narrow base -> wider cantilevered top)
          for (let k = 0; k < 8; k++) {
            const y0 = 96 + k * 38;
            seg(y0, y0 + 38, 22, 29, k % 2 ? '#5d9890' : '#4e857e');
          }
          // Stepped crown + tall spire reaching 480m
          seg(400, 424, 16, 11, '#72aba2');
          addWorldFace(faces, [rp(-4, 424, 0), rp(4, 424, 0), rp(0, 485, 0)], '#c4dad6', camera, fog, 1.1, 0.2, 5);
          addWorldFace(faces, [rp(0, 424, -4), rp(0, 424, 4), rp(0, 485, 0)], '#9ab8b2', camera, fog, 0.98, 0.2, 5);
          // Dense Xinyi District metropolitan skyline surrounding Taipei 101!
          const cityBox = (cx, cz, hw, hd, h, col, topCol) => {
            const p = (dx, dy, dz) => rp(cx + dx, dy, cz + dz);
            addWorldFace(faces, [p(-hw, h, -hd), p(hw, h, -hd), p(hw, h, hd), p(-hw, h, hd)], topCol, camera, fog, 1.05, 0.16, 4);
            addWorldFace(faces, [p(-hw, 0, hd), p(hw, 0, hd), p(hw, h, hd), p(-hw, h, hd)], col, camera, fog, 0.96, 0.16, 4);
            addWorldFace(faces, [p(hw, 0, -hd), p(-hw, 0, -hd), p(-hw, h, -hd), p(hw, h, -hd)], col, camera, fog, 0.88, 0.16, 4);
            addWorldFace(faces, [p(-hw, 0, -hd), p(-hw, 0, hd), p(-hw, h, hd), p(-hw, h, -hd)], col, camera, fog, 0.85, 0.16, 4);
            addWorldFace(faces, [p(hw, 0, hd), p(hw, 0, -hd), p(hw, h, -hd), p(hw, h, hd)], col, camera, fog, 1.0, 0.16, 4);
          };
          for (const [tx, tz, tw, td, th, tc] of TAIPEI_XINYI_TOWERS) {
            const wx = lx + tx * cs + tz * sn, wz = lz + tz * cs - tx * sn;
            if (!isDryLand(wx, wz, tw + 6) || airbaseAt({ x: wx, z: wz }, tw + 80)) continue;
            cityBox(tx, tz, tw, td, th, tc, '#5c6a74');
          }
        } else if (lm.type === 'imperialPalace') {
          // Tokyo Imperial Palace & Traditional Japanese Temple/Pagoda + Vermilion Torii Gate!
          const tier = (y0, h, hw, hd, wallCol, roofCol, eave) => {
            const p = (dx, dy, dz) => rp(dx, y0 + dy, dz);
            addWorldFace(faces, [p(-hw, 0, hd), p(hw, 0, hd), p(hw, h, hd), p(-hw, h, hd)], wallCol, camera, fog, 0.96, 0.16, 4);
            addWorldFace(faces, [p(hw, 0, -hd), p(-hw, 0, -hd), p(-hw, h, -hd), p(hw, h, -hd)], wallCol, camera, fog, 0.90, 0.16, 4);
            addWorldFace(faces, [p(-hw, 0, -hd), p(-hw, 0, hd), p(-hw, h, hd), p(-hw, h, -hd)], wallCol, camera, fog, 0.88, 0.16, 4);
            addWorldFace(faces, [p(hw, 0, hd), p(hw, 0, -hd), p(hw, h, -hd), p(hw, h, hd)], wallCol, camera, fog, 1.0, 0.16, 4);
            // Flared curved Japanese tiled roof eaves
            const rw = hw + eave, rd = hd + eave, rTop = y0 + h + eave * 0.85;
            addWorldFace(faces, [rp(-rw, y0 + h, rd), rp(rw, y0 + h, rd), rp(hw * 0.65, rTop, hd * 0.65), rp(-hw * 0.65, rTop, hd * 0.65)], roofCol, camera, fog, 1.02, 0.18, 3);
            addWorldFace(faces, [rp(rw, y0 + h, -rd), rp(-rw, y0 + h, -rd), rp(-hw * 0.65, rTop, -hd * 0.65), rp(hw * 0.65, rTop, -hd * 0.65)], roofCol, camera, fog, 0.90, 0.18, 3);
            addWorldFace(faces, [rp(-rw, y0 + h, -rd), rp(-rw, y0 + h, rd), rp(-hw * 0.65, rTop, hd * 0.65), rp(-hw * 0.65, rTop, -hd * 0.65)], roofCol, camera, fog, 0.92, 0.18, 3);
            addWorldFace(faces, [rp(rw, y0 + h, rd), rp(rw, y0 + h, -rd), rp(hw * 0.65, rTop, -hd * 0.65), rp(hw * 0.65, rTop, hd * 0.65)], roofCol, camera, fog, 0.98, 0.18, 3);
          };
          // Stone castle moat & courtyard
          addWorldFace(faces, [rp(-96, 0.8, -96), rp(96, 0.8, -96), rp(96, 0.8, 96), rp(-96, 0.8, 96)], '#3b6c7a', camera, fog, 0.95, 0.12, 7);
          tier(0, 18, 66, 66, '#7a7e7c', '#636866', 4); // Tapered stone fortress base
          const roofCol = currentMap.id === 'cherryblossom' ? '#a8342a' : '#2f4542';
          tier(18, 22, 46, 46, '#f4f0e6', roofCol, 14);
          tier(44, 18, 32, 32, '#f4f0e6', roofCol, 11);
          tier(66, 15, 20, 20, '#f4f0e6', roofCol, 9);
          // Vermilion Torii Gate in front of the temple
          const tz = -112;
          addWorldFace(faces, [rp(-18, 0, tz - 2), rp(-14, 0, tz - 2), rp(-14, 26, tz - 2), rp(-18, 26, tz - 2)], '#cc2e24', camera, fog, 1.0, 0.18, 4);
          addWorldFace(faces, [rp(14, 0, tz - 2), rp(18, 0, tz - 2), rp(18, 26, tz - 2), rp(14, 26, tz - 2)], '#cc2e24', camera, fog, 1.0, 0.18, 4);
          addWorldFace(faces, [rp(-26, 24, tz - 3), rp(26, 24, tz - 3), rp(28, 29, tz - 3), rp(-28, 29, tz - 3)], '#cc2e24', camera, fog, 1.05, 0.19, 4);
          addWorldFace(faces, [rp(-20, 17, tz - 2.5), rp(20, 17, tz - 2.5), rp(20, 20, tz - 2.5), rp(-20, 20, tz - 2.5)], '#cc2e24', camera, fog, 0.96, 0.19, 4);
        } else if (lm.type === 'tokyotower') {
          // Iconic Red-and-White Tokyo Tower soaring 340m!
          const bands = [[0, 68, 44, 28, '#e03e32'], [68, 128, 28, 19, '#f2f5f7'], [128, 192, 19, 13, '#e03e32'], [192, 248, 13, 8, '#f2f5f7'], [248, 300, 8, 4, '#e03e32'], [300, 345, 4, 1, '#f2f5f7']];
          for (const [y0, y1, w0, w1, col] of bands) {
            addWorldFace(faces, [rp(-w0, y0, w0), rp(w0, y0, w0), rp(w1, y1, w1), rp(-w1, y1, w1)], col, camera, fog, 1.0, 0.18, 5);
            addWorldFace(faces, [rp(w0, y0, -w0), rp(-w0, y0, -w0), rp(-w1, y1, -w1), rp(w1, y1, -w1)], col, camera, fog, 0.90, 0.18, 5);
            addWorldFace(faces, [rp(-w0, y0, -w0), rp(-w0, y0, w0), rp(-w1, y1, w1), rp(-w1, y1, -w1)], col, camera, fog, 0.88, 0.18, 5);
            addWorldFace(faces, [rp(w0, y0, w0), rp(w0, y0, -w0), rp(w1, y1, -w1), rp(w1, y1, w1)], col, camera, fog, 1.02, 0.18, 5);
          }
          // Main Observation Deck at 150m
          addWorldFace(faces, [rp(-24, 146, -24), rp(24, 146, -24), rp(24, 146, 24), rp(-24, 146, 24)], '#d8e0e6', camera, fog, 1.04, 0.19, 5);
          addWorldFace(faces, [rp(-24, 134, 24), rp(24, 134, 24), rp(24, 146, 24), rp(-24, 146, 24)], '#2c3d4d', camera, fog, 0.96, 0.19, 5);
        } else if (lm.type === 'volcano') {
          // Towering Volcanic Cone with glowing molten orange-red magma caldera, lava streams & rising ash plume!
          const rBase = lm.w * 0.95, rRim = lm.w * 0.24, vh = lm.h;
          const sides = 10;
          for (let i = 0; i < sides; i++) {
            const a1 = (i / sides) * Math.PI * 2, a2 = ((i + 1) / sides) * Math.PI * 2;
            const col = i % 3 === 0 ? '#3a322e' : i % 3 === 1 ? '#2e2927' : '#473a34';
            addWorldFace(faces, [
              rp(Math.cos(a1) * rBase, -6, Math.sin(a1) * rBase), rp(Math.cos(a2) * rBase, -6, Math.sin(a2) * rBase),
              rp(Math.cos(a2) * rRim, vh, Math.sin(a2) * rRim), rp(Math.cos(a1) * rRim, vh, Math.sin(a1) * rRim),
            ], col, camera, fog, 0.88 + (i % 3) * 0.08, 0.14, 3);
            // Glowing lava stream trickling down every 3rd flank!
            if (i % 3 === 0) {
              const am = (a1 + a2) * 0.5;
              const da = 0.09;
              addWorldFace(faces, [
                rp(Math.cos(am - da) * (rBase * 0.82), 18, Math.sin(am - da) * (rBase * 0.82)),
                rp(Math.cos(am + da) * (rBase * 0.82), 18, Math.sin(am + da) * (rBase * 0.82)),
                rp(Math.cos(am + da * 0.7) * (rRim * 1.02), vh - 2, Math.sin(am + da * 0.7) * (rRim * 1.02)),
                rp(Math.cos(am - da * 0.7) * (rRim * 1.02), vh - 2, Math.sin(am - da * 0.7) * (rRim * 1.02)),
              ], '#ff5a18', camera, fog, 1.25, 0.22, 8);
            }
          }
          // Molten glowing lava lake inside the summit caldera
          const caldera = [];
          for (let i = 0; i < sides; i++) {
            const a = (i / sides) * Math.PI * 2;
            caldera.push(rp(Math.cos(a) * rRim * 0.94, vh - 4, Math.sin(a) * rRim * 0.94));
          }
          const pulse = 1.15 + Math.sin(elapsed * 3.2) * 0.15;
          addWorldFace(faces, caldera, '#ff4810', camera, fog, pulse, 0.24, 8);
          // Rising volcanic smoke plume above caldera
          for (let k = 0; k < 4; k++) {
            const ph = (elapsed * 0.22 + k * 0.25) % 1;
            const sy = vh + 18 + ph * 220;
            const sw = 28 + ph * 78;
            const driftX = ph * 68;
            addWorldFace(faces, [
              rp(driftX - sw, sy, 0), rp(driftX + sw, sy, 0),
              rp(driftX + sw * 0.8, sy + sw * 0.85, 4), rp(driftX - sw * 0.8, sy + sw * 0.85, 4),
            ], k === 0 ? '#5c382c' : '#333030', camera, fog * (1 - ph) * 0.62, 1, 0.28, 9, true);
          }
        } else if (lm.type === 'glacier') {
          // Towering crystalline Antarctic Ice Glacier / Floating Ocean Iceberg!
          const gw = lm.w, gh = lm.h;
          const b0 = rp(-gw, -2, -gw * 0.7), b1 = rp(gw * 0.85, -2, -gw * 0.85), b2 = rp(gw, -2, gw * 0.75), b3 = rp(-gw * 0.75, -2, gw);
          const peak1 = rp(-gw * 0.18, gh, -gw * 0.12), peak2 = rp(gw * 0.35, gh * 0.72, gw * 0.25);
          addWorldFace(faces, [b0, b1, peak1], '#e6f6ff', camera, fog, 1.08, 0.16, 3);
          addWorldFace(faces, [b1, b2, peak2], '#b6def5', camera, fog, 0.96, 0.16, 3);
          addWorldFace(faces, [b1, peak2, peak1], '#d2eefc', camera, fog, 1.04, 0.16, 3);
          addWorldFace(faces, [b2, b3, peak2], '#94cbe8', camera, fog, 0.90, 0.16, 3);
          addWorldFace(faces, [b3, b0, peak1], '#c2e6fa', camera, fog, 0.98, 0.16, 3);
          addWorldFace(faces, [b3, peak1, peak2], '#daf2ff', camera, fog, 1.06, 0.16, 3);
        } else if (lm.type === 'trench') {
          // Battlefield Zig-Zag Frontline Trenches: dark mud trench line, sandbag parapets, wooden duckboards & shell craters!
          for (let seg = -2; seg <= 2; seg++) {
            const x0 = seg * 38, z0 = (seg % 2 === 0 ? -12 : 12);
            const x1 = (seg + 1) * 38, z1 = ((seg + 1) % 2 === 0 ? -12 : 12);
            // Dark mud trench floor
            addWorldFace(faces, [rp(x0, 0.6, z0 - 8), rp(x1, 0.6, z1 - 8), rp(x1, 0.6, z1 + 8), rp(x0, 0.6, z0 + 8)], '#2b251c', camera, fog, 0.85, 0.14, 8);
            // Raised earthen & sandbag parapets flanking both sides of the trench
            addWorldFace(faces, [rp(x0, 0.5, z0 - 15), rp(x1, 0.5, z1 - 15), rp(x1, 5.2, z1 - 8), rp(x0, 5.2, z0 - 8)], '#6e624c', camera, fog, 0.98, 0.16, 3);
            addWorldFace(faces, [rp(x0, 5.2, z0 + 8), rp(x1, 5.2, z1 + 8), rp(x1, 0.5, z1 + 15), rp(x0, 0.5, z0 + 15)], '#5c5240', camera, fog, 0.92, 0.16, 3);
          }
          // Nearby artillery shell craters & sandbag MG nest
          for (const [cx, cz, cr] of [[-46, 38, 16], [34, -42, 20], [62, 32, 14]]) {
            addWorldFace(faces, [rp(cx - cr, 0.5, cz - cr), rp(cx + cr, 0.5, cz - cr), rp(cx + cr, 0.5, cz + cr), rp(cx - cr, 0.5, cz + cr)], '#25211a', camera, fog, 0.88, 0.13, 8);
          }
          addWorldFace(faces, [rp(-10, 0, -24), rp(10, 0, -24), rp(10, 9, -24), rp(-10, 9, -24)], '#8c7e62', camera, fog, 0.96, 0.18, 3);
          addWorldFace(faces, [rp(-10, 9, -24), rp(10, 9, -24), rp(10, 9, -12), rp(-10, 9, -12)], '#525942', camera, fog, 1.0, 0.18, 3);
          // Massive billowing artillery smoke plumes & glowing ground fires rising across the battlefield!
          for (let k = 0; k < 3; k++) {
            const ph = (elapsed * 0.24 + k * 0.33 + sc * 0.01) % 1;
            const sy = 8 + ph * 165;
            const sw = 18 + ph * 58;
            addWorldFace(faces, [
              rp(ph * 48 - sw, sy, -10), rp(ph * 48 + sw, sy, -10),
              rp(ph * 48 + sw * 0.8, sy + sw * 0.85, -8), rp(ph * 48 - sw * 0.8, sy + sw * 0.85, -8),
            ], k === 0 ? '#5c4a38' : '#3a3d40', camera, fog * (1 - ph) * 0.56, 1, 0.26, 9, true);
          }
          addWorldFace(faces, [rp(-12, 1.2, -16), rp(8, 1.2, -16), rp(0, 14 + Math.sin(elapsed * 8 + sc) * 3, -12)], '#ff6a1a', camera, fog, 1.25, 0.25, 8);
        } else if (lm.type === 'enemyBase') {
          // Fortified Enemy Military Base: reinforced concrete command bunker, ammo depot, fuel silos, perimeter wall & radar tower!
          const box = (cx, cy, cz, hx, hy, hz, col, topCol = col, mat = 4) => {
            const p = (dx, dy, dz) => rp(cx + dx, cy + dy, cz + dz);
            addWorldFace(faces, [p(-hx, hy, -hz), p(hx, hy, -hz), p(hx, hy, hz), p(-hx, hy, hz)], topCol, camera, fog, 1.04, 0.16, mat);
            addWorldFace(faces, [p(-hx, 0, hz), p(hx, 0, hz), p(hx, hy, hz), p(-hx, hy, hz)], col, camera, fog, 0.95, 0.16, mat);
            addWorldFace(faces, [p(hx, 0, -hz), p(-hx, 0, -hz), p(-hx, hy, -hz), p(hx, hy, -hz)], col, camera, fog, 0.88, 0.16, mat);
            addWorldFace(faces, [p(-hx, 0, -hz), p(-hx, 0, hz), p(-hx, hy, hz), p(-hx, hy, -hz)], col, camera, fog, 0.86, 0.16, mat);
            addWorldFace(faces, [p(hx, 0, hz), p(hx, 0, -hz), p(hx, hy, -hz), p(hx, hy, hz)], col, camera, fog, 0.98, 0.16, mat);
          };
          // Concrete compound apron
          addWorldFace(faces, [rp(-84, 0.7, -84), rp(84, 0.7, -84), rp(84, 0.7, 84), rp(-84, 0.7, 84)], '#5a5850', camera, fog, 0.92, 0.12, 3);
          box(0, 0, 0, 32, 16, 26, '#767468', '#525946', 3);         // Main reinforced command bunker
          box(-48, 0, -34, 16, 14, 22, '#646658', '#48523e', 3);     // Camo-roofed barracks / ammo depot
          box(48, 0, -28, 12, 22, 12, '#9fa6a8', '#c44a38', 5);      // Red-capped fuel silo 1
          box(48, 0, 8, 12, 22, 12, '#9fa6a8', '#c44a38', 5);        // Red-capped fuel silo 2
          box(-42, 0, 42, 7, 36, 7, '#848a8c', '#d4483b', 5);        // Military comms / radar tower
          // Perimeter concrete defensive walls
          box(0, 0, -82, 82, 7, 2.5, '#6e6b62', '#7e7b72', 3);
          box(0, 0, 82, 82, 7, 2.5, '#6e6b62', '#7e7b72', 3);
          box(-82, 0, 0, 2.5, 7, 82, '#6e6b62', '#7e7b72', 3);
          box(82, 0, 0, 2.5, 7, 82, '#6e6b62', '#7e7b72', 3);
        } else {
          const th = 92;
          addWorldFace(faces, [rp(-3.4, 0, -3.4), rp(3.4, 0, -3.4), rp(1.6, th, -1.6), rp(-1.6, th, -1.6)], '#e2e8ec', camera, fog, 1, 0.16, 5);
          addWorldFace(faces, [rp(3.4, 0, -3.4), rp(3.4, 0, 3.4), rp(1.6, th, 1.6), rp(1.6, th, -1.6)], '#c4cdd4', camera, fog, 0.94, 0.16, 5);
          const spin = elapsed * 1.65 + sc;
          for (let b = 0; b < 3; b++) {
            const ba = spin + b * (Math.PI * 2 / 3);
            const bx = Math.cos(ba) * 34, by = Math.sin(ba) * 34;
            const nx = -Math.sin(ba) * 2.2, ny = Math.cos(ba) * 2.2;
            addWorldFace(faces, [
              rp(nx * 0.6, th + ny * 0.6, 3), rp(-nx * 0.6, th - ny * 0.6, 3),
              rp(bx - nx * 0.25, th + by - ny * 0.25, 3.6), rp(bx + nx * 0.25, th + by + ny * 0.25, 3.6),
            ], '#f2f6f8', camera, fog, 1.06, 0.2, 5);
          }
        }
      }
    }
  }
}

function drawClouds(camera) {
  const highAlt = clamp((camera.y - 1550) / 550, 0, 1);
  const drift = elapsed * 18;
  const list = [];

  // Layer 1: Standard sky clouds (or low thick fog banks in foggy weather)
  const cloudCell = 2200;
  const cx = Math.floor(camera.x / cloudCell), cz = Math.floor(camera.z / cloudCell);
  for (let dz = -5; dz <= 5; dz++) {
    for (let dx = -5; dx <= 5; dx++) {
      const gx = cx + dx, gz = cz + dz;
      const seed = Math.abs(gx * 47 + gz * 89 + gx * gz * 13 + mapSeed);
      if (seed % 3 === 0 && currentWeather.id === 'sunny' && highAlt < 0.2) continue;
      const wx = gx * cloudCell + (seed % 1400) + drift;
      const wz = gz * cloudCell + ((seed * 7) % 1400);
      const wy = (currentWeather.id === 'foggy' ? 380 : 1080) + (seed % 520);
      const pt = cameraPoint({ x: wx, y: wy, z: wz }, camera);
      if (pt.depth < 180 || pt.depth > 14500) continue;
      const p = project(pt);
      const fogBoost = currentWeather.id === 'foggy' ? 1.45 : 1.0;
      const rx = (220 + (seed % 210)) * fogBoost * focal / pt.depth;
      const ry = (62 + (seed % 55)) * fogBoost * focal / pt.depth;
      if (p.x + rx * 1.6 < 0 || p.x - rx * 1.6 > width || p.y + ry * 2 < 0 || p.y - ry * 2 > height) continue;
      list.push({ p, rx, ry, depth: pt.depth, alphaMult: 1 });
    }
  }

  // Layer 2: Dense high-altitude cloud sea above 2,000 m!
  if (highAlt > 0.02 || camera.y > 1300) {
    const denseCell = 1320;
    const hcx = Math.floor(camera.x / denseCell), hcz = Math.floor(camera.z / denseCell);
    const radius = settings.quality === 'low' ? 4 : 6;
    const visibility = highAlt > 0 ? (0.35 + highAlt * 0.65) : clamp((camera.y - 1300) / 300, 0, 0.35);
    for (let dz = -radius; dz <= radius; dz++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const gx = hcx + dx, gz = hcz + dz;
        const seed = Math.abs(gx * 73 + gz * 131 + gx * gz * 17 + mapSeed * 3);
        const wx = gx * denseCell + (seed % 960) + drift * 1.35;
        const wz = gz * denseCell + ((seed * 11) % 960);
        const wy = 1920 + (seed % 820);
        const pt = cameraPoint({ x: wx, y: wy, z: wz }, camera);
        if (pt.depth < 140 || pt.depth > 11500) continue;
        const p = project(pt);
        const rx = (290 + (seed % 240)) * focal / pt.depth;
        const ry = (84 + (seed % 68)) * focal / pt.depth;
        if (p.x + rx * 1.8 < 0 || p.x - rx * 1.8 > width || p.y + ry * 2.2 < 0 || p.y - ry * 2.2 > height) continue;
        list.push({ p, rx, ry, depth: pt.depth, alphaMult: visibility });
      }
    }
  }

  list.sort((a, b) => b.depth - a.depth);
  // Project sun position for Volumetric Cloud Mie silver-lining & sunlit crowns
  const sunWorld = { x: camera.x - 44000, y: camera.y + 38000, z: camera.z + 78000 };
  const sunCam = cameraPoint(sunWorld, camera);
  const sunScr = sunCam.depth > nearPlane ? project(sunCam) : null;
  const puffCount = settings.quality === 'low' ? 3 : 5;
  const darkWeather = currentWeather.id === 'storm' || currentWeather.id === 'rain';
  const baseRgb = darkWeather ? '86,98,112' : '148,166,184';
  const midRgb = darkWeather ? '156,166,178' : '228,236,244';
  const crownRgb = darkWeather ? '205,214,224' : '255,253,246';
  for (const c of list) {
    const fade = clamp(1 - c.depth / 14500, 0.10, 1) * c.alphaMult;
    const sunNear = sunScr ? clamp(1 - Math.hypot(c.p.x - sunScr.x, c.p.y - sunScr.y) / (width * 0.42), 0, 1) : 0;
    const drawPuff = (px, py, prx, pry, rgb, op) => {
      if (prx < 3 || pry < 2) return;
      ctx.save();
      ctx.translate(px, py);
      ctx.scale(1, pry / prx);
      const g = ctx.createRadialGradient(0, -prx * 0.18, prx * 0.08, 0, 0, prx);
      g.addColorStop(0, `rgba(${rgb},${(op * fade).toFixed(3)})`);
      g.addColorStop(0.58, `rgba(${rgb},${(op * 0.68 * fade).toFixed(3)})`);
      g.addColorStop(1, `rgba(${rgb},0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, prx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };
    // Soft volumetric shaded cloud belly (sky-bounce ambient occlusion underneath)
    drawPuff(c.p.x, c.p.y + c.ry * 0.34, c.rx * 1.06, c.ry * 0.72, baseRgb, 0.62);
    // Billowing volumetric cumulus mid-lobes
    const lobes = [
      [-0.50, 0.12, 0.64, 0.68],
      [ 0.52, 0.10, 0.66, 0.68],
      [ 0.00, 0.02, 0.96, 0.84],
      [-0.24, -0.24, 0.60, 0.74],
      [ 0.26, -0.20, 0.56, 0.70],
    ];
    for (let i = 0; i < puffCount; i++) {
      const [ox, oy, sx, sy] = lobes[i];
      drawPuff(c.p.x + c.rx * ox, c.p.y + c.ry * oy, c.rx * sx, c.ry * sy, i >= 3 ? crownRgb : midRgb, i >= 3 ? 0.82 : 0.78);
    }
    // Mie forward-scattering silver lining rim when backlit near the sun!
    if (sunNear > 0.08 && !darkWeather) {
      drawPuff(c.p.x, c.p.y - c.ry * 0.26, c.rx * 0.86, c.ry * 0.62, '255,248,224', sunNear * 0.55);
    }
  }
  ctx.globalAlpha = 1;
}

function drawWeatherEffects(camera) {
  if (!settings.weatherFx) return;
  if (lightningBolt) {
    const projected = lightningBolt.pts.map(pt => cameraPoint(pt, camera)).filter(p => p.depth > nearPlane).map(project);
    if (projected.length >= 2) {
      ctx.beginPath(); ctx.moveTo(projected[0].x, projected[0].y);
      for (const p of projected.slice(1)) ctx.lineTo(p.x, p.y);
      ctx.strokeStyle = 'rgba(180,220,255,0.55)'; ctx.lineWidth = 7; ctx.stroke();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.2; ctx.stroke();
    }
  }
  if (lightningFlash > 0.02) {
    ctx.fillStyle = `rgba(225,240,255,${(lightningFlash * 0.34).toFixed(2)})`;
    ctx.fillRect(0, 0, width, height);
  }
  if (player && !player.grounded && (player.gForce ?? 1) > 4.2) {
    const gIntensity = clamp(((player.gForce ?? 1) - 4.2) / 5.5, 0, 0.55);
    const vig = ctx.createRadialGradient(width * 0.5, height * 0.5, Math.min(width, height) * 0.30, width * 0.5, height * 0.5, Math.max(width, height) * 0.72);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, `rgba(6,10,16,${gIntensity.toFixed(3)})`);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, width, height);
  }
  if (currentWeather.id === 'foggy') {
    // Thick low-visibility fog veil across the cockpit view
    const lowFog = clamp(1 - camera.y / 2800, 0.28, 1);
    const mist = ctx.createLinearGradient(0, 0, 0, height);
    mist.addColorStop(0, `rgba(196,210,222,${(0.24 * lowFog).toFixed(2)})`);
    mist.addColorStop(0.55, `rgba(210,220,228,${(0.46 * lowFog).toFixed(2)})`);
    mist.addColorStop(1, `rgba(202,214,224,${(0.38 * lowFog).toFixed(2)})`);
    ctx.fillStyle = mist;
    ctx.fillRect(0, 0, width, height);
  }
  if (camera.y > 1950 && camera.y < 2850) {
    // Soft white cloud-passing haze when slicing through the dense >2000m cloud deck
    const deck = clamp(1 - Math.abs(camera.y - 2350) / 480, 0, 1);
    ctx.fillStyle = `rgba(240,248,255,${(deck * 0.16).toFixed(2)})`;
    ctx.fillRect(0, 0, width, height);
  }
  if (currentWeather.rain > 0) {
    ctx.strokeStyle = 'rgba(205,224,240,0.38)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    const t = elapsed * 1150;
    for (let i = 0; i < currentWeather.rain; i++) {
      const rx = ((i * 197 + t * 0.35) % (width + 80)) - 40;
      const ry = (i * 131 + t * (0.9 + (i % 4) * 0.15)) % height;
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 7, ry + 26);
    }
    ctx.stroke();
  }
  // Drifting Cherry Blossom sakura petals on Cherry Blossom map & polar snow flurries in Antarctica!
  if (currentMap.sakuraPetals) {
    ctx.fillStyle = 'rgba(255,196,220,0.78)';
    const t = elapsed * 140;
    for (let i = 0; i < 42; i++) {
      const px = ((i * 211 + t * (0.45 + (i % 3) * 0.18) + Math.sin(elapsed * 2.1 + i) * 35) % (width + 60)) - 30;
      const py = ((i * 157 + t * (0.55 + (i % 4) * 0.14)) % (height + 40)) - 20;
      ctx.beginPath();
      ctx.ellipse(px, py, 3.8, 2.0, elapsed * 1.4 + i, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (currentMap.arcticFrost) {
    ctx.fillStyle = 'rgba(232,246,255,0.72)';
    const t = elapsed * 240;
    for (let i = 0; i < 55; i++) {
      const sx = ((i * 183 - t * 0.42 + Math.sin(elapsed * 1.8 + i) * 28) % (width + 60) + width + 60) % (width + 60) - 30;
      const sy = ((i * 149 + t * (0.65 + (i % 3) * 0.22)) % (height + 40)) - 20;
      ctx.fillRect(sx, sy, 2.6, 2.6);
    }
  }
}

function smoothTerrainColor(avgHeight, wx, wz) {
  if (currentMap.oceanRadius && avgHeight < 2.2) return currentMap.water;
  if (currentMap.oceanRadius && avgHeight < 14) return currentMap.shore;
  // Rocky upper mountain slopes (Antarctica gets dramatic dark granite peaks contrasting with bright white snow caps!)
  if (avgHeight > 165) return currentMap.id === 'desert' ? '#9e8b74' : currentMap.volcanic ? '#2e2a28' : currentMap.arcticFrost ? '#262d36' : '#737b80';
  const blend = (Math.sin(wx * 0.0014 + wz * 0.0009 + mapSeed * 0.1) + Math.cos(wz * 0.0013 - wx * 0.0008)) * 0.25 + 0.5;
  const idx = clamp(Math.floor(blend * currentMap.fields.length), 0, currentMap.fields.length - 1);
  return currentMap.fields[idx];
}

function addMountainSnowCap(faces, triCorners, triHeights, alpha, shade) {
  const snowLine = 210;
  if (triHeights[0] < snowLine && triHeights[1] < snowLine && triHeights[2] < snowLine) return;
  const snowPts = [];
  for (let i = 0; i < 3; i++) {
    const a = triCorners[i], ha = triHeights[i];
    const b = triCorners[(i + 1) % 3], hb = triHeights[(i + 1) % 3];
    if (ha >= snowLine) snowPts.push(a);
    if ((ha >= snowLine) !== (hb >= snowLine)) {
      const t = (snowLine - ha) / (hb - ha);
      snowPts.push({
        x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, depth: a.depth + (b.depth - a.depth) * t,
        u: a.u + (b.u - a.u) * t, v: a.v + (b.v - a.v) * t,
      });
    }
  }
  const clipped = clipGround(snowPts);
  if (clipped.length >= 3) {
    faces.push({
      points: clipped.map(project), color: '#eef5fa', mat: 2, bias: 0.12,
      alpha, shade: clamp(shade * 1.06, 0.85, 1.15),
      depth: snowPts.reduce((s, p) => s + p.depth, 0) / snowPts.length,
    });
  }
}

function terrain(camera) {
  // Physical Rayleigh + Mie Atmospheric Scattering sky dome
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  const altitudeTone = clamp(camera.y / 9500, 0, 1);
  const sunnyFactor = currentWeather.id === 'sunny' ? 1 : currentWeather.id === 'cloudy' ? 0.55 : 0.22;
  for (let i = 0; i <= 10; i++) {
    const y = i / 10;
    const ray = camera.pitch + Math.atan((0.5 - y) * height / focal);
    const sinR = clamp(Math.sin(ray), 0, 1);
    // Optical air-mass depth: dense warm-cyan Rayleigh scattering near horizon -> deep cobalt zenith
    const airMass = 1 / (sinR + 0.14);
    const rayleighT = clamp(Math.exp(-airMass * 0.22) * 1.25, 0, 1);
    const horizonGlow = Math.exp(-Math.abs(ray) * 7.5) * 0.34 * sunnyFactor;
    const horizonColor = currentWeather.horizon;
    const zenithColor = [
      Math.max(6, currentWeather.zenith[0] - 22 * altitudeTone),
      Math.max(14, currentWeather.zenith[1] - 40 * altitudeTone),
      Math.max(38, currentWeather.zenith[2] - 48 * altitudeTone),
    ];
    const r = clamp(Math.round(horizonColor[0] + (zenithColor[0] - horizonColor[0]) * rayleighT + 46 * horizonGlow), 0, 255);
    const g = clamp(Math.round(horizonColor[1] + (zenithColor[1] - horizonColor[1]) * rayleighT + 30 * horizonGlow), 0, 255);
    const b = clamp(Math.round(horizonColor[2] + (zenithColor[2] - horizonColor[2]) * rayleighT + 12 * horizonGlow), 0, 255);
    sky.addColorStop(y, `rgb(${r},${g},${b})`);
  }
  ctx.fillStyle = sky; ctx.fillRect(0, 0, width, height);

  // Mie forward-scattering solar halo & glowing sun disc in sky dome
  const sunCam = cameraPoint({ x: camera.x - 44000, y: camera.y + 38000, z: camera.z + 78000 }, camera);
  if (sunCam.depth > nearPlane && sunnyFactor > 0.2) {
    const sunP = project(sunCam);
    const haloR = width * 0.42;
    if (sunP.x > -haloR && sunP.x < width + haloR && sunP.y > -haloR && sunP.y < height + haloR) {
      const mie = ctx.createRadialGradient(sunP.x, sunP.y, 4, sunP.x, sunP.y, haloR);
      mie.addColorStop(0, `rgba(255,252,236,${(0.92 * sunnyFactor).toFixed(2)})`);
      mie.addColorStop(0.055, `rgba(255,240,198,${(0.55 * sunnyFactor).toFixed(2)})`);
      mie.addColorStop(0.24, `rgba(255,222,168,${(0.20 * sunnyFactor).toFixed(2)})`);
      mie.addColorStop(1, 'rgba(255,214,160,0)');
      ctx.fillStyle = mie;
      ctx.fillRect(0, 0, width, height);
      // Subtle cinematic anamorphic sun lens flare + optical ghost ring when looking toward the sun
      const sunCenterDist = Math.hypot((sunP.x - width * 0.5) / width, (sunP.y - height * 0.5) / height);
      const flareStrength = clamp(1 - sunCenterDist * 1.45, 0, 1) * sunnyFactor;
      if (flareStrength > 0.05) {
        const streakW = width * 0.55;
        const anam = ctx.createLinearGradient(sunP.x - streakW, sunP.y, sunP.x + streakW, sunP.y);
        anam.addColorStop(0, 'rgba(130,200,255,0)');
        anam.addColorStop(0.45, `rgba(175,220,255,${(0.14 * flareStrength).toFixed(3)})`);
        anam.addColorStop(0.5, `rgba(255,248,220,${(0.28 * flareStrength).toFixed(3)})`);
        anam.addColorStop(0.55, `rgba(175,220,255,${(0.14 * flareStrength).toFixed(3)})`);
        anam.addColorStop(1, 'rgba(130,200,255,0)');
        ctx.fillStyle = anam;
        ctx.fillRect(sunP.x - streakW, sunP.y - 3, streakW * 2, 6);
        // Subtle opposite-axis optical lens ghost ring
        const gx = width - sunP.x, gy = height - sunP.y;
        const ghost = ctx.createRadialGradient(gx, gy, 4, gx, gy, 36);
        ghost.addColorStop(0, `rgba(255,220,165,${(0.08 * flareStrength).toFixed(3)})`);
        ghost.addColorStop(0.7, `rgba(140,210,255,${(0.05 * flareStrength).toFixed(3)})`);
        ghost.addColorStop(1, 'rgba(140,210,255,0)');
        ctx.fillStyle = ghost;
        ctx.beginPath(); ctx.arc(gx, gy, 36, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  drawClouds(camera);

  const stride = Math.min(24, 2 ** Math.max(0, Math.floor(Math.log2(Math.max(1, camera.y / 780)))));
  const cell = terrainCell * stride, cx = Math.floor(camera.x / cell), cz = Math.floor(camera.z / cell);
  const trees = [], grasses = [], groundFaces = [];
  const tileRadius = settings.quality === 'low' ? 9 : settings.quality === 'medium' ? 11 : 13;
  const fogScale = currentWeather.fogMult;

  // Far render-distance mountain & horizon ring (~22 km visibility, zero flat backdrop!)
  const farStride = Math.max(stride * 4, 4);
  const farCell = terrainCell * farStride;
  const fcx = Math.floor(camera.x / farCell), fcz = Math.floor(camera.z / farCell);
  const farRadius = settings.quality === 'low' ? 10 : settings.quality === 'medium' ? 13 : 16;
  const innerWorldRadius = (tileRadius - 1.2) * cell;
  for (let z = fcz - farRadius; z <= fcz + farRadius; z++) {
    for (let x = fcx - farRadius; x <= fcx + farRadius; x++) {
      const distCells = Math.hypot(x - fcx, z - fcz);
      if (distCells > farRadius) continue;
      const midX = (x + 0.5) * farCell, midZ = (z + 0.5) * farCell;
      if (Math.hypot(midX - camera.x, midZ - camera.z) < innerWorldRadius) continue;
      const h00 = hill(x * farStride, z * farStride), h10 = hill((x + 1) * farStride, z * farStride);
      const h11 = hill((x + 1) * farStride, (z + 1) * farStride), h01 = hill(x * farStride, (z + 1) * farStride);
      const corners = [[x, z, h00], [x + 1, z, h10], [x + 1, z + 1, h11], [x, z + 1, h01]].map(([a, b, hy]) => {
        const pt = cameraPoint({ x: a * farCell, y: hy, z: b * farCell }, camera);
        pt.u = a * farCell; pt.v = b * farCell;
        return pt;
      });
      const clipped = clipGround(corners);
      if (clipped.length < 3) continue;
      const points = clipped.map(project);
      if (points.every(point => point.x < 0) || points.every(point => point.x > width)) continue;
      const avgH = (h00 + h10 + h11 + h01) * 0.25;
      const isOceanTile = Boolean(currentMap.oceanRadius && avgH < 2.2);
      const color = smoothTerrainColor(avgH, midX, midZ);
      const slope = (h10 - h01) / farCell;
      const shade = isOceanTile ? (0.94 + Math.sin(elapsed * 2.1 + midX * 0.0015 + midZ * 0.0015) * 0.06) : clamp(0.94 + slope * 1.35, 0.68, 1.15);
      const alpha = clamp(1 - (distCells / (farRadius + 0.5)) * 0.72 * fogScale, 0.14, 0.92);
      const cornerHeights = [h00, h10, h11, h01];
      const tris = ((x + z) & 1) ? [[0, 1, 2], [0, 2, 3]] : [[0, 1, 3], [1, 2, 3]];
      for (const face of tris) {
        const triC = face.map(i => corners[i]);
        const clippedFace = clipGround(triC);
        if (clippedFace.length >= 3) {
          groundFaces.push({ points: clippedFace.map(project), color, mat: isOceanTile ? 7 : 2, alpha, shade,
            depth: face.reduce((sum, i) => sum + corners[i].depth, 0) / 3 });
          if (!isOceanTile) addMountainSnowCap(groundFaces, triC, face.map(i => cornerHeights[i]), alpha, shade);
        }
      }
    }
  }

  for (let z = cz - tileRadius; z <= cz + tileRadius; z++) {
    for (let x = cx - tileRadius; x <= cx + tileRadius; x++) {
      const distance = Math.hypot(x - cx, z - cz);
      if (distance > tileRadius) continue;
      const h00 = hill(x * stride, z * stride), h10 = hill((x + 1) * stride, z * stride);
      const h11 = hill((x + 1) * stride, (z + 1) * stride), h01 = hill(x * stride, (z + 1) * stride);
      const corners = [[x, z, h00], [x + 1, z, h10], [x + 1, z + 1, h11], [x, z + 1, h01]].map(([a, b, hy]) => {
        const pt = cameraPoint({ x: a * cell, y: hy, z: b * cell }, camera);
        pt.u = a * cell; pt.v = b * cell;
        return pt;
      });
      const clipped = clipGround(corners);
      if (clipped.length < 3) continue;
      const points = clipped.map(project);
      if (points.every(point => point.x < 0) || points.every(point => point.x > width)) continue;
      const river = riverColumn(z * stride) / stride;
      const seed = Math.abs(x * 23 + z * 53 + x * z * 7 + mapSeed);
      const avgH = (h00 + h10 + h11 + h01) * 0.25;
      const isOceanTile = Boolean(currentMap.oceanRadius && avgH < 2.2);
      const color = smoothTerrainColor(avgH, (x + 0.5) * cell, (z + 0.5) * cell);
      const slope = (h10 - h01) / cell;
      const shade = isOceanTile ? (0.94 + Math.sin(elapsed * 2.4 + (x + z) * 0.45) * 0.06) : clamp(0.94 + slope * 1.2 + 0.03 * Math.sin(seed * 0.13), 0.74, 1.12);
      const nearAlpha = clamp(1 - (distance / (tileRadius + 4)) * 0.42 * fogScale, 0.28, 1);
      const cornerHeights = [h00, h10, h11, h01];
      const tris = ((x + z) & 1) ? [[0, 1, 2], [0, 2, 3]] : [[0, 1, 3], [1, 2, 3]];
      for (const face of tris) {
        const triC = face.map(i => corners[i]);
        const clippedFace = clipGround(triC);
        if (clippedFace.length >= 3) {
          groundFaces.push({ points: clippedFace.map(project), color, mat: isOceanTile ? 7 : 2,
            alpha: nearAlpha, shade, depth: face.reduce((sum, i) => sum + corners[i].depth, 0) / 3 });
          if (!isOceanTile) addMountainSnowCap(groundFaces, triC, face.map(i => cornerHeights[i]), nearAlpha, shade);
        }
      }
      const treeMaxDist = settings.quality === 'low' ? 5.5 : settings.quality === 'medium' ? 7.5 : 9.5;
      if (!isOceanTile && avgH > 5 && stride === 1 && distance < treeMaxDist) {
        const list = tileTrees(x, z);
        const cap = distance > 6.2 ? 3 : settings.quality === 'low' ? 4 : settings.quality === 'medium' ? 7 : list.length;
        for (let i = 0; i < Math.min(cap, list.length); i++) trees.push(list[i]);
      }
      if (!isOceanTile && avgH > 5 && stride === 1 && x !== river && settings.quality !== 'low' && distance < 3.6) {
        const baseGrass = (currentMap.id === 'temperate' || currentMap.id === 'cherryblossom' || currentMap.id === 'florida' || currentMap.id === 'taipei') ? 16 : currentMap.id === 'desert' ? 4 : 10;
        const grassCount = settings.quality === 'medium' ? Math.ceil(baseGrass * 0.6) : baseGrass;
        for (let i = 0; i < grassCount; i++) {
          const gx = (x + 0.05 + ((seed * 19 + i * 41) % 90) / 100) * cell;
          const gz = (z + 0.05 + ((seed * 23 + i * 37) % 90) / 100) * cell;
          if (airbaseAt({ x: gx, z: gz })) continue;
          grasses.push({ x: gx, z: gz, seed: seed + i * 13 });
        }
      }
    }
  }
  for (const grass of grasses) grassAt(grass.x, grass.z, grass.seed, camera, groundFaces);
  for (const tree of trees) treeAt(tree.x, tree.z, tree.size, camera, groundFaces);
  if (stride === 1) drawDirtTracks(camera, groundFaces);
  if (stride <= 2) drawRiver(camera, groundFaces);
  drawLandmarks(camera, groundFaces);
  drawSites(camera, groundFaces);
  if (groundTargets.length) drawGroundTargets(camera, groundFaces);
  if (gafMission) drawGafMission(camera, groundFaces);
  if (buildingDebris.length) drawBuildingDebris(camera, groundFaces);
  if (player?.hp) drawAircraftShadow(player, airframes[selectedJet], camera, groundFaces);
  for (const enemy of enemies) {
    if (enemy.hp > 0 && range(enemy, camera) < 2600) drawAircraftShadow(enemy, airframes[enemy.jetId], camera, groundFaces);
  }
  drawFaces(groundFaces, ctx, null, null, 'world');
}

function radar(camera) {
  const x = width - 86, y = 86, radius = 64;
  ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = '#162a2bbd'; ctx.fill(); ctx.strokeStyle = '#e0eddd'; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, radius * 0.5, 0, Math.PI * 2);
  ctx.strokeStyle = '#e0eddd38'; ctx.lineWidth = 1; ctx.stroke();
  polygon([{ x, y: y - 6 }, { x: x + 4.5, y: y + 4.5 }, { x: x - 4.5, y: y + 4.5 }], '#edf5de');
  if (gafMission && homeBase) {
    const dx = homeBase.x - player.x, dz = homeBase.z - player.z;
    const dist = Math.hypot(dx, dz);
    const sideways = dx * Math.cos(camera.yaw) - dz * Math.sin(camera.yaw);
    const forward = dx * Math.sin(camera.yaw) + dz * Math.cos(camera.yaw);
    const scale = Math.min(radius / radarRange, (radius - 6) / Math.max(1, dist));
    const px = x + sideways * scale, py = y - forward * scale;
    ctx.fillStyle = '#6cf5a6';
    ctx.fillRect(px - 3, py - 3, 6, 6);
  }
  if (gafMission && gafMission.zones?.length) {
    for (const zone of gafMission.zones) {
      if (zone.cleared) continue;
      const dx = zone.x - player.x, dz = zone.z - player.z;
      const dist = Math.hypot(dx, dz);
      const sideways = dx * Math.cos(camera.yaw) - dz * Math.sin(camera.yaw);
      const forward = dx * Math.sin(camera.yaw) + dz * Math.cos(camera.yaw);
      const scale = Math.min(radius / radarRange, (radius - 6) / Math.max(1, dist));
      const px = x + sideways * scale, py = y - forward * scale;
      ctx.strokeStyle = '#ffb86c'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(px, py, 4.8, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#ff9838';
      ctx.beginPath(); ctx.arc(px, py, 2.0, 0, Math.PI * 2); ctx.fill();
    }
  }
  let enemyNear = false;
  for (const enemy of enemies) {
    const dx = enemy.x - player.x, dz = enemy.z - player.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 2200) enemyNear = true;
    const sideways = dx * Math.cos(camera.yaw) - dz * Math.sin(camera.yaw);
    const forward = dx * Math.sin(camera.yaw) + dz * Math.cos(camera.yaw);
    const scale = Math.min(radius / radarRange, (radius - 4) / Math.max(1, dist));
    const px = x + sideways * scale, py = y - forward * scale;
    ctx.beginPath(); ctx.arc(px, py, 2.8, 0, Math.PI * 2);
    ctx.fillStyle = '#eb8265'; ctx.fill();
    if (dist < 2200) {
      ctx.beginPath(); ctx.arc(px, py, 6 + Math.sin(elapsed * 10) * 1.5, 0, Math.PI * 2);
      ctx.strokeStyle = '#ff986e'; ctx.lineWidth = 1.2; ctx.stroke();
    }
  }
  // Missile Radar / RWR: draw incoming enemy missiles as flashing crimson diamonds with threat vector
  for (const m of missiles) {
    if (m.friendly) continue;
    const dx = m.x - player.x, dz = m.z - player.z;
    const sideways = dx * Math.cos(camera.yaw) - dz * Math.sin(camera.yaw);
    const forward = dx * Math.sin(camera.yaw) + dz * Math.cos(camera.yaw);
    const scale = Math.min(radius / radarRange, (radius - 4) / Math.max(1, Math.hypot(dx, dz)));
    const mx = x + sideways * scale, my = y - forward * scale;
    ctx.strokeStyle = '#ff405f99'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(mx, my); ctx.stroke();
    ctx.fillStyle = Math.sin(elapsed * 24) > 0 ? '#ff2e55' : '#ffd2d9';
    ctx.beginPath(); ctx.moveTo(mx, my - 4.5); ctx.lineTo(mx + 4.5, my); ctx.lineTo(mx, my + 4.5); ctx.lineTo(mx - 4.5, my); ctx.closePath(); ctx.fill();
  }
  if (enemyNear) {
    ctx.strokeStyle = '#ff8a5e88'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(x, y, radius + 3, 0, Math.PI * 2); ctx.stroke();
  }
  for (const unit of groundTargets) {
    if (unit.hp <= 0) continue;
    const dx = unit.x - player.x, dz = unit.z - player.z;
    const sideways = dx * Math.cos(camera.yaw) - dz * Math.sin(camera.yaw);
    const forward = dx * Math.sin(camera.yaw) + dz * Math.cos(camera.yaw);
    const scale = Math.min(radius / radarRange, (radius - 5) / Math.max(1, Math.hypot(dx, dz)));
    ctx.fillStyle = unit.allied ? '#5ec2ff' : unit.kind === 'supplyTruck' ? '#ffd25a' : '#ff7b47';
    ctx.fillRect(x + sideways * scale - 2, y - forward * scale - 2, 4, 4);
  }
  const alliedBase = nearestBase(player, 12000, true);
  const enemyBase = nearestBase(player, 12000, false);
  let labelY = 166;
  for (const [base, color, prefix] of [[alliedBase, '#62beff', 'Allied Base'], [enemyBase, '#f0d37d', 'Enemy Base']]) {
    if (!base) continue;
    const dx = base.x - player.x, dz = base.z - player.z;
    const sideways = dx * Math.cos(camera.yaw) - dz * Math.sin(camera.yaw);
    const forward = dx * Math.sin(camera.yaw) + dz * Math.cos(camera.yaw);
    const scale = Math.min(radius / radarRange, (radius - 6) / Math.max(1, Math.hypot(dx, dz)));
    ctx.fillStyle = color; ctx.fillRect(x + sideways * scale - 2.5, y - forward * scale - 2.5, 5, 5);
    ctx.font = 'bold 11px system-ui'; ctx.textAlign = 'right';
    ctx.fillText(`${prefix} ${(Math.hypot(dx, dz) / 1000).toFixed(1)} km`, width - 18, labelY);
    labelY += 14;
  }
  ctx.textAlign = 'start';
}

function gunsight(camera) {
  const mark = project(cameraPoint(offset(player, heading(player.yaw, player.pitch), 800), camera));
  ctx.strokeStyle = '#142222'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(mark.x, mark.y, 11, 0, Math.PI * 2);
  for (const side of [-1, 1]) { ctx.moveTo(mark.x + side * 13, mark.y); ctx.lineTo(mark.x + side * 20, mark.y); }
  ctx.stroke(); ctx.strokeStyle = '#ededcf'; ctx.lineWidth = 1; ctx.stroke();
  // Gun & Missile ammo count right next to the crosshair
  const hasMsl = player.maxMissiles > 0;
  const isMsl = hasMsl && player.weapon === 'missile';
  const ammoRatio = player.ammo / Math.max(1, player.maxAmmo);
  const primaryText = isMsl ? `MSL ${player.missiles}` : `${player.ammo}`;
  const secondaryText = hasMsl ? (isMsl ? `GUN ${player.ammo}` : `MSL ${player.missiles}`) : '';
  ctx.font = 'bold 12px ui-monospace, monospace';
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#142222';
  ctx.fillStyle = isMsl ? (player.missiles === 0 ? '#ff7d6b' : '#9eeefa')
    : (player.ammo === 0 ? '#ff7d6b' : ammoRatio < 0.25 ? '#ffd27a' : '#e8f5d6');
  ctx.strokeText(primaryText, mark.x + 24, mark.y + 4);
  ctx.fillText(primaryText, mark.x + 24, mark.y + 4);
  if (secondaryText) {
    ctx.font = 'bold 10px ui-monospace, monospace';
    ctx.fillStyle = '#b9ccc2';
    ctx.strokeText(secondaryText, mark.x + 24, mark.y + 16);
    ctx.fillText(secondaryText, mark.x + 24, mark.y + 16);
  }
  // Gun barrel heat gauge arc around crosshair when heating up or overheated
  if (player.gunHeat > 0.12) {
    const hotColor = player.gunOverheated ? (Math.sin(elapsed * 20) > 0 ? '#ff3b4a' : '#ff9c8a')
      : player.gunHeat > 0.7 ? '#ff8b42' : '#ffd573';
    ctx.strokeStyle = hotColor;
    ctx.lineWidth = player.gunOverheated ? 2.6 : 2;
    ctx.beginPath();
    ctx.arc(mark.x, mark.y, 16, Math.PI * 0.75, Math.PI * 0.75 + player.gunHeat * Math.PI * 1.5);
    ctx.stroke();
    if (player.gunOverheated) {
      ctx.font = 'bold 10px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = hotColor;
      ctx.strokeText('OVERHEAT', mark.x, mark.y + 30);
      ctx.fillText('OVERHEAT', mark.x, mark.y + 30);
      ctx.textAlign = 'start';
    }
  }
  if (isMsl) {
    const redFlash = Math.sin(elapsed * 22) > 0;
    ctx.strokeStyle = lockProgress >= 1 ? (redFlash ? '#ff2e48' : '#ff8a96') : lockProgress > 0 ? '#ffd27a88' : '#9eeefa88';
    ctx.lineWidth = lockProgress >= 1 ? 2 : 1.4;
    ctx.beginPath(); ctx.arc(mark.x, mark.y, 26, 0, Math.PI * 2); ctx.stroke();
  }
  if (lockedTarget && player.missiles > 0 && lockProgress > 0) {
    const lp = cameraPoint({ x: lockedTarget.ref.x, y: lockedTarget.ref.y + (lockedTarget.type === 'ground' ? 6 : 0), z: lockedTarget.ref.z }, camera);
    if (lp.depth > nearPlane) {
      const sp = project(lp);
      const isLocked = lockProgress >= 1;
      if (isLocked) {
        const flash = Math.sin(elapsed * 22) > 0;
        const boxColor = flash ? '#ff2b45' : '#ff8593';
        const lockDist = (range(player, { x: lockedTarget.ref.x, y: lockedTarget.ref.y, z: lockedTarget.ref.z }) / 1000).toFixed(1);
        ctx.strokeStyle = boxColor; ctx.lineWidth = flash ? 2.6 : 1.8;
        ctx.strokeRect(sp.x - 14, sp.y - 14, 28, 28);
        ctx.font = 'bold 10px ui-monospace, monospace';
        ctx.fillStyle = boxColor;
        ctx.textAlign = 'center';
        ctx.fillText(`LOCKED · ${lockDist} km`, sp.x, sp.y - 18);
      } else {
        const ringR = 26 - lockProgress * 11;
        ctx.strokeStyle = '#ffd27a99'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(sp.x, sp.y, ringR, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.textAlign = 'start';
    }
  }
  if (steeringTarget) {
    const { x, y } = steeringTarget;
    ctx.beginPath(); ctx.arc(width / 2 + x * width / 2, height / 2 - y * height / 2, 4, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawFlightHud() {
  const agl = Math.round(Math.max(0, player.y - terrainHeight(player.x, player.z) - (player.grounded ? planeGearClearance() : 0)));
  const machTag = (player.mach ?? 0) >= 0.75 ? `  M${player.mach.toFixed(2)}` : '';
  const speedText = `${Math.round(player.speed * 3.6)} km/h${machTag}${player.stalled ? '  STALL' : ''}`;
  const altText = player.grounded ? 'ALT  0 m  ON GROUND' : `ALT  ${agl} m AGL`;
  const propDead = broken(player, 'propeller');
  const thrPart = propDead ? 'PROP BROKEN · GLIDING'
    : player.grounded && player.throttle === 0 && keys.has('s') ? 'BRAKING'
    : `THR  ${Math.round(player.throttle * 100)}%`;
  const canWep = (player.stats.hasAfterburner || airframes[selectedJet].prop) && !propDead;
  const wepPart = propDead ? 'NO ENGINE'
    : !canWep ? 'NO AB'
    : player.wepCooldown > 0 ? `WEP COOL ${Math.ceil(player.wepCooldown)}s`
    : player.wep ? `WEP ACTIVE ${Math.ceil(player.wepRemaining)}s`
    : `WEP ${Math.ceil(player.wepRemaining)}s`;
  const flapText = broken(player, 'flaps') ? 'FLAPS DMG' : `FLAPS ${flapModes[player.flapIndex].name}`;
  const gearText = player.gearDeploy >= 0.95 ? 'GEAR DOWN'
    : player.gearDeploy <= 0.05 ? 'GEAR UP'
    : player.gearDown ? 'GEAR EXT...' : 'GEAR RET...';
  const parts = Object.keys(partNames).filter(part => broken(player, part));
  const upset = player.upset?.kind === 'spin' ? 'FLAT SPIN' : player.upset ? 'NOSE DIVE' : '';
  const heavyDmg = (player.hitsTaken ?? 0) >= Math.ceil((player.maxHits ?? 6) * 0.65) ? 'HEAVY DAMAGE' : '';
  const dmgText = [heavyDmg, upset, ...parts.map(part => `${partNames[part]} DMG`)].filter(Boolean).join(' · ');

  const gunReloadTag = player.gunOverheated ? ' (OVERHEAT)' : player.gunReload > 0 ? ` (RLD ${Math.ceil(player.gunReload)}s)` : player.gunHeat > 0.45 ? ` (HEAT ${Math.round(player.gunHeat * 100)}%)` : '';
  const mslReloadTag = player.missileReload > 0 ? ` (+1 ${Math.ceil(player.missileReload)}s)` : (missileCooldown > 0 ? ` (${missileCooldown.toFixed(1)}s)` : '');
  const cmReloadTag = player.flareReload > 0 ? ` (+6 ${Math.ceil(player.flareReload)}s)` : '';
  const gColor = player.gForce > 6 || player.gForce < -2.2 ? '#ff8e72' : '#dcebd4';
  const mslName = player.stats.missile?.name ?? 'NO MSL';
  const weaponLabel = player.maxMissiles > 0 ? (player.weapon === 'missile' ? `[2] ${mslName}` : '[1] GUN') : 'GUNS ONLY';
  const rows = [
    { text: `SPD  ${speedText}  ·  ${player.gForce.toFixed(1)}G`, color: player.stalled ? '#ff9173' : (player.mach >= 1.0 ? '#9ef2ff' : gColor) },
    { text: altText, color: '#dcebd4' },
    { text: `${thrPart}  ·  ${wepPart}`, color: propDead ? '#ff8e72' : player.wep ? '#ffd27a' : '#dcebd4' },
    { text: `${flapText}  ·  ${gearText}${isSwingWingJet() ? `  ·  WINGS ${wingSweepModes[player.wingSweepIndex ?? 0].name} [I]` : ''}${isHarrier() ? `  ·  VTOL ${player.vtol ? (player.grounded && (player.vtolSpool ?? 0) > 0.05 ? `SPOOL ${Math.round(player.vtolSpool * 100)}%` : agl >= 146 ? 'MAX 150m' : 'ON') : 'OFF'} [H]` : ''}`, color: (player.flapIndex > 0 || player.gearDown || (isSwingWingJet() && (player.wingSweepIndex ?? 0) > 0) || (isHarrier() && player.vtol)) ? '#9eeefa' : '#c6d6c4' },
    { text: `WPN  ${weaponLabel}`, color: player.weapon === 'missile' ? '#9eeefa' : '#dcebd4' },
    { text: player.maxAmmo > 0 ? `GUN  ${player.ammo}/${player.maxAmmo}${gunReloadTag}` : 'GUN  NONE (BOMBER)', color: player.gunReload > 0 ? '#ffd27a' : '#dcebd4' },
  ];
  if ((player.maxBombs ?? 0) > 0) {
    const bTag = player.bombs <= 0 && player.bombReload > 0 ? ` (REARM ${Math.ceil(player.bombReload)}s)` : (player.bombs <= 0 && player.stats.isNuke ? ' (RTB REARM)' : '');
    rows.push({ text: `${player.stats.isNuke ? '☢ NUKE' : 'BOMB'}  ${player.stats.bombName ?? 'BOMB'}  ${player.bombs}/${player.maxBombs}${bTag} [B]`, color: player.stats.isNuke ? '#ff8e52' : '#ffd28e' });
  }
  if ((player.maxRockets ?? 0) > 0) {
    const rTag = player.rockets <= 0 && player.rocketReload > 0 ? ` (REARM ${Math.ceil(player.rocketReload)}s)` : '';
    rows.push({ text: `RKT  ${player.stats.rocketName ?? 'ROCKET'}  ${player.rockets}/${player.maxRockets}${rTag} [R]`, color: '#ffe09e' });
  }
  if (player.maxMissiles > 0 || player.maxFlares > 0) {
    const mslPart = player.maxMissiles > 0 ? `${mslName}  ${player.missiles}/${player.maxMissiles}${mslReloadTag}` : 'NO MISSILES';
    const cmPart = player.maxFlares > 0 ? `  ·  CM ${player.flares}/${player.maxFlares}${cmReloadTag}` : '';
    rows.push({ text: `${mslPart}${cmPart}`, color: player.weapon === 'missile' ? '#9eeefa' : '#dcebd4' });
  }
  if (dmgText) rows.push({ text: dmgText, color: '#ff9c7e' });

  const mobileActive = Boolean(mobileCtrl?.isEnabled());
  const boxW = mobileActive ? 276 : 310;
  const lineH = mobileActive ? 15 : 18;
  const padX = mobileActive ? 10 : 12;
  const padY = mobileActive ? 7 : 9;
  const boxH = rows.length * lineH + padY * 2;
  // On mobile, dock the flight info chart at top-left so it never overlaps the bottom-right combat controls.
  const bx = mobileActive ? 12 : width - boxW - 14;
  const by = mobileActive ? 12 : height - boxH - 14;
  ctx.fillStyle = 'rgba(16, 26, 28, 0.72)';
  ctx.fillRect(bx, by, boxW, boxH);
  ctx.strokeStyle = 'rgba(182, 206, 194, 0.45)';
  ctx.lineWidth = 1;
  ctx.strokeRect(bx, by, boxW, boxH);
  ctx.font = `bold ${mobileActive ? 11 : 12}px ui-monospace, monospace`;
  ctx.textAlign = mobileActive ? 'left' : 'right';
  rows.forEach((row, idx) => {
    ctx.fillStyle = row.color;
    ctx.fillText(row.text, mobileActive ? bx + padX : bx + boxW - padX, by + padY + (mobileActive ? 11 : 13) + idx * lineH);
  });
  ctx.textAlign = 'start';
}

function drawImpact(camera) {
  const center = cameraPoint(wreck.impact, camera);
  if (center.depth <= nearPlane || crashTime > 0.72) return;
  const point = project(center);
  const radius = (wreck.ground ? 9 + crashTime * 55 : 27 + crashTime * 165) * focal / center.depth;
  const glow = ctx.createRadialGradient(point.x, point.y, 0, point.x, point.y, radius);
  glow.addColorStop(0, '#fff8da'); glow.addColorStop(0.27, '#ffd578');
  glow.addColorStop(0.65, '#e35822b0'); glow.addColorStop(1, '#e3582200');
  ctx.globalAlpha = Math.max(0, 1 - crashTime / 0.72);
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.ellipse(point.x, point.y, radius, radius * (wreck.ground ? 0.56 : 1), 0, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
}

function drawDebris(camera) {
  const visible = [];
  for (const piece of wreck.pieces) {
    const yawSin = Math.sin(piece.yaw), yawCos = Math.cos(piece.yaw);
    const rollSin = Math.sin(piece.bank), rollCos = Math.cos(piece.bank);
    for (const { points, color } of piece.faces) {
      const local = points.map(point => {
        const x = point.x * rollCos + point.y * rollSin;
        return cameraPoint({ x: piece.x + x * yawCos + point.z * yawSin, y: piece.y + point.y * rollCos - point.x * rollSin,
          z: piece.z + point.z * yawCos - x * yawSin }, camera);
      });
      const clipped = clipGround(local);
      if (clipped.length >= 3) visible.push({ points: clipped.map(project), color, mat: 0, depth: local.reduce((sum, p) => sum + p.depth, 0) / local.length });
    }
  }
  drawFaces(visible);
}

function drawMissile3D(m, camera) {
  const fwd = heading(m.yaw, m.pitch);
  const right = { x: Math.cos(m.yaw), y: 0, z: -Math.sin(m.yaw) };
  const up = heading(m.yaw + Math.PI, Math.PI / 2 - m.pitch);
  const length = m.railLength || 19.5;
  const radius = m.railRadius || length*.026;
  const tip = m.railLength ? m : offset(m,fwd,10);
  const tail = cameraPoint(offset(tip,fwd,-length),camera);
  const shape = length*focal/Math.max(nearPlane,tail.depth) > 48 ? detailedMissile : standardMissile;
  const points = shape.vertices.map(([x,y,z]) =>
    offset(offset(offset(tip,fwd,z*length),right,x*radius),up,y*radius));
  const faces = [];
  for (const [ids,color] of shape.panels) {
    addWorldFace(faces,ids.map(i=>points[i]),color,camera,1,1,0,0);
  }
  drawFaces(faces);
  if (tail.depth > nearPlane && (camera.x-m.x)*fwd.x+(camera.y-m.y)*fwd.y+(camera.z-m.z)*fwd.z < 0) {
    const ep = project(tail);
    ctx.beginPath(); ctx.arc(ep.x,ep.y,clamp(radius*focal/tail.depth,.7,7),0,Math.PI*2);
    ctx.fillStyle = '#ffbc5e'; ctx.fill();
  }
}

function drawEjection(camera) {
  if (!ejection) return;
  const { x, y, z, chuteOpen, time } = ejection;
  const sway = Math.sin(time * 2.6) * 1.4 * chuteOpen;
  const faces = [];
  const p = (dx, dy, dz) => ({ x: x + dx, y: y + dy, z: z + dz });
  // 3D Pilot figure (olive flight suit, legs, white helmet, dark visor)
  const addPilotBox = (cx, cy, cz, hw, hh, hd, col) => {
    addWorldFace(faces, [p(cx - hw, cy - hh, cz + hd), p(cx + hw, cy - hh, cz + hd), p(cx + hw, cy + hh, cz + hd), p(cx - hw, cy + hh, cz + hd)], col, camera, 1, 1, 0, 5);
    addWorldFace(faces, [p(cx + hw, cy - hh, cz - hd), p(cx - hw, cy - hh, cz - hd), p(cx - hw, cy + hh, cz - hd), p(cx + hw, cy + hh, cz - hd)], col, camera, 1, 0.9, 0, 5);
    addWorldFace(faces, [p(cx - hw, cy - hh, cz - hd), p(cx - hw, cy - hh, cz + hd), p(cx - hw, cy + hh, cz + hd), p(cx - hw, cy + hh, cz - hd)], col, camera, 1, 0.85, 0, 5);
    addWorldFace(faces, [p(cx + hw, cy - hh, cz + hd), p(cx + hw, cy - hh, cz - hd), p(cx + hw, cy + hh, cz - hd), p(cx + hw, cy + hh, cz + hd)], col, camera, 1, 0.95, 0, 5);
    addWorldFace(faces, [p(cx - hw, cy + hh, cz - hd), p(cx + hw, cy + hh, cz - hd), p(cx + hw, cy + hh, cz + hd), p(cx - hw, cy + hh, cz + hd)], col, camera, 1, 1.05, 0, 5);
  };
  addPilotBox(0, 0.8, 0, 0.85, 1.2, 0.65, '#465742'); // torso
  addPilotBox(-0.4, -1.0, 0, 0.35, 0.9, 0.4, '#364234'); // left leg
  addPilotBox(0.4, -1.0, 0, 0.35, 0.9, 0.4, '#364234'); // right leg
  addPilotBox(0, 2.55, 0, 0.65, 0.65, 0.65, '#f0f3f5'); // white helmet
  addPilotBox(0, 2.55, 0.55, 0.52, 0.28, 0.22, '#1d2226'); // dark visor

  // Blooming 12-panel white & orange hemispherical 3D parachute canopy + shroud lines
  if (chuteOpen > 0.05) {
    const r = 9.5 * chuteOpen;
    const domeBaseY = y + 12.5 * chuteOpen;
    const domeTopY = domeBaseY + 5.2 * chuteOpen;
    const segs = 12;
    const rim = [];
    for (let i = 0; i < segs; i++) {
      const a = i * Math.PI * 2 / segs;
      rim.push({ x: x + sway + Math.cos(a) * r, y: domeBaseY, z: z + Math.sin(a) * r });
    }
    const apex = { x: x + sway, y: domeTopY, z };
    for (let i = 0; i < segs; i++) {
      const next = (i + 1) % segs;
      const col = i % 2 === 0 ? '#f4f7f5' : '#eb6a34';
      addWorldFace(faces, [rim[i], rim[next], apex], col, camera, 0.96, 1, 0, 0);
    }
    // Draw suspension shroud lines connecting canopy rim to pilot harness
    const harness = cameraPoint({ x, y: y + 1.8, z }, camera);
    if (harness.depth > nearPlane) {
      const hp = project(harness);
      ctx.strokeStyle = 'rgba(235, 240, 238, 0.72)';
      ctx.lineWidth = 1.2;
      for (let i = 0; i < segs; i += 2) {
        const rp = cameraPoint(rim[i], camera);
        if (rp.depth <= nearPlane) continue;
        const sp = project(rp);
        ctx.beginPath(); ctx.moveTo(hp.x, hp.y); ctx.lineTo(sp.x, sp.y); ctx.stroke();
      }
    }
  }
  drawFaces(faces);
}

function draw() {
  const camera = chaseCamera();
  terrain(camera);
  const intactWreck = Boolean(wreck?.water || wreck?.intact);
  if (wreck && !intactWreck) drawDebris(camera);
  if (ejection) drawEjection(camera);
  if (mode === 'crashing' && !intactWreck) drawImpact(camera);
  drawWingTrails(camera);
  const actors = [...enemies.filter(actor => actor.hp > 0).map(actor => ({ actor, type: 'enemy' })), ...shots.map(actor => ({ actor, type: 'shot' })),
    ...missiles.map(actor => ({ actor, type: 'missile' })), ...flares.map(actor => ({ actor, type: 'flare' })),
    ...sparks.map(actor => ({ actor, type: 'spark' })), ...nukeClouds.map(actor => ({ actor, type: 'nuke' }))];
  if (player.hp || intactWreck) actors.push({ actor: player, type: 'player' });
  const visible = actors.map(item => ({ ...item, point: cameraPoint(item.actor, camera) }))
    .filter(item => item.point.depth > (item.type === 'enemy' || item.type === 'player' ? -26 : item.type === 'nuke' ? -220 : nearPlane))
    .sort((a, b) => b.point.depth - a.point.depth);
  for (const { actor, type, point } of visible) {
    const p = point.depth > nearPlane ? project(point) : null;
    if (type === 'nuke') {
      drawNukeCloud(actor, camera);
    } else if (type === 'flare') {
      const sz = clamp((actor.kind === 'flare' ? 6.5 : 2.6) * focal / point.depth, 1.5, 20);
      if (actor.kind === 'flare') {
        ctx.fillStyle = '#fff5c4';
        ctx.beginPath(); ctx.arc(p.x, p.y, sz, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,180,70,0.45)';
        ctx.beginPath(); ctx.arc(p.x, p.y, sz * 1.9, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = Math.sin(elapsed * 40 + actor.x) > 0 ? '#e3edf5' : '#95a7b5';
        ctx.fillRect(p.x - sz, p.y - sz * 0.6, sz * 2, sz * 1.2);
      }
    } else if (type === 'missile') {
      drawMissile3D(actor, camera);
    } else if (type === 'shot') {
      const tail = cameraPoint(offset(actor, actor.direction, -24), camera);
      if (tail.depth <= nearPlane) continue;
      const end = project(tail);
      ctx.beginPath(); ctx.moveTo(end.x, end.y); ctx.lineTo(p.x, p.y);
      ctx.strokeStyle = actor.friendly ? (actor.tracerOuter ?? '#f5a13f77') : actor.ground ? '#edbe6899' : '#e2592d88'; ctx.lineWidth = 3.3 * actor.gun.weight; ctx.stroke();
      ctx.strokeStyle = actor.friendly ? (actor.tracerCore ?? '#fff4c6') : '#ffc692'; ctx.lineWidth = 1.1 * actor.gun.weight; ctx.stroke();
    } else if (type === 'spark') {
      const progress = 1 - actor.life / actor.duration;
      const size = clamp(actor.size * focal / point.depth * (actor.smoke ? 1 + progress * (actor.water ? 1.8 : 2.8) : 1), 1, 82);
      ctx.globalAlpha = (1 - progress) * (actor.water ? (actor.smoke ? 0.52 : 0.85) : actor.smoke ? 0.39 : 1);
      ctx.fillStyle = actor.water || actor.dust ? actor.color : (actor.smoke ? '#343532' : actor.color);
      ctx.beginPath(); ctx.arc(p.x, p.y, size, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
    } else if (type === 'enemy') {
      jet(actor, camera, airframes[actor.jetId]);
      if (p && mode === 'playing' && point.depth < 2100 && p.x > 25 && p.x < width - 25 && p.y > 30 && p.y < height - 10) {
        const y = p.y - clamp(19 * focal / point.depth, 16, 53);
        const tag = airframes[actor.jetId].name;
        ctx.font = 'bold 12px system-ui'; ctx.textAlign = 'center'; ctx.lineWidth = 3;
        ctx.strokeStyle = '#242528'; ctx.strokeText(tag, p.x + 8, y);
        ctx.fillStyle = '#ffd7bd'; ctx.fillText(tag, p.x + 8, y);
        const badgeX = p.x - ctx.measureText(tag).width / 2 - 2;
        drawInsignia(aircraftInfo[actor.jetId].nation, (x,v) => ({ x: badgeX + x * 6, y: y - 4 + v * 6 }));
        ctx.textAlign = 'start';
      }
    } else jet(actor, camera, airframes[selectedJet]);
  }
  drawWeatherEffects(camera);
  if (mode === 'playing') {
    // Shared screen-space label collision list so Airfield, Tank, AA, and Building titles NEVER overlap!
    const hudLabels = [];
    const reserveLabel = (x, y, w, h, allowNudge = false) => {
      let cy = y;
      const hits = yTest => hudLabels.some(r => Math.abs(r.x - x) < (r.w + w) * 0.5 && Math.abs(r.y - yTest) < (r.h + h) * 0.5);
      if (hits(cy)) {
        if (allowNudge && !hits(cy - h - 2)) cy -= h + 2;
        else if (allowNudge && !hits(cy + h + 2)) cy += h + 2;
        else return null;
      }
      hudLabels.push({ x, y: cy, w, h });
      return cy;
    };
    // Draw floating 3D titles for Allied (blue) and Enemy (amber) airbases (sorted nearest-first)
    const baseLabels = [];
    for (const site of sitesAround(camera)) {
      if (!site.base) continue;
      const dist = Math.hypot(site.x - player.x, site.z - player.z);
      if (dist > (site.allied ? 6500 : 4200)) continue;
      const marker = cameraPoint({ x: site.x, y: terrainHeight(site.x, site.z) + 75, z: site.z }, camera);
      if (marker.depth <= nearPlane) continue;
      const p = project(marker);
      if (p.x < 30 || p.x > width - 30 || p.y < 30 || p.y > height - 20) continue;
      baseLabels.push({ site, dist, p, depth: marker.depth });
    }
    baseLabels.sort((a, b) => a.depth - b.depth);
    for (const { site, dist, p } of baseLabels) {
      ctx.textAlign = 'center';
      ctx.lineWidth = 3;
      const dead = isBaseDestroyed(site);
      ctx.strokeStyle = site.allied ? '#0c1f33' : '#291c14';
      ctx.fillStyle = dead ? '#b0a69c' : site.allied ? '#6ec8ff' : '#f0b36e';
      ctx.font = 'bold 13px system-ui';
      const title = site.allied ? (dead ? 'ALLIED AIRBASE (DESTROYED)' : 'ALLIED AIRBASE')
        : (dead ? 'ENEMY AIRBASE (DESTROYED)' : 'ENEMY AIRBASE');
      ctx.beginPath();
      ctx.moveTo(p.x, p.y + 10); ctx.lineTo(p.x + 5, p.y + 15); ctx.lineTo(p.x, p.y + 20); ctx.lineTo(p.x - 5, p.y + 15); ctx.closePath();
      ctx.fill();
      const tw = ctx.measureText(title).width + 12;
      const ly = reserveLabel(p.x, p.y - 4, tw, 28, true);
      if (ly !== null) {
        ctx.strokeText(title, p.x, ly - 6);
        ctx.fillText(title, p.x, ly - 6);
        ctx.font = '11px system-ui';
        const sub = `${(dist / 1000).toFixed(1)} km`;
        ctx.strokeText(sub, p.x, ly + 8);
        ctx.fillText(sub, p.x, ly + 8);
      }
      ctx.textAlign = 'start';
    }
    // Floating target markers for Allied & Enemy ground targets (sorted nearest-first, zero overlap!)
    const unitLabels = [];
    for (const unit of groundTargets) {
      if (unit.hp <= 0) continue;
      const dist = range(unit, player);
      if (dist > 2500) continue;
      const marker = cameraPoint({ x: unit.x, y: unit.y + 18, z: unit.z }, camera);
      if (marker.depth <= nearPlane) continue;
      const p = project(marker);
      if (p.x < 25 || p.x > width - 25 || p.y < 25 || p.y > height - 20) continue;
      unitLabels.push({ unit, p, depth: marker.depth });
    }
    unitLabels.sort((a, b) => a.depth - b.depth);
    for (const { unit, p } of unitLabels) {
      ctx.strokeStyle = unit.allied ? '#6ccaff' : '#ff9975';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(p.x - 5, p.y, 10, 10);
      ctx.font = 'bold 10px system-ui';
      const tw = ctx.measureText(unit.name).width + 10;
      const ly = reserveLabel(p.x, p.y - 6, tw, 14, false);
      if (ly !== null) {
        ctx.textAlign = 'center';
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = unit.allied ? '#0c2338' : '#241814';
        ctx.fillStyle = unit.allied ? '#6ccaff' : '#ff9975';
        ctx.strokeText(unit.name, p.x, ly);
        ctx.fillText(unit.name, p.x, ly);
        ctx.textAlign = 'start';
      }
    }
    if (!keys.has('c') && !camera.isMissileCam) gunsight(camera);
    if (camera.isMissileCam && camera.missile) {
      const m = camera.missile;
      // Military Missile Camera HUD overlay
      ctx.save();
      ctx.fillStyle = 'rgba(18, 42, 34, 0.14)';
      ctx.fillRect(0, 0, width, height);
      ctx.strokeStyle = 'rgba(130, 245, 195, 0.65)';
      ctx.lineWidth = 2;
      const pad = 34, br = 28;
      // Corner viewfinder brackets
      for (const [cx, cy, sx, sy] of [[pad, pad, 1, 1], [width - pad, pad, -1, 1], [pad, height - pad, 1, -1], [width - pad, height - pad, -1, -1]]) {
        ctx.beginPath();
        ctx.moveTo(cx + sx * br, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + sy * br);
        ctx.stroke();
      }
      // Center targeting reticle
      ctx.beginPath();
      ctx.moveTo(width / 2 - 18, height / 2); ctx.lineTo(width / 2 - 6, height / 2);
      ctx.moveTo(width / 2 + 6, height / 2); ctx.lineTo(width / 2 + 18, height / 2);
      ctx.moveTo(width / 2, height / 2 - 18); ctx.lineTo(width / 2, height / 2 - 6);
      ctx.moveTo(width / 2, height / 2 + 6); ctx.lineTo(width / 2, height / 2 + 18);
      ctx.stroke();
      const tgtDist = m.target?.ref ? `${Math.round(range(m, m.target.ref))} m` : 'UNGUIDED';
      const mName = player.stats.missile?.name ?? 'MISSILE';
      ctx.font = 'bold 14px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#8ef5c8';
      ctx.strokeStyle = '#091812';
      ctx.lineWidth = 3;
      const header = `MISSILE CAM · ${mName} · ${Math.round(m.speed * 3.6)} km/h · TGT ${tgtDist}`;
      ctx.strokeText(header, width / 2, 56);
      ctx.fillText(header, width / 2, 56);
      ctx.font = 'bold 11px ui-monospace, monospace';
      ctx.fillStyle = '#c8f5e0';
      ctx.strokeText('PRESS N TO RETURN TO AIRCRAFT', width / 2, 74);
      ctx.fillText('PRESS N TO RETURN TO AIRCRAFT', width / 2, 74);
      ctx.restore();
      ctx.textAlign = 'start';
    }
    if (bombs.length) drawBombs(camera);
    if (rockets.length) drawRockets(camera);
    if (nukeFlash > 0.01) drawNukeFlash();
    drawBombSight(camera);
    if (gafMission) drawGafMarkers(camera, hudLabels);
    radar(camera);
    drawFlightHud();
    const combatNotice = killNotice && elapsed < killNotice.until ? killNotice : (hitNotice && elapsed < hitNotice.until ? hitNotice : null);
    if (combatNotice) {
      ctx.textAlign = 'center'; ctx.font = 'bold 15px system-ui'; ctx.lineWidth = 3;
      ctx.strokeStyle = '#27201c'; ctx.strokeText(combatNotice.text, width / 2, 36);
      ctx.fillStyle = '#ffe4ab'; ctx.fillText(combatNotice.text, width / 2, 36); ctx.textAlign = 'start';
    }
    if (systemNotice && elapsed < systemNotice.until) {
      const y = combatNotice ? 62 : 38;
      ctx.textAlign = 'center'; ctx.font = 'bold 15px system-ui'; ctx.lineWidth = 3;
      ctx.strokeStyle = '#13202a'; ctx.strokeText(systemNotice.text, width / 2, y);
      ctx.fillStyle = systemNotice.color ?? '#d8f3ff'; ctx.fillText(systemNotice.text, width / 2, y); ctx.textAlign = 'start';
    }
    if ((player.repairProgress ?? 0) > 0) {
      const bw = 240, bh = 12, bx = width / 2 - bw / 2, by = height - 92;
      ctx.fillStyle = 'rgba(12, 24, 30, 0.78)';
      ctx.fillRect(bx - 6, by - 22, bw + 12, bh + 30);
      ctx.strokeStyle = '#7cd6ff';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(bx - 6, by - 22, bw + 12, bh + 30);
      ctx.fillStyle = '#253944';
      ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = '#7cff9b';
      ctx.fillRect(bx, by, bw * player.repairProgress, bh);
      ctx.font = 'bold 11px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#d8f6ff';
      ctx.fillText(`ALLIED AIRBASE · REPAIRING & REARMING ${Math.round(player.repairProgress * 100)}%`, width / 2, by - 7);
      ctx.textAlign = 'start';
    }
    if (keys.has('c')) {
      ctx.fillStyle = '#edf5de'; ctx.font = 'bold 13px system-ui';
      ctx.fillText('FREE LOOK', width - 103, 204);
    }
    if (zoomed) {
      ctx.fillStyle = '#9eeefa'; ctx.font = 'bold 12px ui-monospace, monospace';
      ctx.fillText('ZOOM 2.2x', width - 103, keys.has('c') ? 220 : 204);
    }
    // MISSILE INCOMING warning banner when an enemy missile is homing on the player
    const incoming = missiles.filter(m => !m.friendly && m.target?.ref === player);
    if (incoming.length) {
      const closestMsl = incoming.reduce((a, b) => range(a, player) < range(b, player) ? a : b);
      const nearestDist = Math.round(range(closestMsl, player));
      const flash = Math.sin(elapsed * 18) > -0.25;
      if (flash) {
        ctx.textAlign = 'center';
        ctx.font = 'bold 22px system-ui';
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#29070c';
        ctx.fillStyle = '#ff3b56';
        ctx.strokeText(`MISSILE INCOMING  (${nearestDist} m)`, width / 2, 108);
        ctx.fillText(`MISSILE INCOMING  (${nearestDist} m)`, width / 2, 108);
        ctx.font = 'bold 12px ui-monospace, monospace';
        ctx.fillStyle = '#ffd59e';
        ctx.strokeText('PRESS X TO DEPLOY FLARES & CHAFF', width / 2, 128);
        ctx.fillText('PRESS X TO DEPLOY FLARES & CHAFF', width / 2, 128);
        // Directional edge arrow pointing toward incoming missile
        const mp = cameraPoint(closestMsl, camera);
        const ang = Math.atan2(-mp.y, mp.x);
        const ix = width / 2 + Math.cos(ang) * (width * 0.36);
        const iy = height / 2 + Math.sin(ang) * (height * 0.34);
        ctx.fillStyle = '#ff3b56';
        ctx.beginPath(); ctx.arc(ix, iy, 6, 0, Math.PI * 2); ctx.fill();
        ctx.font = 'bold 11px ui-monospace, monospace';
        ctx.fillText('MSL', ix, iy - 10);
        ctx.textAlign = 'start';
      }
    }
    // G-Force Blackout / Redout vignette overlay
    if (Math.abs(player.gStrain) > 0.08) {
      const intensity = Math.min(0.92, Math.abs(player.gStrain));
      const isBlackout = player.gStrain > 0;
      const grad = ctx.createRadialGradient(width / 2, height / 2, Math.max(40, width * (0.45 - intensity * 0.34)), width / 2, height / 2, width * 0.65);
      grad.addColorStop(0, isBlackout ? `rgba(0,0,0,${(intensity * 0.52).toFixed(2)})` : `rgba(175,18,18,${(intensity * 0.38).toFixed(2)})`);
      grad.addColorStop(1, isBlackout ? `rgba(0,0,0,${intensity.toFixed(2)})` : `rgba(165,12,12,${(intensity * 0.85).toFixed(2)})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);
      if (intensity > 0.45) {
        ctx.textAlign = 'center';
        ctx.font = 'bold 18px ui-monospace, monospace';
        ctx.fillStyle = isBlackout ? '#cfd4d8' : '#ff9999';
        ctx.fillText(isBlackout ? (intensity > 0.78 ? 'G-LOC · BLACKOUT' : 'HIGH G · BLACKING OUT') : 'NEGATIVE G · REDOUT', width / 2, height - 48);
        ctx.textAlign = 'start';
      }
    }
  }
}

document.addEventListener('keydown', event => {
  const key = event.key.toLowerCase();
  if (mode === 'hangar' && key === 'escape') { closeHangar(); return; }
  if (mode === 'settings' && key === 'escape') { closeSettings(); return; }
  if (event.target.tagName === 'BUTTON' && (mode !== 'playing' || key === 'enter' || (key === ' ' && event.target === ui.pause))) return;
  if (key === 'p' || key === 'escape') { if (!event.repeat) togglePause(); return; }
  if (mode === 'playing' && key === 'f') { if (!event.repeat) { event.preventDefault(); cycleFlaps(); } return; }
  if (mode === 'playing' && key === 'g') { if (!event.repeat) { event.preventDefault(); toggleGear(); } return; }
  if (mode === 'playing' && key === 'z') { if (!event.repeat) { event.preventDefault(); zoomed = !zoomed; } return; }
  if (mode === 'playing' && key === 'x') { if (!event.repeat) { event.preventDefault(); deployCountermeasures(player, true); } return; }
  if (mode === 'playing' && key === 'i') { if (!event.repeat) { event.preventDefault(); toggleWingSweep(); } return; }
  if (mode === 'playing' && key === 'h') { if (!event.repeat) { event.preventDefault(); toggleVtol(); } return; }
  if (mode === 'playing' && key === 'e') { if (!event.repeat) { event.preventDefault(); beginEject('Ejected safely'); } return; }
  if (mode === 'playing' && key === 'n') {
    if (!event.repeat) {
      event.preventDefault();
      if (missileCam) {
        missileCam = false;
        showNotice('CAMERA: AIRCRAFT VIEW', 1.4, '#c8f0ff');
      } else if (activePlayerMissile()) {
        missileCam = true;
        playUiBeep(920, 0.07, 0.08, 'sine');
      } else {
        showNotice('NO ACTIVE MISSILE IN FLIGHT', 1.6, '#ffd27a');
      }
    }
    return;
  }
  if (mode === 'playing' && key === '1') {
    if (!event.repeat) { event.preventDefault(); player.weapon = 'gun'; showNotice('WEAPON: GUN [1]', 1.6, '#e8f5d6'); }
    return;
  }
  if (mode === 'playing' && key === '2') {
    if (!event.repeat) {
      event.preventDefault();
      if (!player.stats.missile || player.maxMissiles === 0) showNotice('NO MISSILES ON THIS AIRCRAFT', 1.8, '#ffd27a');
      else { player.weapon = 'missile'; showNotice(`WEAPON: ${player.stats.missile.name} [2] (${player.missiles} LEFT)`, 1.6, '#9eeefa'); }
    }
    return;
  }
  if (mode === 'playing' && key === 'b') {
    if (!event.repeat) { event.preventDefault(); dropBomb(); }
    return;
  }
  if (mode === 'playing' && key === 'r') {
    if (!event.repeat) { event.preventDefault(); fireRocket(); }
    return;
  }
  if (mode === 'playing' && key === ' ') {
    if (!event.repeat && (player.maxBombs ?? 0) > 0 && player.maxMissiles === 0) {
      event.preventDefault(); dropBomb(); return;
    }
  }
  if (mode === 'playing' && ['arrowleft','arrowright','arrowup','arrowdown','w','a','s','d','c',' '].includes(key)) {
    if (key === 'c' && !keys.has('c')) steeringTarget = null;
    event.preventDefault(); keys.add(key);
  }
});
document.addEventListener('keyup', event => {
  const key = event.key.toLowerCase();
  keys.delete(key);
  if (key === 'c') lookTarget = null;
});
window.addEventListener('blur', () => { if (mode === 'playing') changeMode('paused'); });
ui.pause.onclick = () => { ui.pause.blur(); togglePause(); };
ui.action.onclick = () => {
  if (mode === 'menu') { changeMode('difficulty'); ui.diffNormal?.focus(); return; }
  if (mode !== 'paused') reset(true);
  changeMode('playing');
};
const startWithDifficulty = level => {
  selectedDifficulty = level;
  reset(true);
  changeMode('playing');
};
if (ui.diffEasy) ui.diffEasy.onclick = () => startWithDifficulty('easy');
if (ui.diffNormal) ui.diffNormal.onclick = () => startWithDifficulty('normal');
if (ui.diffHard) ui.diffHard.onclick = () => startWithDifficulty('hard');
if (ui.diffInsane) ui.diffInsane.onclick = () => startWithDifficulty('insane');
if (ui.diffFlight) ui.diffFlight.onclick = () => startWithDifficulty('flight');
if (ui.diffBack) ui.diffBack.onclick = () => changeMode('menu');
const renderGafLoadouts = id => {
  if (!ui.gafLoadoutOpts) return;
  const list = gafLoadouts[id] || [];
  const activeId = gafLoadoutSelection[id] || list[0]?.id;
  if (ui.gafLoadoutTitle) ui.gafLoadoutTitle.textContent = `ORDNANCE LOADOUT — ${(airframes[id]?.name || id).toUpperCase()}`;
  ui.gafLoadoutOpts.innerHTML = '';
  for (const lo of list) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `gaf-loadout-btn${lo.isNuke ? ' nuke' : ''}${lo.id === activeId ? ' selected' : ''}`;
    btn.setAttribute('aria-pressed', String(lo.id === activeId));
    btn.innerHTML = `${lo.label}<span>${lo.desc}</span>`;
    btn.onclick = () => {
      gafLoadoutSelection[id] = lo.id;
      renderGafLoadouts(id);
    };
    ui.gafLoadoutOpts.appendChild(btn);
  }
};
const refreshGafScores = () => {
  if (!ui.gafPlaneGrid) return;
  for (const btn of ui.gafPlaneGrid.querySelectorAll('[data-gaf-jet]')) {
    const id = btn.dataset.gafJet;
    const titleEl = btn.querySelector('strong');
    if (!titleEl) continue;
    const baseName = titleEl.dataset.baseName || (titleEl.dataset.baseName = titleEl.textContent.trim());
    const best = planeBest(id);
    titleEl.innerHTML = `${baseName} <span class="gaf-score-badge">★ ${best}</span>`;
  }
};
if (ui.specialModeBtn) ui.specialModeBtn.onclick = () => {
  if (!aircraftInfo[selectedJet]?.specialOnly) lastStandardJet = selectedJet;
  refreshGafScores();
  selectGafPlane(gafSelectedJet);
  changeMode('special');
};
if (ui.gafBack) ui.gafBack.onclick = () => changeMode('menu');
const selectGafPlane = id => {
  gafSelectedJet = id;
  if (ui.gafPlaneGrid) {
    for (const btn of ui.gafPlaneGrid.querySelectorAll('[data-gaf-jet]')) {
      const active = btn.dataset.gafJet === id;
      btn.classList.toggle('selected', active);
      btn.setAttribute('aria-pressed', String(active));
    }
  }
  renderGafLoadouts(id);
};
const launchGafSortie = () => {
  if (!aircraftInfo[selectedJet]?.specialOnly) lastStandardJet = selectedJet;
  selectedJet = gafSelectedJet;
  selectedDifficulty = 'groundAttack';
  reset(true);
  changeMode('playing');
};
if (ui.gafPlaneGrid) {
  for (const btn of ui.gafPlaneGrid.querySelectorAll('[data-gaf-jet]')) {
    btn.onclick = () => selectGafPlane(btn.dataset.gafJet);
    btn.ondblclick = () => { selectGafPlane(btn.dataset.gafJet); launchGafSortie(); };
  }
}
if (ui.gafLaunch) ui.gafLaunch.onclick = launchGafSortie;
if (ui.mainMenuBtn) ui.mainMenuBtn.onclick = () => changeMode('menu');

function syncNationTabs(activeNation) {
  if (ui.nation && ui.nation.value !== activeNation) ui.nation.value = activeNation;
  if (!ui.nationTabs) return;
  for (const btn of ui.nationTabs.querySelectorAll('[data-nation]')) {
    btn.setAttribute('aria-pressed', String(btn.dataset.nation === activeNation));
  }
}

function selectNation(nation) {
  if (!techTrees[nation]) return;
  syncNationTabs(nation);
  const [first] = techTrees[nation][0];
  renderTechTree();
  showAirframe(first);
}

function renderTechTree() {
  const nation = techTrees[ui.nation.value] ? ui.nation.value : 'USA';
  syncNationTabs(nation);
  const rows = techTrees[nation].map((ids, index) => {
    const row = document.createElement('div');
    row.className = 'tier-row airframes';
    const title = document.createElement('span');
    title.textContent = `Tier ${index + 1} · ${['WWII Props', 'Early Jets', 'Early Supersonic', 'Modern', 'Advanced'][index]}`;
    row.append(title);
    for (const id of ids) {
      const button = document.createElement('button');
      button.type = 'button'; button.dataset.jet = id;
      const best = planeBest(id);
      button.textContent = best > 0 ? `${airframes[id].name} ★ ${best}` : airframes[id].name;
      button.title = `Best score with ${airframes[id].name}: ${best}`;
      button.setAttribute('aria-pressed', String(id === previewJet));
      button.onclick = () => showAirframe(id);
      row.append(button);
    }
    return row;
  });
  ui.techTree.replaceChildren(...rows);
}

function showAirframe(id) {
  previewJet = id;
  const model = airframes[id];
  const { nation, tier } = aircraftInfo[id];
  const stats = statsFor(id);
  const mslDesc = stats.missiles > 0 && stats.missile ? `${stats.missiles}× ${stats.missile.name}` : 'Guns only';
  const cmDesc = stats.flares > 0 ? ` · ${stats.flares} Flares/Chaff` : '';
  const bestDesc = `Best ${planeBest(id)}`;
  ui.airframe.textContent = `${model.name} · Tier ${tier} · ${bestDesc} · ${stats.reference} · ${stats.gun.name} (${stats.ammo}) · ${mslDesc}${cmDesc}`;
  ui.airframe.title = 'Published speeds depend on variant, altitude and loadout. Flight handling and damage use arcade tuning.';
  ui.equip.textContent = id === selectedJet ? 'Equipped' : 'Equip jet';
  ui.equip.disabled = id === selectedJet;
  draftLivery = normalizePaint(id, liveries[id]);
  ui.livery.value = draftLivery.preset;
  ui.accent.value = draftLivery.accent;
  syncStickerChips();
  syncPartChips();
  if (ui.stickerColor) ui.stickerColor.value = draftLivery.stickerColor;
  applyCustomStickers(id, draftLivery);
  ui.saveStatus.textContent = '';
  if (ui.nation.value !== nation || !ui.techTree.children.length) {
    syncNationTabs(nation);
    renderTechTree();
  } else {
    syncNationTabs(nation);
    for (const button of ui.techTree.querySelectorAll('[data-jet]')) button.setAttribute('aria-pressed', String(button.dataset.jet === id));
  }
}

function closeHangar() {
  applyCustomStickers(previewJet, liveries[previewJet]);
  applyCustomStickers(selectedJet, liveries[selectedJet]);
  changeMode(hangarFrom);
  ui.hangar.focus();
}

ui.hangar.onclick = () => {
  if (selectedDifficulty === 'groundAttack' && mode !== 'menu') return;
  hangarFrom = mode;
  changeMode('hangar');
  showAirframe(selectedJet);
  ui.nation.focus();
};
ui.nation.onchange = () => selectNation(ui.nation.value);
ui.nation.oninput = () => selectNation(ui.nation.value);
if (ui.nationTabs) {
  for (const btn of ui.nationTabs.querySelectorAll('[data-nation]')) {
    btn.onclick = () => selectNation(btn.dataset.nation);
  }
}
let selectedPart = 'body';
function syncStickerChips() {
  if (!ui.stickerChips) return;
  const active = draftLivery?.stickers ?? [];
  for (const btn of ui.stickerChips.querySelectorAll('[data-sticker]')) {
    const s = btn.dataset.sticker;
    const on = s === 'none' ? active.length === 0 : active.includes(s);
    btn.setAttribute('aria-pressed', String(on));
  }
}
function syncPartChips() {
  if (!ui.partChips) return;
  const pc = draftLivery?.partColors ?? {};
  for (const btn of ui.partChips.querySelectorAll('[data-part]')) {
    const p = btn.dataset.part;
    btn.setAttribute('aria-pressed', String(p === selectedPart));
    if (pc[p]) {
      btn.classList.add('has-color');
      btn.style.setProperty('--part-dot', pc[p]);
    } else {
      btn.classList.remove('has-color');
    }
  }
  if (ui.partColor) ui.partColor.value = pc[selectedPart] || '#7c8a96';
}

ui.livery.onchange = () => { draftLivery.preset = ui.livery.value; ui.saveStatus.textContent = ''; };
const onAccentChange = () => { draftLivery.accent = ui.accent.value; ui.saveStatus.textContent = ''; };
ui.accent.oninput = onAccentChange;
ui.accent.onchange = onAccentChange;

if (ui.stickerChips) {
  for (const btn of ui.stickerChips.querySelectorAll('[data-sticker]')) {
    btn.onclick = () => {
      const s = btn.dataset.sticker;
      if (s === 'none') {
        draftLivery.stickers = [];
      } else {
        const idx = draftLivery.stickers.indexOf(s);
        if (idx >= 0) draftLivery.stickers.splice(idx, 1); // Press equipped sticker to unequip!
        else draftLivery.stickers.push(s); // Combine multiple stickers!
      }
      draftLivery.sticker = draftLivery.stickers[0] ?? 'none';
      syncStickerChips();
      applyCustomStickers(previewJet, draftLivery);
      ui.saveStatus.textContent = '';
    };
  }
}
if (ui.partChips) {
  for (const btn of ui.partChips.querySelectorAll('[data-part]')) {
    btn.onclick = () => {
      selectedPart = btn.dataset.part;
      syncPartChips();
    };
  }
}
const onPartColorChange = () => {
  if (!draftLivery.partColors) draftLivery.partColors = {};
  draftLivery.partColors[selectedPart] = ui.partColor.value;
  syncPartChips();
  ui.saveStatus.textContent = '';
};
if (ui.partColor) {
  ui.partColor.oninput = onPartColorChange;
  ui.partColor.onchange = onPartColorChange;
}
if (ui.clearPartColor) {
  ui.clearPartColor.onclick = () => {
    if (draftLivery.partColors) delete draftLivery.partColors[selectedPart];
    syncPartChips();
    ui.saveStatus.textContent = '';
  };
}
const onStickerColorChange = () => {
  draftLivery.stickerColor = ui.stickerColor.value;
  if (!draftLivery.stickers.length) {
    draftLivery.stickers = ['default'];
    draftLivery.sticker = 'default';
    syncStickerChips();
  }
  applyCustomStickers(previewJet, draftLivery);
  ui.saveStatus.textContent = '';
};
if (ui.stickerColor) {
  ui.stickerColor.oninput = onStickerColorChange;
  ui.stickerColor.onchange = onStickerColorChange;
}
// Interactive 360-degree mouse & touch drag orbit in the Hangar preview!
if (ui.hangarPreviewWrap) {
  ui.hangarPreviewWrap.addEventListener('pointerdown', event => {
    if (mode !== 'hangar') return;
    hangarDragging = true;
    hangarManualOrbit = true;
    hangarDragX = event.clientX;
    hangarDragY = event.clientY;
    ui.hangarPreviewWrap.classList.add('dragging');
    ui.hangarPreviewWrap.setPointerCapture?.(event.pointerId);
  });
  ui.hangarPreviewWrap.addEventListener('pointermove', event => {
    if (!hangarDragging || mode !== 'hangar') return;
    const dx = event.clientX - hangarDragX;
    const dy = event.clientY - hangarDragY;
    hangarDragX = event.clientX;
    hangarDragY = event.clientY;
    previewAngle += dx * 0.011;
    hangarPitch = clamp(hangarPitch + dy * 0.009, -1.25, 1.25);
  });
  const endHangarDrag = () => {
    hangarDragging = false;
    ui.hangarPreviewWrap.classList.remove('dragging');
  };
  ui.hangarPreviewWrap.addEventListener('pointerup', endHangarDrag);
  ui.hangarPreviewWrap.addEventListener('pointercancel', endHangarDrag);
  ui.hangarPreviewWrap.addEventListener('dblclick', () => {
    hangarManualOrbit = false;
    hangarPitch = 0.42;
    hangarZoomTarget = 1;
  });
}
ui.savePaint.onclick = () => {
  liveries[previewJet] = normalizePaint(previewJet, draftLivery);
  applyCustomStickers(previewJet, liveries[previewJet]);
  ui.saveStatus.textContent = saveHangar() ? 'Paint & stickers saved' : 'Saved for this session';
};
if (ui.resetPaint) ui.resetPaint.onclick = () => {
  draftLivery = normalizePaint(previewJet, defaultLivery);
  delete liveries[previewJet];
  ui.livery.value = draftLivery.preset;
  ui.accent.value = draftLivery.accent;
  syncStickerChips();
  syncPartChips();
  if (ui.stickerColor) ui.stickerColor.value = draftLivery.stickerColor;
  applyCustomStickers(previewJet, draftLivery);
  saveHangar();
  ui.saveStatus.textContent = 'Reset to factory paint';
};
ui.equip.onclick = () => {
  selectedJet = previewJet;
  liveries[selectedJet] = normalizePaint(selectedJet, draftLivery);
  applyCustomStickers(selectedJet, liveries[selectedJet]);
  saveHangar();
  if (ui.best) ui.best.textContent = `BEST ${planeBest(selectedJet)}`;
  closeHangar();
};
ui.back.onclick = closeHangar;

function closeSettings() {
  saveSettings();
  changeMode(settingsFrom);
  ui.settingsBtn?.focus();
}

function setSettingsTab(tab) {
  const showControls = tab === 'controls';
  if (ui.settingsGeneralPane) ui.settingsGeneralPane.hidden = showControls;
  if (ui.settingsControlsPane) ui.settingsControlsPane.hidden = !showControls;
  if (ui.settingsTabGeneral) ui.settingsTabGeneral.setAttribute('aria-pressed', String(!showControls));
  if (ui.settingsTabControls) ui.settingsTabControls.setAttribute('aria-pressed', String(showControls));
}

if (ui.settingsTabGeneral) ui.settingsTabGeneral.onclick = () => setSettingsTab('general');
if (ui.settingsTabControls) ui.settingsTabControls.onclick = () => setSettingsTab('controls');

if (ui.settingsBtn) ui.settingsBtn.onclick = () => {
  settingsFrom = mode;
  applySettings();
  setSettingsTab('general');
  changeMode('settings');
  ui.setQuality?.focus();
};
if (ui.settingsBack) ui.settingsBack.onclick = closeSettings;
if (ui.settingsReset) ui.settingsReset.onclick = () => {
  settings = settingsStore.reset();
  applySettings();
};
if (ui.setQuality) ui.setQuality.onchange = () => { settings.quality = ui.setQuality.value; applySettings(); saveSettings(); };
if (ui.setFov) ui.setFov.oninput = () => { settings.fov = Number(ui.setFov.value); applySettings(); saveSettings(); };
if (ui.setShadows) ui.setShadows.onchange = () => { settings.shadows = ui.setShadows.checked; applySettings(); saveSettings(); };
if (ui.setWeatherFx) ui.setWeatherFx.onchange = () => { settings.weatherFx = ui.setWeatherFx.checked; applySettings(); saveSettings(); };
if (ui.setBrightness) ui.setBrightness.oninput = () => { settings.brightness = Number(ui.setBrightness.value); applySettings(); saveSettings(); };
if (ui.setMobileControls) ui.setMobileControls.onchange = () => { settings.mobileControls = ui.setMobileControls.value; applySettings(); saveSettings(); };
if (ui.setSens) ui.setSens.oninput = () => { settings.sensitivity = Number(ui.setSens.value); applySettings(); saveSettings(); };
if (ui.setInvertY) ui.setInvertY.onchange = () => { settings.invertY = ui.setInvertY.checked; applySettings(); saveSettings(); };
if (ui.setSfx) ui.setSfx.onchange = () => { settings.sfx = ui.setSfx.checked; applySettings(); saveSettings(); };
if (ui.setMusic) ui.setMusic.onchange = () => { settings.music = ui.setMusic.checked; applySettings(); saveSettings(); };
const unlockAudio = () => ensureAudio();
for (const evt of ['pointerdown', 'mousedown', 'touchstart', 'click', 'keydown']) {
  window.addEventListener(evt, unlockAudio, { capture: true, passive: true });
}
window.addEventListener('pageshow', unlockAudio, { passive: true });
window.addEventListener('focus', unlockAudio, { passive: true });
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) ensureAudio();
});
ensureAudio();

let mouseSensitivity = 1.32;

function aim(event) {
  const rect = ui.flight.getBoundingClientRect();
  const x = ((event.clientX - rect.left) / rect.width * 2 - 1) * mouseSensitivity;
  const rawY = (1 - (event.clientY - rect.top) / rect.height * 2) * mouseSensitivity;
  const y = settings.invertY ? -rawY : rawY;
  const target = { x: clamp(x, -1, 1), y: clamp(y, -1, 1) };
  if (keys.has('c')) lookTarget = target; else steeringTarget = target;
}
mobileCtrl = VS.createMobileController({
  ui,
  getMode: () => mode,
  getSettings: () => settings,
  getPlayer: () => player,
  getLockState: () => ({ lockedTarget, lockProgress }),
  isZoomed: () => zoomed,
  ensureAudio,
  aim,
  setSteering: (x, y) => { steeringTarget = { x: clamp(x, -1, 1), y: clamp(y, -1, 1) }; },
  clearSteering: () => { steeringTarget = null; },
  fireMissile,
  dropBomb,
  fireRocket,
  toggleZoom: () => { zoomed = !zoomed; },
  toggleGear,
  cycleFlaps,
  deployFlares: () => deployCountermeasures(player, true),
  beginEject: () => beginEject('Ejected safely'),
  togglePause,
  showNotice,
});

ui.flight.addEventListener('pointerdown', event => {
  if (mode !== 'playing') return;
  if (event.button === 1) { camZoomTarget = 1; event.preventDefault(); return; }
  if (mobileCtrl.handleFlightPointerDown(event)) return;
  if (firePointer !== null || event.button !== 0) return;
  firePointer = event.pointerId;
  try { ui.flight.setPointerCapture(event.pointerId); } catch { /* ignore */ }
  aim(event);
});
window.addEventListener('wheel', event => {
  if (mode === 'playing' || mode === 'crashing' || mode === 'crashed' || mode === 'ejecting') {
    if (event.target instanceof Element && event.target.closest('#panel:not([hidden])')) return;
    event.preventDefault();
    camZoomTarget = clamp(camZoomTarget * (event.deltaY < 0 ? 0.90 : 1.11), 0.42, 1.85);
    return;
  }
  const canScroll = node => {
    for (let el = node instanceof Element ? node : null; el && el !== document.body; el = el.parentElement) {
      if (el.scrollHeight > el.clientHeight + 2) {
        const oy = getComputedStyle(el).overflowY;
        if (oy === 'auto' || oy === 'scroll') return true;
      }
    }
    return false;
  };
  if (mode === 'hangar') {
    const wrap = ui.preview?.parentElement;
    const r = wrap?.getBoundingClientRect?.();
    const overPreview = r && event.clientX >= r.left && event.clientX <= r.right && event.clientY >= r.top && event.clientY <= r.bottom;
    if (!overPreview && canScroll(event.target)) return;
    event.preventDefault();
    hangarZoomTarget = clamp(hangarZoomTarget * (event.deltaY < 0 ? 1.11 : 0.90), 0.6, 2.4);
    return;
  }
  if (mode === 'menu') {
    if (canScroll(event.target)) return;
    event.preventDefault();
    menuZoomTarget = clamp(menuZoomTarget * (event.deltaY < 0 ? 1.11 : 0.90), 0.65, 2.2);
  }
}, { passive: false });
ui.flight.addEventListener('pointermove', event => {
  if (mode !== 'playing') return;
  if (mobileCtrl.handleFlightPointerMove(event)) return;
  if (event.pointerType === 'mouse' || firePointer === event.pointerId) aim(event);
});
for (const eventName of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  ui.flight.addEventListener(eventName, event => {
    if (firePointer === event.pointerId) firePointer = null;
    mobileCtrl.handleFlightPointerUp(event);
  });
}

function isFullscreen() {
  return Boolean(document.fullscreenElement || document.webkitFullscreenElement);
}

function updateFullscreenButtons() {
  const label = isFullscreen() ? 'Exit Fullscreen' : 'Fullscreen';
  if (ui.fullscreenBtn) ui.fullscreenBtn.textContent = label;
  if (ui.menuFullscreen) ui.menuFullscreen.textContent = label;
}

function toggleFullscreen() {
  try {
    if (isFullscreen()) {
      const exit = document.exitFullscreen || document.webkitExitFullscreen;
      if (exit) exit.call(document);
    } else {
      const root = document.documentElement || ui.main;
      const req = root.requestFullscreen || root.webkitRequestFullscreen;
      if (req) req.call(root);
    }
  } catch { /* ignore fullscreen rejection */ }
}

function resizeFlightCanvas() {
  const w = Math.max(640, Math.round(window.innerWidth || 1280));
  const h = Math.max(360, Math.round(window.innerHeight || 720));
  if (ui.flight.width !== w || ui.flight.height !== h) {
    ui.flight.width = w;
    ui.flight.height = h;
    width = w;
    height = h;
  }
  applySettings();
}

window.addEventListener('resize', resizeFlightCanvas);
document.addEventListener('fullscreenchange', () => { updateFullscreenButtons(); resizeFlightCanvas(); });
document.addEventListener('webkitfullscreenchange', () => { updateFullscreenButtons(); resizeFlightCanvas(); });
if (ui.fullscreenBtn) ui.fullscreenBtn.onclick = () => { ui.fullscreenBtn.blur(); toggleFullscreen(); };
if (ui.menuFullscreen) ui.menuFullscreen.onclick = () => { ui.menuFullscreen.blur(); toggleFullscreen(); };

loadHangar();
for (const id of Object.keys(factoryPatterns)) {
  if (!liveries[id]) applyCustomStickers(id);
}
loadHighScores();
loadSettings();
resizeFlightCanvas();
updateFullscreenButtons();
reset();
changeMode('menu');
let previous = performance.now();
function frame(now) {
  const dt = clamp((now - previous) / 1000, 0, 0.035);
  previous = now;
  if (mode === 'playing') update(dt);
  else if (mode === 'crashing' || mode === 'crashed') {
    camZoom += (camZoomTarget - camZoom) * (1 - Math.exp(-12 * dt));
    if (wreck) updateWreck(dt);
    else if (ejection) updateEjection(dt);
  } else if (mode === 'ejecting') {
    camZoom += (camZoomTarget - camZoom) * (1 - Math.exp(-12 * dt));
    updateEjection(dt);
  }
  updateAudio(dt);
  if (mode === 'hangar') drawHangar(dt);
  else if (mode === 'menu') drawMenuHangar(dt);
  else draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
