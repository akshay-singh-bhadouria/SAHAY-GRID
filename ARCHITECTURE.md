# SAHAY GRID architecture

## Components

The React application in `src/app.jsx` uses Leaflet for the map. `src/portal.jsx` selects the session-specific interface, and `src/insights.jsx` renders the graph, lab, database and scenario views. Node.js bundles with esbuild at startup. The local server exposes a restricted static asset set, the recorded benchmark, session endpoints and authenticated APIs.

| Route | Access |
| --- | --- |
| GET /api/session | Current identity or null |
| POST /api/session | Sign in, citizen or NGO registration, isolated demo, demo role switch or sign out |
| GET /api | Role-filtered reports, allocations and inventory. Coordinators also see history and counts |
| POST /api | Role-checked intake, review, receipt, stock confirmation, reservation, acceptance and fulfilment |
| GET /api/bharatgen/status | Local configuration flags, last in-process response status and cache counts |
| POST /api/semantic | Coordinator workflows, with category matching also available to citizens |

### Trust boundary

`identity.mjs` uses asynchronous Node scrypt with a random 32-byte salt, N=32768, r=8 and p=3. Derived 64-byte keys use constant-time verification. The client receives a random opaque 32-byte token in an HttpOnly, SameSite Strict cookie scoped to the host and path /. SQLite stores only its SHA-256 digest with an eight-hour absolute expiry. Startup and session creation prune expired sessions. Logout revokes the session and discards its demo. Local promotion invalidates prior sessions. The secure cookie flag applies on encrypted sockets. This loopback HTTP build is unsuitable for public hosting.

The server checks the host, exact origin, JSON content type, body size, role and resource ownership. A fixed-window local limiter covers per-handle attempts (eight in five minutes), session traffic, cloud probes and semantic traffic. Limits reset on restart. A local shell user can control the databases. The prototype assumes a trusted machine. See the [OWASP password storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html) and [session management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html) references.

### SQLite storage and concurrency

`storage.mjs` migrates operations.sqlite to version 2. The earlier state row stays intact and is imported once into an isolated legacy workspace. An empty persistent accounts workspace and random per-session demo workspaces share a schema. Fresh demos use source fixtures only. The legacy archive cannot be queried by judges. Account and demo workspaces are scoped by server session. Users, organisations, sessions, locations, disasters and resource units are separate tables. Composite foreign keys constrain incidents, requests, inventory, proposals, allocations, matches and fulfilments. Indexes support queue and expiry lookups. The service checks integrity and foreign keys during startup.

The server acquires a SQLite write transaction before loading the current workspace and checking the revision. It recalculates eligibility and inventory, then replaces that workspace's relational rows with the new revision in a single commit. A rollback preserves prior stock and audit records. JSON payloads on individual rows retain original text and optional metadata. Local candidate rows capture up to five dictionary comparisons per pending request. Model scores are computed on demand. The selected method and cosine persist on an approved link. Planned quantities are advisory. Approved reservations reduce available stock immediately, and acceptance and fulfilment are separate one-way transitions. A delivery never deducts inventory again. The audit log is application history, without tamper-evident guarantees.

## Param 2 boundary

bharatgen-config.mjs reads the local environment at request time. The credentials stay on the server. Deployment values are pinned to the supplied HTTPS endpoint, model, header and scheme. Mismatches fail closed. Redirects are disabled. Each outbound POST carries one string input and a 20-second timeout. Cache misses run sequentially to bound concurrency. There is no automatic retry or alternate model.

embeddings.mjs expects exactly one data entry containing an embedding array. It checks a supplied model echo and index, finite numeric components, a positive finite norm, a length from 2 to 65,536 and consistent dimensions with stored vectors. The [recorded benchmark](EVALUATION.md) passed validation with 2,048 components per vector. The SHA-256 key covers endpoint, model and trimmed NFC text. embeddings.sqlite stores the digest, vector, dimension, model and timestamp. Identical pending requests share work. A forced probe bypasses cache. A cached match alone cannot establish live connectivity. Rebuild the cache separately if the provider changes weights without changing identifiers.

Cosine is the dot product divided by the product of the vector norms, clamped to the interval from minus one to one. A ranking score is not a probability. Similarity uses original text, without translation. Local matching uses unique words weighted 1 and dictionary concepts weighted 4. The local mode is deterministic. The UI identifies it separately when cloud scoring is unavailable.

## Human decisions

- Search ranks original report messages by cosine on demand. The local search also checks IDs, resource names and places. Category suggestions rank the five resource names. An operator selects the final item.
- Duplicate review compares pending and verified messages. Eligibility requires the same item, at most 5 km, at most 24 hours and cosine at least 0.45. The provisional cutoff has no field calibration. Eligible pairs come first, then score and shorter distance. The server also checks disaster identity, remaining demand and a small set of explicit negation patterns before permitting a link. Only confirmation adds the link. Linked reports do not add demand.
- Distance approximates local kilometres with latitude and longitude scale factors of 111 and 102.7. Supplier ranking only considers stocked centres within 15 km of a verified unmet request. It compares the report with the centre name and currently stocked categories. The manual allocation quantity is the lesser of stock and remaining demand.
- Network planning sorts requests by critical, high and normal priority, then by receipt time and ID. Each request draws nearest eligible stock from a working copy. The server reconstructs the plan before committing the chosen resource. This greedy algorithm cannot guarantee maximum coverage. It has no travel-time, flood, expiry, vehicle or road constraints. Inventory is decremented immediately upon approval.

## Performance and privacy

Exact search scans every candidate. Cold model latency grows with distinct uncached strings. The cache has no retention limit. Planning sorts centres per request. The benchmark measures CPU planning and warm ranking independently of the browser, storage and network. The operational snapshot, cache and build directory are local. Do not put sensitive incident data into this prototype. Vectors and source text can contain sensitive information. Account text is excluded from external calls unless it matches public synthetic phrases. Demo input is strictly fictional. The exact-pair replay matrix and the guided comparisons contain scores rather than raw vectors. Server-side link approval rechecks the original pair from recorded evidence or the embedding cache.

## Scenarios and replay

The scenario lab copies open records of one resource and builds scenario-specific IDs. It changes demand, stock, centre availability and critical priority on copies, then reuses the same planner. Its replay checks quantities, distance, verification and stock. Before and after use equal scenario counts. No simulation endpoint writes these experiments to the database. The guided tour instead uses genuine transactions in its own temporary demo workspace. Its fixed messages and two supplier descriptions use saved Param 2 cosine values. No replay declares live service health.

