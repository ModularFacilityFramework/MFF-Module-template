import React, { useEffect, useMemo, useState } from 'react';
import manifest from '../../module.manifest.json';

// Key shape: <moduleId>.<page>.<what>. Holds this tab's unsaved edits (the
// "draft") per user, so leaving the tab or reloading doesn't lose them.
const DRAFT_KEY = `${manifest.id}.page-access.draft`;
// Unique per table (<moduleId>.<page>.<table>); core saves this table's sort
// per user under `<this>.sort` - see "Sortable tables" in
// docs/MFF-Core_module-core-api.md.
const TABLE_KEY = `${manifest.id}.page-access.table`;
// Role columns are prefixed so a role can never collide with the 'page' column.
const roleColumn = role => `role:${role}`;

// A saved draft is accepted only if it is a plain { pageKey: [role, ...] }
// object; anything else silently falls back to "no draft".
function isValidDraft(value) {
  return value === null || (
    typeof value === 'object' && !Array.isArray(value) &&
    Object.values(value).every(roles => Array.isArray(roles) && roles.every(r => typeof r === 'string'))
  );
}

// Drops pages and roles from a saved draft that no longer exist, so a stale
// draft can never send a deleted role back to the server on Save.
function sanitizeDraft(draft, pages, roles) {
  const out = {};
  pages.forEach(page => {
    out[page.key] = (draft[page.key] || []).filter(role => roles.includes(role));
  });
  return out;
}

// Colours are core's CSS variables only, never hex (ui-guide, "Colours"):
// table header surface-alt, separators line, primary button brand, status
// chip status-ok; var(--danger) only for errors.
const wrapperStyle = { border: '1px solid var(--line)', borderRadius: '4px', overflow: 'auto' };
const tableStyle = { width: '100%', borderCollapse: 'collapse' };
const theadStyle = { backgroundColor: 'var(--surface-alt)' };
const thStyle = { padding: '12px', textAlign: 'left', borderBottom: '1px solid var(--line)', fontSize: '13px', color: 'var(--ink)' };
const tdStyle = { padding: '12px', textAlign: 'left', borderBottom: '1px solid var(--line)', fontSize: '13px', color: 'var(--ink)' };
const loadingStyle = { textAlign: 'center', padding: '20px' };
const errorStyle = { textAlign: 'center', padding: '20px', color: 'var(--danger)', border: '1px solid var(--danger)', borderRadius: '4px', margin: '10px 0' };
const hintStyle = { fontSize: '12px', color: 'var(--ink-muted)', backgroundColor: 'var(--surface-alt)', border: '1px solid var(--line)', borderRadius: '4px', padding: '8px 12px', display: 'inline-block', marginBottom: '12px' };
const saveButtonStyle = { padding: '5px 10px', color: 'var(--on-chrome)', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '12px', backgroundColor: 'var(--brand)', marginTop: '12px' };
const savedChipStyle = { display: 'inline-block', padding: '2px 6px', margin: '0 0 0 10px', borderRadius: '3px', fontSize: '11px', color: 'var(--on-chrome)', backgroundColor: 'var(--status-ok)' };

// Stand-in for a core without user help (before v0.1.303): it draws the
// children unchanged. Kept outside the component so what it wraps is not
// rebuilt on every render.
const NoHelpTip = ({ children }) => children || null;

