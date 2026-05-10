// frontend/components/HashtagGroupsPanel.js
// ─────────────────────────────────────────────────────────────────────────────
// Drop this component into the settings page (or any page) to give customers
// a full CRUD interface for managing saved hashtag groups.
//
// Usage in settings.js:
//   import HashtagGroupsPanel from '../components/HashtagGroupsPanel';
//   ...
//   <HashtagGroupsPanel />
//
// The component is fully self-contained: it fetches its own data and handles
// all API calls internally.
// ─────────────────────────────────────────────────────────────────────────────

import { useState, useEffect, useCallback } from 'react';
import { useTheme } from '../lib/theme';
import { Card, Button, Input, Badge, SectionHeader, EmptyState } from './ui';
import {
  IpHash, IpPlus, IpEdit, IpDelete, IpClose, IpCheck,
  IpSearch, IpSparkle, IpCopy, IpStar, IpFacebook, IpInstagram, IpGoogle,
} from './icons';

// ── API helpers ──────────────────────────────────────────────────────────────
// We call the API directly with fetch here so this component has zero
// dependencies on api.js shape changes. Token is read from localStorage,
// which matches the pattern in api.js.

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '';

async function apiFetch(path, options = {}) {
  const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'API error');
  return data;
}

const hashtagGroupsAPI = {
  list: ()                => apiFetch('/api/hashtag-groups'),
  create: (body)          => apiFetch('/api/hashtag-groups', { method: 'POST', body: JSON.stringify(body) }),
  update: (id, body)      => apiFetch(`/api/hashtag-groups/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  remove: (id)            => apiFetch(`/api/hashtag-groups/${id}`, { method: 'DELETE' }),
};

// ── Constants ────────────────────────────────────────────────────────────────

const PALETTE = [
  '#7C5CFC', '#3B82F6', '#22C55E', '#EAB308',
  '#EF4444', '#EC4899', '#14B8A6', '#F97316',
];

const PLATFORM_OPTIONS = [
  { value: 'facebook',         label: 'Facebook',     Icon: IpFacebook },
  { value: 'instagram',        label: 'Instagram',    Icon: IpInstagram },
  { value: 'google_business',  label: 'Google',       Icon: IpGoogle },
];

const MAX_HASHTAGS = 30;

// ── Helpers ──────────────────────────────────────────────────────────────────

function normaliseHashtag(raw) {
  const t = String(raw).trim().toLowerCase().replace(/\s+/g, '_');
  return t.startsWith('#') ? t : `#${t}`;
}

function parseHashtagInput(raw) {
  // Accept: space-separated, comma-separated, or one per line
  return raw
    .split(/[\s,\n]+/)
    .map((h) => h.trim())
    .filter(Boolean)
    .map(normaliseHashtag)
    .filter((h) => h.length > 1);
}

function dedupe(arr) {
  return [...new Set(arr)];
}

// ── Sub-components ───────────────────────────────────────────────────────────

function HashtagPill({ tag, onRemove, color }) {
  const { t } = useTheme();
  return (
    <span
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 4,
        padding: '3px 10px', borderRadius: 9999, fontSize: 12, fontWeight: 600,
        background: `${color}18`, color, border: `1px solid ${color}40`,
        maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
      }}
    >
      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{tag}</span>
      {onRemove && (
        <button
          onClick={onRemove}
          style={{
            background: 'none', border: 'none', cursor: 'pointer',
            padding: 0, display: 'flex', alignItems: 'center',
            color: 'currentColor', opacity: 0.7, flexShrink: 0,
          }}
          title="Remove"
        >
          <IpClose size={11} />
        </button>
      )}
    </span>
  );
}

function PlatformBadge({ platform }) {
  const match = PLATFORM_OPTIONS.find((p) => p.value === platform);
  if (!match) return null;
  const { t } = useTheme();
  return (
    <span
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 4,
        padding: '2px 8px', borderRadius: 6, fontSize: 11, fontWeight: 500,
        background: t.card, border: `1px solid ${t.border}`, color: t.textSecondary,
      }}
    >
      <match.Icon size={11} />
      {match.label}
    </span>
  );
}

