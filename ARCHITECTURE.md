# SAHAY GRID architecture

## Components

React and Leaflet run in Chrome. Node.js 26 bundles the client with esbuild and serves only static assets from public, the benchmark JSON and three local routes. The browser polls GET /api every 15 seconds. POST /api processes a report, review, allocation, network plan or stock receipt. GET /api/bharatgen/status returns presence flags and last in-process model status. POST /api/semantic dispatches explicit probe, search, category, duplicates and suppliers actions. The server checks JSON and same-origin local requests before processing writes and semantic requests.

The operational store is a versioned SQLite snapshot in operations.sqlite. Startup seeds only a missing row. The update handler runs synchronously, checks the submitted revision, recomputes eligibility and writes a single snapshot including activity. A failed transfer aborts before persistence. This is a single-process simulation. Concurrent servers writing one file, remote access and real dispatch are outside its design.

## Param 2 boundary

bharatgen-config.mjs reads the local environment at request time. The credentials stay on the server. Deployment values are pinned to the supplied HTTPS endpoint, model, header and scheme. Mismatches fail closed. Redirects are disabled. Each outbound POST carries one string input and a 20-second timeout. Cache misses run sequentially to bound concurrency. There is no automatic retry or alternate model.

embeddings.mjs expects exactly one data entry containing an embedding array. It checks a supplied model echo and index, finite numeric components, a positive finite norm, a length from 2 to 65,536 and consistent dimensions with stored vectors. The [recorded benchmark](EVALUATION.md) passed validation with 2,048 components per vector. The SHA-256 key covers endpoint, model and trimmed NFC text. embeddings.sqlite stores the digest, vector, dimension, model and timestamp. Identical pending requests share work. A forced probe bypasses cache. A cached match alone cannot establish live connectivity. Rebuild the cache separately if the provider changes weights without changing identifiers.

Cosine is the dot product divided by the product of the vector norms, clamped to the interval from minus one to one. A ranking score is not a probability. Similarity uses original text, without translation. Local matching uses unique words weighted 1 and dictionary concepts weighted 4. The local mode is deterministic. The UI identifies it separately when cloud scoring is unavailable.

## Human decisions

- Search ranks original report messages by cosine on demand. The local search also checks IDs, resource names and places. Category suggestions rank the five resource names. An operator selects the final item.
- Duplicate review compares pending and verified messages. Eligibility requires the same item, at most 5 km, at most 24 hours and cosine at least 0.45. The provisional cutoff has no field calibration. Eligible pairs come first, then score and shorter distance. The server recomputes a Param 2 link from cached originals. Only confirmation adds the link. Linked reports do not add demand.
- Distance approximates local kilometres with latitude and longitude scale factors of 111 and 102.7. Supplier ranking only considers stocked centres within 15 km of a verified unmet request. It compares the report with the centre name and currently stocked categories. The manual allocation quantity is the lesser of stock and remaining demand.
- Network planning sorts requests by critical, high and normal priority, then by receipt time and ID. Each request draws nearest eligible stock from a working copy. The server reconstructs the plan before committing the chosen resource. This greedy algorithm cannot guarantee maximum coverage. It has no travel-time, flood, expiry, vehicle or road constraints. Inventory is decremented immediately upon approval.

## Performance and privacy

Exact search scans every candidate. Cold model latency grows with distinct uncached strings. The cache has no retention limit. Planning sorts centres per request. The benchmark measures CPU planning and warm ranking independently of the browser, storage and network. The operational snapshot, cache and build directory are local. Do not put sensitive incident data into this prototype. Vectors and source text can contain sensitive information. There is no user authentication or role system.

