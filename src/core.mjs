export const places = {
  Howrah: [22.594, 88.315],
  Shibpur: [22.565, 88.303],
  Bally: [22.65, 88.342],
  Ballygunge: [22.53, 88.365],
  Sealdah: [22.568, 88.37],
  Tangra: [22.548, 88.391],
  DumDum: [22.628, 88.422],
  "Salt Lake": [22.591, 88.414],
  Behala: [22.5, 88.31],
  Alipore: [22.532, 88.331],
  ParkCircus: [22.542, 88.367],
  Baranagar: [22.638, 88.369],
  Tollygunge: [22.502, 88.348],
  Esplanade: [22.565, 88.352],
  Kasba: [22.519, 88.398],
  Rajpur: [22.44, 88.39],
  Burrabazar: [22.584, 88.353],
  "New Town": [22.579, 88.47],
  Beliaghata: [22.564, 88.397],
  GardenReach: [22.548, 88.275],
  LakeTown: [22.607, 88.405],
  Santragachi: [22.583, 88.282],
  Jadavpur: [22.498, 88.372],
  Kestopur: [22.601, 88.43],
};
export const label = (s) => s.replace(/([a-z])([A-Z])/g, "$1 $2");
export const goods = [
  "Drinking water",
  "Food packets",
  "Medical kits",
  "Blankets",
  "Shelter tents",
];
export const units = ["litres", "packets", "kits", "blankets", "tents"];
export const names = [
  ["water", "जल", "पानी", "জল", "পানি"],
  ["food", "meal", "ration", "भोजन", "खाना", "খাবার"],
  ["medical", "medicine", "first aid", "दवा", "चिकित्सा", "ওষুধ"],
  ["blanket", "कंबल", "কম্বল"],
  ["tent", "shelter", "आश्रय", "तंबू", "তাঁবু"],
];
const concepts = [
  ...names,
  ["school", "विद्यालय", "স্কুল"],
  ["station", "स्टेशन", "স্টেশন"],
  ["hospital", "अस्पताल", "হাসপাতাল"],
  ["child", "बच्च", "শিশু"],
  ["camp", "शिविर", "শিবির"],
  ["urgent", "तुरंत", "জরুরি"],
];
const words = (s) =>
  s
    .toLowerCase()
    .split(/[^\p{L}\p{M}\d]+/u)
    .filter(Boolean);
