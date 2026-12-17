import { match } from "./core.mjs";

// Synthetic labelled pairs. Each pair starts in Howrah at hour zero.
const pairs = [
  ["Water for the school", "স্কুলে জল চাই", 0, 0, "Howrah", 2, true],
  ["Food at camp", "शिविर में भोजन", 1, 1, "Howrah", 3, true],
  ["Blankets at station", "स्टेशन पर कंबल", 3, 3, "Howrah", 4, true],
  ["First aid at camp", "শিবিরে ওষুধ", 2, 2, "Howrah", 1, true],
  ["Shelter for children", "শিশুদের থাকার জায়গা চাই", 4, 4, "Howrah", 2, true],
  ["Drinking water", "water", 0, 0, "Howrah", 24, true],
  ["Water for school", "Water for school", 0, 0, "Rajpur", 1, false],
  ["Food at camp", "Food at camp", 1, 1, "Howrah", 25, false],
  ["Urgent aid at school", "Urgent aid at school", 1, 2, "Howrah", 1, false],
  ["Blankets for school", "Blankets at station", 3, 3, "Howrah", 2, false],
  ["Water at north camp", "Water at south camp", 0, 0, "Howrah", 1, false],
  ["Tents at station", "স্টেশনে তাঁবু", 4, 4, "Behala", 40, false],
  ["Water at school", "शाळेत पिण्याचे पाणी हवे", 0, 0, "Howrah", 6, true],
  ["Food at camp", "முகாமில் உணவு வேண்டும்", 1, 1, "Howrah", 1, true],
  ["Blankets at station", "స్టేషన్ వద్ద దుప్పట్లు కావాలి", 3, 3, "Howrah", 6, true],
  ["Food at camp", "camp mein khana chahiye", 1, 1, "Rajpur", 1, false],
];
export function evaluateMatches(threshold = 0.45) {
  const examples = pairs.map(([a, b, item, other, place, hours, expected]) => {
    const { sim, km } = match(
      { text: a, item, place: "Howrah", time: 0 },
      { text: b, item: other, place, time: hours * 3600000 },
    );
    const predicted =
      item === other && km <= 5 && hours <= 24 && sim >= threshold;
    return { a, b, item, other, place, hours, km, sim, expected, predicted };
  });
  const tp = examples.filter((x) => x.expected && x.predicted).length;
  const fp = examples.filter((x) => !x.expected && x.predicted).length;
  const fn = examples.filter((x) => x.expected && !x.predicted).length;
  return {
    threshold,
    examples,
    tp,
    fp,
    fn,
    precision: tp + fp ? tp / (tp + fp) : null,
    recall: tp + fn ? tp / (tp + fn) : null,
  };
}