// ── GroupCard ────────────────────────────────────────────────────────────────

function GroupCard({ group, onEdit, onDelete, onCopy, onSetDefault }) {
  const { t } = useTheme();
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    const text = group.hashtags.join(' ');
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
    onCopy(group);
  };

  const preview = group.hashtags.slice(0, 6);
  const overflow = group.hashtags.length - preview.length;

  return (
    <Card
      hoverable
      style={{
        borderLeft: `3px solid ${group.color}`,
        transition: 'all 150ms ease',
      }}
    >
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, minWidth: 0 }}>
          <div
            style={{
              width: 28, height: 28, borderRadius: 7, flexShrink: 0,
              background: `${group.color}20`, border: `1px solid ${group.color}40`,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              color: group.color,
            }}
          >
            <IpHash size={14} />
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <span style={{
                fontSize: 14, fontWeight: 700, color: t.text,
                overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
              }}>
                {group.name}
              </span>
              {group.is_default && (
                <Badge variant="primary">Default</Badge>
              )}
            </div>
            <span style={{ fontSize: 11, color: t.textMuted }}>
              {group.hashtags.length} hashtag{group.hashtags.length !== 1 ? 's' : ''}
              {group.usage_count > 0 && ` · used ${group.usage_count}×`}
            </span>
          </div>
        </div>

        {/* Actions */}
        <div style={{ display: 'flex', gap: 4, flexShrink: 0, marginLeft: 8 }}>
          <button
            onClick={handleCopy}
            title="Copy all hashtags"
            style={{
              background: copied ? `${t.success}15` : 'transparent',
              border: 'none', cursor: 'pointer', padding: '4px 8px', borderRadius: 6,
              color: copied ? t.success : t.textMuted, display: 'flex', alignItems: 'center',
              gap: 4, fontSize: 11, fontWeight: 600, transition: 'all 150ms',
            }}
          >
            {copied ? <IpCheck size={13} /> : <IpCopy size={13} />}
            {copied ? 'Copied!' : 'Copy'}
          </button>
          {!group.is_default && (
            <button
              onClick={() => onSetDefault(group)}
              title="Set as default"
              style={{
                background: 'transparent', border: 'none', cursor: 'pointer',
                padding: '4px 6px', borderRadius: 6, color: t.textMuted,
                display: 'flex', alignItems: 'center',
              }}
            >
              <IpSparkle size={14} />
            </button>
          )}
          <button
            onClick={() => onEdit(group)}
            title="Edit group"
            style={{
              background: 'transparent', border: 'none', cursor: 'pointer',
              padding: '4px 6px', borderRadius: 6, color: t.textMuted,
              display: 'flex', alignItems: 'center',
            }}
          >
            <IpEdit size={14} />
          </button>
          <button
            onClick={() => onDelete(group)}
            title="Delete group"
            style={{
              background: 'transparent', border: 'none', cursor: 'pointer',
              padding: '4px 6px', borderRadius: 6, color: t.textMuted,
              display: 'flex', alignItems: 'center',
            }}
          >
            <IpDelete size={14} />
          </button>
        </div>
      </div>

      {/* Hashtag pills preview */}
      {group.hashtags.length > 0 ? (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 10 }}>
          {preview.map((tag) => (
            <HashtagPill key={tag} tag={tag} color={group.color} />
          ))}
          {overflow > 0 && (
            <span style={{
              fontSize: 11, fontWeight: 600, color: t.textMuted,
              padding: '3px 8px', background: t.card, border: `1px solid ${t.border}`,
              borderRadius: 9999, alignSelf: 'center',
            }}>
              +{overflow} more
            </span>
          )}
        </div>
      ) : (
        <p style={{ fontSize: 12, color: t.textMuted, marginBottom: 10 }}>No hashtags yet</p>
      )}

      {/* Platform badges */}
      {group.platforms && group.platforms.length > 0 && (
        <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
          {group.platforms.map((p) => <PlatformBadge key={p} platform={p} />)}
        </div>
      )}
      {(!group.platforms || group.platforms.length === 0) && (
        <span style={{ fontSize: 11, color: t.textMuted }}>All platforms</span>
      )}
    </Card>
  );
}

