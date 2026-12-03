# Project memory

## Product intent & audience

- Hotel management system (PMS-style): reservations, guest folios, invoices, night audit, M13 loyalty club, advance payments.
- Audience: hotel staff managing day-to-day operations; two concurrent users observed (separate browsers), which doubles traffic concerns.

## Brand personality & voice

- No explicit brand guidance yet; assistant tone so far is plain, operational, task-oriented.

## Visual design & UX direction

- No explicit visual design direction stated. Follow existing app patterns when extending UI.
- Detail modal and edit form patterns exist on GuestsPage; detail/edit flows fall back from lean summaries to a full single-row fetch when opened.
- Folio/Invoice lists use paginated tables (20 records per page) with debounced search-as-you-type.

## Decisions, constraints & rationale

- Stack: Vite + React framework, Supabase backend, plus a local bridge server component.
- Workflow preference: read existing files before making changes so modifications fit current code.
- **Egress optimization (user-driven, completed and verified)**: goal was to cut Supabase egress to stay on the free tier (~5 GB/cycle, DB under 100 MB, egress was ~3.97 GB).
  - Pages fetch only displayed guest fields; Calendar fetches only guest IDs + names.
  - Shared guest cache/list created once per session; Reservations, Check-in/Checkout, Guests, and the reservation form consume it. Saves, deletes, and merges update the cache in place instead of re-downloading.
  - Guest detail/edit fetches one full row (gender, date of birth, notes) on open — accepted as negligible cost.
  - Guests page list: only displayed fields cross the network; search/sort run client-side over the lightweight shared list (approved by user unless list grows very large).
  - Reservation search runs DB-side, returning one page of matches — done without removing any columns from Reservations/Check-in/Checkout pages (user constraint: keep all on-screen content identical).
  - Folio and Invoice pages: DB-side pagination (20/page), only displayed columns, debounced DB-side search; no longer download all branch folios/invoices with joins.
  - The old bulk-download helper (select=* paged full-table fetch) was fully removed as dead code — no page can regress to that pattern.
  - Verification: typecheck and production build pass; only pre-existing type errors remain.
- Known pre-existing type errors unrelated to egress work: hotel-lock types, a Supabase client option, an invoice print cast.
- Log ingestion usage slightly over 1 GB last cycle; not blocking, no billing before early 2027 — reduced request volume should shrink it too; no separate action needed.

## Open questions & assumptions

- Whether any report/export genuinely needs every guest/invoice row at once — never answered; user did not flag any, so none were exempted.
- Guest picker behavior: cache approach implemented; DB-side search only if the guest list grows large.
- Assumed single-hotel deployment; multi-property support unknown.
- Role/permission model and auth flows not yet examined.
- User should verify egress drop via Supabase Usage page after a few days of normal use across all pages.