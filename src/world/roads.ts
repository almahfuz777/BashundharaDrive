import { layer, flatSurface } from "../rendering/layers";
import * as T from "three";
import type { City, Point, Road } from "./types";
export function streets(city: City) {
  const cells = new Map<string, Road[]>(),
    group = new T.Group();
  for (const road of city.roads) {
    const [x, z] = road.points[0],
      key = Math.floor(x / 320) + "_" + Math.floor(z / 320);
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key)!.push(road);
  }
  const material = new T.MeshLambertMaterial({
    vertexColors: true,
    ...flatSurface,
  });
  for (const roads of cells.values()) group.add(...batch(roads, material));
  return group;
}
function batch(roads: Road[], material: T.Material) {
  const batches = [layer.sidewalk, layer.road, layer.marking].map((order) => ({
    order,
    pos: [] as number[],
    colors: [] as number[],
  }));
  const asphalt = new T.Color("#424954"),
    walk = new T.Color("#c6bbaa"),
    white = new T.Color("#f9f2d8"),
    yellow = new T.Color("#edbf66");
  function tri(y: number, c: T.Color, a: Point, b: Point, d: Point) {
    const { pos, colors } = batches[c === walk ? 0 : c === asphalt ? 1 : 2];
    for (const [x, z] of [a, b, d]) {
      pos.push(x, y, z);
      colors.push(c.r, c.g, c.b);
    }
  }
  for (const { points, width, side, one, junctions } of roads) {
    const half = width / 2;
    for (const [y, c, r] of [
      [0.028, walk, half + 1.45],
      [0.045, asphalt, half],
    ] as const) {
      if (c === walk && !side) continue;
      points.forEach(([x, z], i) => {
        const circle = (a: number): Point => [
          x + Math.cos(a) * r,
          z + Math.sin(a) * r,
        ];
        for (let k = 0; k < 12; k++)
          tri(
            y,
            c,
            [x, z],
            circle(((k + 1) * Math.PI) / 6),
            circle((k * Math.PI) / 6),
          );
        if (!i) return;
        const [u, v] = points[i - 1],
          len = Math.hypot(x - u, z - v);
        if (len < 0.01) return;
        const dx = (x - u) / len,
          dz = (z - v) / len;
        const at = (d: number, l: number): Point => [
          u + dx * d - dz * l,
          v + dz * d + dx * l,
        ];
        function strip(
          h: number,
          color: T.Color,
          from: number,
          to: number,
          l: number,
          b: number,
        ) {
          tri(h, color, at(from, l), at(from, b), at(to, b));
          tri(h, color, at(from, l), at(to, b), at(to, l));
        }
        strip(y, c, 0, len, -r, r);
        if (c !== asphalt || width < 5.5) return;
        const start = junctions.includes(i - 1) ? 4 : 0,
          end = len - (junctions.includes(i) ? 4 : 0);
        if (end <= start) return;
        for (const l of [-r + 0.23, r - 0.23])
          strip(0.058, white, start, end, l - 0.045, l + 0.045);
        for (let d = start + 1; d < end; d += 7)
          strip(
            0.06,
            one ? white : yellow,
            d,
            Math.min(end, d + 3),
            -0.065,
            0.065,
          );
      });
    }
  }
  return batches
    .filter((b) => b.pos.length)
    .map(({ order, pos, colors }) => {
      const geo = new T.BufferGeometry();
      geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
      geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
      const normals = new Float32Array(pos.length);
      for (let i = 1; i < pos.length; i += 3) normals[i] = 1;
      geo.setAttribute("normal", new T.BufferAttribute(normals, 3));
      const mesh = new T.Mesh(geo, material);
      mesh.receiveShadow = true;
      mesh.renderOrder = order;
      return mesh;
    });
}
