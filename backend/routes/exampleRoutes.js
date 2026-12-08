// Example route file - delete/replace once this module has its own real routes.
// Everything this module needs from core comes through coreApi (passed into
// register() in ../index.js and down to here) - never via a relative require
// into an mff-core checkout. See docs/MFF-Core_module-core-api.md for the full contract.
const express = require('express');
const fail = require('../utils/fail');

module.exports = function buildRouter(coreApi) {
  const router = express.Router();

  // GET /api/example/things - any authenticated user
  router.get('/things', coreApi.authenticateToken, async (req, res) => {
    let conn;
    try {
      conn = await coreApi.pool.getConnection();
      const rows = await conn.query(
        'SELECT id, name, owner_id, created_at FROM example_things WHERE owner_id = ? ORDER BY created_at DESC',
        [req.user.id]
      );
      res.json(rows);
    } catch (err) {
      fail(res, 'Failed to fetch things', err);
    } finally {
      if (conn) conn.release();
    }
  });

  // POST /api/example/things - an action only some roles may do (checkRole).
  // This is not page access: who can open the module is core's Access page,
  // checked by core before this router runs.
  router.post('/things', coreApi.authenticateToken, coreApi.checkRole(['developer', 'administrator']), async (req, res) => {
    // req.body is undefined when a request sends no JSON.
    const { name } = req.body || {};
    if (!name) return res.status(400).json({ error: 'name is required' });

    let conn;
    try {
      conn = await coreApi.pool.getConnection();
      const result = await conn.query(
        'INSERT INTO example_things (name, owner_id) VALUES (?, ?)',
        [name, req.user.id]
      );
      // coreApi.pool is created with bigIntAsNumber/insertIdAsNumber (matching
      // core's own pool config) - result.insertId is already a plain Number.
      res.status(201).json({ id: result.insertId, name, owner_id: req.user.id });
    } catch (err) {
      fail(res, 'Failed to create thing', err);
    } finally {
      if (conn) conn.release();
    }
  });

  return router;
};
