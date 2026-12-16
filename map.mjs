import { VectorTile } from "@mapbox/vector-tile";
import { PbfReader } from "pbf";
import fs from "node:fs";
fs.mkdirSync("public", { recursive: true });
for (const file of fs.readdirSync("tiles")) {
  const layers = new VectorTile(
    new PbfReader(new Uint8Array(fs.readFileSync("tiles/" + file))),
  ).layers;
  let svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4096 4096" width="1024" height="1024"><rect width="4096" height="4096" fill="#f3f3ef"/>';
  for (const k of [
    "landuse",
    "landcover",
    "park",
    "waterway",
    "water",
    "transportation",
    "roads",
  ]) {
    const layer = layers[k === "roads" ? "transportation" : k];
    for (let i = 0; i < layer?.length; i++) {
      let f = layer.feature(i),
        c = f.properties.class;
      let path = f
        .loadGeometry()
        .map((line) => "M" + line.map((p) => p.x + "," + p.y).join(" "))
        .join("");
      let river = k === "waterway",
        road = k === "transportation" || k === "roads",
        major = ["motorway", "trunk", "primary"].includes(c);
      if (road && ["rail", "transit"].includes(c)) continue;
      let fill =
        river || road
          ? "none"
          : k === "water"
            ? "#a7d5ef"
            : k === "landuse" && !["grass", "park", "cemetery"].includes(c)
              ? "#e7e9e7"
              : "#cee6cd";
      let stroke = river
        ? "#a7d5ef"
        : k === "transportation"
          ? "#d6d9d6"
          : major
            ? "#fff2cd"
            : "white";
      svg +=
        '<path fill="' +
        fill +
        '" fill-rule="evenodd" stroke="' +
        stroke +
        '" stroke-width="' +
        (river
          ? 8
          : road
            ? (major ? 22 : 12) + (k === "transportation" ? 5 : 0)
            : 0) +
        '" d="' +
        path +
        '"/>';
    }
  }
  fs.writeFileSync("public/" + file.replace("pbf", "svg"), svg + "</svg>");
}
