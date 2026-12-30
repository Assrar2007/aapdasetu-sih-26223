import React, { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useApp } from '../../state/AppContext';
import { EmptyState } from '../../components/EmptyState';
import { resourceTotals, validateResourceInput } from '../../core/resources';
import { formatDateTime } from '../../core/units';
import { TaskBoard, TaskForm } from './TaskBoard';
import type { ResourceRecord } from '../../types/domain';

const blank = { category: '', label: '', quantity: 0, unitLabel: 'units', zone: '', availabilityNote: '' };

export const ResourcesPage: React.FC = () => {
  const { data, upsertResource, deleteResource, systemMode } = useApp();
  const [form, setForm] = useState<Omit<ResourceRecord, 'id' | 'updatedAt'> & { id?: string }>(blank);
  const [errors, setErrors] = useState<string[]>([]);
  const totals = resourceTotals(data.resources);
  const categories = [...new Set(data.resources.map((r) => r.category))];

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">Resource Coordination</h1>
          <p className="page-subtitle">
            Offline board for locally entered resources and response/recovery tasks. Nothing is pre-seeded: totals
            are computed only from records you enter. Edits are saved locally and added to the offline queue
            {systemMode === 'offline' ? ' (offline mode active)' : ''}.
          </p>
        </div>
      </div>

      <div className="grid grid-sidebar-split">
        <div className="card stack">
          <h2 className="card-title">Resource totals (from {data.resources.length} entered record{data.resources.length === 1 ? '' : 's'})</h2>
          {totals.length === 0 ? (
            <EmptyState title="No resources entered" description="Add a resource record to see category totals. No stock, shelter, or team capacity is assumed." />
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead><tr><th>Category</th><th>Total</th><th>Unit</th><th>Records</th></tr></thead>
                <tbody>
                  {totals.map((t) => (
                    <tr key={`${t.category}|${t.unitLabel}`}><td>{t.category}</td><td className="mono">{t.quantity}</td><td>{t.unitLabel}</td><td>{t.records}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {data.resources.length > 0 && (
            <div className="table-wrap">
              <table className="data-table">
                <thead><tr><th>Item</th><th>Qty</th><th>Zone</th><th>Availability note</th><th>Updated</th><th><span className="sr-only">Actions</span></th></tr></thead>
                <tbody>
                  {data.resources.map((r) => (
                    <tr key={r.id}>
                      <td><strong>{r.label}</strong><div style={{ fontSize: 'var(--text-xs)' }}>{r.category}</div></td>
                      <td className="mono">{r.quantity} {r.unitLabel}</td>
                      <td>{r.zone || '—'}</td>
                      <td style={{ fontSize: 'var(--text-xs)' }}>{r.availabilityNote || '—'}</td>
                      <td style={{ fontSize: 'var(--text-xs)' }}>{formatDateTime(r.updatedAt)}</td>
                      <td>
                        <div className="row">
                          <button type="button" className="btn btn-sm" aria-label={`Edit ${r.label}`} onClick={() => setForm({ ...r })}><Pencil size={13} aria-hidden="true" /></button>
                          <button type="button" className="btn btn-sm" aria-label={`Delete ${r.label}`} onClick={() => deleteResource(r.id)}><Trash2 size={13} aria-hidden="true" /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <form
          className="card stack"
          onSubmit={(e) => {
            e.preventDefault();
            const errs = validateResourceInput(form);
            setErrors(errs);
            if (errs.length) return;
            upsertResource({ ...form, category: form.category.trim(), label: form.label.trim(), unitLabel: form.unitLabel.trim() || 'units' });
            setForm(blank);
          }}
        >
          <h2 className="card-title">{form.id ? 'Edit resource record' : 'Add resource record'}</h2>
          {errors.length > 0 && <div className="callout callout-danger" role="alert">{errors.join(' ')}</div>}
          <div className="field">
            <label htmlFor="rs-cat">Category *</label>
            <input id="rs-cat" className="input" list="rs-cat-list" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder="e.g., Sandbags, Torches" />
            <datalist id="rs-cat-list">{categories.map((c) => <option key={c} value={c} />)}</datalist>
          </div>
          <div className="field">
            <label htmlFor="rs-label">Label *</label>
            <input id="rs-label" className="input" value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} placeholder="e.g., Community hall store" />
          </div>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="rs-qty">Quantity *</label>
              <input id="rs-qty" type="number" min={0} step="any" className="input" value={Number.isFinite(form.quantity) ? form.quantity : ''} onChange={(e) => setForm({ ...form, quantity: e.target.value === '' ? NaN : Number(e.target.value) })} />
            </div>
            <div className="field">
              <label htmlFor="rs-unit">Unit</label>
              <input id="rs-unit" className="input" value={form.unitLabel} onChange={(e) => setForm({ ...form, unitLabel: e.target.value })} />
            </div>
          </div>
          <div className="field">
            <label htmlFor="rs-zone">Zone label</label>
            <input id="rs-zone" className="input" value={form.zone} onChange={(e) => setForm({ ...form, zone: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="rs-note">Availability note</label>
            <textarea id="rs-note" className="textarea" value={form.availabilityNote} onChange={(e) => setForm({ ...form, availabilityNote: e.target.value })} />
          </div>
          <div className="row">
            <button type="submit" className="btn btn-primary"><Plus size={16} aria-hidden="true" /> {form.id ? 'Save changes' : 'Add record'}</button>
            {form.id && <button type="button" className="btn" onClick={() => setForm(blank)}>Cancel edit</button>}
          </div>
        </form>
      </div>

      <div className="grid grid-sidebar-split">
        <TaskBoard title="Response & recovery task board" />
        <TaskForm defaultType="response" />
      </div>
    </div>
  );
};