function PageAccessTab({ coreApi }) {
  const { api, usePageState, useSortedRows } = coreApi;
  const { SortHeader } = coreApi.ui;
  // Tips come from docs/help/<module id>/tips.md, under "## page-access"
  // (else "## common"). Without a tip the children are drawn unchanged.
  const HelpTip = coreApi.ui.HelpTip || NoHelpTip;
  // Whether the server will accept a save from this user; null while asking.
  // Never guess it from role names: canManageUsers, for one, also covers
  // facility staff, whom the server refuses.
  const [canSave, setCanSave] = useState(null);
  const [pages, setPages] = useState([]);
  const [roles, setRoles] = useState([]);
  const [savedAccess, setSavedAccess] = useState({});
  // The unsaved draft lives in page state (per user, survives leaving the tab,
  // a reload and a logout); null means "no draft, show what the server has".
  // Call resetDraft() once the draft is saved, so it isn't restored again.
  const [draft, setDraft, resetDraft] = usePageState(DRAFT_KEY, null, isValidDraft);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    api.get('/example/page-access')
      .then(res => { setPages(res.data.pages); setRoles(res.data.roles); setSavedAccess(res.data.access); })
      .catch(err => setError(err.message))
      .finally(() => setLoading(false));
  }, [api]);

  // A 403 (or any failure) means read-only.
  useEffect(() => {
    api.get('/example/page-access/can-save')
      .then(() => setCanSave(true))
      .catch(() => setCanSave(false));
  }, [api]);

  // What the grid shows and what Save sends: the draft when there is one
  // (cleaned of pages/roles that no longer exist), else the saved config.
  // Someone who cannot save is shown the saved config only, never an old draft
  // that would look as if it were in force.
  const access = useMemo(
    () => (canSave && draft ? sanitizeDraft(draft, pages, roles) : savedAccess),
    [canSave, draft, pages, roles, savedAccess]
  );

  // Every table sorts through core's shared helper. Columns get raw values
  // (here: the label, and whether the box is ticked), and the hook has to run
  // before the early returns below.
  const columns = { page: page => page.label };
  roles.forEach(role => {
    columns[roleColumn(role)] = page => (access[page.key] || []).includes(role);
  });
  const table = useSortedRows(pages, columns, { rememberAs: TABLE_KEY, defaultSort: null });

  function toggleRole(pageKey, role) {
    if (!canSave) return;
    setSaved(false);
    const current = access[pageKey] || [];
    const next = current.includes(role) ? current.filter(r => r !== role) : [...current, role];
    setDraft({ ...access, [pageKey]: next });
  }

  function handleSave() {
    setSaving(true);
    setError('');
    api.put('/example/page-access', { access })
      .then(() => { setSavedAccess(access); resetDraft(); setSaved(true); })
      .catch(err => setError(err.message))
      .finally(() => setSaving(false));
  }

  if (loading || canSave === null) return <div style={loadingStyle}>Loading...</div>;
  if (error) return <div style={errorStyle}>{error}</div>;

  return (
    <div>
      {!canSave && <p style={hintStyle}>Read-only - you cannot change page access.</p>}
      <div style={wrapperStyle}>
        <table style={tableStyle}>
          <thead style={theadStyle}>
            <tr>
              {/* A tip on a column header; SortHeader then needs a `label`. */}
              <SortHeader table={table} column="page" label="Page" style={thStyle}>
                <HelpTip module={manifest.id} tab="page-access" tipKey="page">Page</HelpTip>
              </SortHeader>
              {roles.map(role => (
                <SortHeader key={role} table={table} column={roleColumn(role)} label={role} style={thStyle}>{role}</SortHeader>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map(page => (
              <tr key={page.key}>
                <td style={tdStyle}>{page.label}</td>
                {roles.map(role => (
                  <td key={role} style={tdStyle}>
                    {/* A tip on a field. */}
                    <HelpTip module={manifest.id} tab="page-access" tipKey="allow">
                      <input type="checkbox" aria-label={`${page.label}: ${role}`} checked={(access[page.key] || []).includes(role)} disabled={!canSave} onChange={() => toggleRole(page.key, role)} />
                    </HelpTip>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {canSave && (
        <div>
          <button style={saveButtonStyle} onClick={handleSave} disabled={saving}>{saving ? 'Saving...' : 'Save'}</button>
          {saved && <span style={savedChipStyle}>Saved</span>}
        </div>
      )}
    </div>
  );
}
export default PageAccessTab;
