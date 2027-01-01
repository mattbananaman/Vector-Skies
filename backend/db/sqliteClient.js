'use strict';

// Single Responsibility: SQLite database initialization & schema migration using Node's built-in node:sqlite.
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

function createSqliteClient(dbPath) {
  const resolved = path.resolve(dbPath);
  fs.mkdirSync(path.dirname(resolved), { recursive: true });

  const db = new DatabaseSync(resolved);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS high_scores (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      pilot_name TEXT NOT NULL DEFAULT 'PILOT',
      aircraft_id TEXT NOT NULL,
      difficulty TEXT NOT NULL DEFAULT 'normal',
      score INTEGER NOT NULL CHECK (score >= 0 AND score <= 9999999),
      wave INTEGER NOT NULL DEFAULT 1 CHECK (wave >= 1),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_high_scores_aircraft_score
      ON high_scores (aircraft_id, score DESC);
  `);

  return {
    db,
    path: resolved,
    close: () => db.close(),
  };
}

module.exports = { createSqliteClient };
