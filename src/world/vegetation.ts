import * as T from "three";
import type { City, Point } from "./types";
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

export function addRoadsideTrees(scene: T.Scene, city: City) {
  const { spawn } = city;
  const verge: Point[] = [];
  for (const { side, points, width, junctions } of city.roads) {
    if (!side) continue;
    for (let i = 1; i < points.length; i++) {
      const [x, z] = points[i - 1],
        [u, v] = points[i],
        len = Math.hypot(x - u, z - v);
      for (let d = 10; d < len - 8; d += 22) {
        if (junctions.includes(i) && len - d < 11) continue;
        if (
          Math.hypot(
            x + ((u - x) * d) / len - spawn.x,
            z + ((v - z) * d) / len - spawn.z,
          ) < 6
        )
          continue;
        const off = (width / 2 + 1.05) * (i % 2 ? 1 : -1);
        verge.push([
          x + ((u - x) * d - (v - z) * off) / len,
          z + ((v - z) * d + (u - x) * off) / len,
        ]);
      }
    }
  }
  const groves = new Map<string, Point[]>();
  for (const p of verge) {
    const id = Math.floor(p[0] / 250) + "_" + Math.floor(p[1] / 250);
    if (!groves.has(id)) groves.set(id, []);
    groves.get(id)!.push(p);
  }
  for (const points of groves.values()) scene.add(vegetation(points));
}
