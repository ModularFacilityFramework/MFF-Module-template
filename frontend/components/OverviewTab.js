// Example component - delete/replace once this module has its own real UI.
// This is now the "Overview" tab inside Dashboard.js - the module's actual
// content, as opposed to Dashboard.js itself (the tab shell). It is the
// template's example of a sortable table with help tips, and of an edit form
// shown only with write access. Only ever touches core through
// the coreApi prop passed down from frontend/index.js's register() call -
// never a direct import of anything under mff-core's own src/core/ tree. See
// docs/MFF-Core_module-core-api.md for the contract.
import React, { useEffect, useState } from 'react';
import styles from '../styles/OverviewTab.module.css';
import manifest from '../../module.manifest.json';

// Unique per table (<moduleId>.<page>.<table>); core saves this table's sort
// per user under `<this>.sort` - see "Sortable tables" in
// docs/MFF-Core_module-core-api.md.
const TABLE_KEY = `${manifest.id}.overview.things`;

// Raw values for sorting, never the formatted cell text.
const COLUMNS = { name: t => t.name, added: t => t.created_at };

// The name being typed, kept per user until it is added.
const DRAFT_KEY = `${manifest.id}.overview.new-name`;
const isText = value => typeof value === 'string';

// Stand-in for a core without user help (before v0.1.303): it draws the
// children unchanged.
const NoHelpTip = ({ children }) => children || null;

function OverviewTab({ coreApi, canWrite }) {
  const { api, dates, useSortedRows, usePageState } = coreApi;
  const { SortHeader } = coreApi.ui;
  // Tips come from docs/help/<module id>/tips.md, under "## overview"
  // (else "## common").
  const HelpTip = coreApi.ui.HelpTip || NoHelpTip;
  const [things, setThings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [draft, setDraft, resetDraft] = usePageState(DRAFT_KEY, '', isText);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  useEffect(() => {
    api.get('/example/things')
      .then(res => setThings(res.data))
      .catch(err => setError(err.message))
      .finally(() => setLoading(false));
  }, [api]);

  // Every table sorts through core's shared helper. The hook has to run before
  // the early returns below.
  const table = useSortedRows(things, COLUMNS, { rememberAs: TABLE_KEY, defaultSort: null });

  function handleAdd(event) {
    event.preventDefault();
    setSaving(true);
    setSaveError('');
    api.post('/example/things', { name: draft.trim() })
      .then(() => {
        resetDraft();
        return api.get('/example/things').then(res => setThings(res.data));
      })
      .catch(err => setSaveError(err.message))
      .finally(() => setSaving(false));
  }

  if (loading) return <div className={styles.loading}>Loading...</div>;
  if (error) return <div className={styles.error}>{error}</div>;

  return (
    <div className={styles.container}>
      {/* Every edit control is hidden without write access. The server refuses
          the change anyway (requirePage); this only keeps the screen honest. */}
      {canWrite && (
        <form className={styles.form} onSubmit={handleAdd}>
          <label>
            <HelpTip module={manifest.id} tab="overview" tipKey="new_name">New thing</HelpTip>
            <input value={draft} maxLength={255} onChange={e => setDraft(e.target.value)} />
          </label>
          <button type="submit" disabled={saving || !draft.trim()}>{saving ? 'Adding...' : 'Add'}</button>
        </form>
      )}
      {saveError && <div className={styles.error}>{saveError}</div>}
      {things.length === 0 ? (
        <p className={styles.empty}>No things yet.</p>
      ) : (
        <table className={styles.table}>
          <thead>
            <tr>
              {/* A tip on a column header; SortHeader then needs a `label`. */}
              <SortHeader table={table} column="name" label="Name">
                <HelpTip module={manifest.id} tab="overview" tipKey="name">Name</HelpTip>
              </SortHeader>
              <SortHeader table={table} column="added" label="Added">
                <HelpTip module={manifest.id} tab="overview" tipKey="added">Added</HelpTip>
              </SortHeader>
            </tr>
          </thead>
          <tbody>
            {table.rows.map(t => (
              <tr key={t.id}>
                <td>{t.name}</td>
                {/* Every date on screen goes through core's formatter (day month
                    year) - never the raw API value. coreApi.dates needs core
                    v0.1.247 or later; an older core shows no date at all. */}
                <td>{dates ? dates.formatDate(t.created_at) : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

export default OverviewTab;
