# SAHAY GRID

A local Kolkata relief operations simulator with multilingual report review, inventory planning, a relief map and an evaluation lab. **All operational records are synthetic.** Public OpenStreetMap geography provides background context.

## Run locally

Use Node.js 26, npm and Chrome. In the project folder run `npm ci` and `npm start`. Visit http://127.0.0.1:4173. Startup builds the frontend and preserves an existing operations.sqlite database. The local workflows do not need cloud access.

The archive excludes all environment files. The Evaluation lab reads the saved benchmark without a key. For optional live actions, create a local `.env` next to server.mjs and set `BHARATGEN_API_KEY` using your own authorized credential. Keep that file private. The server supplies the deployment defaults and rereads configuration on each cloud request.

## Cloud status and model-use disclosure

The only runtime AI model is **param2-embedding**. The supplied endpoint is https://api-3cf4b59f.bharatgen.com/v1/embeddings. The client sends a JSON POST with model and input fields, using Bearer authentication in the Authorization header.

The recorded cloud benchmark validated 2,048-dimensional embeddings. The saved report describes that run only. Current connectivity and access depend on the local credential and service availability. Local keyword and dictionary modes run independently.

Every model use goes through embeddings.mjs. Each cache miss sends one input string. Cloud calls occur only through the following actions.

| Action | Text sent |
| --- | --- |
| Cloud status test or npm run probe | Supplied Namaste example, forced fresh |
| Ctrl K then Enter or Search with Param 2 | Query and report messages |
| Suggest resource | Draft and five English category names |
| Compare with Param 2 | Pending and verified report texts |
| Discover suppliers | Selected request and eligible centre descriptions with stocked goods |
| npm run verify:live | Fresh probe, cache reopen and four backend workflow checks on synthetic inputs |
| npm run benchmark | Fresh probe, retrieval and duplicate fixtures, category names, supplier queries and simulated centre descriptions |

The browser audit disables outbound model calls and uses isolated in-memory stores. The local planner, mapping, review gates, lab display and dictionary comparisons make no model calls. No language model, translation API, learned reranker or substitute embedding service runs in the product.

## Demo and verification

1. Use the BharatGen Cloud panel to inspect status or run the live test. `npm run verify:live` also checks the persisted vector after reopening SQLite and exercises all four scoring paths.
2. Search for a multilingual need. Open a pending report and compare originals, cosine, distance, age and category. Approve, reject or link after review.
3. Open Resource allocation to compare centres and inventory. Receive stock or review a batch before confirmation. Map links preview the network plan.
4. Run `npm run benchmark` with authorized cloud access. Reopen Evaluation lab to inspect results. `npm run benchmark:offline` regenerates the local report and marks cloud methods unevaluated. Both commands replace public/benchmark.json. Export JSON includes the competition run and the separate interactive dictionary experiment.
5. Run `npm test` for six logic checks, 35 page and width combinations and browser workflows. Screenshots go to audit/. Run `node sheet.mjs` to regenerate the desktop overview.

## Recorded evaluation

The [saved benchmark](public/benchmark.json) was generated on 16 December 2026 with Node v26.13.0. All evaluation examples and inventory records were synthetic. See [evaluation methods and limitations](EVALUATION.md) for sample sizes, timing boundaries and error analysis.

| Method | Top-1 | MRR | Duplicate precision | Recall | F1 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Keywords | 8.33% | 0.1667 | 20.00% | 11.11% | 14.29% |
| Dictionary + rules | 50.00% | 0.5000 | 75.00% | 66.67% | 70.59% |
| Param 2 | 79.17% | 0.8833 | 56.25% | 100% | 72.00% |
| Param 2 + rules | 95.83% | 0.9688 | 81.82% | 100% | 90.00% |

Hybrid retrieval ranked the target first in **23 of 24 queries**. On 16 duplicate pairs it found all nine positives and proposed two false links. A human reviewer decides whether to link reports.

Param 2 classified **18/24 resources (75%)** and ranked the target supplier first in **6/7 cases (85.71%)**. The median of 53 timed cloud calls was **1,212.19 ms**. Local planning for 10,000 reports took **14.4627 ms** at the median. No constraint violations were observed across the three replayed plans.

These figures describe a small simulation. SAHAY GRID has no verified real-world deployment. No production accuracy or response-time guarantee follows from the measurements.

## Submission

Extract `SAHAY-GRID-source.zip` into a clean folder, open a terminal there, run `npm ci` and then `npm start`. Open [the local application](http://127.0.0.1:4173) and select Evaluation lab. The recorded results need no benchmark rerun. Both benchmark commands overwrite the saved report, so use a separate copy for new experiments.

The archive includes source, dependency lockfile, public map data, tests, documentation and the saved results. It excludes environment files, databases, installed dependencies and compiled assets. To regenerate it, run `python package_submission.py`. Share the archive through the team submission process. No external submission is automated.

See [architecture and algorithms](ARCHITECTURE.md) and [data attribution](DATA.md). The loopback demo has no user authentication, road routing or dispatch integration. Use simulated data only.

