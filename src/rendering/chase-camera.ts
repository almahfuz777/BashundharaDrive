import * as T from "three";
import R from "@dimforge/rapier3d-compat";
export function chaseCamera(
  camera: T.PerspectiveCamera,
  world: R.World,
  initialYaw: number,
) {
  let yaw = initialYaw;
  const forward = new T.Vector3(),
    focus = new T.Vector3(),
    offset = new T.Vector3();
  return {
    reset() {
      yaw = initialYaw;
    },
    follow(model: T.Object3D, dt: number) {
      const { x, y, z } = model.position;
      // Follow the shortest angular path, even across the ±π boundary.
      forward.set(0, 0, -1).applyQuaternion(model.quaternion);
      const angle = Math.atan2(-forward.x, -forward.z);
      yaw +=
        Math.atan2(Math.sin(angle - yaw), Math.cos(angle - yaw)) *
        (1 - Math.exp(-8 * dt));
      focus.set(x, y + 0.95, z);
      offset.set(Math.sin(yaw) * 7, 2.56, Math.cos(yaw) * 7);
      const length = offset.length();
      offset.normalize();
      const hit = world.castRay(
        new R.Ray(focus, offset),
        length,
        true,
        R.QueryFilterFlags.EXCLUDE_DYNAMIC,
      );
      camera.position
        .copy(focus)
        .addScaledVector(
          offset,
          hit ? Math.max(0.3, hit.timeOfImpact - 0.35) : length,
        );
      camera.lookAt(x - Math.sin(yaw) * 4, y + 0.37, z - Math.cos(yaw) * 4);
      return angle;
    },
  };
}
