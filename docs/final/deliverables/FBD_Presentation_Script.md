# FBD Bank — Presentation Script (15 minutes, three speakers)

Speaking rate assumed: about 130 words per minute. Slide numbers match FBD_Final_Presentation.pptx; the same text is in each slide's speaker notes.

**Time per speaker**

- Flora: about 518 words, ~4.0 min
- Jon: about 607 words, ~4.7 min
- Junseop: about 560 words, ~4.3 min
- All: about 114 words, ~0.9 min

## Slide 1 — Notes:  
*Speaker: Flora · about 87 words (~40 s)*

[Flora — about 5 minutes for slides 1 to 5]
Good afternoon. We are team Finger Burning Dragon: Flora, Jon and Junseop. Our project is FBD Bank, a web bank for money that people share — a couple's household budget, a club's dues, a church's building fund. Everything you will see is running online at the address on the slide, with fictitious money. I will explain the problem and our idea, Jon will present the requirements and the design, and Junseop will show how we built it with vibe coding and how we verified it.

## Slide 2 — Notes:  
*Speaker: Flora · about 104 words (~48 s)*

Think of three groups. A couple shares rent and groceries: each payday both must remember to transfer their share by hand, and if one forgets, the rent fails. A hiking club collects dues into one account, but the money sits in one pot, so they cannot see how much is left for equipment or for trips. A church collects offerings; members want to give privately, but the treasurer needs a full record. And in all three cases, if a payment appears that nobody recognises, there is no structured way to report it — and the bank employee who investigates usually sees everybody's personal details.

## Slide 3 — Notes:  
*Speaker: Flora · about 102 words (~47 s)*

Group accounts exist. KakaoBank's group account has over thirteen million users, and Toss Bank added co-leaders. But they treat a group as one pot with members, and they help the owner remind members to pay. Monzo's Salary Sorter does split a salary automatically, but only into one person's own pots. FBD Bank combines both directions: income is split the moment it arrives, a share can go straight to a group, a group can hold several budgets, every won is traced to the member who sent it, and each group decides whether members can see each other's contributions.

## Slide 4 — Notes:  
*Speaker: Flora · about 116 words (~54 s)*

Instead of building separate features for couples, clubs and churches, we use three building blocks. A personal account belongs to one user. A group account — we call it a one-way-transfer account — belongs to a group: money enters only by transfer from a member and leaves only as a payment by the owner or a payer, so every won can be traced. And a router is a virtual account number that never holds money: whatever arrives is split immediately by ordered rules. On the right is Minji's home page: her salary goes to her router, which sends 30 percent to the household, two hundred thousand won to savings and fifty thousand to the church.

## Slide 5 — Notes:  
*Speaker: Flora · about 109 words (~50 s)*

Setting up these combinations by hand would be too much work, so the system offers templates. Couple creates one shared account, invites the partner as a payer and adds your share to your router. Club creates one account per budget and one club number that splits every payment, for example twenty, thirty and fifty percent. Church creates a fund whose visibility is private. On the right you see Grace Church from Minji's point of view: she sees her own giving and the total, but not who else gave what. The template is only a starting point — every setting can be changed later. Now Jon will explain the requirements.

## Slide 6 — Notes:  
*Speaker: Jon · about 96 words (~44 s)*

[Jon — about 5 minutes for slides 6 to 11]
Our requirements specification has thirteen use cases, from registration to data-access consent, and each use case is one functional requirement. Every requirement has acceptance criteria written so that they can be tested — one hundred and thirteen in total — plus ten non-functional requirements, such as performance, security and privacy, and seven domain rules for money. The use case diagram on the right shows the actors: visitor, client, group owner, group member and payer, and administrator. The two supporting use cases at the bottom validate every money movement and split amounts that arrive at a router.

## Slide 7 — Notes:  
*Speaker: Jon · about 87 words (~40 s)*

After the interim report we received eighty-one review points, seventy after removing duplicates. We resolved every one of them in the specification or the design, and we took three product decisions that apply everywhere. First, no balance may ever go below zero, and the check happens on the server in the same transaction as the debit. Second, there is no undo: a committed transaction is final and a correction is a new transaction. Third, because the money is fictitious, there is no upper limit on deposits.

## Slide 8 — Notes:  
*Speaker: Jon · about 118 words (~54 s)*

The core of the system is the router, so its rule must be exact. When Minji's salary of three million four hundred thousand won arrives, thirty percent of the full amount goes to the household, two hundred thousand to savings, and the rest to her spending account. A rule can also send money to a group's router, which splits it again: Ji-ho's thirty thousand won of dues becomes six, nine and fifteen thousand in the club's three budgets. Percentages are always taken of the full amount and rounded down, the whole split commits in one transaction and is credited to the sender, and every split records the version of the rules it used.

## Slide 9 — Notes:  
*Speaker: Jon · about 114 words (~53 s)*

