import { supabase } from '@/lib/supabase';
import type { Guest } from '@/types/database';

/**
 * Columns needed by list views, search, and the duplicate-similarity checks.
 * Single source of truth so pages stay consistent and payloads stay small.
 */
export const GUEST_SUMMARY_COLUMNS = 'id,full_name,phone,email,id_type,id_number,nationality,company,address,created_at';

export type GuestSummary = Pick<
  Guest,
  'id' | 'full_name' | 'phone' | 'email' | 'id_type' | 'id_number' | 'nationality' | 'company' | 'address' | 'created_at'
>;

/**
 * Search + sort + pagination all happen in the database, so only one
 * page of guests crosses the network at a time. The query mirrors the
 * client-side search used previously: name, phone, ID number, email.
 */
export async function searchGuestSummaries(opts: {
  search: string;
  page: number;
  pageSize: number;
  sortColumn?: 'full_name' | 'created_at';
  sortAscending?: boolean;
}): Promise<{ rows: GuestSummary[]; total: number }> {
  const { search, page, pageSize, sortColumn = 'full_name', sortAscending = true } = opts;
  let q = supabase.from('guests').select(GUEST_SUMMARY_COLUMNS, { count: 'exact' });
  const term = search.trim();
  if (term) {
    const safe = term.replace(/[,()]/g, ' ').replace(/\s+/g, ' ').trim();
    if (safe) {
      const pattern = `"${safe.replace(/"/g, '')}"`;
      q = q.or(`full_name.ilike.${pattern},phone.ilike.${pattern},id_number.ilike.${pattern},email.ilike.${pattern}`);
    }
  }
  q = q.order(sortColumn, { ascending: sortAscending })
    .range((page - 1) * pageSize, page * pageSize - 1);
  const { data, count, error } = await q;
  if (error) throw new Error(error.message);
  return { rows: (data as GuestSummary[]) || [], total: count || 0 };
}

/** Fetch exactly the guests referenced by a list view (name badge, picker, etc.). */
export async function getGuestsByIds(ids: string[]): Promise<GuestSummary[]> {
  const unique = Array.from(new Set(ids.filter(Boolean)));
  if (unique.length === 0) return [];
  const { data, error } = await supabase.from('guests').select(GUEST_SUMMARY_COLUMNS).in('id', unique);
  if (error) throw new Error(error.message);
  return (data as GuestSummary[]) || [];
}

export async function getGuestById(id: string): Promise<GuestSummary | null> {
  const rows = await getGuestsByIds([id]);
  return rows[0] || null;
}

/**
 * Session-wide shared guest list: downloaded once per browser session,
 * then reused by every page (Reservations, Check-in/Checkout, the
 * reservation guest picker, duplicate checks). Saves, edits, and merges
 * update the cache in place instead of re-downloading the table.
 */
const guestsCache: { data: GuestSummary[] | null; inflight: Promise<GuestSummary[]> | null } = {
  data: null,
  inflight: null,
};

// PostgREST caps a single response at 1,000 rows, so the session cache
// fills itself in 1,000-row chunks until the table is exhausted.
const GUESTS_CACHE_CHUNK = 1000;

export async function getGuestSummaries(): Promise<GuestSummary[]> {
  if (guestsCache.data) return guestsCache.data;
  if (!guestsCache.inflight) {
    guestsCache.inflight = (async () => {
      const all: GuestSummary[] = [];
      while (true) {
        const { data, error } = await supabase
          .from('guests')
          .select(GUEST_SUMMARY_COLUMNS)
          .order('full_name')
          .order('id')
          .range(all.length, all.length + GUESTS_CACHE_CHUNK - 1);
        if (error) throw new Error(error.message);
        const rows = (data as GuestSummary[]) || [];
        all.push(...rows);
        if (rows.length < GUESTS_CACHE_CHUNK) break;
      }
      guestsCache.data = all;
      return all;
    })().finally(() => {
      guestsCache.inflight = null;
    });
  }
  return guestsCache.inflight;
}

export async function upsertGuestSummary(guest: Partial<GuestSummary> & { id: string }): Promise<void> {
  const list = await getGuestSummaries();
  const idx = list.findIndex((g) => g.id === guest.id);
  if (idx >= 0) list[idx] = { ...list[idx], ...guest } as GuestSummary;
  else list.unshift({ ...(guest as GuestSummary) });
}

export function removeGuestSummary(id: string): void {
  if (!guestsCache.data) return;
  const idx = guestsCache.data.findIndex((g) => g.id === id);
  if (idx >= 0) guestsCache.data.splice(idx, 1);
}

export function invalidateGuests(): void {
  guestsCache.data = null;
}

/**
 * Candidates for duplicate detection: only guests sharing at least part of a
 * name/phone/email/ID with the input, capped so the similarity scan stays cheap.
 */
export async function getDuplicateCheckCandidates(input: {
  full_name?: string;
  phone?: string;
  email?: string;
  id_number?: string;
  excludeId?: string;
  limit?: number;
}): Promise<GuestSummary[]> {
  const terms: string[] = [];
  const add = (v?: string) => {
    const t = (v || '').trim();
    if (t.length >= 3) terms.push(t);
  };
  add(input.full_name);
  add(input.phone);
  add(input.email);
  add(input.id_number);
  if (terms.length === 0) return [];
  let q = supabase.from('guests').select(GUEST_SUMMARY_COLUMNS);
  const parts: string[] = [];
  for (const t of terms) {
    const pattern = `"${t.replace(/"/g, '')}"`;
    parts.push(`full_name.ilike.${pattern}`, `phone.ilike.${pattern}`, `email.ilike.${pattern}`, `id_number.ilike.${pattern}`);
  }
  q = q.or(parts.join(','));
  if (input.excludeId) q = q.neq('id', input.excludeId);
  const { data, error } = await q.limit(input.limit ?? 200);
  if (error) throw new Error(error.message);
  return (data as GuestSummary[]) || [];
}
