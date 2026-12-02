
---

## VI. Implementation by Vibe Coding

### A. Toolchain

The system was generated with Lovable, the vibe coding tool of the course, using its built-in backend Lovable Cloud, which provides a managed PostgreSQL database, storage and server functions on Supabase's open-source foundation [9]. Each project has its own isolated database, and Lovable records every structural change as a migration file in the project's code [10]. Lovable synchronises the generated code with a private GitHub repository; every change made in Lovable is a commit, which gives the project a complete history of the generated system.

### B. Development History

The system was built iteratively by prompting, in steps that follow the project's documents. Table XII summarises the main increments, taken from the commit history of the generated repository.

**Table XII. Main Increments of the Generated System**

| Step | Prompt input | Result |
|------|--------------|--------|
| 1 | The clickable prototype (`/demo`) and its use cases | A banking application with all prototype functions, first in the browser only |
| 2 | Requirements FR-01 to FR-13 | Rules as checked operations in a pure domain core; data and sign-in moved online with server-run operations and per-user views; screens for login, flags, reports, administration and consent; tests per acceptance criterion |
| 3 | The interim report | Club budgets share the whole payment; couple partners are offered a router rule; reconciliation and 10,000-transaction tests |
| 4 | The use case model (UC-01 to UC-13, INC-01 to INC-03) | History shows the amount behind a router transfer; money checks in the order of INC-01 |
| 5 | Correction of the router rule | Percentages taken of the amount received, as specified, after an intermediate change had taken them of the remainder |
| 6 | The final requirements | No deposit limit; savings, cash and category rules; any member may flag with the reporter hidden; dissolving groups; five membership states; the 7-day consent rule; storage split from one record into one table per collection; concurrency and server-path tests |
| 7 | Gaps found by the independent evaluation (Section VII-C) | Ten-rule limit, rule versions, salary-only scope, rules to a group router, offered rule in the invitation, consent reason, administrator flags, money in / money out |

Two lessons of this history shaped the final prompt. First, the generated system followed the documents it was given closely, including their mistakes: when an instruction in the chat contradicted the specification, the system followed the chat until the specification was given again (step 5). The specification must therefore be the single source the prompt points to. Second, the assistant asked before changing the storage structure and accepted "keep it as it is" (one stored record) until the final requirements asked explicitly for one table per collection (step 6). Design decisions that matter for the course, such as the number of tables, must be stated in the prompt rather than left to the tool.

### C. Final Prompt

The course defines a prompt for vibe coding by six components: project goal, user roles, core features, data structure, pages and domain rules [12]. The final prompt follows this structure. Because the system is too large for the rules to fit into one message, the prompt refers to two attached documents that are part of it: the functional requirement specification (Appendix A), whose acceptance criteria every function must meet, and the automated test files of Section VII-B, which every regenerated system must pass without editing them. The tests make reproduction measurable: a regeneration either passes them or names the criteria it misses.

The final prompt is given in full below. It is one message, sent once to a new Lovable project together with its two attachments; no follow-up prompt is part of a regeneration run. A run is scored by the number of attached tests that pass and by a walk-through of scenarios S1 to S4 on the preview (Section VII-E, NFR-06).

{{include prompts/FINAL_PROMPT.md}}

**Regeneration run.** The prompt was sent once, with its attachments, to a new and empty Lovable project. At the end of the run the assistant reported that all 117 attached tests pass — the six bank test files and the routing check — and, in the preview, it signed in as Minji, sent ₩30,000 to the club router after the split preview, opened her router and the church's contributions, and ran the administrator's self-test, whose checks all passed. The regenerated system also offered every page of Table IX, with an inbox in place of the reports page.

The run also showed three deviations, none of which the attached tests could detect:

- **No database.** The new project was built without Lovable Cloud, so the bank was kept in server memory and reset whenever the server restarted. The tests did not notice, because they run against an in-memory stand-in for the database by design.
- **Demonstration password.** The example users received a different password (`fbdbank2026`); the tests read the constant rather than its value.
- **Rule order.** Rules could be moved with arrow buttons only, not dragged; this still satisfies AC-05.13, which allows either.

**Refinement after the run.** The prompt above includes three corrections made after this run: it now requires Lovable Cloud to be enabled before any code is written and forbids keeping the bank only in memory, it fixes the demonstration password, and it names both ways of reordering rules. The corrected prompt was not run again for lack of time. The run therefore supports two conclusions. The specification and the tests reproduce the system's behaviour, measured by 117 of 117 tests. The architecture, however — here the persistent storage that the course requires — is reproduced only if the prompt states it explicitly, because behavioural tests do not constrain it.

