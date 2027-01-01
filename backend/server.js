'use strict';

// Single Responsibility: Lightweight HTTP JSON API server backed by SQLite (zero external npm dependencies).
const http = require('node:http');
const path = require('node:path');
const { createSqliteClient } = require('./db/sqliteClient');
const { createScoreRepository } = require('./repositories/scoreRepository');

const PORT = Number(process.env.PORT || 3001);
const HOST = process.env.HOST || '127.0.0.1';
const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'data', 'vector_skies.sqlite');
const CORS_ORIGIN = process.env.CORS_ORIGIN || '*';
const MAX_BODY_BYTES = 4096;

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': CORS_ORIGIN,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', chunk => {
      raw += chunk;
      if (raw.length > MAX_BODY_BYTES) {
        reject(new Error('Payload too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      try { resolve(raw ? JSON.parse(raw) : {}); }
      catch { reject(new Error('Invalid JSON')); }
    });
    req.on('error', reject);
  });
}

function createApp(dbPath = DB_PATH) {
  const sqlite = createSqliteClient(dbPath);
  const scores = createScoreRepository(sqlite.db);

  const server = http.createServer(async (req, res) => {
    if (req.method === 'OPTIONS') {
      sendJson(res, 204, {});
      return;
    }

    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);

    if (req.method === 'GET' && url.pathname === '/api/health') {
      sendJson(res, 200, { ok: true, database: 'sqlite' });
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/scores') {
      const limit = url.searchParams.get('limit') || 20;
      sendJson(res, 200, {
        bestByAircraft: scores.getBestPerAircraft(),
        leaderboard: scores.getLeaderboard(limit),
      });
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/scores') {
      try {
        const body = await readJsonBody(req);
        const saved = scores.recordScore(body);
        sendJson(res, 201, { saved, bestByAircraft: scores.getBestPerAircraft() });
      } catch (err) {
        sendJson(res, 400, { error: err.message || 'Bad request' });
      }
      return;
    }

    sendJson(res, 404, { error: 'Not found' });
  });

  return { server, sqlite, scores };
}

if (require.main === module) {
  const { server, sqlite } = createApp();
  server.listen(PORT, HOST, () => {
    console.log(`Vector Skies SQLite API listening on http://${HOST}:${PORT}`);
  });
  const shutdown = () => {
    server.close(() => { sqlite.close(); process.exit(0); });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

module.exports = { createApp };
