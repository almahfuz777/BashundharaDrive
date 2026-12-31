import assert from "node:assert/strict";
import fs from "node:fs";
import R from "@dimforge/rapier3d-compat";
import { Drive } from "../src/vehicle/physics.ts";
import { bounds, mx, mz, key } from "../scripts/map/download.mjs";
const map = JSON.parse(fs.readFileSync("public/map.json"));
const { spawn, blocks, roads } = map;
assert.equal(map.key, key);
assert.ok(Math.abs(map.right - map.left - (bounds[3] - bounds[1]) * mx) < 0.02);
assert.ok(Math.abs(map.bottom - map.top - (bounds[2] - bounds[0]) * mz) < 0.02);
if (map.config.name === "Bashundhara R/A") {
  for (const name of [
    "North South University",
    "Bashundhara Kings Arena",
    "Jamuna Future Park",
  ]) {
    assert.ok(
      map.places.some((place) => place.name === name),
      name,
    );
  }
  assert.ok(map.surfaces.some((a) => a.type === "water"));
  for (const {
    p: [x, z],
  } of map.places)
    assert.ok(
      x >= map.left && x <= map.right && z >= map.top && z <= map.bottom,
    );
  for (const letter of "ABCDEFGHIJKLMNP")
    assert.ok(
      blocks.some((b) => b.name === "Block " + letter && b.distance < 100),
      letter,
    );
}
assert.ok(
  roads.some((r) =>
    r.points.slice(1).some(([x, z], i) => {
      const [a, b] = r.points[i];
      return (
        Math.abs(
          Math.hypot(x - a, z - b) -
            Math.hypot(x - spawn.x, z - spawn.z) -
            Math.hypot(a - spawn.x, b - spawn.z),
        ) < 0.001
      );
    }),
  ),
);
let count = 0;
for (const id of map.tiles) {
  const data = JSON.parse(
    fs.readFileSync("public/" + map.dir + "/" + id + ".json"),
  );
  for (const area of data.areas) {
    assert.ok(
      area.rings.every((r) => r.length >= 4 && r[0].join() === r.at(-1).join()),
    );
    if (area.type === "house") count++;
  }
}
await R.init();
const drive = new Drive(spawn, 10000);
const run = (frames, ...keys) => {
  for (let i = 0; i < frames; i++) drive.tick(new Set(keys));
};
run(60);
for (let i = 0; i < 4; i++) assert.ok(drive.car.wheelIsInContact(i));
run(180, "KeyW");
assert.ok(drive.speed > 10);
run(90, "Space");
assert.ok(Math.abs(drive.speed) < 1);
run(120, "KeyS");
assert.ok(drive.speed < -2);
drive.reset(spawn);
run(60);
run(110, "KeyW", "KeyA");
assert.ok(Math.abs(drive.body.angvel().y) > 0.1);
console.log(
  "Passed geometry, spawn and vehicle checks.",
  roads.length,
  "roads,",
  count,
  "buildings",
);

// Traverse only shared OSM nodes inside the playable rectangle.
if (map.config.name === "Bashundhara R/A") {
  const graph = new Map(),
    coords = new Map();
  const inside = ([x, z]) =>
    x >= map.left && x <= map.right && z >= map.top && z <= map.bottom;
  for (const { points, path, one } of roads) {
    for (let i = 0; i < points.length; i++) {
      if (!inside(points[i])) continue;
      const id = path[i];
      if (!graph.has(id)) graph.set(id, new Set());
      coords.set(id, points[i]);
      if (i && inside(points[i - 1])) {
        graph.get(path[i - 1]).add(id);
        if (!one) graph.get(id).add(path[i - 1]);
      }
    }
  }
  function nearest([x, z], ids) {
    let best = Infinity,
      node;
    for (const id of ids) {
      const [a, b] = coords.get(id),
        d = Math.hypot(a - x, b - z);
      if (d < best) {
        best = d;
        node = id;
      }
    }
    return { node, distance: best };
  }
  const start = nearest([spawn.x, spawn.z], graph.keys()).node;
  const reached = new Set([start]);
  for (const id of reached) for (const next of graph.get(id)) reached.add(next);
  for (const { name, p } of blocks) {
    let distance = Infinity;
    // A long street can pass through a block without an intersection near the label.
    for (const id of reached) {
      const [a, b] = coords.get(id);
      for (const dest of graph.get(id)) {
        const [c, d] = coords.get(dest),
          dx = c - a,
          dz = d - b;
        const t = Math.min(
          1,
          Math.max(
            0,
            ((p[0] - a) * dx + (p[1] - b) * dz) / (dx * dx + dz * dz || 1),
          ),
        );
        distance = Math.min(
          distance,
          Math.hypot(a + t * dx - p[0], b + t * dz - p[1]),
        );
      }
    }
    console.log(name, "reachable within", Math.round(distance), "m");
    assert.ok(distance < 100, name + " has no nearby connected road segment");
  }
}
