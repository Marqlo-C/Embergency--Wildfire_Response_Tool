/**
 * The household's emergency plan, kept only on this device (localStorage):
 * who to tell, where to meet, and what not to forget. Used by "Tell family",
 * the SOS text and the downloadable brief.
 */
export interface PlanContact {
  name: string;
  phone: string;
}

export interface HouseholdPlan {
  contacts: PlanContact[];
  meetingSpot: string;
  pets: string;
  medications: string;
  notes: string;
}

const KEY = 'embergency:household-plan:v1';
export const EMPTY_PLAN: HouseholdPlan = { contacts: [], meetingSpot: '', pets: '', medications: '', notes: '' };

export function loadPlan(): HouseholdPlan {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    return raw ? { ...EMPTY_PLAN, ...raw, contacts: Array.isArray(raw.contacts) ? raw.contacts : [] } : EMPTY_PLAN;
  } catch {
    return EMPTY_PLAN;
  }
}

export function savePlan(plan: HouseholdPlan): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(plan));
    window.dispatchEvent(new Event('embergency:plan-changed'));
  } catch {
    /* storage unavailable */
  }
}

export const planHasContent = (p: HouseholdPlan) =>
  p.contacts.some((c) => c.phone.trim()) || Boolean(p.meetingSpot || p.pets || p.medications || p.notes);

/** Phone numbers in a form sms: links accept (digits and a leading +). */
export function planPhones(p: HouseholdPlan): string[] {
  return p.contacts.map((c) => c.phone.replace(/[^\d+]/g, '')).filter((n) => n.replace(/\D/g, '').length >= 7);
}

/**
 * sms: link to the plan's contacts (or a blank recipient). iPhone reliably
 * takes one number, so with several we pre-fill all on Android/desktop and the
 * first one on iOS.
 */
export function smsLink(body: string, plan: HouseholdPlan = loadPlan()): string {
  const phones = planPhones(plan);
  const ios = typeof navigator !== 'undefined' && /iphone|ipad|ipod/i.test(navigator.userAgent);
  const to = ios ? phones[0] ?? '' : phones.join(',');
  return `sms:${to}${ios ? '&' : '?'}body=${encodeURIComponent(body)}`;
}

export function planBriefLines(p: HouseholdPlan): string[] {
  if (!planHasContent(p)) return [];
  const lines = ['--- HOUSEHOLD PLAN ---'];
  for (const c of p.contacts.filter((c) => c.name || c.phone)) lines.push(`CONTACT:         ${c.name || 'Contact'} ${c.phone}`);
  if (p.meetingSpot) lines.push(`MEETING SPOT:    ${p.meetingSpot}`);
  if (p.pets) lines.push(`PETS:            ${p.pets}`);
  if (p.medications) lines.push(`MEDICATIONS:     ${p.medications}`);
  if (p.notes) lines.push(`NOTES:           ${p.notes}`);
  lines.push('');
  return lines;
}
