import { useState, type FormEvent, type ReactNode } from 'react';
import { Alert } from '../../components/ui';
import { Icon } from '../../components/Icon';
import { errorMessage } from '../../lib/api';

export type Field = {
  name: string;
  label: string;
  type?: 'text' | 'number' | 'textarea' | 'select' | 'checkbox' | 'datetime-local' | 'url';
  options?: { value: string | number; label: string }[];
  required?: boolean;
  step?: string;
  help?: string;
  full?: boolean;
};
export type FormValues = Record<string, string | number | boolean>;

/** Small generic form used by the admin pages. `onSubmit` receives raw values; the page converts types. */
export function AdminForm({ fields, initial, submitLabel, onSubmit, onCancel }: {
  fields: Field[];
  initial: FormValues;
  submitLabel: string;
  onSubmit: (v: FormValues) => Promise<void>;
  onCancel?: () => void;
}) {
  const [values, setValues] = useState<FormValues>(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      await onSubmit(values);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  const set = (name: string, v: string | boolean) => setValues((s) => ({ ...s, [name]: v }));

  return (
    <form onSubmit={submit} className="card space-y-4 p-5">
      {error && <Alert kind="error">{error}</Alert>}
      <div className="grid gap-4 sm:grid-cols-2">
        {fields.map((f) => {
          const id = `af-${f.name}`;
          const v = values[f.name];
          const cls = f.full || f.type === 'textarea' ? 'sm:col-span-2' : '';
          if (f.type === 'checkbox') {
            return (
              <label key={f.name} className={`flex items-center gap-2 text-sm font-medium text-slate-700 ${cls}`}>
                <input type="checkbox" checked={!!v} onChange={(e) => set(f.name, e.target.checked)} className="h-4 w-4 accent-teal-600" />
                {f.label}
              </label>
            );
          }
          return (
            <div key={f.name} className={cls}>
              <label className="label" htmlFor={id}>{f.label}</label>
              {f.type === 'textarea' ? (
                <textarea id={id} className="input" rows={3} required={f.required} value={String(v ?? '')} onChange={(e) => set(f.name, e.target.value)} />
              ) : f.type === 'select' ? (
                <select id={id} className="input" required={f.required} value={String(v ?? '')} onChange={(e) => set(f.name, e.target.value)}>
                  <option value="">Select…</option>
                  {f.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              ) : (
                <input id={id} className="input" type={f.type ?? 'text'} step={f.step} required={f.required} value={String(v ?? '')} onChange={(e) => set(f.name, e.target.value)} />
              )}
              {f.help && <p className="mt-1 text-xs text-slate-500">{f.help}</p>}
            </div>
          );
        })}
      </div>
      <div className="flex gap-2">
        <button className="btn-primary" disabled={busy}>{busy ? 'Saving…' : <><Icon name="check" /> {submitLabel}</>}</button>
        {onCancel && <button type="button" className="btn-outline" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}

export function Table({ head, children }: { head: string[]; children: ReactNode }) {
  return (
    <div className="card overflow-x-auto">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead className="border-b border-slate-200 bg-slate-50 text-xs tracking-wide text-slate-500 uppercase">
          <tr>{head.map((h) => <th key={h} className="px-4 py-3 font-semibold">{h}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-slate-100">{children}</tbody>
      </table>
    </div>
  );
}

export const ActiveBadge = ({ active }: { active: boolean }) => (
  <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${active ? 'bg-teal-50 text-teal-700' : 'bg-slate-100 text-slate-500'}`}>{active ? 'Active' : 'Inactive'}</span>
);
