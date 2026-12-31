import { landmarks } from "./landmarks.mjs";
import fs from "node:fs";
import clip from "polygon-clipping";
import {
  download,
  downloadPlaces,
  config,
  bounds,
  key,
  refresh,
  lat,
  lon,
  mx,
  mz,
} from "./download.mjs";
const project = (p) => [
  Math.round((p.lon - lon) * mx * 100) / 100,
  Math.round((lat - p.lat) * mz * 100) / 100,
];
const manifest = "public/map.json";
async function publish(map) {
  map.places = landmarks(await downloadPlaces(), project, map);
  // Keep only water and park outlines in the overview. Buildings stay in streamed tiles.
  map.surfaces = map.tiles.flatMap((id) =>
    JSON.parse(fs.readFileSync("public/" + map.dir + "/" + id + ".json"))
      .areas.filter((a) => a.type !== "house")
      .map(({ type, rings }) => ({ type, rings })),
  );
  fs.writeFileSync(manifest + ".tmp", JSON.stringify(map));
  fs.renameSync(manifest + ".tmp", manifest);
}
const old = fs.existsSync(manifest) && JSON.parse(fs.readFileSync(manifest));
if (
  !refresh &&
  old.routing &&
  JSON.stringify(old.config.spawnNear) === JSON.stringify(config.spawnNear) &&
  old.key === key &&
  old.tiles.every((t) => fs.existsSync("public/" + old.dir + "/" + t + ".json"))
) {
  if (!old.places || !old.surfaces) await publish(old);
  process.exit();
}
const elements = await download();
const [s, w, n, e] = bounds;
const [left, top] = project({ lat: n, lon: w }),
  [right, bottom] = project({ lat: s, lon: e });
const roads = [],
  blocks = [],
  tiles = {},
  buildings = [],
  parents = new Map(),
  degree = new Map();
const size = 200;
function tile([x, z]) {
  const id = Math.floor(x / size) + "_" + Math.floor(z / size);
  return (tiles[id] ??= { areas: [], trees: [] });
}
// Join roads by shared OSM nodes so grade-separated crossings stay disconnected.
function root(id) {
  if (!parents.has(id)) parents.set(id, id);
  while (id !== parents.get(id)) {
    parents.set(id, parents.get(parents.get(id)));
    id = parents.get(id);
  }
  return id;
}
const widths = {
  motorway: 12,
  trunk: 11,
  primary: 10,
  secondary: 9,
  tertiary: 8,
  residential: 6,
  unclassified: 6,
  living_street: 5,
  service: 4,
};
const members = new Set();
function rings(parts) {
  const result = [];
  while (parts.length) {
    const ring = parts.pop();
    while (ring[0].join() != ring.at(-1).join()) {
      const last = ring.at(-1).join();
      const idx = parts.findIndex(
        (p) => p[0].join() == last || p.at(-1).join() == last,
      );
      if (idx < 0) break;
      const next = parts.splice(idx, 1)[0];
      if (next[0].join() != last) next.reverse();
      ring.push(...next.slice(1));
    }
    if (ring.length >= 4 && ring[0].join() == ring.at(-1).join())
      result.push(ring);
  }
  return result;
}
for (const el of elements.sort(
  (a, b) => Number(b.type === "relation") - Number(a.type === "relation"),
)) {
  const t = el.tags || {},
    name = t["name:en"] || t.name || "";
  if (el.type === "node") {
    const p = project(el);
    if (t.natural === "tree") tile(p).trees.push(p);
    if (/^Block [A-Z]$/.test(name)) blocks.push({ name, p });
    continue;
  }
  const kind = t.highway?.replace("_link", "");
  if (
    widths[kind] &&
    el.geometry &&
    t.area !== "yes" &&
    !["no", "private"].includes(t.motor_vehicle || t.vehicle || t.access)
  ) {
    const width = Math.min(
      22,
      Math.max(
        3,
        parseFloat(t.width) || parseInt(t.lanes) * 3.2 || widths[kind],
      ),
    );
    const points = el.geometry.map(project);
    const ids = el.nodes;
    if (t.oneway === "-1") {
      points.reverse();
      ids.reverse();
    }
    for (const id of ids) {
      parents.set(root(id), root(ids[0]));
      degree.set(id, (degree.get(id) || 0) + 1);
    }
    roads.push({
      name,
      points,
      width,
      ids,
      side:
        !["no", "none"].includes(t.sidewalk) && (width >= 6 || !!t.sidewalk),
      one: ["yes", "1", "-1"].includes(t.oneway),
      bridge: !!(t.bridge || t.tunnel),
    });
    continue;
  }
  if (el.type === "way" && members.has(el.id)) continue;
  const type =
    t.building && t.building !== "no"
      ? "house"
      : t.natural === "water" || ["reservoir", "basin"].includes(t.landuse)
        ? "water"
        : ["grass", "forest", "meadow", "recreation_ground"].includes(
              t.landuse,
            ) ||
            ["wood", "grassland"].includes(t.natural) ||
            ["park", "garden", "pitch"].includes(t.leisure)
          ? "green"
          : null;
  if (!type) continue;
  let polys = [];
  if (el.members) {
    const parts = el.members.filter((m) => m.geometry);
    const get = (inner) =>
      rings(
        parts
          .filter((m) => (m.role === "inner") === inner)
          .map((m) => m.geometry.map(project)),
      ).map((r) => [r]);
    const out = get(false),
      holes = get(true);
    polys = holes.length ? clip.difference(out, ...holes) : out;
    if (polys.length) for (const m of parts) members.add(m.ref);
  } else if (el.geometry)
    polys = rings([el.geometry.map(project)]).map((r) => [r]);
  for (const rings of polys) {
    const height = Math.min(
      240,
      Math.max(
        2,
        parseFloat(t.height) * (t.height?.includes("ft") ? 0.3048 : 1) ||
          parseFloat(t["building:levels"]) * 3.2 ||
          (["shed", "garage", "roof"].includes(t.building)
            ? 3
            : ["commercial", "apartments", "office"].includes(t.building)
              ? 18 + (el.id % 7) * 3
              : 6 + (el.id % 5) * 3),
      ),
    );
    const area = { rings, type, height, seed: el.id };
    tile(rings[0][0]).areas.push(area);
    if (type === "house") buildings.push(area);
  }
}
const counts = new Map();
for (const road of roads) {
  const id = root(road.ids[0]);
  counts.set(id, (counts.get(id) || 0) + road.ids.length);
}
const main = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
const [targetX, targetZ] = config.spawnNear
  ? project({ lat: config.spawnNear[0], lon: config.spawnNear[1] })
  : [0, 0];