### D. Code and Execution Link

The generated code is submitted as an attached file and is not counted in the page limit.

- **Execution link:** https://nest-crew-moneyflow.lovable.app
- **Demonstration accounts:** the example users minji@, joon@, hana@, jiho@, seoyeon@ and choi@example.com (with further members such as daniel@ and grace@example.com), and the administrator admin@example.com, all with the password demo1234. The administrator can restore the example data with "Reset demo data".
- **Attached code:** `FBD_code_7c4e2f8.zip`, the generated repository at commit `7c4e2f8` (147 files, including the database migrations and the seven test files). It contains no secret: the server reads its service key from the environment, and the file `.env` holds only the publishable project keys.

---

## VII. Testing and Verification

### A. Strategy

Testing follows the course's distinction between testing against requirements and testing against structure [1]. Every acceptance criterion of Appendix A was written so that it can be checked by a test or a demonstration. Three kinds of verification were used:

- **The project's automated suite** (Section VII-B), written and extended together with the system and run on every change.
- **An independent evaluation** (Section VII-C), written by a team member directly from the final specification, without reference to the code, and run against the generated domain core.
- **Checks of the running system and of the non-functional requirements** (Sections VII-D and VII-E).

Because the domain core is pure (principle D1), the business rules can be tested directly on an in-memory bank, with time-dependent rules tested by passing a chosen time rather than by waiting (CR-06).

### B. Automated Test Suite

The suite has 117 tests in seven files (Table XIII), run with Vitest 4.1. All pass at the submitted commit. The tests run the operations and the server path `parseOp` → `runOp` → `mutateBank` against an in-memory stand-in for the database; they do not render pages.

**Table XIII. Automated Test Suite**

| File | Tests | Content |
|------|-------|---------|
| `bank-requirements.test.ts` | 43+ | One group per functional requirement FR-01 to FR-13, citing the acceptance criteria, and checks of the example data |
| `bank-gaps.test.ts` | 22 | The criteria closed after the independent evaluation: AC-04.10, AC-05.9 to AC-05.12, AC-10.3, AC-12.7, AC-13.8 |
| `bank-final.test.ts` | 21 | The final requirements: no deposit limit, savings and cash rules, member flags, categories, dissolution, membership states, the 7-day rule, per-table storage, and the server-side guarantees |
| `bank-rules.test.ts` | 14 | The router split algorithm and the flow rules of Table VI |
| `bank-security.test.ts` | 7 | scrypt hashing, upgrade of older hashes, and that no salt or hash reaches a user's view or an operation's result |
| `bank-selftest.test.ts` | 6 | The checks of the administrator's Self-test page and the demonstration data |
| `app-routing.test.tsx` | 1 | The application's routes load |

Three tests address the instructor's feedback on server-side checks directly:

- **Concurrency (AC-07.10).** Twenty transfers of ₩1,000 are started at the same time through `mutateBank` from an account holding ₩10,000. Exactly ten succeed, ten are refused for insufficient balance, the balance ends at ₩0, and exactly ten transfers are recorded. The test runs against an in-memory implementation of the storage interface that behaves like `bank_apply`. The same check runs against the real database from the administrator's Self-test page (Section VII-D).
- **Bypass (AC-07.11).** A request to the server function that names another user's account as the source is refused and writes nothing.
- **Storage.** Loading the tables yields the same `Bank` object; only changed rows are written; a refused operation writes nothing.

**Coverage of the acceptance criteria.** The generated document `docs/AC_COVERAGE.md` lists, for each of the 113 acceptance criteria, the test that asserts it. A criterion counts as covered only if a test asserts its main statement. By this strict rule the suite covers 100 criteria. The independent evaluation of Section VII-C covers three more (AC-02.9, AC-04.8, AC-04.9). Of the remaining ten, three were checked on the published system (AC-02.8, AC-10.1, AC-10.4; Section VII-D). Seven are neither asserted by a test nor checked by hand: AC-04.7, AC-06.5, AC-06.11, AC-10.6 (the tie-break of the ranking), AC-10.8, AC-10.9 and AC-10.10. The code implementing them was read, but this is not evidence, and they are reported as open.

### C. Independent Evaluation

