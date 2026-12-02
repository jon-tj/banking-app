# Verification results (December 2, 2026)

## Self-test on the published system (production database)
| Check | Result | Time | Retries |
|---|---|---|---|
| AC-07.10 — 20 simultaneous ₩1,000 transfers from ₩10,000 | Pass: 10 succeeded, 10 refused, balance ₩0, 10 rows | 2,697 ms | 65 |
| AC-09.8 — 20 simultaneous ₩1,000 payments, owner and payer | Pass: 10 succeeded, 10 refused, balance ₩0, 10 rows | 1,709 ms | 59 |
| Crossing transfers A→B / B→A (10 + 10) | Pass: 20 of 20, total unchanged ₩20,000 | 2,556 ms | 84 |
| NFR-02 ledger, total, router splits | Pass: none below ₩0; ₩34,525,000 = deposits − payments; 28 of 28 splits add up | 173 ms | 0 |

A second run the same day also passed all four checks (screenshot 10-selftest.png).

## Load test (NFR-01)
10 simultaneous example users, each opening the account overview 10 times (100 page loads), timed until the accounts are shown.
Median 1.20 s · 95th percentile 1.48 s · maximum 1.75 s → pass (limit 3 s).

## HTTPS (NFR-03)
http://nest-crew-moneyflow.lovable.app → 301 to https; Strict-Transport-Security: max-age=31536000; includeSubDomains.

## Automated tests
117 tests in 7 files, all passing (commit 7c4e2f8). 100 of 113 acceptance criteria asserted by tests; 6 more checked on the published system; 7 open (see report, Section VII-B).

## Independent evaluation
64 checks written from the specification: 55 passed on the first run; 8 unmet criteria fixed; 10 re-check tests then all passed.
