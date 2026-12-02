# Roadmap

- [x] Router percentages back to the documented rule (share of the amount received, capped by what is left); rule grouping removed, reordering kept.

- [x] Rules for FR-01..FR-13 as checked operations (src/lib/bank/ops.ts)
- [x] Move data and sign-in online (Lovable Cloud): server-run operations, sessions, per-user view of the data
- [x] Screens: password login, account rename/close, withdrawal, history filters, change log, flagging, reports, administrator, consent
- [x] Tests per acceptance criterion, browser check
- [x] Interim report check: club budgets split as one group, rule offer for couple partners, reconciliation and 10,000-transaction tests
- [x] Use case model check (UC-01..13, INC-01..03): history shows the amount behind a router transfer, couple set-up without a spending account says what to do next, money checks run in the INC-01 order
- [x] Requirement gaps (2 Dec 2026): 10-rule limit, rule versions, salary-only scope, rules to a group router, offered rule in a Couple invitation, consent reason, administrator flags, money in / money out
- [x] Final requirements (1 Dec 2026): no deposit limit, savings and cash rules, member flags with hidden reporter, payment categories, dissolving groups, membership states, 7-day consent, one table per collection, concurrency and server-function tests
