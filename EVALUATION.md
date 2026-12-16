# SAHAY GRID evaluation

The [recorded JSON](public/benchmark.json) contains the per-example ranks, labels, duplicate scores and timings. The run started on 16 December 2026 at 16:42:20 UTC under Node v26.13.0. The benchmark used a live BharatGen Param 2 Embedding service with **synthetic inputs**. The response validator recorded 2,048 dimensions. No operational outcomes or production deployments were evaluated.

## Retrieval

The 24 hand-written queries comprise five English, four Bengali and three each in Hindi, Marathi, Tamil, Telugu and Hinglish. The candidate pool has five eligible English targets and three distractors. Each query has one labelled target and originates in Howrah. The dictionary and hybrid methods exclude records over 15 km away, older than 24 hours or without stock. These rules remove the three distractors. Unconstrained methods rank all eight candidates. Only positive cosine scores participate. Ties retain document order.

| Method | Correct first | Top-1 | MRR | Median local ranking (ms) | p95 (ms) |
| --- | ---: | ---: | ---: | ---: | ---: |
| Word cosine | 2/24 | 8.33% | 0.1667 | 0.0143 | 0.0256 |
| Dictionary + rules | 12/24 | 50% | 0.5000 | 0.0191 | 0.0248 |
| Param 2 | 19/24 | 79.17% | 0.8833 | 2.0959 | 2.8138 |
| Param 2 + rules | 23/24 | 95.83% | 0.9688 | 1.6602 | 1.8876 |

Top-1 is the fraction of targets ranked first. Mean reciprocal rank averages one divided by the target rank, counting misses as zero. The hybrid system ranked the target fourth for “रजाई चाहिए”, a request for bedding. It returned water first. This single error explains the gap from perfect retrieval. The hybrid comparison measures the benefit of filtering in this particular candidate pool. It cannot isolate an improvement in the underlying embedding model.

The lab's separate dictionary exercise uses only five targets. Its interactive scores should be compared within that exercise.

## Duplicate detection

The 16 hand-labelled pairs include nine duplicates and seven distinct requests. Word and Param 2 cosine methods apply a fixed 0.45 cutoff. The two constrained methods also require matching resource categories, separation of at most 5 km and a time gap of at most 24 hours. The lab slider runs a separate dictionary experiment. The saved benchmark always uses 0.45.

| Method | True links | False links | Missed links | Precision | Recall | F1 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Keywords | 1 | 4 | 8 | 20% | 11.11% | 14.29% |
| Dictionary + rules | 6 | 2 | 3 | 75% | 66.67% | 70.59% |
| Param 2 | 9 | 7 | 0 | 56.25% | 100% | 72% |
| Param 2 + rules | 9 | 2 | 0 | 81.82% | 100% | 90% |

Precision measures the fraction of proposed links that were correct. Recall measures the fraction of labelled duplicates found. F1 is their harmonic mean. At this cutoff the unconstrained model linked every pair. Rules eliminated five false links, leaving two. Operators must still check the original reports. Cosine scores are uncalibrated.

## Resources and suppliers

| Task | Top-1 | Accuracy | Median (ms) | p95 (ms) |
| --- | ---: | ---: | ---: | ---: |
| Resource classification | 18/24 | 75% | 4 | 5 |
| Supplier discovery | 6/7 | 85.71% | 1,037 | 6,899 |

Classification ranks five English resource names against the same 24 queries used in retrieval. Supplier discovery uses seven separate multilingual requests for water and a second item. Of six simulated centres, one lacks water and one lies beyond the 15 km limit. The test checks that the returned candidate set equals the four eligible centres. The target stocks both items. A single supplier ranking error changes the score by about 14 percentage points. This measures ranking only. It does not establish delivery feasibility.

## Timing and allocation constraints

The client measured **53 cloud calls**, including a fresh connectivity probe. Median elapsed time was **1,212.19 ms**, with a **1,837.44 ms p95**. This covers the HTTP request through response parsing and vector validation. Cache hits do not enter this distribution. The local retrieval table summarizes the median of ten ranking runs for each query, with vectors already available. Resource workflow times include cache reads and any necessary cloud requests. In particular, classification reused query embeddings. These measurements describe different stages and cannot be added to predict a typical operator wait.

| Synthetic reports | Transfers | Median planning (ms) | p95 (ms) | Violations |
| ---: | ---: | ---: | ---: | ---: |
| 100 | 105 | 0.3854 | 0.9540 | 0 |
| 1,000 | 815 | 1.6286 | 2.4283 | 0 |
| 10,000 | 7,936 | 14.4627 | 18.7607 | 0 |

Each size uses six centres and ten local runs. The final deterministic plan per size was replayed against working stock and demand. Across 8,856 transfers the checks found no violations of verified status, requested item, positive integer quantities, available stock, remaining demand or 15 km distance. Timings exclude disk, UI, model calls and concurrent users. The planner uses approximate straight-line distance and a greedy priority order. The replay does not demonstrate optimal allocation.

## Scope and reproduction

These small developer-authored fixtures lack independent annotation and field validation. The language samples are too small to support language-level performance claims. Timings depend on hardware, network conditions and cache state. The results do not establish reliability in emergencies.

For a fresh run, use a separate project copy, install dependencies and configure an authorized local credential as described in the [README](README.md). Run `npm run verify:live` and then `npm run benchmark`. Both live access and a working deployment are required for fresh Param 2 scores. Preserve the submitted JSON before running any benchmark command.
