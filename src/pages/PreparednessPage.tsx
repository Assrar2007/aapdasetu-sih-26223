import React, { useEffect, useState } from 'react';
import { Copy, Download, Plus, Printer, Save, Trash2, Upload } from 'lucide-react';
import { useApp } from '../state/AppContext';
import { SchematicMap } from '../components/SchematicMap';
import { StatusBadge } from '../components/StatusBadge';
import { downloadJsonFile } from '../core/persistence';
import { validatePlanImport } from '../core/validation';
import type { PlanLocation, PreparednessPlan } from '../types/domain';
import { PlanRevisionsPanel } from '../features/plan/PlanRevisionsPanel';

type PrepTab = 'map' | 'locations' | 'contacts' | 'checklist' | 'revisions';

export const PreparednessPage: React.FC = () => {
  const {
    data,
    activePlan,
    savePlan,
    duplicatePlan,
    setActivePlan,
    importPlan,
    notify,
  } = useApp();

  const [draft, setDraft] = useState<PreparednessPlan>(() => JSON.parse(JSON.stringify(activePlan)));
  const [tab, setTab] = useState<PrepTab>('map');
  const [selectedRouteId, setSelectedRouteId] = useState<string | null>(
    activePlan.routes[0]?.id ?? null
  );
  const [importError, setImportError] = useState<string | null>(null);

  // Add location quick form
  const [locKind, setLocKind] = useState<PlanLocation['kind']>('assembly_point');
  const [locLabel, setLocLabel] = useState('');
  const [locZone, setLocZone] = useState(activePlan.zones[0]?.name ?? '');
  const [locNotes, setLocNotes] = useState('');
  const [locX, setLocX] = useState(6);
  const [locY, setLocY] = useState(3);

  // Add contact role quick form
  const [roleTitle, setRoleTitle] = useState('');
  const [roleLabel, setRoleLabel] = useState('');
  const [roleResp, setRoleResp] = useState('');

  useEffect(() => {
    setDraft(JSON.parse(JSON.stringify(activePlan)));
    setLocZone(activePlan.zones[0]?.name ?? '');
    setSelectedRouteId(activePlan.routes[0]?.id ?? null);
  }, [activePlan]);

  const handleSave = () => {
    savePlan(draft);
  };

  const handleExport = () => {
    downloadJsonFile(
      `aapdasetu-plan-${draft.id}.json`,
      { ...draft, exportedAt: new Date().toISOString(), prototypeNotice: 'Not real geographic data unless user supplied.' }
    );
    notify('Preparedness plan exported as JSON.');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);
      const res = validatePlanImport(parsed);
      if (!res.ok || !res.value) {
        setImportError(res.errors.join(' '));
        return;
      }
      importPlan(res.value);
    } catch {
      setImportError('Selected file could not be parsed as valid JSON.');
    } finally {
      e.target.value = '';
    }
  };

  const addLocation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!locLabel.trim()) return;
    const newLoc: PlanLocation = {
      id: `loc-${Date.now().toString(36)}`,
      kind: locKind,
      label: locLabel.trim(),
      zone: locZone.trim() || 'Unassigned',
      notes: locNotes.trim(),
      accessibilityNote: 'Verify locally.',
      gridX: Math.max(0, Math.min(11, Number(locX) || 0)),
      gridY: Math.max(0, Math.min(7, Number(locY) || 0)),
    };
    setDraft((prev) => ({ ...prev, locations: [...prev.locations, newLoc] }));
    setLocLabel('');
    setLocNotes('');
  };

  const addContactRole = (e: React.FormEvent) => {
    e.preventDefault();
    if (!roleTitle.trim()) return;
    setDraft((prev) => ({
      ...prev,
      contactRoles: [
        ...prev.contactRoles,
        {
          id: `role-${Date.now().toString(36)}`,
          roleTitle: roleTitle.trim(),
          localLabel: roleLabel.trim() || '(To be assigned locally)',
          responsibility: roleResp.trim(),
          note: 'Locally entered role label.',
        },
      ],
    }));
    setRoleTitle('');
    setRoleLabel('');
    setRoleResp('');
  };

  const toggleChecklist = (id: string) => {
    setDraft((prev) => ({
      ...prev,
      checklist: prev.checklist.map((item) =>
        item.id === id ? { ...item, checked: !item.checked } : item
      ),
    }));
  };

  const toggleRouteBlocked = (routeId: string) => {
    setDraft((prev) => ({
      ...prev,
      routes: prev.routes.map((r) =>
        r.id === routeId
          ? {
              ...r,
              blocked: !r.blocked,
              statusNote: !r.blocked
                ? 'Marked blocked in local plan — use alternate route.'
                : 'Cleared in local plan — verify on ground.',
            }
          : r
      ),
    }));
  };

  const categories = [
    { key: 'household_community', label: 'Household & Community' },
    { key: 'comm_loss', label: 'Communication Loss' },
    { key: 'accessibility', label: 'Accessibility' },
    { key: 'essential_supplies', label: 'Essential Supplies' },
  ] as const;

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">Before-Event Preparedness Plan</h1>
          <p className="page-subtitle">
            Edit local zones, safe assembly points, shelter slots, evacuation routes, contact roles, and checklists.
            No real shelters, roads, or phone numbers are invented.
          </p>
        </div>
        <div className="page-actions no-print">
          <button type="button" className="btn btn-primary" onClick={handleSave}>
            <Save size={16} aria-hidden="true" />
            Save plan
          </button>
          <button type="button" className="btn" onClick={() => duplicatePlan(draft.id)}>
            <Copy size={16} aria-hidden="true" />
            Duplicate
          </button>
          <button type="button" className="btn" onClick={handleExport}>
            <Download size={16} aria-hidden="true" />
            Export JSON
          </button>
          <label className="btn" style={{ cursor: 'pointer' }}>
            <Upload size={16} aria-hidden="true" />
            Import JSON
            <input
              type="file"
              accept="application/json,.json"
              onChange={handleImportFile}
              className="sr-only"
            />
          </label>
          <button type="button" className="btn" onClick={() => window.print()}>
            <Printer size={16} aria-hidden="true" />
            Print plan
          </button>
        </div>
      </div>

      {importError && (
        <div className="callout callout-danger" role="alert">
          <strong>Import rejected:</strong> {importError}
        </div>
      )}

      {/* Plan selector & metadata */}
      <div className="card">
        <div className="form-grid">
          <div className="field">
            <label htmlFor="plan-select">Active Saved Plan</label>
            <select
              id="plan-select"
              className="select"
              value={activePlan.id}
              onChange={(e) => setActivePlan(e.target.value)}
            >
              {data.plans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="plan-name">Plan Name</label>
            <input
              id="plan-name"
              className="input"
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor="plan-locality">Locality Label (user-entered)</label>
            <input
              id="plan-locality"
              className="input"
              value={draft.localityLabel}
              onChange={(e) => setDraft({ ...draft, localityLabel: e.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor="plan-notes">Local Notes</label>
            <input
              id="plan-notes"
              className="input"
              value={draft.notes}
              onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
            />
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="tabs no-print" role="tablist" aria-label="Preparedness plan sections">
        <button type="button" role="tab" aria-selected={tab === 'map'} className="tab-btn" onClick={() => setTab('map')}>
          Schematic Map &amp; Routes
        </button>
        <button type="button" role="tab" aria-selected={tab === 'locations'} className="tab-btn" onClick={() => setTab('locations')}>
          Zones &amp; Locations ({draft.locations.length})
        </button>
        <button type="button" role="tab" aria-selected={tab === 'contacts'} className="tab-btn" onClick={() => setTab('contacts')}>
          Contact Roles ({draft.contactRoles.length})
        </button>
        <button type="button" role="tab" aria-selected={tab === 'checklist'} className="tab-btn" onClick={() => setTab('checklist')}>
          Checklist ({draft.checklist.filter((c) => c.checked).length}/{draft.checklist.length})
        </button>
        <button type="button" role="tab" aria-selected={tab === 'revisions'} className="tab-btn" onClick={() => setTab('revisions')}>
          Completeness &amp; Revisions
        </button>
      </div>

      {tab === 'map' && (
        <div className="stack">
          <SchematicMap
            plan={draft}
            selectedRouteId={selectedRouteId}
            onSelectRoute={setSelectedRouteId}
          />
          <div className="card">
            <h2 className="card-title" style={{ marginBottom: 'var(--space-3)' }}>
              Evacuation Routes (Schematic)
            </h2>
            <div className="stack-sm">
              {draft.routes.map((route) => (
                <div
                  key={route.id}
                  className={`card card-compact ${route.blocked ? 'highlight-danger' : 'highlight-ok'}`}
                >
                  <div className="row-between">
                    <div>
                      <strong>{route.name}</strong>
                      <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-secondary)' }}>
                        {route.fromLabel} → {route.toLabel} · {route.statusNote}
                      </div>
                    </div>
                    <div className="row">
                      <StatusBadge tone={route.blocked ? 'danger' : 'ok'}>
                        {route.blocked ? 'Blocked' : 'Open (Verify locally)'}
                      </StatusBadge>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => toggleRouteBlocked(route.id)}
                      >
                        {route.blocked ? 'Mark open' : 'Mark blocked'}
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'locations' && (
        <div className="grid grid-sidebar-split">
          <div className="card">
            <h2 className="card-title" style={{ marginBottom: 'var(--space-3)' }}>
              Saved Locations &amp; Shelter Slots
            </h2>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Label</th>
                    <th>Type</th>
                    <th>Zone</th>
                    <th>Grid (X,Y)</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {draft.locations.map((loc) => (
                    <tr key={loc.id}>
                      <td>
                        <strong>{loc.label}</strong>
                        {loc.notes && (
                          <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>
                            {loc.notes}
                          </div>
                        )}
                      </td>
                      <td>{loc.kind.replace('_', ' ')}</td>
                      <td>{loc.zone}</td>
                      <td className="mono">
                        ({loc.gridX}, {loc.gridY})
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-sm"
                          aria-label={`Remove ${loc.label}`}
                          onClick={() =>
                            setDraft((prev) => ({
                              ...prev,
                              locations: prev.locations.filter((l) => l.id !== loc.id),
                            }))
                          }
                        >
                          <Trash2 size={14} aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <form className="card stack" onSubmit={addLocation}>
            <h2 className="card-title">Add Local Location</h2>
            <p className="card-subtitle">Remember to click “Save plan” to persist changes.</p>
            <div className="field">
              <label htmlFor="loc-kind">Type</label>
              <select
                id="loc-kind"
                className="select"
                value={locKind}
                onChange={(e) => setLocKind(e.target.value as PlanLocation['kind'])}
              >
                <option value="assembly_point">Assembly point</option>
                <option value="shelter">Shelter slot (local entry)</option>
                <option value="sensor_node">Proposed sensor node</option>
                <option value="landmark">Landmark cue</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="loc-label">Label</label>
              <input
                id="loc-label"
                className="input"
                placeholder="e.g., Courtyard Assembly Point"
                value={locLabel}
                onChange={(e) => setLocLabel(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="loc-zone">Zone</label>
              <input
                id="loc-zone"
                className="input"
                value={locZone}
                onChange={(e) => setLocZone(e.target.value)}
              />
            </div>
            <div className="form-grid">
              <div className="field">
                <label htmlFor="loc-x">Grid X (0–11)</label>
                <input
                  id="loc-x"
                  type="number"
                  min={0}
                  max={11}
                  className="input"
                  value={locX}
                  onChange={(e) => setLocX(Number(e.target.value))}
                />
              </div>
              <div className="field">
                <label htmlFor="loc-y">Grid Y (0–7)</label>
                <input
                  id="loc-y"
                  type="number"
                  min={0}
                  max={7}
                  className="input"
                  value={locY}
                  onChange={(e) => setLocY(Number(e.target.value))}
                />
              </div>
            </div>
            <div className="field">
              <label htmlFor="loc-notes">Notes / capacity (local)</label>
              <textarea
                id="loc-notes"
                className="textarea"
                value={locNotes}
                onChange={(e) => setLocNotes(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btn-primary">
              <Plus size={16} aria-hidden="true" />
              Add location to draft
            </button>
          </form>
        </div>
      )}

      {tab === 'contacts' && (
        <div className="grid grid-sidebar-split">
          <div className="card">
            <h2 className="card-title" style={{ marginBottom: 'var(--space-3)' }}>
              Contact Roles (No Phone Numbers Invented)
            </h2>
            <div className="stack-sm">
              {draft.contactRoles.map((role) => (
                <div key={role.id} className="card card-compact">
                  <div className="row-between">
                    <div>
                      <strong>{role.roleTitle}</strong> — <span>{role.localLabel}</span>
                      <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-secondary)' }}>
                        {role.responsibility}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-sm"
                      aria-label={`Remove ${role.roleTitle}`}
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          contactRoles: prev.contactRoles.filter((r) => r.id !== role.id),
                        }))
                      }
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <form className="card stack" onSubmit={addContactRole}>
            <h2 className="card-title">Add Contact Role</h2>
            <div className="field">
              <label htmlFor="role-title">Role title</label>
              <input
                id="role-title"
                className="input"
                placeholder="e.g., Lane Volunteer Coordinator"
                value={roleTitle}
                onChange={(e) => setRoleTitle(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="role-label">Local label (avoid personal info)</label>
              <input
                id="role-label"
                className="input"
                placeholder="e.g., Volunteer Desk A"
                value={roleLabel}
                onChange={(e) => setRoleLabel(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="role-resp">Responsibility</label>
              <textarea
                id="role-resp"
                className="textarea"
                value={roleResp}
                onChange={(e) => setRoleResp(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btn-primary">
              <Plus size={16} aria-hidden="true" />
              Add role to draft
            </button>
          </form>
        </div>
      )}

      {tab === 'checklist' && (
        <div className="grid grid-2">
          {categories.map((cat) => (
            <div key={cat.key} className="card stack-sm">
              <h2 className="card-title">{cat.label}</h2>
              {draft.checklist
                .filter((item) => item.category === cat.key)
                .map((item) => (
                  <label key={item.id} className="checkbox-row">
                    <input
                      type="checkbox"
                      checked={item.checked}
                      onChange={() => toggleChecklist(item.id)}
                    />
                    <span
                      style={{
                        textDecoration: item.checked ? 'line-through' : 'none',
                        color: item.checked ? 'var(--color-text-muted)' : 'var(--color-text)',
                      }}
                    >
                      {item.text}
                    </span>
                  </label>
                ))}
            </div>
          ))}
        </div>
      )}
      {tab === 'revisions' && <PlanRevisionsPanel draft={draft} />}
    </div>
  );
};
