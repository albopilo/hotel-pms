import { fetchAll } from '@/lib/fetchAll';
import type { Guest } from '@/types/database';

/**
 * Columns needed by list views, search, and the duplicate-similarity checks.
 * Single source of truth so pages stay consistent and payloads stay small.
 */
const SUMMARY_COLUMNS = 'id,full_name,phone,email,id_type,id_number,nationality,company,address,created_at';

export type GuestSummary = Pick<
  Guest,
  'id' | 'full_name' | 'phone' | 'email' | 'id_type' | 'id_number' | 'nationality' | 'company' | 'address' | 'created_at'
>;

type GuestCacheState = {
  summaries: GuestSummary[] | null;
  pending: Promise<GuestSummary[]> | null;
};

const state: GuestCacheState = { summaries: null, pending: null };

export async function getGuestSummaries(): Promise<GuestSummary[]> {
  if (state.summaries) return state.summaries;
  if (!state.pending) {
    state.pending = fetchAll<GuestSummary>('guests', {
      select: SUMMARY_COLUMNS,
      order: { column: 'full_name', ascending: true },
    })
      .then((rows) => {
        state.summaries = rows;
        return rows;
      })
      .finally(() => {
        state.pending = null;
      });
  }
  return state.pending;
}

export async function getGuestById(id: string): Promise<GuestSummary | null> {
  const summaries = await getGuestSummaries();
  return summaries.find((g) => g.id === id) || null;
}

export async function upsertGuestSummary(guest: Partial<Guest> & { id: string }): Promise<void> {
  if (!state.summaries) return;
  const idx = state.summaries.findIndex((g) => g.id === guest.id);
  if (idx >= 0) {
    state.summaries[idx] = { ...state.summaries[idx], ...guest } as GuestSummary;
  } else if (guest.full_name) {
    state.summaries.push({
      id: guest.id,
      full_name: guest.full_name,
      phone: guest.phone ?? null,
      email: guest.email ?? null,
      id_type: guest.id_type ?? null,
      id_number: guest.id_number ?? null,
      nationality: guest.nationality ?? null,
      company: guest.company ?? null,
      address: guest.address ?? null,
      created_at: guest.created_at ?? new Date().toISOString(),
    });
  }
}

export function removeGuestSummary(id: string): void {
  if (!state.summaries) return;
  state.summaries = state.summaries.filter((g) => g.id !== id);
}

export function invalidateGuests(): void {
  state.summaries = null;
}