To check that the generated system meets the final specification rather than only its own tests, one member wrote 64 checks directly from the acceptance criteria of Appendix A and ran them against the generated domain core and server path. The first run passed 55 of the 64 checks. The nine failures identified eight criteria that were not met, and one criterion (AC-10.3) whose implementation counted some entries in neither "money in" nor "money out":

- AC-05.9: a router accepted more than ten rules.
- AC-05.10: rules had no versions.
- AC-05.11: there was no salary-only scope.
- AC-05.12: a personal rule could not target a group router.
- AC-04.10: the offered rule was accepted on the group's page rather than with the invitation.
- AC-13.8: a consent request had no reason and could be made before the flag was under review.
- AC-12.7: an administrator could not open a flag.
- AC-10.3: in + out did not equal all.

The gaps were given to the assistant as one prompt (Table XII, step 7). Ten behaviour checks were then written for the corrected criteria, for example that a split keeps the rule version it used after the rules change, that a salary-only router sends a non-salary deposit wholly to the remainder, and that a member's ₩30,000 rule to the club router is split again into ₩6,000, ₩9,000 and ₩15,000, is credited to the member, and stops when the member leaves. All ten pass, and the remaining checks of the first run still pass. The evaluation thus served as an acceptance test by a second party, which the team's process requires for every work item (Section III-A).

### D. Checks of the Running System

The system is published at https://nest-crew-moneyflow.lovable.app. A request to the plain HTTP address is answered with a permanent redirect (301) to HTTPS, and every response carries a Strict-Transport-Security header for one year.

**Self-test against the real database.** The administrator's Self-test page runs the concurrency and ledger checks against the production database of the published system, with its own test users and group, which it removes afterwards. Table XIV shows the run of December 2, 2026. All four checks pass. The retries show the serialisation of Section V-H at work: of twenty simultaneous transfers, each save that found the version changed was re-run on the newer data, which is why exactly ten succeed.

**Table XIV. Self-Test on the Published System (Dec. 2, 2026)**

| Check | Result | Time | Retries |
|-------|--------|------|---------|
| AC-07.10: 20 simultaneous ₩1,000 transfers from ₩10,000 | Pass: 10 succeeded, 10 refused for insufficient balance, balance ₩0, 10 transfers stored | 2,697 ms | 65 |
| AC-09.8: 20 simultaneous ₩1,000 payments by owner and payer from a group account holding ₩10,000 | Pass: 10 succeeded, 10 refused, balance ₩0, 10 payments stored | 1,709 ms | 59 |
| Crossing transfers: 10 A→B and 10 B→A at once | Pass: 20 of 20 completed; total unchanged at ₩20,000 | 2,556 ms | 84 |
| NFR-02: ledger, total and router splits | Pass: no account or router below ₩0; all balances ₩34,525,000 = deposits − payments; all 28 router arrivals equal their splits | 173 ms | 0 |

**Walk-through of the published system.** The features that had been verified only by tests, and the criteria not asserted by any test, were tried on the published system on December 2, 2026, using the example users. Afterwards the administrator restored the example data with "Reset demo data". Table XV lists the results.

**Table XV. Checks on the Published System**

| Criterion | What was done | Result |
|-----------|---------------|--------|
| AC-05.11 | Ji-ho opened the deposit form for his salary-only router | "This is my salary" was unticked by default, and the preview read "Not a salary: nothing is split" |
| AC-05.12, AC-05.10 | Ji-ho ticked "This is my salary" and deposited ₩3,000,000 | The preview and the router's "recently received" list showed ₩30,000 to the club router, split again into ₩6,000, ₩9,000 and ₩15,000, and ₩2,970,000 to his spending account, each with its rule version |
| AC-04.1, AC-04.10 | Ji-ho created a Couple group with Seo-yeon and a share of 25 %; Seo-yeon accepted with "Also add this rule to my router" | Ji-ho's router showed "25 % → Test couple" at the top; Seo-yeon's invitation showed the role, the visibility and the offered rule; after accepting, her new router showed "25 % → Test couple" |
| AC-12.7 | The administrator flagged a payment from the search with a reason | The flag was opened with the administrator as reporter |
| AC-13.8 | The administrator requested consent without a reason, then with one; and tried a flag still open | Without a reason the request was refused; with a reason it was recorded; for the open flag the page stated that consent can be requested once the flag is under review |
| AC-13.2, AC-13.5 | Seo-yeon read the administrator's reason under Reports and granted consent; the administrator opened her details | The consent showed its expiry 72 hours later; the details were shown and the access log recorded the display |
| AC-02.8 | A user logged out and then opened /home | The application returned to the login page |
| AC-10.1, AC-10.4 | Ji-ho, a contributor, opened Seoul Trail Club (visibility members) | Activity newest first with counterparty, purpose and acting member; contributions per member with names, ranked by total |

