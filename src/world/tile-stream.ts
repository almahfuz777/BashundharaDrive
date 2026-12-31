import type * as T from "three";
import type R from "@dimforge/rapier3d-compat";
import type { City, Tile } from "./types";
import { buildTile } from "./build-tile";
// Keep colliders and visuals alive together, with a margin to avoid churn at tile edges.
export class TileStream {
  active = new Map<string, ReturnType<typeof buildTile>>();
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
            const part = buildTile(tile, this.world);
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
