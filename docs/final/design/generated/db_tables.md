*bank_users.* Registered users and their login state (UC-01, UC-02). Password hashes never leave the server.

**Table D1. bank_users**

| Attribute | Type | Length | Key | Description |
|-----------|------|--------|-----|-------------|
| id | text | variable | PK | User identifier |
| pos | integer | 4 B | — | Position in the collection, keeps list order |
| name | text | variable | — | Full name |
| email | text | variable | — | Login name; unique ignoring case (checked by the operation) |
| hue | bigint | 8 B | — | Colour of the user's avatar |
| created | boolean | 1 B | — | Registered through the app rather than seeded |
| salt | text | variable | — | Random salt of the password hash |
| hash | text | variable | — | Salted, stretched password hash |
| fails | bigint | 8 B | — | Consecutive failed logins |
| blocked_until | bigint | 8 B | — | End of the login block, time in milliseconds since 1970 (UTC) |

*bank_accounts.* Personal spending and savings accounts and group (OWT) accounts (UC-03, UC-04, UC-06). Balances are not stored; they are derived from the ledger.

**Table D2. bank_accounts**

| Attribute | Type | Length | Key | Description |
|-----------|------|--------|-----|-------------|
| id | text | variable | PK | Account identifier |
| pos | integer | 4 B | — | Position in the collection |
| type | text | variable | — | spending, savings or owt |
| number | text | variable | — | Account number shown to users |
| name | text | variable | — | Name chosen by the owner |
| created | bigint | 8 B | — | Time of opening, time in milliseconds since 1970 (UTC) |
| owner | text | variable | FK→bank_users | Owner of a personal account |
| group_id | text | variable | FK→bank_groups | Group of an OWT account |
| closed | boolean | 1 B | — | Closed accounts neither send nor receive (DR-04) |

*bank_groups.* Groups created from a template (UC-04, UC-06).

**Table D3. bank_groups**

| Attribute | Type | Length | Key | Description |
|-----------|------|--------|-----|-------------|
| id | text | variable | PK | Group identifier |
| pos | integer | 4 B | — | Position in the collection |
| name | text | variable | — | Group name |
| template | text | variable | — | couple, club, church or custom |
| visibility | text | variable | — | members or private (DR-07) |
| owner | text | variable | FK→bank_users | Group owner |
| created | bigint | 8 B | — | Time of creation |
| dissolved | bigint | 8 B | — | Time of dissolution; history is kept (AC-06.14) |

*bank_memberships.* Members of each group other than the owner (UC-06, Fig. D).

**Table D4. bank_memberships**

| Attribute | Type | Length | Key | Description |
|-----------|------|--------|-----|-------------|
| id | text | variable | PK | Membership identifier |
| pos | integer | 4 B | — | Position in the collection |
| group_id | text | variable | FK→bank_groups | Group |
| user_id | text | variable | FK→bank_users | Member or invitee |
| role | text | variable | — | payer or contributor |
| state | text | variable | — | invited, active, declined, left or removed |
| invited | bigint | 8 B | — | Time of the latest invitation |
| joined | bigint | 8 B | — | Time of acceptance |
| offer_mode | text | variable | — | Couple: mode of the rule offered to the partner (AC-04.10) |
| offer_value | bigint | 8 B | — | Couple: value of the offered rule |

*bank_routers.* Personal routers and group routers; a router never holds money (UC-05, DR-05).

**Table D5. bank_routers**

| Attribute | Type | Length | Key | Description |
|-----------|------|--------|-----|-------------|
| id | text | variable | PK | Router identifier |
| pos | integer | 4 B | — | Position in the collection |
| number | text | variable | — | Router number money can be sent to |
| rest_id | text | variable | FK→bank_accounts | Remainder account |
| owner | text | variable | FK→bank_users | Owner of a personal router |
| group_id | text | variable | FK→bank_groups | Group of a group router |
| scope | text | variable | — | all or salary (AC-05.11) |

*bank_router_rules.* The current rules of each router, in order (UC-05).

**Table D6. bank_router_rules**

| Attribute | Type | Length | Key | Description |
|-----------|------|--------|-----|-------------|
| id | text | variable | PK | Rule identifier |
| pos | integer | 4 B | — | Order of application |
| router_id | text | variable | FK→bank_routers | Router |
| target | text | variable | FK→accounts or routers | Target account, or a group router (AC-05.12) |
| mode | text | variable | — | pct or fixed |
| value | bigint | 8 B | — | Whole percentage 1–100 or fixed amount in won |

*bank_router_versions.* Every saved version of a router's rules (AC-05.10).

**Table D7. bank_router_versions**

| Attribute | Type | Length | Key | Description |
|-----------|------|--------|-----|-------------|
| id | text | variable | PK | Version identifier |
| pos | integer | 4 B | — | Position in the collection |
| router_id | text | variable | FK→bank_routers | Router |
| n | bigint | 8 B | — | Version number, 1, 2, … |
| ts | bigint | 8 B | — | Time the version was saved |
| rest_id | text | variable | — | Remainder account of the version |
| scope | text | variable | — | Scope of the version |
| rules | text | variable | — | The version's rules, as JSON text |

*bank_transactions.* The ledger: deposits, transfers (including router splits) and payments. Entries are never modified (DR-04).

**Table D8. bank_transactions**