<p align="center"><img src="screens/10-selftest.png" alt="Fig. T1" width="100%"></p>
<p align="center"><em>Fig. T1. The administrator's Self-test page after a run against the production database. A second run on the same day also passed all four checks.</em></p>


### E. Non-functional Verification

**Table XVI. Verification of the Non-functional Requirements**

| NFR | Method | Result |
|-----|--------|--------|
| NFR-01 Performance | Test that a user's overview is prepared from a ledger of 10,000 transactions; load test on the published system: 10 simultaneous example users, each loading the account overview 10 times (100 page loads), timed until the accounts are shown | Overview test: about one second. Load test: median 1.20 s, 95th percentile 1.48 s, maximum 1.75 s; pass (limit 3 s). The production ledger held about 190 transactions, so the 10,000-transaction case rests on the automated test |
| NFR-02 Reliability | Reconciliation in the test suite and on the published system (Table XIV); availability | Reconciliation: pass on both. Availability: the system answered every request made during verification on December 2, 2026; a continuous monitor over the evaluation period was not set up, so the 99 % target is not demonstrated |
| NFR-03 Security | Tests of hashing, lockout, idle limit and bypass (Section VII-B); HTTP request to the published address | Pass; HTTP is redirected to HTTPS (301) with HSTS |
| NFR-04 Usability | Timed test with two first-time users | Not performed. As a substitute, a walkthrough of the task "set up a group for your household" counted one click to open the template page, the Couple template preselected with a proposed name and share, one field to fill (the partner's e-mail) and one click to create. The timed test with first-time users remains open |
| NFR-05 Maintainability | Traceability (Table XI); AC coverage document | Pass: every FR has tests; 103 of 113 criteria asserted by automated tests |
| NFR-06 Reproducibility | One regeneration run from the final prompt in a new project, scored by the attached tests | Behaviour: pass, 117 of 117 tests as reported at the end of the run. Storage: not reproduced; the run kept the bank in memory (Section VI-C), which led to a correction of the prompt that was not re-run. Only one run was possible, so the result shows that the prompt can reproduce the behaviour, not that it does so every time |
| NFR-07 Modeling standard | Review of every diagram against UML 2.5 notation | Pass |
| NFR-08 Documentation | Checklist: English, PDF, single spacing, 12 pt, 1-inch margins | Pass (generated by the report generator with these settings) |
| NFR-09 Privacy | Projection tests (Section VII-B, VII-C) | Pass |
| NFR-10 Ethics | Review: no real payment provider; only fictitious funds and example users | Pass |

---

## VIII. Project Management

### A. Risks

**Table XVII. Principal Risks and What Happened**

| ID | Risk | Mitigation | Outcome |
|----|------|------------|---------|
| R1 | Generated code differs between runs, so the prompt is not reproducible | Final prompt points to the specification and to the tests, which score each run | Partly realised: the regeneration passed all 117 tests but stored nothing persistently; the prompt was corrected (Section VI-C) |
| R2 | Templates and group features grow beyond the scope | Templates only configure the three blocks | Held: Church and Custom need no rules of their own |
| R3 | Router splitting produces rounding or atomicity errors | Exact algorithm (DR-05); integers; ledger checks | Held: verified by AC-05.1, AC-05.2, AC-08.2 and reconciliation; one regression (percentages of the remainder) was introduced by a chat instruction and corrected (Table XII, step 5) |
| R5 | Prototype and specification drift apart | Reviews at each sprint | The generated system is built from the specification; the prototype is no longer used |
| R6 | Hosting outage during evaluation | Managed platform; demonstration data can be restored by the administrator | Published on Lovable hosting; a Cloud backend can pause when the workspace's credits run out, so credits are checked before the presentation |
| R7 | A member becomes unavailable | Cross-functional team; one repository | The work continued from the shared repository and documents |

---

## IX. Conclusion

### A. Summary

The project delivered FBD Bank, a published web bank for shared group money in which couples, clubs and churches combine personal accounts, one-way group accounts and routers that split income automatically. All thirteen use cases are implemented and usable at https://nest-crew-moneyflow.lovable.app (G1). Every change is atomic and serialised; on the production database, twenty simultaneous transfers from ₩10,000 left exactly ten successes and a balance of ₩0, and every balance agreed with the ledger (G2). Each functional requirement is traced to its use case, design elements and tests, and 106 of the 113 acceptance criteria are verified by automated tests or on the published system (G3). A regeneration from the final prompt in an empty project passed all 117 attached tests, but kept its data only in memory, which showed that the prompt must state the architecture explicitly, since tests of behaviour do not constrain it (G4).

The main lesson concerns building software with an AI assistant. The generated system followed the documents it was given very closely, including their gaps: it implemented the interim specification faithfully, regressed once when a chat instruction contradicted it, and met the final specification only after an independent evaluation, written from the specification rather than from the code, found eight unmet criteria. Precise acceptance criteria, a design that keeps every rule on the server, and tests written by someone other than the generator were what turned a fast generator into a system that can be trusted with money.

### B. Limitations and Future Work

- **Group dues policy (R-3).** The group cannot state an amount owed per period; regular dues are paid by each member's own router rule. Existing group accounts address the same need with reminders [14].
- **Serialised changes.** All changes to the bank pass through one version check (Section V-H). This is correct and sufficient for a demonstration, but under heavy use changes would wait for each other; a production system would lock only the accounts involved.
- **Polymorphic references.** Three columns that may refer to an account or a router have no foreign key; only the domain core checks them.
- **Session cookie.** The cookie uses `SameSite=None` because the platform's preview frame requires it.
- **No undo, no notifications.** A mistaken transfer is corrected only by a new transfer, and users see invitations, consent requests and flag outcomes only inside the application.
- **Fictitious money.** No payment network, identity verification or anti-money-laundering control is connected.

---

## References

[1] D. A. Gustafson, *Schaum's Outline of Software Engineering*. New York, NY, USA: McGraw-Hill, 2002.

[2] I. Sommerville, *Software Engineering*, 10th ed. Boston, MA, USA: Pearson, 2016.

[3] Aju Business Daily, "KakaoBank launches group account using KakaoTalk invitations," Dec. 3, 2018 (in Korean). [Online]. Available: https://www.ajunews.com/view/20181203100755444

[4] CEO Score Daily, "Toss Bank challenges KakaoBank with a group account introducing co-leaders," Feb. 1, 2023 (in Korean). [Online]. Available: https://ceoscoredaily.com/page/view/2023020115195891703

[5] *IEEE Recommended Practice for Software Requirements Specifications*, IEEE Std 830-1998, 1998.

[6] *Systems and Software Engineering — Life Cycle Processes — Requirements Engineering*, ISO/IEC/IEEE 29148:2018, 2018.

[7] Project Management Institute, *Practice Standard for Work Breakdown Structures*, 3rd ed. Newtown Square, PA, USA: PMI, 2019.

[8] *IEEE Standard for Information Technology — Systems Design — Software Design Descriptions*, IEEE Std 1016-2009, 2009.

[9] Lovable, "Lovable Cloud," Lovable Documentation. [Online]. Available: https://docs.lovable.dev/integrations/cloud (accessed Dec. 1, 2026).

[10] Lovable, "Database," Lovable Documentation. [Online]. Available: https://docs.lovable.dev/features/database (accessed Dec. 1, 2026).

[11] Supabase, "User sessions," Supabase Docs. [Online]. Available: https://supabase.com/docs/guides/auth/sessions (accessed Dec. 1, 2026).

[12] W.-J. Kim, "Web development & deployment with Lovable," lecture slides, Software Engineering, Seoul National University of Science and Technology, 2026.

[13] Monzo, "Salary Sorter." [Online]. Available: https://monzo.com/salary-sorter/ (accessed Dec. 1, 2026).

[14] The Fact, "KakaoBank group account adds dues rules and living-expense management" (in Korean). [Online]. Available: https://news.tf.co.kr/read/ogmeta/1994958.htm

[15] Newspim, "Lock-in effect of KakaoBank's group account," Aug. 6, 2026 (in Korean). [Online]. Available: https://www.newspim.com/news/view/20260806000072

---

## Appendix A. Functional Requirement Specification

{{include FR_Specification.md}}

## Appendix B. Use Case Descriptions

{{include use-case-model/README.md}}
