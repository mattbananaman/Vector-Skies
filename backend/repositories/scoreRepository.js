'use strict';

// Single Responsibility & Dependency Inversion: Parameterized SQLite repository for aircraft high scores.
const VALID_DIFFICULTIES = new Set(['easy', 'normal', 'hard', 'insane', 'flight']);
const AIRCRAFT_ID_RE = /^[a-z0-9_]{2,20}$/i;

function sanitizePilotName(raw) {
  const cleaned = String(raw ?? 'PILOT').replace(/[^a-zA-Z0-9 _-]/g, '').trim().slice(0, 20);
  return cleaned || 'PILOT';
}

function createScoreRepository(db) {
  const insertStmt = db.prepare(`
    INSERT INTO high_scores (pilot_name, aircraft_id, difficulty, score, wave)
    VALUES (?, ?, ?, ?, ?)
  `);

  const topByAircraftStmt = db.prepare(`
    SELECT aircraft_id, MAX(score) AS best_score
    FROM high_scores
    GROUP BY aircraft_id
  `);

  const leaderboardStmt = db.prepare(`
    SELECT id, pilot_name, aircraft_id, difficulty, score, wave, created_at
    FROM high_scores
    ORDER BY score DESC, created_at ASC
    LIMIT ?
  `);

  const recordScore = ({ pilotName, aircraftId, difficulty = 'normal', score, wave = 1 }) => {
    const id = String(aircraftId ?? '').trim();
    if (!AIRCRAFT_ID_RE.test(id)) throw new Error('Invalid aircraftId');
    const diff = VALID_DIFFICULTIES.has(difficulty) ? difficulty : 'normal';
    const numericScore = Math.floor(Number(score));
    if (!Number.isFinite(numericScore) || numericScore < 0 || numericScore > 9999999) {
      throw new Error('Invalid score');
    }
    const numericWave = Math.max(1, Math.min(999, Math.floor(Number(wave) || 1)));
    const pilot = sanitizePilotName(pilotName);
    const info = insertStmt.run(pilot, id, diff, numericScore, numericWave);
    return {
      id: Number(info.lastInsertRowid),
      pilotName: pilot,
      aircraftId: id,
      difficulty: diff,
      score: numericScore,
      wave: numericWave,
    };
  };

  const getBestPerAircraft = () => {
    const rows = topByAircraftStmt.all();
    const map = Object.create(null);
    for (const row of rows) map[row.aircraft_id] = Number(row.best_score) || 0;
    return map;
  };

  const getLeaderboard = (limit = 20) => {
    const safeLimit = Math.max(1, Math.min(100, Math.floor(Number(limit) || 20)));
    return leaderboardStmt.all(safeLimit);
  };

  return { recordScore, getBestPerAircraft, getLeaderboard };
}

module.exports = { createScoreRepository };
