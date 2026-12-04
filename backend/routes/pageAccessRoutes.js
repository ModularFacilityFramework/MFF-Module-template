// Which roles can see which of this module's tabs - staff (canManageUsers,
// checked frontend-side via coreApi.useRoles) always see every tab
// regardless of what's configured here; this only ever adds visibility for
// non-staff roles. Everything this module needs from core comes through
// coreApi - see docs/MFF-Core_module-core-api.md for the full contract.
const express = require('express');
const fail = require('../utils/fail');

const KNOWN_PAGES = [
  { key: 'overview', label: 'Overview' }
];

module.exports = function buildRouter(coreApi) {
  const router = express.Router();

  // Who may change page access. One middleware for both the save route and the
  // probe below, so the frontend can never offer a Save the server refuses.
  const mayEdit = coreApi.checkRole(['developer', 'administrator']);

  // Answers 200 to someone who may save, 403 (from checkRole) to anyone else.
  // The tab asks this instead of testing role names itself, so core's own
  // rules (e.g. its superuser role, "view as") apply.
  router.get('/page-access/can-save', coreApi.authenticateToken, mayEdit, (req, res) => res.json({ canSave: true }));

  router.get('/page-access', coreApi.authenticateToken, async (req, res) => {
    let conn;
    try {
      conn = await coreApi.pool.getConnection();
      const roles = await coreApi.listRoles();
      const rows = await conn.query('SELECT page_key, role FROM example_page_access');
      const access = {};
      for (const page of KNOWN_PAGES) access[page.key] = [];
      for (const row of rows) {
        if (!access[row.page_key]) access[row.page_key] = [];
        access[row.page_key].push(row.role);
      }
      res.json({ pages: KNOWN_PAGES, roles, access });
    } catch (err) {
      fail(res, 'Failed to fetch page access', err);
    } finally {
      if (conn) conn.release();
    }
  });

  router.put('/page-access', coreApi.authenticateToken, mayEdit, async (req, res) => {
    const { access } = req.body || {};
    if (!access || typeof access !== 'object') return res.status(400).json({ error: 'access object is required' });

    let conn;
    try {
      conn = await coreApi.pool.getConnection();
      const validRoles = await coreApi.listRoles();
      await conn.beginTransaction();
      await conn.query('DELETE FROM example_page_access');
      for (const page of KNOWN_PAGES) {
        const requestedRoles = Array.isArray(access[page.key]) ? access[page.key] : [];
        for (const role of requestedRoles) {
          if (!validRoles.includes(role)) continue;
          await conn.query('INSERT INTO example_page_access (page_key, role) VALUES (?, ?)', [page.key, role]);
        }
      }
      await conn.commit();
      res.json({ success: true });
    } catch (err) {
      // A rollback can itself fail (lost connection); that must not replace
      // the answer or reach Express's own error page.
      if (conn) await conn.rollback().catch(rollbackErr => console.error('Rollback failed:', rollbackErr));
      fail(res, 'Failed to update page access', err);
    } finally {
      if (conn) conn.release();
    }
  });

  return router;
};
