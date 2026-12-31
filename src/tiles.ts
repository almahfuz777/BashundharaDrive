import * as T from "three";
import R from "@dimforge/rapier3d-compat";
import earcut from "earcut";
import type { Tile, City, Point } from "./types";
const palette = [
  "#f5deb9",
  "#e8aca0",
  "#e9e0cd",
  "#c5d7d6",
  "#f6d197",
  "#d7b5a2",
  "#b1cac1",
].map((c) => new T.Color(c));
function facade() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const g = canvas.getContext("2d")!;
  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, 128, 128);
  g.fillStyle = "#cdcaca";
  g.fillRect(0, 119, 128, 9);
  g.fillRect(21, 20, 86, 78);
  g.fillStyle = "#37536a";
  g.fillRect(26, 26, 76, 66);
  g.fillStyle = "#7093a5";
  g.fillRect(29, 34, 70, 55);
  g.fillStyle = "#dfe5e2";
  g.fillRect(62, 27, 4, 65);
  g.fillRect(17, 93, 94, 5);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  return texture;
}
const walls = new T.MeshLambertMaterial({
  map: facade(),
  vertexColors: true,
  side: T.DoubleSide,
});
const ground = new T.MeshLambertMaterial({
  vertexColors: true,
  side: T.DoubleSide,
});
const leaves = new T.DodecahedronGeometry(1),
  trunks = new T.CylinderGeometry(0.11, 0.18, 3.6, 6);
const leafMat = new T.MeshLambertMaterial(),
  wood = new T.MeshLambertMaterial({ color: "#76563c" });
export function vegetation(points: Point[]) {
  const group = new T.Group();
  const tops = new T.InstancedMesh(leaves, leafMat, points.length),
    bases = new T.InstancedMesh(trunks, wood, points.length);
  const dummy = new T.Object3D();
  points.forEach(([x, z], i) => {
    const r = 1.45 + Math.abs(Math.sin(x * z)) * 0.85;
    dummy.position.set(x, 4.3, z);
    dummy.scale.set(r, r * 1.24, r);
    dummy.rotation.y = x;
    dummy.updateMatrix();
    tops.setMatrixAt(i, dummy.matrix);
    tops.setColorAt(i, new T.Color(["#6eaa57", "#458666", "#95b95c"][i % 3]));
    bases.setMatrixAt(i, new T.Matrix4().makeTranslation(x, 1.8, z));
  });
  tops.castShadow = true;
  group.add(tops, bases);
  return group;
}
class Batch {
  pos: number[] = [];
  uv: number[] = [];
  colors: number[] = [];
  add(x: number, y: number, z: number, c: T.Color, u = 0, v = 0) {
    this.pos.push(x, y, z);
    this.colors.push(c.r, c.g, c.b);
    this.uv.push(u, v);
  }
  mesh(material: T.Material) {
    const g = new T.BufferGeometry();
    for (const [key, data, count] of [
      ["position", this.pos, 3],
      ["color", this.colors, 3],
      ["uv", this.uv, 2],
    ] as const)
      g.setAttribute(key, new T.Float32BufferAttribute(data, count));
    g.computeVertexNormals();
    const m = new T.Mesh(g, material);
    m.receiveShadow = m.castShadow = true;
    return m;
  }
}
function build(data: Tile, world: R.World) {
  const group = new T.Group(),
    side = new Batch(),
    flat = new Batch();
  const colliders: R.Collider[] = [];
  for (const { rings, type, height, seed } of data.areas) {
    const house = type === "house",
      h = house ? height : type === "water" ? 0.018 : 0.009;
    const color = palette[seed % palette.length],
      roof = house
        ? color.clone().multiplyScalar(0.68)
        : new T.Color(type === "water" ? "#45abc0" : "#83b957");
    const xy = rings.flat(),
      holes: number[] = [];
    let offset = 0;
    for (const ring of rings.slice(0, -1)) {
      offset += ring.length;
      holes.push(offset);
    }
    const indices = earcut(xy.flat(), holes);
    const vertices: number[] = [],
      faces: number[] = [];
    function vertex(id: number, y: number) {
      const [x, z] = xy[id];
      vertices.push(x, y, z);
    }
    for (const id of indices) {
      const [x, z] = xy[id];
      flat.add(x, h, z, roof);
    }
    if (!house) continue;
    xy.forEach((_, i) => {
      vertex(i, -0.2);
      vertex(i, h);
    });
    for (const id of indices) faces.push(2 * id + 1);
    let k = 0;
    for (const ring of rings) {
      for (let i = 1; i < ring.length; i++) {
        const [x, z] = ring[i - 1],
          [u, v] = ring[i],
          a = (k + i - 1) * 2,
          b = a + 2;
        const span = Math.hypot(x - u, z - v);
        if (span < 0.005) continue;
        const cols = Math.max(1, Math.round(span / 3.15)),
          floors = Math.max(1, Math.round(h / 3.2));
        for (const id of [a, b, b + 1, a, b + 1, a + 1]) {
          faces.push(id);
          const end = id >= b,
            up = id % 2;
          side.add(
            end ? u : x,
            up ? h : 0,
            end ? v : z,
            color,
            end ? cols : 0,
            up ? floors : 0,
          );
        }
      }
      k += ring.length;
    }
    if (faces.length)
      colliders.push(
        world.createCollider(
          R.ColliderDesc.trimesh(
            new Float32Array(vertices),
            new Uint32Array(faces),
          ).setFriction(0.42),
        ),
      );
  }
  if (flat.pos.length) group.add(flat.mesh(ground));
  if (side.pos.length) group.add(side.mesh(walls));
  if (data.trees.length) group.add(vegetation(data.trees));
  return {
    group,
    dispose() {
      for (const c of colliders) world.removeCollider(c, false);
      group.removeFromParent();
      group.traverse((m) => {
        if (m instanceof T.InstancedMesh) m.dispose();
        else if (m instanceof T.Mesh) m.geometry.dispose();
      });
    },
  };
}
export class Stream {
  active = new Map<string, ReturnType<typeof build>>();
  pending = new Map<string, Promise<void>>();
  wanted = new Set<string>();
  scene: T.Scene;
  city: City;
  world: R.World;
  constructor(scene: T.Scene, city: City, world: R.World) {
    this.scene = scene;
    this.city = city;
    this.world = world;
  }
  update(x: number, z: number, r: number) {
    const { city, active, pending } = this;
    this.wanted.clear();
    for (const key of city.tiles) {
      const [a, b, c, d] = city.extents[key];
      const dist = Math.hypot(
        Math.max(0, a - x, x - c),
        Math.max(0, b - z, z - d),
      );
      if (dist > r) {
        if (dist > r + 100 && active.has(key)) {
          active.get(key)!.dispose();
          active.delete(key);
        }
        continue;
      }
      this.wanted.add(key);
      if (active.has(key) || pending.has(key)) continue;
      pending.set(
        key,
        fetch("./" + city.dir + "/" + key + ".json")
          .then((res) => res.json())
          .then((tile: Tile) => {
            if (!this.wanted.has(key)) return;
            const part = build(tile, this.world);
            active.set(key, part);
            this.scene.add(part.group);
          })
          .finally(() => pending.delete(key)),
      );
    }
    return Promise.all(pending.values());
  }
  safe(x: number, z: number) {
    for (const key of this.pending.keys()) {
      const [a, b, c, d] = this.city.extents[key];
      if (x > a - 10 && x < c + 10 && z > b - 10 && z < d + 10) return false;
    }
    return true;
  }
}
