import { engine, cosine } from "./embeddings.mjs";
import { cases, goods, score, distance } from "./core.mjs";
import { readFileSync, writeFileSync } from "node:fs";
const held = [
  ["Gujarati", "શાળામાં પીવાનું પાણી જોઈએ", 0],
  ["Gujarati", "કેમ્પમાં ભોજન જોઈએ", 1],
  ["Kannada", "ಶಾಲೆಗೆ ಕುಡಿಯುವ ನೀರು ಬೇಕು", 0],
  ["Kannada", "ನಿಲ್ದಾಣದಲ್ಲಿ ಕಂಬಳಿಗಳು ಬೇಕು", 3],
  ["Malayalam", "ആശുപത്രിയിൽ മരുന്ന് വേണം", 2],
  ["Malayalam", "കുട്ടികൾക്ക് കൂടാരങ്ങൾ വേണം", 4],
  ["Punjabi", "ਸਕੂਲ ਵਿੱਚ ਪੀਣ ਵਾਲਾ ਪਾਣੀ ਚਾਹੀਦਾ ਹੈ", 0],
  ["Punjabi", "ਕੈਂਪ ਵਿੱਚ ਖਾਣਾ ਚਾਹੀਦਾ ਹੈ", 1],
  ["Hindi", "बच्चों के लिए तंबू चाहिए", 4],
  ["Bengali", "স্টেশনে কম্বল চাই", 3],
];
const docs = JSON.parse(readFileSync("evaluation/benchmark.json")).documents;
const query = "शिविर में भोजन",
  target = "Food at camp";
const centres = [
  "Shibpur relief centre supplies Drinking water, Food packets",
  "Sealdah relief centre supplies Food packets",
];
const m = engine();
try {
  const vectors = new Map();
  for (const t of new Set([
    ...held.map((x) => x[1]),
    ...cases.map((x) => x[0]),
    ...docs.map((x) => x.text),
    ...goods,
    ...centres,
  ]))
    vectors.set(t, await m.embed(t));
  const cos = (a, b) => cosine(vectors.get(a), vectors.get(b));
  const rows = held.map(([language, text, index]) => {
    const scores = docs.map((d) => cos(text, d.text));
    const first = (fn, hybrid = false) =>
      docs
        .map((d, i) => ({ i, v: fn(d.text, i) }))
        .filter(
          ({ i, v }) =>
            v > 0 &&
            (!hybrid ||
              (docs[i].stock > 0 &&
                docs[i].hours <= 24 &&
                distance("Howrah", docs[i].place) <= 15)),
        )
        .sort((a, b) => b.v - a.v)[0]?.i ?? -1;
    return {
      language,
      text,
      index,
      scores,
      keyword: first((t) => score(text, t, false)),
      dictionary: first((t) => score(text, t)),
      param2: first((t, i) => scores[i]),
      hybrid: first((t, i) => scores[i], true),
    };
  });
  const demo = [query, target].flatMap((a) =>
    [query, target, ...goods, ...centres].map((b) => [a, b, cos(a, b)]),
  );
  const report = {
    generated: new Date(),
    documents: docs.map((d) => d.text),
    rows,
    demo,
    dimension: vectors.get(query).length,
  };
  writeFileSync("evaluation/extension.json", JSON.stringify(report, null, 2));
  console.log(
    Object.fromEntries(
      ["keyword", "dictionary", "param2", "hybrid"].map((k) => [
        k,
        rows.filter((r) => r[k] === r.index).length,
      ]),
    ),
    demo.slice(0, 2),
  );
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
} finally {
  m.close();
}