// ── GroupModal (Create / Edit) ───────────────────────────────────────────────

function GroupModal({ initial, onSave, onClose }) {
  const { t } = useTheme();

  const [name,        setName]        = useState(initial?.name       ?? '');
  const [hashtags,    setHashtags]    = useState(initial?.hashtags   ?? []);
  const [platforms,   setPlatforms]   = useState(initial?.platforms  ?? []);
  const [color,       setColor]       = useState(initial?.color      ?? PALETTE[0]);
  const [isDefault,   setIsDefault]   = useState(initial?.is_default ?? false);
  const [inputValue,  setInputValue]  = useState('');
  const [error,       setError]       = useState('');
  const [saving,      setSaving]      = useState(false);

  const isEditing = !!initial;

  const addFromInput = () => {
    if (!inputValue.trim()) return;
    const parsed = parseHashtagInput(inputValue);
    const next = dedupe([...hashtags, ...parsed]).slice(0, MAX_HASHTAGS);
    setHashtags(next);
    setInputValue('');
  };

  const handleInputKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ',' || e.key === ' ') {
      e.preventDefault();
      addFromInput();
    }
    if (e.key === 'Backspace' && inputValue === '' && hashtags.length > 0) {
      setHashtags(hashtags.slice(0, -1));
    }
  };

  const removeHashtag = (idx) => setHashtags(hashtags.filter((_, i) => i !== idx));

  const togglePlatform = (val) => {
    setPlatforms((prev) =>
      prev.includes(val) ? prev.filter((p) => p !== val) : [...prev, val]
    );
  };

  const handleSave = async () => {
    setError('');
    if (!name.trim()) { setError('Group name is required'); return; }
    setSaving(true);
    try {
      await onSave({ name: name.trim(), hashtags, platforms, color, is_default: isDefault });
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      style={{
        position: 'fixed', inset: 0, zIndex: 1000,
        background: 'rgba(0,0,0,0.6)', display: 'flex',
        alignItems: 'center', justifyContent: 'center', padding: 16,
      }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        style={{
          background: t.card, border: `1px solid ${t.border}`,
          borderRadius: 16, padding: 28, width: '100%', maxWidth: 540,
          maxHeight: '90vh', overflowY: 'auto',
          boxShadow: '0 20px 60px rgba(0,0,0,0.5)',
        }}
      >
        {/* Modal header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{
              width: 32, height: 32, borderRadius: 8, background: t.primaryBg,
              border: `1px solid ${t.primaryBorder}`, display: 'flex',
              alignItems: 'center', justifyContent: 'center', color: t.primary,
            }}>
              <IpHash size={16} />
            </div>
            <h3 style={{ fontSize: 16, fontWeight: 700, color: t.text, letterSpacing: '-0.02em' }}>
              {isEditing ? 'Edit group' : 'New hashtag group'}
            </h3>
          </div>
          <button
            onClick={onClose}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: t.textMuted, padding: 4 }}
          >
            <IpClose size={18} />
          </button>
        </div>

        {/* Error */}
        {error && (
          <div style={{
            background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)',
            borderRadius: 8, padding: '10px 14px', marginBottom: 16,
            fontSize: 13, color: t.error,
          }}>
            {error}
          </div>
        )}

        {/* Group name */}
        <div style={{ marginBottom: 18 }}>
          <label style={{ fontSize: 12, fontWeight: 600, color: t.textSecondary, display: 'block', marginBottom: 6 }}>
            Group name *
          </label>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Roofing Season, Monday Tips, Customer Stories"
            maxLength={100}
          />
        </div>

        {/* Color picker */}
        <div style={{ marginBottom: 18 }}>
          <label style={{ fontSize: 12, fontWeight: 600, color: t.textSecondary, display: 'block', marginBottom: 8 }}>
            Colour
          </label>
          <div style={{ display: 'flex', gap: 8 }}>
            {PALETTE.map((c) => (
              <button
                key={c}
                onClick={() => setColor(c)}
                style={{
                  width: 26, height: 26, borderRadius: '50%',
                  background: c, border: color === c ? `2px solid ${t.text}` : '2px solid transparent',
                  cursor: 'pointer', transition: 'transform 100ms',
                  transform: color === c ? 'scale(1.2)' : 'scale(1)',
                }}
              />
            ))}
          </div>
        </div>

        {/* Hashtag input */}
        <div style={{ marginBottom: 18 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
            <label style={{ fontSize: 12, fontWeight: 600, color: t.textSecondary }}>
              Hashtags
            </label>
            <span style={{ fontSize: 11, color: hashtags.length >= MAX_HASHTAGS ? t.error : t.textMuted }}>
              {hashtags.length} / {MAX_HASHTAGS}
            </span>
          </div>

          {/* Pills + input in one box */}
          <div
            style={{
              minHeight: 80, padding: '8px 10px',
              background: t.input, border: `1px solid ${t.borderStrong}`,
              borderRadius: 8, display: 'flex', flexWrap: 'wrap', gap: 5,
              alignContent: 'flex-start', cursor: 'text',
            }}
            onClick={(e) => {
              e.currentTarget.querySelector('input')?.focus();
            }}
          >
            {hashtags.map((tag, i) => (
              <HashtagPill
                key={`${tag}-${i}`}
                tag={tag}
                color={color}
                onRemove={() => removeHashtag(i)}
              />
            ))}
            {hashtags.length < MAX_HASHTAGS && (
              <input
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleInputKeyDown}
                onBlur={addFromInput}
                placeholder={hashtags.length === 0 ? 'Type hashtags and press Enter or Space…' : ''}
                style={{
                  background: 'transparent', border: 'none', outline: 'none',
                  color: t.text, fontSize: 13, minWidth: 160, flex: 1,
                  padding: '2px 0',
                }}
              />
            )}
          </div>
          <p style={{ fontSize: 11, color: t.textMuted, marginTop: 5 }}>
            Press <strong>Enter</strong>, <strong>Space</strong>, or <strong>,</strong> after each hashtag. The # is added automatically.
          </p>
        </div>

        {/* Platform selector */}
        <div style={{ marginBottom: 18 }}>
          <label style={{ fontSize: 12, fontWeight: 600, color: t.textSecondary, display: 'block', marginBottom: 8 }}>
            Platforms <span style={{ fontWeight: 400, color: t.textMuted }}>(leave blank for all)</span>
          </label>
          <div style={{ display: 'flex', gap: 8 }}>
            {PLATFORM_OPTIONS.map(({ value, label, Icon }) => {
              const selected = platforms.includes(value);
              return (
                <button
                  key={value}
                  onClick={() => togglePlatform(value)}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 6,
                    padding: '6px 12px', borderRadius: 8, fontSize: 12, fontWeight: 600,
                    cursor: 'pointer', transition: 'all 150ms',
                    background: selected ? t.primaryBg : t.card,
                    border: `1px solid ${selected ? t.primaryBorder : t.border}`,
                    color: selected ? t.primary : t.textSecondary,
                  }}
                >
                  <Icon size={13} />
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Default toggle */}
        <div style={{ marginBottom: 24 }}>
          <label
            style={{
              display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer',
              background: t.primaryBg, border: `1px solid ${t.primaryBorder}`,
              borderRadius: 8, padding: '10px 14px',
            }}
          >
            <input
              type="checkbox"
              checked={isDefault}
              onChange={(e) => setIsDefault(e.target.checked)}
              style={{ accentColor: t.primary, width: 15, height: 15, cursor: 'pointer' }}
            />
            <div>
              <div style={{ fontSize: 13, fontWeight: 600, color: t.text }}>Set as default group</div>
              <div style={{ fontSize: 11, color: t.textMuted, marginTop: 1 }}>
                PostCore will use this group when auto-generating hashtags
              </div>
            </div>
          </label>
        </div>

        {/* Actions */}
        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
          <Button variant="secondary" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button variant="primary" onClick={handleSave} disabled={saving}>
            {saving ? 'Saving…' : isEditing ? 'Save changes' : 'Create group'}
          </Button>
        </div>
      </div>
    </div>
  );
}

// ── Delete confirmation modal ────────────────────────────────────────────────

function DeleteModal({ group, onConfirm, onClose }) {
  const { t } = useTheme();
  const [deleting, setDeleting] = useState(false);

  const handleConfirm = async () => {
    setDeleting(true);
    await onConfirm(group);
    setDeleting(false);
  };

  return (
    <div
      style={{
        position: 'fixed', inset: 0, zIndex: 1001,
        background: 'rgba(0,0,0,0.65)', display: 'flex',
        alignItems: 'center', justifyContent: 'center', padding: 16,
      }}
    >
      <div style={{
        background: t.card, border: `1px solid ${t.border}`,
        borderRadius: 14, padding: 24, width: '100%', maxWidth: 380,
      }}>
        <h3 style={{ fontSize: 15, fontWeight: 700, color: t.text, marginBottom: 8 }}>
          Delete "{group.name}"?
        </h3>
        <p style={{ fontSize: 13, color: t.textMuted, marginBottom: 20 }}>
          This will permanently delete this hashtag group. This can't be undone.
        </p>
        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
          <Button variant="secondary" onClick={onClose} disabled={deleting}>Cancel</Button>
          <Button variant="danger" onClick={handleConfirm} disabled={deleting}>
            {deleting ? 'Deleting…' : 'Delete'}
          </Button>
        </div>
      </div>
    </div>
  );
}

// ── Main Panel ───────────────────────────────────────────────────────────────

export default function HashtagGroupsPanel() {
  const { t } = useTheme();

  const [groups,       setGroups]       = useState([]);
  const [loading,      setLoading]      = useState(true);
  const [error,        setError]        = useState('');
  const [search,       setSearch]       = useState('');
  const [showModal,    setShowModal]    = useState(false);   // create / edit
  const [editTarget,   setEditTarget]   = useState(null);    // null = create mode
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [toast,        setToast]        = useState('');

  // ── Data loading ───────────────────────────────────────────────────────
  const loadGroups = useCallback(async () => {
    try {
      setError('');
      const data = await hashtagGroupsAPI.list();
      setGroups(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadGroups(); }, [loadGroups]);

  // ── Toast helper ───────────────────────────────────────────────────────
  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  // ── CRUD handlers ──────────────────────────────────────────────────────
  const handleSave = async (body) => {
    if (editTarget) {
      const updated = await hashtagGroupsAPI.update(editTarget.id, body);
      setGroups((prev) => prev.map((g) => {
        // If new default is being set, clear old default
        if (body.is_default && g.id !== editTarget.id) return { ...g, is_default: false };
        if (g.id === editTarget.id) return updated;
        return g;
      }));
      showToast('Group updated');
    } else {
      const created = await hashtagGroupsAPI.create(body);
      setGroups((prev) => {
        const cleared = body.is_default ? prev.map((g) => ({ ...g, is_default: false })) : prev;
        return [created, ...cleared];
      });
      showToast('Group created');
    }
    setShowModal(false);
    setEditTarget(null);
  };

  const handleDelete = async (group) => {
    await hashtagGroupsAPI.remove(group.id);
    setGroups((prev) => prev.filter((g) => g.id !== group.id));
    setDeleteTarget(null);
    showToast('Group deleted');
  };

  const handleSetDefault = async (group) => {
    const updated = await hashtagGroupsAPI.update(group.id, { is_default: true });
    setGroups((prev) =>
      prev.map((g) => g.id === group.id ? updated : { ...g, is_default: false })
    );
    showToast(`"${group.name}" set as default`);
  };

  const handleCopy = (group) => {
    // usage_count is tracked server-side; fire-and-forget
    hashtagGroupsAPI.update && apiFetch(`/api/hashtag-groups/${group.id}/use`, { method: 'POST' }).catch(() => {});
  };

  // ── Filtered list ──────────────────────────────────────────────────────
  const filtered = groups.filter((g) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      g.name.toLowerCase().includes(q) ||
      g.hashtags.some((h) => h.toLowerCase().includes(q))
    );
  });

  // ── Render ─────────────────────────────────────────────────────────────
  return (
    <div>
      {/* Section header */}
      <SectionHeader
        icon={IpHash}
        title="Hashtag Groups"
        subtitle="Save and reuse sets of hashtags across your posts"
        action={
          <Button
            variant="primary"
            size="sm"
            onClick={() => { setEditTarget(null); setShowModal(true); }}
          >
            <IpPlus size={14} />
            New Group
          </Button>
        }
      />

      {/* Search bar */}
      {groups.length > 3 && (
        <div style={{ position: 'relative', marginBottom: 16 }}>
          <IpSearch
            size={14}
            style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: t.textMuted }}
          />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search groups or hashtags…"
            style={{ paddingLeft: 36 }}
          />
        </div>
      )}

      {/* Loading */}
      {loading && (
        <div style={{ textAlign: 'center', padding: 48, color: t.textMuted }}>
          <div style={{
            width: 32, height: 32, border: '3px solid rgba(124,92,252,0.2)',
            borderTopColor: '#7C5CFC', borderRadius: '50%',
            animation: 'spin 0.8s linear infinite', margin: '0 auto 12px',
          }} />
          Loading groups…
        </div>
      )}

      {/* Error */}
      {!loading && error && (
        <div style={{
          background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.25)',
          borderRadius: 10, padding: '12px 16px', fontSize: 13, color: t.error, marginBottom: 16,
        }}>
          {error}
        </div>
      )}

      {/* Empty state */}
      {!loading && !error && groups.length === 0 && (
        <EmptyState
          icon={IpHash}
          title="No hashtag groups yet"
          subtitle="Create your first group to quickly apply sets of hashtags to any post."
          action={
            <Button variant="primary" onClick={() => { setEditTarget(null); setShowModal(true); }}>
              <IpPlus size={14} />
              Create first group
            </Button>
          }
        />
      )}

      {/* Search empty */}
      {!loading && !error && groups.length > 0 && filtered.length === 0 && (
        <EmptyState
          icon={IpSearch}
          title="No groups match your search"
          subtitle={`Nothing found for "${search}"`}
        />
      )}

      {/* Group cards grid */}
      {!loading && filtered.length > 0 && (
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
          gap: 14,
        }}>
          {filtered.map((group) => (
            <GroupCard
              key={group.id}
              group={group}
              onEdit={(g) => { setEditTarget(g); setShowModal(true); }}
              onDelete={(g) => setDeleteTarget(g)}
              onCopy={handleCopy}
              onSetDefault={handleSetDefault}
            />
          ))}
        </div>
      )}

      {/* Modals */}
      {showModal && (
        <GroupModal
          initial={editTarget}
          onSave={handleSave}
          onClose={() => { setShowModal(false); setEditTarget(null); }}
        />
      )}
      {deleteTarget && (
        <DeleteModal
          group={deleteTarget}
          onConfirm={handleDelete}
          onClose={() => setDeleteTarget(null)}
        />
      )}

      {/* Toast */}
      {toast && (
        <div style={{
          position: 'fixed', bottom: 24, left: '50%', transform: 'translateX(-50%)',
          background: t.success, color: '#fff', borderRadius: 8,
          padding: '10px 20px', fontSize: 13, fontWeight: 600,
          boxShadow: '0 4px 20px rgba(0,0,0,0.3)', zIndex: 2000,
          display: 'flex', alignItems: 'center', gap: 8,
          animation: 'fadeIn 200ms ease',
        }}>
          <IpCheck size={14} />
          {toast}
        </div>
      )}

      {/* CSS for animations */}
      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes fadeIn { from { opacity: 0; transform: translateX(-50%) translateY(8px); } to { opacity: 1; transform: translateX(-50%) translateY(0); } }
      `}</style>
    </div>
  );
}