| Attribute | Type | Length | Key | Description |
|-----------|------|--------|-----|-------------|
| id | text | variable | PK | Transaction identifier |
| pos | integer | 4 B | — | Position in the collection |
| ts | bigint | 8 B | — | Time of the transaction |
| type | text | variable | — | deposit, transfer or payment |
| amount | bigint | 8 B | — | Amount in won, above zero |
| actor | text | variable | FK→bank_users | User who initiated it; a split carries the actor of its cause |
| from_id | text | variable | FK→accounts or routers | Source account, or the router of a split |
| to_id | text | variable | FK→accounts or routers | Destination |
| payer | text | variable | — | Sender name of a deposit |
| payee | text | variable | — | Payee of a payment |
| reference | text | variable | — | Payment reference, e.g. cash withdrawal |
| memo | text | variable | — | Message, or the explanation of a split |
| via | text | variable | FK→bank_transactions | For a split: the incoming transaction that caused it |
| category | text | variable | — | Payment category; required for group payments (AC-09.9) |
| salary | boolean | 1 B | — | Deposit marked as salary (AC-05.11) |
| router_version | bigint | 8 B | — | Rule version applied by a split (AC-05.10) |

*bank_flags.* Reports that a transaction was not authorised (UC-11, UC-12).

**Table D9. bank_flags**

| Attribute | Type | Length | Key | Description |
|-----------|------|--------|-----|-------------|
| id | text | variable | PK | Flag identifier |
| pos | integer | 4 B | — | Position in the collection |
| tx_id | text | variable | FK→bank_transactions | Flagged transaction |
| reporter | text | variable | FK→bank_users | Client, member or administrator who flagged it |
| reason | text | variable | — | Reason given |
| ts | bigint | 8 B | — | Time of flagging |
| state | text | variable | — | open, review or resolved |
| outcome | text | variable | — | confirmed or rejected, when resolved |

*bank_flag_notes.* Each step of a flag with the administrator's note (AC-11.4, AC-12.4).

**Table D10. bank_flag_notes**

| Attribute | Type | Length | Key | Description |
|-----------|------|--------|-----|-------------|
| id | text | variable | PK | Note identifier |
| pos | integer | 4 B | — | Position in the collection |
| flag_id | text | variable | FK→bank_flags | Flag |
| ts | bigint | 8 B | — | Time of the step |
| by_user | text | variable | FK→bank_users | Who made the step |
| state | text | variable | — | State after the step |
| outcome | text | variable | — | Outcome when resolved |
| note | text | variable | — | Required note |

*bank_consents.* Requests to see a client's personal details (UC-13).

**Table D11. bank_consents**

| Attribute | Type | Length | Key | Description |
|-----------|------|--------|-----|-------------|
| id | text | variable | PK | Consent identifier |
| pos | integer | 4 B | — | Position in the collection |
| flag_id | text | variable | FK→bank_flags | Flag under review |
| subject | text | variable | FK→bank_users | Client whose details are requested; the only one who can answer |
| admin_id | text | variable | FK→bank_users | Requesting administrator |
| state | text | variable | — | pending, granted, denied or revoked; expiry and the 7-day rule are derived |
| ts | bigint | 8 B | — | Time of the request |
| expires_at | bigint | 8 B | — | Granted: time of granting + 72 hours |
| reason | text | variable | — | Reason shown to the client (AC-13.8) |

*bank_audit_log.* Change log of groups and log of every display of unmasked details (CR-03, AC-13.5).

**Table D12. bank_audit_log**

| Attribute | Type | Length | Key | Description |
|-----------|------|--------|-----|-------------|
| id | text | variable | PK | Entry identifier |
| pos | integer | 4 B | — | Position in the collection |
| kind | text | variable | — | log (group change) or access (unmasked display) |
| ts | bigint | 8 B | — | Time |
| actor | text | variable | FK→bank_users | Who acted |
| text | text | variable | — | Description of the change |
| group_id | text | variable | FK→bank_groups | Group of a change log entry |
| subject | text | variable | FK→bank_users | Client whose details were shown |
| flag_id | text | variable | FK→bank_flags | Flag the access belongs to |

*bank_login_attempts.* Every login attempt, including unknown e-mail addresses and blocked attempts (AC-02.1).

**Table D13. bank_login_attempts**

| Attribute | Type | Length | Key | Description |
|-----------|------|--------|-----|-------------|
| id | text | variable | PK | Attempt identifier |
| pos | integer | 4 B | — | Position in the collection |
| ts | bigint | 8 B | — | Time of the attempt |
| email | text | variable | — | E-mail address entered |
| ok | boolean | 1 B | — | Whether the login succeeded |
| note | text | variable | — | e.g. blocked |

*bank_sessions.* Login sessions; the cookie holds a random token, the table only its SHA-256 hash (UC-02).

**Table D14. bank_sessions**

| Attribute | Type | Length | Key | Description |
|-----------|------|--------|-----|-------------|
| token_hash | text | variable | PK | Hash of the session token |
| user_id | text | variable | FK→bank_users | Logged-in user |
| last_seen | bigint | 8 B | — | Time of the previous request; more than 30 minutes ago ends the session |
| created_at | timestamptz | 8 B | — | Time of login |

*bank_roles.* Administrator rights, kept apart from the user records (FR-12, AC-12.6).

**Table D15. bank_roles**

| Attribute | Type | Length | Key | Description |
|-----------|------|--------|-----|-------------|
| user_id | text | variable | PK, FK→bank_users | User |
| role | text | variable | PK | admin (CHECK) |

*bank_version.* One row whose version number serialises all changes (Section V-H).

**Table D16. bank_version**

| Attribute | Type | Length | Key | Description |
|-----------|------|--------|-----|-------------|
| id | integer | 4 B | PK | Always 1 (CHECK) |
| version | bigint | 8 B | — | Incremented by every committed change |
| seq | bigint | 8 B | — | Counter for new identifiers |
| updated_at | timestamptz | 8 B | — | Time of the last change |
