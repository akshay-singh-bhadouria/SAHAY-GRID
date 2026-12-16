# Data and attribution

## Public geographic data

The operational map renders 20 local zoom-11 vector tiles from [OpenFreeMap](https://openfreemap.org/) planet snapshot 20261214_190122_pt. The source tile range covers x 1524–1528 and y 890–893 around Kolkata. [OpenMapTiles](https://openmaptiles.org/) provides the schema. Geographic data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The source subset is in tiles/ and remains subject to its original licence. Run node map.mjs to reproduce the derived SVG backgrounds in public/. The application displays map attribution. Roads, water, land use and parks provide context only.

## Synthetic operational data

The original simulation in server.mjs seeds 36 reports, six centres and a history of decisions with timestamps relative to first launch. Locations in core.mjs are approximate neighbourhood coordinates. No report, stock count, supplier commitment or demand estimate represents an actual disaster. Geographic coordinates and distances require field verification.

## Evaluation data

The 24 hand-authored retrieval queries in core.mjs cover English, Hindi, Bengali, Marathi, Tamil, Telugu and Hinglish. The five target messages cover water, food, medical kits, blankets and shelter. benchmark.mjs adds three ineligible distractors. evaluation.mjs defines 16 hand-labelled duplicate pairs, including out-of-range, late and mismatched-resource cases. These are small illustrative developer fixtures, with no independent annotation or held-out population. They cannot establish operational accuracy. Resource classification reuses the 24 retrieval queries. The seven additional supplier queries in benchmark.mjs each ask for water plus a second item. See [evaluation methods](EVALUATION.md) for the eligible supplier pool and scoring. The allocation stress test generates deterministic records without using the operational database.

Fontsource distributes Inter and Noto Sans variants locally. The package lock records exact dependencies. Third-party map data, fonts and libraries retain their own licences.

