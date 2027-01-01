'use strict';

// Single Responsibility & Open/Closed: Data-driven difficulty & Free Flight configurations.
// Adding a new difficulty mode requires only adding an entry here.
(function (root) {
  const VS = (root.VectorSkies = root.VectorSkies || {});

  VS.DIFFICULTIES = Object.freeze({
    easy: {
      name: 'EASY', color: '#9bf0b3',
      enemyCapAdd: -1, startEnemies: 1, spawnIntervalMult: 1.55,
      aiSkillMult: 0.68, leadMult: 0.55, fireIntervalMult: 1.75,
      missileReloadMult: 2.0, missileChance: 0.45, flareChance: 0.45,
      maxGround: 1, startGround: 1, groundSpawnSec: 32, groundFireMult: 1.65,
    },
    normal: {
      name: 'NORMAL', color: '#9eeefa',
      enemyCapAdd: 0, startEnemies: 2, spawnIntervalMult: 1.15,
      aiSkillMult: 0.84, leadMult: 0.74, fireIntervalMult: 1.38,
      missileReloadMult: 1.55, missileChance: 0.62, flareChance: 0.62,
      maxGround: 2, startGround: 2, groundSpawnSec: 22, groundFireMult: 1.32,
    },
    hard: {
      name: 'HARD', color: '#ffd27a',
      enemyCapAdd: 2, startEnemies: 3, spawnIntervalMult: 0.72,
      aiSkillMult: 1.20, leadMult: 1.08, fireIntervalMult: 0.78,
      missileReloadMult: 0.72, missileChance: 1.0, flareChance: 0.95,
      maxGround: 6, startGround: 4, groundSpawnSec: 11, groundFireMult: 0.78,
    },
    insane: {
      name: 'INSANE', color: '#ff7a7a',
      enemyCapAdd: 5, startEnemies: 5, spawnIntervalMult: 0.36,
      aiSkillMult: 1.44, leadMult: 1.16, fireIntervalMult: 0.52,
      missileReloadMult: 0.42, missileChance: 1.0, flareChance: 1.0,
      maxGround: 10, startGround: 7, groundSpawnSec: 5.5, groundFireMult: 0.52,
    },
    flight: {
      name: 'FLIGHT MODE', color: '#9fd8ff', freeFlight: true,
      enemyCapAdd: -99, startEnemies: 0, spawnIntervalMult: 999,
      aiSkillMult: 0, leadMult: 0, fireIntervalMult: 999,
      missileReloadMult: 999, missileChance: 0, flareChance: 0,
      maxGround: 0, startGround: 0, groundSpawnSec: 999, groundFireMult: 999,
    },
    groundAttack: {
      name: 'GROUND ATTACK FORCE', color: '#ffb86c', groundAttack: true,
      enemyCapAdd: -1, startEnemies: 1, spawnIntervalMult: 1.85,
      aiSkillMult: 0.78, leadMult: 0.65, fireIntervalMult: 1.55,
      missileReloadMult: 1.85, missileChance: 0.45, flareChance: 0.5,
      maxGround: 0, startGround: 0, groundSpawnSec: 999, groundFireMult: 1.35,
    },
  });

  VS.getDifficultyConfig = id => VS.DIFFICULTIES[id] || VS.DIFFICULTIES.normal;
})(typeof globalThis !== 'undefined' ? globalThis : window);
