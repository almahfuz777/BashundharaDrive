import R from "@dimforge/rapier3d-compat";
import type { Spawn } from "../world/types.ts";
export const step = 1 / 60;
// Wheel order is front left, front right, rear left, rear right.
export const mounts = [
  [-0.79, -1.35],
  [0.79, -1.35],
  [-0.79, 1.32],
  [0.79, 1.32],
];
export class Drive {
  world = new R.World({ x: 0, y: -9.81, z: 0 });
  body = this.world.createRigidBody(
    R.RigidBodyDesc.dynamic()
      .setCcdEnabled(true)
      .setAngularDamping(2.8)
      .setLinearDamping(0.16)
      .setCanSleep(false),
  );
  car = this.world.createVehicleController(this.body);
  steer = 0;
  speed = 0;
  constructor(spawn: Spawn, extent: number) {
    const { world, body, car } = this;
    world.timestep = step;
    world.createCollider(
      R.ColliderDesc.cuboid(extent, 0.5, extent).setTranslation(0, -0.5, 0),
    );
    world.createCollider(
      R.ColliderDesc.cuboid(0.93, 0.38, 2.12)
        .setMass(1180)
        .setFriction(0.35)
        .setRestitution(0.06),
      body,
    );
    car.indexUpAxis = 1;
    car.setIndexForwardAxis = 2;
    mounts.forEach(([x, z], i) => {
      car.addWheel(
        { x, y: 0.03, z },
        { x: 0, y: -1, z: 0 },
        { x: 1, y: 0, z: 0 },
        0.37,
        0.34,
      );
      car.setWheelSuspensionStiffness(i, 32);
      car.setWheelSuspensionCompression(i, 4.4);
      car.setWheelSuspensionRelaxation(i, 5);
      car.setWheelMaxSuspensionTravel(i, 0.23);
      car.setWheelFrictionSlip(i, 2.6);
    });
    this.reset(spawn);
  }
  reset({ x, z, yaw }: Spawn) {
    this.body.setTranslation({ x, y: 0.74, z }, true);
    this.body.setRotation(
      { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) },
      true,
    );
    this.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    this.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    this.steer = this.speed = 0;
  }
  tick(keys: Set<string>) {
    const { body, world, car } = this,
      q = body.rotation(),
      v = body.linvel();
    this.speed =
      -2 * (q.x * q.z + q.y * q.w) * v.x -
      (1 - 2 * (q.x * q.x + q.y * q.y)) * v.z;
    const input = Number(keys.has("KeyW")) - Number(keys.has("KeyS")),
      hand = keys.has("Space");
    const braking = input * this.speed < -0.45;
    const target =
      ((Number(keys.has("KeyA")) - Number(keys.has("KeyD"))) * 0.52) /
      (1 + 0.007 * this.speed ** 2);
    this.steer += (target - this.steer) * 0.14;
    const force = input > 0 ? 1910 : -940;
    for (let i = 0; i < 4; i++) {
      car.setWheelEngineForce(
        i,
        !input || braking || hand || (this.speed < -10 && input < 0)
          ? 0
          : force,
      );
      car.setWheelBrake(
        i,
        hand ? (i >= 2 ? 78 : 38) : braking ? 49 : input ? 0 : 1.6,
      );
      car.setWheelFrictionSlip(i, hand && i >= 2 ? 0.95 : 2.6);
      if (i < 2) car.setWheelSteering(i, this.steer);
    }
    car.updateVehicle(step, R.QueryFilterFlags.EXCLUDE_DYNAMIC);
    world.step();
  }
}
