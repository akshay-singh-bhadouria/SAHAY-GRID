# SAHAY GRID 2.0

A multilingual relief coordination prototype for citizens, relief organisations and local coordinators in India. In a crowded relief camp, a Hindi message and an English message may describe one need. The system preserves the originals, finds possible matches with BharatGen Param 2 and lets a coordinator decide whether to count the demand once. Nearby organisations reserve and confirm supplies against that decision.

**All operations are simulations. This prototype cannot dispatch emergency services. Use fictional details only.**

![SAHAY GRID command centre](extra/command.png)

## Run the application

From the extracted repository root, use Node.js 26 and npm. Chrome is needed for browser tests.

```sh
npm ci
npm start
```

Open [SAHAY GRID](http://127.0.0.1:4173/). The alternative command `npm run dev` starts the same server. Restart after editing source. The server binds to loopback only. The local interface, recorded comparisons, offline geography and guided walkthrough work without credentials after installation.

### Two-minute judge walkthrough

1. Press **Start guided demo**. Submit the Hindi request for 40 packets at a Howrah camp. Inspect the second English report and verify the requirement.
2. Compare originals and check the recorded 0.868 cosine, category, timing and distance. Confirm the link. The request total stays at 40.
3. Register Shibpur stock in the NGO role. Discover suppliers. Sealdah has a higher text similarity. Shibpur can supply every packet from a closer centre. Approve the proposed reservation.
4. Accept the reservation, confirm simulated fulfilment and check the citizen timeline, coordinator totals and evaluation lab. **Reset walkthrough** creates a fresh session and discards the previous demo. Reset after reloading mid-walkthrough.
5. **Explore command centre** opens a separate simulation of 36 reports and six centres. Use **Switch demo role** or the account button to inspect each portal. Try the search query **पानी**, open review for #136 or compare the categories in Relationship explorer. Use Scenario lab to cut stock or disable a supplier. Compare the revision in Database before and after.

### Local accounts

Citizen and NGO registration uses a pseudonymous handle and a password of 12–128 characters. NGOs also choose an organisation name and an unused centre. Use separate browser profiles for simultaneous accounts. The accounts workspace starts empty. A citizen sees only their reports and shared delivery totals for linked incidents. NGOs see their own stock and commitments and the structured needs in range. A coordinator verifies, links, rejects and reserves stock. Only the supplying NGO can accept and fulfil an account reservation.

The trusted local computer operator grants coordinator access. Register a dedicated citizen handle, then run `npm run promote -- handle` from the project root with that exact lower-case handle. Sign in again. No browser route grants this role in the accounts workspace. The demo role switch applies only to the current isolated demo. An eight-hour session expires on the server. Sign out to revoke it immediately.

## Runtime intelligence and data disclosure

**BharatGen Param 2 Embedding is the sole AI model.** The pinned deployment is `https://api-3cf4b59f.bharatgen.com/v1/embeddings`, model `param2-embedding`, Authorization Bearer. For authorised cloud use only, copy `.env.example` to `.env` in the root if no local file exists and supply your event key on the server. Other variables can stay empty. Never publish the key, private databases or a public proxy to the service.

Every outbound embedding call goes through `src/embeddings.mjs`. A POST carries the model ID and one trimmed NFC string. A fresh probe always calls the provider. Other actions use an exact saved score when available in the web service, then cached vectors, then a cloud request on a cache miss. Jobs disclose recorded comparisons, cached vectors and fresh service use. Only an actual validated response updates live status. The dashboard status poll reads local metadata. The guided demo uses exact stored Param 2 comparisons and requires no fresh requests.

| Trigger | Inputs to the embedding service on a miss |
| --- | --- |
| Test live connection or npm run probe | Fixed Namaste probe, forced fresh |
| Search with Param 2, Enter in search, or Score related reports | Synthetic query or selected report and original report messages |
| Suggest resource or Score resource categories | Draft or selected report and five English resource names |
| Compare with Param 2 | Pending message and verified report messages |
| Discover suppliers or Score suppliers | Verified message and eligible centre descriptions with stocked goods |
| npm run verify:live | Fresh probe, cache reopen and four semantic paths using fixed synthetic examples |
| npm run benchmark | Fresh probe, 24 queries, eight documents, duplicate pairs, resource names and supplier fixtures |
| npm run extension | Additional synthetic queries, benchmark strings, categories and two guided supplier descriptions |
| node src/negatives.mjs | Fixed school and negation phrases from the stress cases |
| node src/replay.mjs | Fresh in-memory sample reports, categories, supplier labels and example phrases |

Account free text outside the public synthetic phrase list stays local. Account comparisons may therefore be unavailable. Use manual category selection and dictionary matching. Exploratory demo text can reach the provider on explicit comparison. A contact-pattern check blocks common email, URL and number formats. It cannot identify every personal detail. Never enter names, contacts, addresses or real victim records. No runtime translation, text generation, alternate embedding service, learned classifier or reranker is used. The dictionary, location checks, clustering, planning and scenario calculations run locally.

## Languages

The ten interface choices are English, Hindi, Bengali, Marathi, Tamil, Telugu, Gujarati, Kannada, Malayalam and Punjabi. Fixed dictionaries cover principal citizen fields, instructions, selected statuses and navigation, plus five resource categories. Advanced tools, units and some labels use English. Input accepts Unicode independently of the interface setting. No right-to-left interface language is currently provided. The historical retrieval set used English, Hindi, Bengali, Marathi, Tamil, Telugu and Hinglish. The separate extension adds Gujarati, Kannada, Malayalam and Punjabi, plus Hindi and Bengali queries. The samples have no independent linguistic certification.

## Recorded evaluation

The [saved benchmark](evaluation/benchmark.json) was generated on 16 December 2026 with Node v26.13.0. All evaluation examples and inventory records were synthetic. See [evaluation methods and limitations](EVALUATION.md) for sample sizes, timing boundaries and error analysis.

| Method | Top-1 | MRR | Duplicate precision | Recall | F1 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Keywords | 8.33% | 0.1667 | 20.00% | 11.11% | 14.29% |
| Dictionary + rules | 50.00% | 0.5000 | 75.00% | 66.67% | 70.59% |
| Param 2 | 79.17% | 0.8833 | 56.25% | 100% | 72.00% |
| Param 2 + rules | 95.83% | 0.9688 | 81.82% | 100% | 90.00% |

Hybrid retrieval ranked the target first in **23 of 24 queries**. On 16 duplicate pairs it found all nine positives and proposed two false links. A human reviewer decides whether to link reports.

Param 2 classified **18/24 resources (75%)** and ranked the target supplier first in **6/7 cases (85.71%)**. The median of 53 timed cloud calls was **1,212.19 ms**. Local planning for 10,000 reports took **14.4627 ms** at the median. No constraint violations were observed across the three replayed plans.

These figures describe a small simulation. SAHAY GRID has no verified real-world deployment. No production accuracy or response-time guarantee follows from the measurements.

### Additional evaluation

[Ten separate queries](evaluation/extension.json) over the same eight English candidates produced 0/10 keyword, 2/10 dictionary, 10/10 Param 2 and 10/10 hybrid first-place matches. The dictionary comparison here is unconstrained. [Nine duplicate stress cases](evaluation/negatives.json) produced 1/9 correct at the cosine threshold alone and 8/9 with deterministic checks. The remaining false match concerns different schools in one area. The evaluation lab displays the error and raw heatmap scores. These are developer-labelled examples, with no field validation.

## Verification and evidence

- `npm test` runs logic checks, isolated authentication and persistence tests, the guided workflow and responsive Chrome checks. The integration tests start their own server. The browser audit uses port 4199, temporary stores and disabled outbound embedding calls. Screenshots are in `audit/`.
- `npm run verify:live` exercises live service access. `npm run benchmark` and `npm run benchmark:offline` write `benchmark-latest.json` without replacing historical evidence. Run the extension, negatives or replay generators in a copy if preserving their original timestamps and scores.
- [Architecture](ARCHITECTURE.md), [data and credits](DATA.md), [evaluation details](EVALUATION.md), [replay matrix](evaluation/replay.json) and [screenshots](extra/) accompany the code. `python src/package_submission.py` builds and verifies the allowlisted source archive.

## Limitations and next steps

This is a single-machine prototype. Accounts share one local organisation network, one centre per NGO. Accounts and inventory are unverified outside the simulation. Synchronous SQLite writes rebuild the affected workspace inside a transaction. The 10,000-request CPU test excludes storage. Approximate distances ignore road blockages, expiry, traffic and fleet capacity. Scores may miss negation, scope and subtle geographic distinctions. A pilot would need consent, retention controls, verified organisations, independent language review, real routing and a field-labelled evaluation.

Built with React, Node.js, SQLite, esbuild, Leaflet, Leaflet.markercluster, Lucide, Inter and Noto Sans. Map attribution belongs to OpenFreeMap, OpenMapTiles and [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). See [DATA.md](DATA.md) for source and licence details. The event organiser's [submission checklist](https://bharatgen.com/events/embeddathon/submissions/) requires a public repository link and one team-lead submission. Keep team contact information and the event key in the official form only.

