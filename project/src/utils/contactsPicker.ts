import type { PlanContact } from './householdPlan';

/**
 * Picking people from the phone's address book.
 *
 * - Android Chrome: the Contact Picker API opens the real contacts list.
 * - Everywhere else (iPhone Safari, desktop): no browser exposes contacts, so we
 *   accept contact cards (.vcf), which iPhone's Contacts app can share.
 */

interface ContactsManager {
  select(props: string[], opts?: { multiple?: boolean }): Promise<Array<{ name?: string[]; tel?: string[] }>>;
}

export function canPickContacts(): boolean {
  return typeof navigator !== 'undefined' && 'contacts' in navigator && 'ContactsManager' in window;
}

export async function pickContacts(): Promise<PlanContact[]> {
  const mgr = (navigator as Navigator & { contacts?: ContactsManager }).contacts;
  if (!mgr) return [];
  const picked = await mgr.select(['name', 'tel'], { multiple: true });
  return picked
    .filter((c) => c.tel?.length)
    .map((c) => ({ name: c.name?.[0]?.trim() || '', phone: c.tel![0].trim() }));
}

/** Parse one or more vCards (FN + first TEL of each). */
export function parseVcf(text: string): PlanContact[] {
  const unfolded = text.replace(/\r?\n[ \t]/g, '');
  const cards = unfolded.split(/BEGIN:VCARD/i).slice(1);
  const out: PlanContact[] = [];
  for (const card of cards) {
    const fn = /^FN[^:]*:(.*)$/im.exec(card)?.[1]?.trim();
    const n = /^N[^:]*:(.*)$/im.exec(card)?.[1]?.split(';').filter(Boolean).reverse().join(' ').trim();
    const tel = /^(?:item\d+\.)?TEL[^:]*:(.*)$/im.exec(card)?.[1]?.trim();
    if (tel) out.push({ name: (fn || n || '').replace(/\\,/g, ','), phone: tel });
  }
  return out;
}
