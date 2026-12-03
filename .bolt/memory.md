# Project memory

## Product intent & audience

- Hotel management system (PMS-style): reservations, guest folios, invoices, night audit, M13 loyalty club, advance payments.
- Audience: hotel staff managing day-to-day operations; two concurrent users observed.

## Brand personality & voice

- No explicit brand guidance yet; assistant tone so far is plain, operational, task-oriented.

## Visual design & UX direction

- No explicit visual design direction stated. Follow existing app patterns when extending UI.
- Detail modal and edit form patterns exist on GuestsPage; detail/edit flows fall back from lean summaries to a full single-row fetch when opened.

## Decisions, constraints & rationale

- Stack: Vite + React framework, Supabase backend, plus a local bridge server component.
- Workflow preference: read existing files before making changes so modifications fit current code.
- **Egress optimization (user-driven, in progress)**: goal is to cut Supabase egress to stay on the free tier (~5 GB/cycle, DB under 100 MB, egress was ~3.97 GB).
  - Pages fetch only displayed guest fields; Calendar fetches only guest IDs + names.
  - Shared guest cache/list created once per session; Reservations, Check-in/Checkout, Guests, Calendar all consume it. Saves, deletes, and merges update the cache instead of re-downloading.
  - Guest detail/edit fetches one full row (gender, date of birth, notes) on open — accepted as negligible cost.
  - Guests page list is sorted DB-side; search stays client-side over the lightweight shared list (acceptable unless list grows very large).
  - User chose the shared-cache approach over per-lean-field fetching for Reservations/Check-in-Checkout; user agreed guests page lean-fetch, others use cache.
- Known pre-existing type errors unrelated to egress work: hotel-lock types, a Supabase client option, an invoice print cast.

## Open questions & assumptions

- Folio/Invoice pages still download all branch folios/invoices with joins; planned fix is recent-records-by-default (e.g., 90 days) with load-older option — window not yet confirmed by user.
- Whether any report/export genuinely needs every guest/invoice row at once — unanswered.
- Guest picker behavior (search-as-you-type vs. cached full list) — cache approach implemented; DB-side search only if list grows large.
- Assumed single-hotel deployment; multi-property support unknown.
- Role/permission model and auth flows not yet examined.
- User should verify egress drop via Supabase Usage page after a few days of use.