The most important design decision follows from vibe coding. The instructor warned us that generated code often checks transfers and permissions only in the browser. So in our design the pages decide nothing. Every change is one of twenty-five named operations that the server validates and runs for the logged-in user only. All business rules are pure functions in a domain core, which we can test without a database. Each user receives only a projection of the data they may see. And the sixteen database tables are closed to browsers. The result: the generated pages could be rebuilt completely without being able to break a balance, a permission or a privacy rule.

## Slide 10 — Notes:  
*Speaker: Jon · about 96 words (~44 s)*

How do we guarantee that two simultaneous transfers cannot together overdraw an account? Every change follows the same pipeline, shown in this sequence diagram. The server loads the bank with its version number, runs the operation on the in-memory model, and asks the database to apply only the changed rows — in one transaction, and only if the version is still the one it loaded. If another request committed first, the database refuses and the operation runs again on the newer data. So every check, including the balance check, is made against the latest committed state.

## Slide 11 — Notes:  
*Speaker: Jon · about 96 words (~44 s)*

The data design has sixteen tables. Two choices matter. First, balances are never stored: a balance is computed from the ledger, so it can never disagree with it. Second, integrity is enforced twice — by the domain rules and by the database, with twenty-three foreign keys, value checks and a check that every amount is above zero. Each split records the transaction that caused it and the rule version it used. The report contains the full table specification and a sequence diagram for every function. Junseop will now show how we built and verified the system.

## Slide 12 — Notes:  
*Speaker: Junseop · about 100 words (~46 s)*

[Junseop — about 5 minutes for slides 12 to 16]
We generated the system with Lovable and its built-in backend, feeding it our documents one at a time: first the prototype, then the requirements, the interim report, the use case model and finally the final specification. The commit history shows seven main steps. The most instructive one is step five: a chat instruction contradicted the specification, the generator followed the chat, and the percentage rule broke until we gave it the specification again. Our lesson is that the generator follows the documents it is given, including their gaps — so the final prompt must point to one source of truth.

## Slide 13 — Chart: 64 checks written from the specification  
*Speaker: Junseop · about 122 words (~56 s)*

How do we know it is correct? First, the generated project has one hundred and seventeen automated tests, all passing. Second — and this is the part we are proudest of — one of us wrote sixty-four checks directly from the specification, without looking at the code, and ran them against the generated system. The first run passed fifty-five. The failures pointed to eight unmet acceptance criteria, for example rule versions and the salary-only router. We gave exactly those gaps to the generator in one prompt, and afterwards all checks passed. In total one hundred and six of the one hundred and thirteen criteria are verified by tests or on the live system; the report lists the seven that are not.

## Slide 14 — Notes:  
*Speaker: Junseop · about 103 words (~48 s)*

Tests on a fake database are not enough for money, so the administrator can run a self-test against the real production database. Twenty transfers of one thousand won start at the same moment from an account holding ten thousand. Exactly ten succeed, ten are refused for insufficient balance, and the balance ends at zero. The same holds for twenty simultaneous payments by two people from a group account, and every balance agrees with the ledger. We also measured performance with ten simultaneous users: ninety-five percent of account overviews loaded within one and a half seconds, well under our three-second requirement.

## Slide 15 — Notes:  
*Speaker: Junseop · about 99 words (~46 s)*

Two screens from the live system. On the left, Ji-ho deposits his salary into his router. Because he marked it as a salary, the preview shows thirty thousand won going to the club and being split again into its three budgets, and the rest going to his spending account. On the right, the privacy side: an administrator investigating a flagged payment sees names masked. To see Seo-yeon's details he must give a reason, which she reads here, and she can grant access for seventy-two hours or deny it. Every display of her details is logged.

## Slide 16 — Notes:  
*Speaker: Junseop · about 136 words (~63 s)*

Finally, reproducibility. Following the structure from the course — project goal, user roles, core features, data structure, pages and domain rules — we wrote one final prompt. It attaches the specification and our seven test files, and asks the generator to make every test pass without changing them, so a regenerated system is scored objectively. We ran it once in an empty project: all one hundred and seventeen tests passed. But the regenerated app kept its data only in memory — our tests check behaviour, not architecture — so we corrected the prompt to require the database explicitly. Our three lessons: precise acceptance criteria make generated code checkable; keeping every rule on the server means generated pages cannot break money; and tests should be written by someone other than the generator. Thank you — we are happy to take your questions.

## Slide 17 — Notes:  
*Speaker: All · about 114 words (~53 s)*

[All] Questions. Likely questions and short answers:
- Why not lock single accounts instead of the whole bank? Correct and simple for a demonstration; the report lists finer locking as future work.
- What if two router rules add up to more than 100 percent? The page warns; rules apply in order and none takes more than what is left.
- Can the administrator see personal data? Only masked, unless the client grants consent for one flag, for 72 hours; every display is logged.
- How reproducible is the prompt? One regeneration run passed all 117 attached tests; it stored data only in memory, so the prompt now requires Lovable Cloud explicitly. The corrected prompt was not re-run.
