import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mounts } from "./physics";
export function coupe() {
  const model = new T.Group();
  const paint = new T.MeshStandardMaterial({
    color: 0xff4915,
    roughness: 0.29,
    metalness: 0.24,
  });
  const trim = new T.MeshStandardMaterial({ color: 0x131a24 });
  const glass = new T.MeshStandardMaterial({
    color: 0x183343,
    roughness: 0.15,
    metalness: 0.3,
  });
  const brake = new T.MeshBasicMaterial({ color: 0xff2034 });
  const silver = new T.MeshStandardMaterial({ color: 0xc3c9c6 });
  function box(
    m: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    l: number,
    r = 0.02,
  ) {
    const mesh = new T.Mesh(new RoundedBoxGeometry(w, h, l, 2, r), m);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    model.add(mesh);
    return mesh;
  }
  box(trim, 0, -0.25, 0, 1.92, 0.22, 4.36, 0.09);
  box(paint, 0, 0.01, 0, 1.95, 0.64, 4.34, 0.15);
  box(paint, 0, 0.27, -1.4, 1.86, 0.19, 1.42, 0.08).rotation.x = -0.08;
  box(glass, 0, 0.52, 0.04, 1.69, 0.59, 1.92, 0.19);
  box(glass, 0, 0.5, -0.88, 1.66, 0.16, 0.94, 0.06).rotation.x = -0.59;
  box(glass, 0, 0.53, 1.03, 1.64, 0.15, 1.02, 0.07).rotation.x = 0.55;
  box(paint, 0, 0.822, 0.07, 1.58, 0.09, 1.51, 0.045);
  box(trim, 0, 0.075, 2.155, 1.84, 0.25, 0.065);
  box(trim, 0, -0.22, 2.17, 1.58, 0.19, 0.08);
  box(silver, 0, -0.115, 2.217, 0.48, 0.14, 0.024);
  box(trim, 0, 0.435, 1.98, 1.87, 0.065, 0.26);
  box(brake, 0, 0.745, 0.87, 0.68, 0.038, 0.04);
  for (const side of [-1, 1]) {
    box(paint, 0.795 * side, 0.55, 1.06, 0.105, 0.16, 0.99).rotation.x = 0.55;
    box(paint, 0.805 * side, 0.55, -0.89, 0.09, 0.15, 0.93).rotation.x = -0.59;
    box(trim, 0.846 * side, 0.54, 0.21, 0.05, 0.54, 0.12);
    box(paint, side * 1.005, 0.43, -0.69, 0.25, 0.135, 0.22, 0.06);
    box(trim, 0.64 * side, 0.34, 1.98, 0.06, 0.18, 0.16);
    box(brake, 0.585 * side, 0.097, 2.197, 0.61, 0.085, 0.04);
    box(brake, 0.85 * side, 0.04, 2.195, 0.08, 0.13, 0.04);
    box(silver, 0.634 * side, -0.246, 2.23, 0.19, 0.1, 0.12);
    box(silver, 0.67 * side, 0.13, -2.157, 0.46, 0.13, 0.045);
    box(trim, side * 0.97, -0.235, 0, 0.07, 0.14, 2.1);
  }
  const wheels = mounts.map(([x, z]) => {
    const hub = new T.Group();
    for (const [r, width, mat] of [
      [0.35, 0.285, trim],
      [0.222, 0.296, silver],
      [0.17, 0.307, trim],
      [0.08, 0.32, silver],
    ] as const) {
      const part = new T.Mesh(new T.CylinderGeometry(r, r, width, 24), mat);
      part.rotation.z = Math.PI / 2;
      hub.add(part);
    }
    hub.position.set(x * 1.1, -0.26, z);
    model.add(hub);
    return hub;
  });
  return { model, wheels, brake };
}
