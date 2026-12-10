import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Contact, Plus, Trash2, Upload, X } from 'lucide-react';
import { canPickContacts, parseVcf, pickContacts } from '../utils/contactsPicker';
import { loadPlan, savePlan, type HouseholdPlan } from '../utils/householdPlan';
import { useT } from '../utils/i18n';

const field =
  'w-full rounded-lg border border-white/[0.1] bg-white/[0.04] px-3 py-2 text-sm text-white placeholder-zinc-500 outline-none focus:border-[#FF5420]/50';

/** Household plan editor. Everything stays on this device. */
export function PlanModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [plan, setPlan] = useState<HouseholdPlan>(loadPlan);
  const [importNote, setImportNote] = useState<string | null>(null);
  const { t } = useT();

  useEffect(() => {
    if (open) {
      setPlan(loadPlan());
      setImportNote(null);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const set = <K extends keyof HouseholdPlan>(key: K, value: HouseholdPlan[K]) => setPlan((p) => ({ ...p, [key]: value }));
  const setContact = (i: number, key: 'name' | 'phone', value: string) =>
    set('contacts', plan.contacts.map((c, j) => (j === i ? { ...c, [key]: value } : c)));

  const addContacts = (list: { name: string; phone: string }[]) => {
    const existing = new Set(plan.contacts.map((c) => c.phone.replace(/\D/g, '')));
    const fresh = list.filter((c) => !existing.has(c.phone.replace(/\D/g, '')));
    set('contacts', [...plan.contacts.filter((c) => c.name || c.phone), ...fresh].slice(0, 5));
    setImportNote(fresh.length ? `Added ${fresh.length} contact${fresh.length === 1 ? '' : 's'}.` : 'No new phone numbers found.');
  };
  const fromPhone = async () => {
    try {
      addContacts(await pickContacts());
    } catch {
      setImportNote("Couldn't open your contacts.");
    }
  };
  const fromFile = async (file: File | undefined) => {
    if (!file) return;
    addContacts(parseVcf(await file.text()));
  };

  const save = () => {
    savePlan({ ...plan, contacts: plan.contacts.filter((c) => c.name.trim() || c.phone.trim()) });
    onClose();
  };

  // Portal to <body> so the side panel's blur/overflow can't clip the dialog.
  return createPortal(
    <div
      className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="plan-title"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="panel-surface relative max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl p-6">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-4 top-4 rounded-lg p-1.5 text-zinc-400 transition hover:bg-white/5 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
        <h3 id="plan-title" className="font-display text-xl font-semibold text-white">
          {t('Your household plan')}
        </h3>
        <p className="mt-1 text-xs text-zinc-400">
          Saved only on this device. &ldquo;Tell family&rdquo; and SOS texts go to these contacts, and it&apos;s included in
          your offline brief.
        </p>

        <div className="mt-5 space-y-2">
          <p className="text-xs font-medium text-zinc-300">{t('Who to text')}</p>
          {plan.contacts.map((c, i) => (
            <div key={i} className="flex gap-2">
              <input className={field} placeholder={t('Name')} value={c.name} onChange={(e) => setContact(i, 'name', e.target.value)} />
              <input
                className={field}
                placeholder={t('Phone')}
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                value={c.phone}
                onChange={(e) => setContact(i, 'phone', e.target.value)}
              />
              <button
                type="button"
                aria-label={`Remove ${c.name || 'contact'}`}
                onClick={() => set('contacts', plan.contacts.filter((_, j) => j !== i))}
                className="shrink-0 rounded-lg px-2 text-zinc-500 hover:bg-white/5 hover:text-zinc-200"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
          <div className="flex flex-wrap gap-2">
            {canPickContacts() && (
              <button
                type="button"
                onClick={fromPhone}
                className="inline-flex items-center gap-1.5 rounded-lg border border-sky-400/30 bg-sky-500/10 px-3 py-1.5 text-xs font-medium text-sky-100 hover:bg-sky-500/20"
              >
                <Contact className="h-3.5 w-3.5" /> {t('Choose from contacts')}
              </button>
            )}
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/[0.1] px-3 py-1.5 text-xs text-zinc-300 hover:bg-white/[0.05]">
              <Upload className="h-3.5 w-3.5" /> {t('Import contact card')}
              <input
                type="file"
                accept=".vcf,text/vcard,text/x-vcard"
                multiple={false}
                className="sr-only"
                onChange={(e) => {
                  void fromFile(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </label>
          </div>
          {importNote && <p className="text-[11px] text-emerald-300/90">{importNote}</p>}
          {!canPickContacts() && (
            <p className="text-[11px] leading-relaxed text-zinc-500">
              On iPhone: in Contacts, open a person → Share Contact → Save to Files, then import it here.
            </p>
          )}
          {plan.contacts.length < 5 && (
            <button
              type="button"
              onClick={() => set('contacts', [...plan.contacts, { name: '', phone: '' }])}
              className="inline-flex items-center gap-1 text-xs text-sky-300 hover:text-sky-200"
            >
              <Plus className="h-3.5 w-3.5" /> {t('Type one in (an out-of-area contact is best)')}
            </button>
          )}
        </div>

        <label className="mt-4 block text-xs font-medium text-zinc-300">
          {t('Meeting spot')}
          <input
            className={`${field} mt-1`}
            placeholder="e.g. Aunt Rosa's, 412 Pine St, Woodland"
            value={plan.meetingSpot}
            onChange={(e) => set('meetingSpot', e.target.value)}
          />
        </label>
        <label className="mt-3 block text-xs font-medium text-zinc-300">
          {t('Pets')}
          <input className={`${field} mt-1`} placeholder="e.g. 2 cats, carriers in the garage" value={plan.pets} onChange={(e) => set('pets', e.target.value)} />
        </label>
        <label className="mt-3 block text-xs font-medium text-zinc-300">
          {t('Medications and must-grab items')}
          <input
            className={`${field} mt-1`}
            placeholder="e.g. insulin in fridge, CPAP, passports"
            value={plan.medications}
            onChange={(e) => set('medications', e.target.value)}
          />
        </label>
        <label className="mt-3 block text-xs font-medium text-zinc-300">
          {t('Notes')}
          <textarea className={`${field} mt-1`} rows={2} value={plan.notes} onChange={(e) => set('notes', e.target.value)} />
        </label>

        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-xl px-4 py-2 text-sm text-zinc-300 hover:bg-white/5">
            {t('Cancel')}
          </button>
          <button type="button" onClick={save} className="btn-ember rounded-xl px-4 py-2 text-sm font-semibold text-white">
            {t('Save plan')}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