const vec = (s, semantic) => {
  let t = s.toLowerCase(),
    v = new Map(words(s).map((w) => [w, 1]));
  if (semantic)
    concepts.forEach((a, i) => {
      if (a.some((w) => t.includes(w))) v.set(i, 4);
    });
  return v;
};
export function score(a, b, semantic = true) {
  const x = vec(a, semantic),
    y = vec(b, semantic);
  const norm = (v) => Math.hypot(...v.values());
  return (
    [...x].reduce((s, [k, w]) => s + w * (y.get(k) || 0), 0) /
    (norm(x) * norm(y) || 1)
  );
}
export function distance(a, b) {
  const [x, y] = places[a],
    [u, v] = places[b];
  return Math.hypot((x - u) * 111, (y - v) * 102.7);
}
export function match(a, b, similarity) {
  let km = distance(a.place, b.place),
    hours = Math.abs(a.time - b.time) / 3600000,
    sim = similarity ?? score(a.text, b.text);
  return {
    km,
    hours,
    sim,
    eligible:
      ![a, b].some(
        (r) =>
          /(?:\bno (?:more |longer )?(?:need|water|food|blankets)|\bnot (?:needed|required)|already (?:delivered|fulfilled)|नहीं चाहिए|প্রয়োজন নেই)/iu.test(
            r.text,
          ) ||
          (r.qty > 0 && r.sent >= r.qty),
      ) &&
      a.disaster === b.disaster &&
      km <= 5 &&
      hours <= 24 &&
      a.item === b.item &&
      sim >= 0.45,
  };
}
export function candidates(r, all, scores) {
  return all
    .filter((x) => x.status === "Verified" && x.id !== r.id)
    .filter((x) => !scores || Number.isFinite(scores[x.id]))
    .map((x) => ({ x, ...match(r, x, scores?.[x.id]) }))
    .sort((a, b) => b.eligible - a.eligible || b.sim - a.sim || a.km - b.km);
}
export function sharedConcepts(a, b) {
  const first = vec(a, true),
    second = vec(b, true);
  return concepts
    .filter((_, i) => first.has(i) && second.has(i))
    .map((words) => words[0]);
}
// Each proposed transfer consumes its own share of a working copy of stock.
export function plan({ reports, centres }) {
  const priority = { Critical: 0, High: 1, Normal: 2 };
  const stock = centres.map((s) => ({ ...s, stock: [...s.stock] }));
  const requests = reports
    .filter((r) => r.status === "Verified" && r.qty > r.sent)
    .sort(
      (a, b) =>
        priority[a.priority] - priority[b.priority] ||
        a.time - b.time ||
        a.id - b.id,
    );
  const transfers = [];
  for (const request of requests) {
    const r = { ...request };
    for (const s of stock
      .slice()
      .sort(
        (a, b) => distance(r.place, a.place) - distance(r.place, b.place),
      )) {
      const proposal = offer(r, s);
      if (proposal.reason !== "Eligible") continue;
      s.stock[r.item] -= proposal.qty;
      r.sent += proposal.qty;
      transfers.push({
        id: r.id,
        item: r.item,
        priority: r.priority,
        from: s.place,
        to: r.place,
        ...proposal,
        remaining: r.qty - r.sent,
      });
      if (r.sent === r.qty) break;
    }
  }
  return transfers;
}
export function offer(r, s) {
  const km = distance(r.place, s.place),
    stock = s.stock[r.item],
    qty = Math.min(stock, r.qty - r.sent);
  return {
    km,
    stock,
    qty,
    reason:
      km > 15
        ? "Outside 15 km radius"
        : !stock
          ? "Out of stock"
          : !qty
            ? "Already covered"
            : "Eligible",
  };
}
export const cases = [
  ["পানি দরকার স্কুলে", "Water for school"],
  ["शिविर में भोजन", "Food at camp"],
  ["হাসপাতালে ওষুধ", "Medical kits at hospital"],
  ["स्टेशन पर कंबल", "Blankets at station"],
  ["শিশুদের তাঁবু", "Shelter for children"],
  ["drinking water", "Water for school"],
  ["food packets", "Food at camp"],
  ["urgent medicine", "Medical kits at hospital"],
  ["winter blankets", "Blankets at station"],
  ["tent for child", "Shelter for children"],
  ["পানীয় প্রয়োজন", "Water for school"],
  ["रजाई चाहिए", "Blankets at station"],
  ["शाळेत पिण्याचे पाणी हवे", "Water for school", "Marathi"],
  ["छावणीत जेवणाची गरज आहे", "Food at camp", "Marathi"],
  ["स्थानकावर चादरी हव्या आहेत", "Blankets at station", "Marathi"],
  ["பள்ளிக்கு குடிநீர் தேவை", "Water for school", "Tamil"],
  ["முகாமில் உணவு வேண்டும்", "Food at camp", "Tamil"],
  ["மருத்துவமனைக்கு மருந்து தேவை", "Medical kits at hospital", "Tamil"],
  ["పాఠశాలకు తాగునీరు కావాలి", "Water for school", "Telugu"],
  ["స్టేషన్ వద్ద దుప్పట్లు కావాలి", "Blankets at station", "Telugu"],
  ["పిల్లలకు గుడారాలు కావాలి", "Shelter for children", "Telugu"],
  ["camp mein khana chahiye", "Food at camp", "Hinglish"],
  ["hospital ke liye dawai bhejo", "Medical kits at hospital", "Hinglish"],
  ["bachchon ko rehne ki jagah chahiye", "Shelter for children", "Hinglish"],
];
export const languageOf = (q) =>
  /[\u0980-\u09ff]/.test(q)
    ? "Bengali"
    : /[\u0900-\u097f]/.test(q)
      ? "Hindi"
      : "English";
export function evaluate(semantic) {
  const docs = [...new Set(cases.map((x) => x[1]))];
  return cases.map(([q, target, language = languageOf(q)]) => {
    let list = docs
      .map((d) => [d, score(q, d, semantic)])
      .filter((x) => x[1] > 0)
      .sort((a, b) => b[1] - a[1]);
    return {
      q,
      language,
      target,
      top: list[0]?.[0] || "No match",
      rank: list.findIndex((x) => x[0] === target) + 1,
    };
  });
}