const candidates = [];
const nodeIndex = new Map();
let connected = 0;
for (const road of roads) {
  const { ids, points, width, bridge } = road;
  road.junctions = ids
    .map((id, i) => (degree.get(id) > 1 ? i : -1))
    .filter((i) => i >= 0);
  road.path = ids.map((id) => {
    if (!nodeIndex.has(id)) nodeIndex.set(id, nodeIndex.size);
    return nodeIndex.get(id);
  });
  delete road.ids;
  if (root(ids[0]) !== main) continue;
  connected++;
  for (let i = 1; i < points.length; i++) {
    const [a, b] = points[i - 1],
      [c, d] = points[i],
      len = Math.hypot(c - a, d - b);
    if (!len) continue;
    for (const block of blocks) {
      const [u, v] = block.p,
        f = Math.max(
          0,
          Math.min(1, ((u - a) * (c - a) + (v - b) * (d - b)) / len ** 2),
        );
      block.distance = Math.min(
        block.distance ?? Infinity,
        Math.round(Math.hypot(u - a - f * (c - a), v - b - f * (d - b))),
      );
    }
    if (len < 19 || width < 5 || bridge) continue;
    const x = a + (c - a) * 0.32,
      z = b + (d - b) * 0.32;
    if (
      x < left + 10 ||
      x > right - 10 ||
      z < top + 10 ||
      z > bottom - 10 ||
      (config.radius && Math.hypot(x, z) > config.radius - 5)
    )
      continue;
    candidates.push({
      x,
      z,
      yaw: Math.atan2(a - c, b - d),
      name: road.name,
      score: config.spawnNear
        ? Math.hypot(x - targetX, z - targetZ)
        : Math.hypot(x, z) - Math.min(width, 10) * 45 - (road.name ? 80 : 0),
    });
  }
}
// Check the rotated chassis and the first ten meters of travel for walls.
const spawn = candidates
  .sort((a, b) => a.score - b.score)
  .find(({ x, z, yaw }) => {
    const pt = (u, v) => [
      x + u * Math.cos(yaw) - v * Math.sin(yaw),
      z - u * Math.sin(yaw) - v * Math.cos(yaw),
    ];
    const box = [
      [pt(-1.3, -3), pt(1.3, -3), pt(1.3, 10), pt(-1.3, 10), pt(-1.3, -3)],
    ];
    return !buildings.some((a) => clip.intersection(box, a.rings).length);
  });
if (!spawn)
  throw Error("No clear spawn on connected roads. Check location and radius.");
const extents = {};
for (const [id, t] of Object.entries(tiles)) {
  const pts = t.areas.flatMap((area) => area.rings.flat()).concat(t.trees);
  const xs = pts.map((p) => p[0]),
    zs = pts.map((p) => p[1]);
  extents[id] = [
    Math.min(...xs),
    Math.min(...zs),
    Math.max(...xs),
    Math.max(...zs),
  ];
}
const dir = "maps/" + key + "-" + Date.now();
fs.mkdirSync("public/" + dir, { recursive: true });
for (const [id, t] of Object.entries(tiles))
  fs.writeFileSync("public/" + dir + "/" + id + ".json", JSON.stringify(t));
const map = {
  key,
  routing: 1,
  extents,
  dir,
  size,
  tiles: Object.keys(tiles),
  roads,
  blocks,
  spawn,
  left,
  right,
  top,
  bottom,
  config,
};
await publish(map);
console.log({
  spawn,
  blocks,
  connected,
  roads: roads.length,
  buildings: buildings.length,
  tiles: map.tiles.length,
});
