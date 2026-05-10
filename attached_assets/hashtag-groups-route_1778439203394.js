// backend/routes/hashtag-groups.js
// ─────────────────────────────────────────────────────────────────────────────
// Full CRUD for per-customer hashtag groups.
// All routes require JWT auth via the authenticate middleware.
// Pool is injected from server.js (never recreated here).
// ─────────────────────────────────────────────────────────────────────────────

const express = require('express');
const { authenticate } = require('../middleware/auth');

const MAX_GROUPS_PER_CUSTOMER = 30;
const MAX_HASHTAGS_PER_GROUP = 30;
const VALID_COLORS = [
  '#7C5CFC', '#3B82F6', '#22C55E', '#EAB308',
  '#EF4444', '#EC4899', '#14B8A6', '#F97316',
];
const VALID_PLATFORMS = ['facebook', 'instagram', 'google_business'];

module.exports = (pool) => {
  const router = express.Router();

  // ── GET /api/hashtag-groups ──────────────────────────────────────────────
  // Returns all groups for the authenticated customer, newest first.
  router.get('/', authenticate, async (req, res) => {
    try {
      const result = await pool.query(
        `SELECT
           id, name, hashtags, platforms, color,
           is_default, usage_count, last_used_at, created_at, updated_at
         FROM hashtag_groups
         WHERE customer_id = $1
         ORDER BY is_default DESC, created_at DESC`,
        [req.customerId]
      );
      res.json(result.rows);
    } catch (error) {
      console.error('[hashtag-groups] GET /', error.message);
      res.status(500).json({ error: error.message });
    }
  });

  // ── POST /api/hashtag-groups ─────────────────────────────────────────────
  // Creates a new group.
  router.post('/', authenticate, async (req, res) => {
    try {
      const { name, hashtags = [], platforms = [], color = '#7C5CFC', is_default = false } = req.body;

      // ── Validation ──────────────────────────────────────────────────────
      if (!name || typeof name !== 'string' || name.trim().length === 0) {
        return res.status(400).json({ error: 'Group name is required' });
      }
      if (name.trim().length > 100) {
        return res.status(400).json({ error: 'Group name must be 100 characters or fewer' });
      }
      if (!Array.isArray(hashtags)) {
        return res.status(400).json({ error: 'hashtags must be an array' });
      }
      if (hashtags.length > MAX_HASHTAGS_PER_GROUP) {
        return res.status(400).json({ error: `Maximum ${MAX_HASHTAGS_PER_GROUP} hashtags per group` });
      }
      if (!Array.isArray(platforms)) {
        return res.status(400).json({ error: 'platforms must be an array' });
      }
      const invalidPlatforms = platforms.filter((p) => !VALID_PLATFORMS.includes(p));
      if (invalidPlatforms.length > 0) {
        return res.status(400).json({ error: `Invalid platforms: ${invalidPlatforms.join(', ')}` });
      }
      if (!VALID_COLORS.includes(color)) {
        return res.status(400).json({ error: 'Invalid color value' });
      }

      // ── Group limit check ────────────────────────────────────────────────
      const countRes = await pool.query(
        'SELECT COUNT(*) FROM hashtag_groups WHERE customer_id = $1',
        [req.customerId]
      );
      if (parseInt(countRes.rows[0].count, 10) >= MAX_GROUPS_PER_CUSTOMER) {
        return res.status(400).json({ error: `Maximum ${MAX_GROUPS_PER_CUSTOMER} groups per account` });
      }

      // ── Sanitise hashtags: ensure each starts with # ─────────────────────
      const cleanHashtags = hashtags
        .map((h) => {
          const trimmed = String(h).trim();
          return trimmed.startsWith('#') ? trimmed : `#${trimmed}`;
        })
        .filter((h) => h.length > 1); // drop bare "#"

      // ── If setting as default, clear the current default first ───────────
      if (is_default) {
        await pool.query(
          'UPDATE hashtag_groups SET is_default = false, updated_at = NOW() WHERE customer_id = $1',
          [req.customerId]
        );
      }

      const result = await pool.query(
        `INSERT INTO hashtag_groups
           (customer_id, name, hashtags, platforms, color, is_default)
         VALUES ($1, $2, $3::jsonb, $4::jsonb, $5, $6)
         RETURNING
           id, name, hashtags, platforms, color,
           is_default, usage_count, last_used_at, created_at, updated_at`,
        [
          req.customerId,
          name.trim(),
          JSON.stringify(cleanHashtags),
          JSON.stringify(platforms),
          color,
          !!is_default,
        ]
      );

      res.status(201).json(result.rows[0]);
    } catch (error) {
      console.error('[hashtag-groups] POST /', error.message);
      res.status(500).json({ error: error.message });
    }
  });

  // ── PATCH /api/hashtag-groups/:id ───────────────────────────────────────
  // Updates an existing group. All fields are optional (partial update).
  router.patch('/:id', authenticate, async (req, res) => {
    try {
      const groupId = parseInt(req.params.id, 10);
      if (isNaN(groupId)) return res.status(400).json({ error: 'Invalid group id' });

      // ── Confirm ownership ────────────────────────────────────────────────
      const existing = await pool.query(
        'SELECT id FROM hashtag_groups WHERE id = $1 AND customer_id = $2',
        [groupId, req.customerId]
      );
      if (existing.rows.length === 0) {
        return res.status(404).json({ error: 'Group not found' });
      }

      const { name, hashtags, platforms, color, is_default } = req.body;

      // ── Per-field validation ─────────────────────────────────────────────
      if (name !== undefined) {
        if (typeof name !== 'string' || name.trim().length === 0) {
          return res.status(400).json({ error: 'Group name is required' });
        }
        if (name.trim().length > 100) {
          return res.status(400).json({ error: 'Group name must be 100 characters or fewer' });
        }
      }
      if (hashtags !== undefined) {
        if (!Array.isArray(hashtags)) return res.status(400).json({ error: 'hashtags must be an array' });
        if (hashtags.length > MAX_HASHTAGS_PER_GROUP) {
          return res.status(400).json({ error: `Maximum ${MAX_HASHTAGS_PER_GROUP} hashtags per group` });
        }
      }
      if (platforms !== undefined) {
        if (!Array.isArray(platforms)) return res.status(400).json({ error: 'platforms must be an array' });
        const bad = platforms.filter((p) => !VALID_PLATFORMS.includes(p));
        if (bad.length > 0) return res.status(400).json({ error: `Invalid platforms: ${bad.join(', ')}` });
      }
      if (color !== undefined && !VALID_COLORS.includes(color)) {
        return res.status(400).json({ error: 'Invalid color value' });
      }

      // ── If setting as default, clear the current default first ───────────
      if (is_default === true) {
        await pool.query(
          'UPDATE hashtag_groups SET is_default = false, updated_at = NOW() WHERE customer_id = $1',
          [req.customerId]
        );
      }

      // ── Build update dynamically ─────────────────────────────────────────
      const setClauses = ['updated_at = NOW()'];
      const values = [];
      let idx = 1;

      if (name !== undefined)        { setClauses.push(`name = $${idx++}`);              values.push(name.trim()); }
      if (hashtags !== undefined) {
        const clean = hashtags
          .map((h) => { const t = String(h).trim(); return t.startsWith('#') ? t : `#${t}`; })
          .filter((h) => h.length > 1);
        setClauses.push(`hashtags = $${idx++}::jsonb`);
        values.push(JSON.stringify(clean));
      }
      if (platforms !== undefined)   { setClauses.push(`platforms = $${idx++}::jsonb`);  values.push(JSON.stringify(platforms)); }
      if (color !== undefined)       { setClauses.push(`color = $${idx++}`);             values.push(color); }
      if (is_default !== undefined)  { setClauses.push(`is_default = $${idx++}`);        values.push(!!is_default); }

      values.push(groupId, req.customerId);
      const whereIdx = idx;

      const result = await pool.query(
        `UPDATE hashtag_groups
         SET ${setClauses.join(', ')}
         WHERE id = $${whereIdx} AND customer_id = $${whereIdx + 1}
         RETURNING
           id, name, hashtags, platforms, color,
           is_default, usage_count, last_used_at, created_at, updated_at`,
        values
      );

      res.json(result.rows[0]);
    } catch (error) {
      console.error('[hashtag-groups] PATCH /:id', error.message);
      res.status(500).json({ error: error.message });
    }
  });

  // ── POST /api/hashtag-groups/:id/use ────────────────────────────────────
  // Records that a group was used in a post (increments usage_count).
  // Called by the wizard / upload flow after a post is created.
  router.post('/:id/use', authenticate, async (req, res) => {
    try {
      const groupId = parseInt(req.params.id, 10);
      if (isNaN(groupId)) return res.status(400).json({ error: 'Invalid group id' });

      const result = await pool.query(
        `UPDATE hashtag_groups
         SET usage_count = usage_count + 1,
             last_used_at = NOW(),
             updated_at = NOW()
         WHERE id = $1 AND customer_id = $2
         RETURNING id, usage_count, last_used_at`,
        [groupId, req.customerId]
      );

      if (result.rows.length === 0) return res.status(404).json({ error: 'Group not found' });
      res.json(result.rows[0]);
    } catch (error) {
      console.error('[hashtag-groups] POST /:id/use', error.message);
      res.status(500).json({ error: error.message });
    }
  });

  // ── DELETE /api/hashtag-groups/:id ──────────────────────────────────────
  // Permanently deletes a group.
  router.delete('/:id', authenticate, async (req, res) => {
    try {
      const groupId = parseInt(req.params.id, 10);
      if (isNaN(groupId)) return res.status(400).json({ error: 'Invalid group id' });

      const result = await pool.query(
        `DELETE FROM hashtag_groups
         WHERE id = $1 AND customer_id = $2
         RETURNING id`,
        [groupId, req.customerId]
      );

      if (result.rows.length === 0) return res.status(404).json({ error: 'Group not found' });
      res.json({ success: true, deleted: groupId });
    } catch (error) {
      console.error('[hashtag-groups] DELETE /:id', error.message);
      res.status(500).json({ error: error.message });
    }
  });

  return router;
};
