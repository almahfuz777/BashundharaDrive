import { drivingSound } from "./vehicle/sound";
import { createScene } from "./rendering/scene";
import { chaseCamera } from "./rendering/chase-camera";
import { TileStream } from "./world/tile-stream";
import R from "@dimforge/rapier3d-compat";
import { Drive, step } from "./vehicle/physics";
import { coupe } from "./vehicle/model";
import { hud, byId } from "./ui/hud";
import type { City } from "./world/types";
import "./ui/hud.css";

const loading = byId("loading");
function progress(n: number, text: string) {
  document.querySelector("progress")!.value = n;
  document.querySelector("p")!.textContent = text;
}
let failed = false;
function fail(error: unknown) {
  failed = true;
  console.error(error);
  loading.style.display = "grid";
  progress(
    0,
    "Could not load the drive. Check the local map and WebGL, then reload. " +
      String(error),
  );
}
async function start() {
  const [city] = await Promise.all([
    fetch("./map.json").then((res) => res.json() as Promise<City>),
    R.init(),
  ]);
  progress(2, "Preparing streets and suspension…");
  const quality = document.querySelector("select")!;
  const view = createScene(city, byId("view") as HTMLCanvasElement, quality);
  const { spawn } = city;
  const { left, right, top, bottom } = city;
  const drive = new Drive(
    spawn,
    Math.max(...[left, right, top, bottom].map(Math.abs)) + 50,
  );
  const stream = new TileStream(view.scene, city, drive.world);
  const { model, wheels, brake } = coupe();
  view.scene.add(model);
  const camera = chaseCamera(view.camera, drive.world, spawn.yaw);
  const sound = drivingSound();
  const mapDialog = document.querySelector("dialog")!;
  const display = hud(city),
    keys = new Set<string>();
  progress(3, "Loading " + spawn.name + "…");
  await stream.update(spawn.x, spawn.z, view.range);
  const clear = new Set<string>();
  function settle() {
    for (let i = 0; i < 45; i++) drive.tick(clear);
    if (wheels.some((_, i) => !drive.car.wheelIsInContact(i)))
      throw Error("Spawn lacks wheel support");
  }
  settle();
  let last = performance.now(),
    acc = 0,
    nextLoad = 0,
    nextHud = 0;
  function reset() {
    drive.reset(spawn);
    camera.reset();
    keys.clear();
    delete document.querySelector("main")!.dataset.collision;
    stream.update(spawn.x, spawn.z, view.range).catch(fail);
  }
  window.addEventListener("keydown", (e) => {
    if (mapDialog.open || e.target === quality || e.code === "KeyM") return;
    if (e.code === "Space") e.preventDefault();
    if (e.code === "KeyR" && !e.repeat) reset();
    keys.add(e.code);
  });
  window.addEventListener("keyup", (e) => keys.delete(e.code));
  window.addEventListener("blur", () => keys.clear());
  const notice = document.querySelector("output")!;
  function frame(now: number) {
    if (failed) return;
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    sound(drive.speed, keys, mapDialog.open);
    // Keep the clock current while the modal pauses physics and rendering.
    if (mapDialog.open) {
      keys.clear();
      requestAnimationFrame(frame);
      return;
    }
    const p = drive.body.translation();
    if (now >= nextLoad) {
      stream.update(p.x, p.z, view.range).catch(fail);
      nextLoad = now + 220;
    }
    const safe = stream.safe(p.x, p.z);
    if (safe) acc += dt;
    // Physics runs at a fixed rate regardless of the display refresh rate.
    while (acc >= step) {
      drive.tick(keys);
      acc -= step;
    }
    const { x, y, z } = drive.body.translation();
    const edge = Math.min(
      x - left,
      right - x,
      z - top,
      bottom - z,
      city.config.radius ? city.config.radius - Math.hypot(x, z) : Infinity,
    );
    if (edge < 0 || y < -2) reset();
    notice.hidden = edge > 45 && safe;
    notice.textContent = safe ? "Map edge · Turn back" : "Loading street…";
    model.position.set(x, y + 0.05, z);
    model.quaternion.copy(drive.body.rotation());
    wheels.forEach((w, i) => {
      w.position.y = 0.03 - (drive.car.wheelSuspensionLength(i) ?? 0.3);
      if (i < 2) w.rotation.y = drive.steer;
    });
    brake.color.set(
      keys.has("Space") || keys.has("KeyS") ? 0xff7777 : 0xe51228,
    );
    const angle = camera.follow(model, dt);
    if (now >= nextHud) {
      const stats = document.querySelector("main")!.dataset;
      stats.position = [x.toFixed(2), z.toFixed(2)].join(",");
      stats.tiles = String(stream.active.size);
      stats.wheels = String(
        wheels.filter((_, i) => drive.car.wheelIsInContact(i)).length,
      );
      drive.world.contactPairsWith(drive.body.collider(0), (other) => {
        if (other.shape.type === R.ShapeType.TriMesh)
          stats.collision = "building";
      });
      display(x, z, angle, drive.speed, keys.has("Space"));
      nextHud = now + 100;
    }
    view.render();
    loading.style.display = "none";
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
start().catch(fail);
