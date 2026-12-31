import fs from "node:fs";
import { createHash } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
export const config = JSON.parse(fs.readFileSync("location.json"));
export const [lat, lon] = config.center;
export const mx = 111320 * Math.cos((lat * Math.PI) / 180),
  mz = 110760;
const r = config.radius;
export const bounds = r
  ? [lat - r / mz, lon - r / mx, lat + r / mz, lon + r / mx]
  : config.bounds;
if (
  ![lat, lon, ...bounds].every(Number.isFinite) ||
  Math.abs(lat) >= 90 ||
  Math.abs(lon) > 180 ||
  bounds.length !== 4 ||
  bounds[0] >= bounds[2] ||
  bounds[1] >= bounds[3] ||
  (r !== undefined && !(r > 0))
)
  throw Error("Check center, radius or bounds in location.json");
const { spawnNear, ...coverage } = config;
export const key = createHash("sha256")
  .update(JSON.stringify([coverage, 3]))
  .digest("hex")
  .slice(0, 12);
export const refresh = process.argv.includes("--refresh");
export async function download() {
  const all = new Map(),
    [s, w, n, e] = bounds;
  const dir = ".cache/" + key;
  fs.mkdirSync(dir, { recursive: true });
  const cols = Math.ceil(((e - w) * mx) / 2100),
    rows = Math.ceil(((n - s) * mz) / 1800);
  for (let i = 0; i < cols; i++)
    for (let j = 0; j < rows; j++) {
      const box = [
        s + (j * (n - s)) / rows - 0.0006,
        w + (i * (e - w)) / cols - 0.0006,
        s + ((j + 1) * (n - s)) / rows + 0.0006,
        w + ((i + 1) * (e - w)) / cols + 0.0006,
      ].join(",");
      const file = dir + "/" + i + "-" + j + ".json";
      if (refresh || !fs.existsSync(file)) {
        const filters = [
          "way[highway]",
          "way[building]",
          "way[natural]",
          "way[landuse]",
          "way[leisure]",
          "node[natural=tree]",
          "node[place]",
          'rel[type=multipolygon][~"^(building|natural|landuse|leisure)$"~"."]',
        ];
        const q =
          "[out:json][timeout:100];(" +
          filters.map((filter) => filter + "(" + box + ");").join("") +
          ");out geom;";
        await fetchQuery(q, file);
      }
      for (const item of JSON.parse(fs.readFileSync(file)).elements)
        all.set(item.type + item.id, item);
    }
  return [...all.values()];
}
if (import.meta.main) console.log((await download()).length, "features");

async function fetchQuery(q, file, allowEmpty = false) {
  for (let k = 0; k < 4; k++)
    try {
      console.log("Fetching", file);
      const host = [
        "maps.mail.ru/osm/tools/overpass",
        "overpass-api.de",
        "overpass.private.coffee",
        "maps.mail.ru/osm/tools/overpass",
      ][k];
      const res = await fetch(
        "https://" + host + "/api/interpreter?data=" + encodeURIComponent(q),
        { signal: AbortSignal.timeout(115000) },
      );
      if (!res.ok) throw Error(String(res.status));
      const data = await res.json();
      if (
        data.remark ||
        !Array.isArray(data.elements) ||
        (!allowEmpty && !data.elements.length)
      )
        throw Error(data.remark || "Empty response");
      fs.writeFileSync(file + ".tmp", JSON.stringify(data));
      fs.renameSync(file + ".tmp", file);
      break;
    } catch (err) {
      console.warn(err.message);
      if (k === 3) throw Error("Map fetch failed. Retry npm run map.");
      await delay(1500 * 2 ** k);
    }
}

// Institutions often have a separate campus or entrance node outside the building layer.
export async function downloadPlaces() {
  const dir = ".cache/" + key;
  fs.mkdirSync(dir, { recursive: true });
  const file = dir + "/places.json";
  if (refresh || !fs.existsSync(file)) {
    const q =
      '[out:json][timeout:90];nwr[~"^name(:en|:bn)?$"~"."][~"^(amenity|healthcare|tourism|leisure|shop|office|building|public_transport|railway|historic|sport|natural|landuse)$"~"."](' +
      bounds.join(",") +
      ");out center;";
    await fetchQuery(q, file, true);
  }
  return JSON.parse(fs.readFileSync(file)).elements;
}
