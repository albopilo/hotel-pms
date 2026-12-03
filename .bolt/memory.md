# Project memory

## Product intent & audience

- Hotel management system (PMS-style): reservations, guest folios, invoices, night audit, M13 loyalty club, advance payments.
- Audience: hotel staff managing day-to-day operations; two concurrent users observed (separate browsers), which doubles traffic concerns.
- Database holds 2,000+ guests.

## Brand personality & voice

- No explicit brand guidance yet; assistant tone so far is plain, operational, task-oriented.

## Visual design & UX direction

- No explicit visual design direction stated. Follow existing app patterns when extending UI.
- Detail modal and edit form patterns exist on GuestsPage; detail/edit flows fall back from lean summaries to a full single-row fetch when opened.
- Folio/Invoice lists use paginated tables (20 records per page) with debounced search-as-you-type.
- User constraint: keep all on-screen content identical — fixes must not change what's displayed on pages.

## Decisions, constraints & rationale

- Stack: Vite + React framework, Supabase backend (`iiyuccqiqpoxdgjdgnmj`), plus a local bridge server component.
- Workflow preference: read existing files before making changes so modifications fit current code.
- **Egress optimization (user-driven, completed and verified)**: goal was to cut Supabase egress to stay on the free tier (~5 GB/cycle, DB under 100 MB, egress was ~3.97 GB).
  - Pages fetch only displayed guest fields; Calendar fetches only guest IDs + names.
  - Shared guest cache/list created once per session; Reservations, Check-in/Checkout, Guests, and the reservation form consume it. Saves, deletes, and merges update the cache in place instead of re-downloading.
  - Guest detail/edit fetches one full row on open — accepted as negligible cost.
  - Guests page list: only displayed fields cross the network; search/sort run client-side over the lightweight shared list.
  - Reservation search runs DB-side, returning one page of matches.
  - Folio and Invoice pages: DB-side pagination (20/page), only displayed columns, debounced DB-side search.
  - The old bulk-download helper (select=* paged full-table fetch) was fully removed as dead code.
- **Supabase row-limit fix (completed)**: single-request fetches silently cap at 1,000 rows, which truncated the shared guest cache (Guests page stuck at 50 pages; reservations beyond guest #1,000 showed "-" for names). Fix: shared guest cache pages through all guests in 1,000-row chunks, once per session, with stable sort (name then unique ID) to avoid skipping rows between chunks. Egress savings preserved.
- Known pre-existing type errors unrelated to egress work: hotel-lock types, a Supabase client option, an invoice print cast.
- Log ingestion usage slightly over 1 GB last cycle; not blocking, no billing before early 2027 — reduced request volume should shrink it too; no separate action needed.

## Open questions & assumptions

- Whether any report/export genuinely needs every guest/invoice row at once — never answered; none were exempted.
- Guest picker behavior: cache approach implemented; DB-side search only if the guest list grows large.
- Guest count will keep growing — chunked paging handles it, but revisit if cache load time becomes noticeable.
- Assumed single-hotel deployment; multi-property support unknown.
- Role/permission model and auth flows not yet examined.
- User should verify egress drop via Supabase Usage page after a few days of normal use across all pages.