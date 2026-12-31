import * as T from "three";
import R from "@dimforge/rapier3d-compat";
import { Drive, step } from "./drive";
import { coupe } from "./car";
import { streets } from "./roads";
import { Stream, vegetation } from "./tiles";
import { hud, byId } from "./hud";
import type { City, Point } from "./types";
import "./style.css";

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
  const renderer = new T.WebGLRenderer({
    canvas: byId("view"),
    antialias: false,
    powerPreference: "high-performance",
  });
  const gl = renderer.getContext(),
    info = gl.getExtension("WEBGL_debug_renderer_info");
  const integrated =
    info &&
    /Intel|SwiftShader/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(62, 1, 0.15, 650);
  const sunOffset = new T.Vector3(-54, 84, -38);
  const sun = new T.DirectionalLight(0xffedd1, 2.25);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -55,
    right: 55,
    top: 55,
    bottom: -55,
    near: 0.5,
    far: 250,
  });
  sun.shadow.normalBias = 0.035;
  sun.shadow.bias = -0.0003;
  scene.add(sun, sun.target, new T.HemisphereLight(0xfffaff, 0xe1c6ae, 1.65));
  const sky = new T.Mesh(
    new T.SphereGeometry(550, 32, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      vertexShader:
        "varying float h; void main(){h=position.y/550.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:
        "varying float h;void main(){gl_FragColor=vec4(mix(vec3(.91,.94,.94),vec3(.17,.59,.93),smoothstep(0.,.65,h)),1.);}",
    }),
  );
  const floor = new T.Mesh(
    new T.PlaneGeometry(50000, 50000),
    new T.MeshLambertMaterial({ color: "#98b77a" }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(sky, floor, streets(city));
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
  const { left, right, top, bottom } = city;
  const drive = new Drive(
    spawn,
    Math.max(...[left, right, top, bottom].map(Math.abs)) + 50,
  );
  const stream = new Stream(scene, city, drive.world);
  const { model, wheels, brake } = coupe();
  scene.add(model);
  const display = hud(city),
    keys = new Set<string>(),
    quality = document.querySelector("select")!;
  let range = 300;
  function configure() {
    const mode =
      quality.value === "Auto"
        ? integrated || navigator.hardwareConcurrency < 6
          ? "Low"
          : "Medium"
        : quality.value;
    const low = mode === "Low",
      high = mode === "High";
    range = low ? 190 : high ? 425 : 285;
    camera.far = range + 15;
    sky.scale.setScalar(range / 550);
    scene.fog = new T.Fog(0xe7eff1, range * 0.12, range - 25);
    renderer.setPixelRatio(
      Math.min(devicePixelRatio, high ? 1.5 : low ? 0.72 : 1),
    );
    renderer.setSize(innerWidth, innerHeight, false);
    renderer.shadowMap.enabled = !low;
    renderer.shadowMap.type = T.PCFShadowMap;
    const resolution = high ? 2048 : 1024;
    if (sun.shadow.mapSize.width !== resolution) {
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
      sun.shadow.mapSize.setScalar(resolution);
    }
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  }
  quality.value = localStorage.getItem("quality") || "Auto";
  quality.onchange = () => {
    localStorage.setItem("quality", quality.value);
    configure();
    quality.blur();
  };
  window.addEventListener("resize", configure);
  configure();
  progress(3, "Loading " + spawn.name + "…");
  await stream.update(spawn.x, spawn.z, range);
  const clear = new Set<string>();
  function settle() {
    for (let i = 0; i < 45; i++) drive.tick(clear);
    if (wheels.some((_, i) => !drive.car.wheelIsInContact(i)))
      throw Error("Spawn lacks wheel support");
  }
  settle();
  let yaw = spawn.yaw,
    last = performance.now(),
    acc = 0,
    nextLoad = 0,
    nextHud = 0;
  function reset() {
    drive.reset(spawn);
    yaw = spawn.yaw;
    keys.clear();
    delete document.querySelector("main")!.dataset.collision;
    stream.update(spawn.x, spawn.z, range).catch(fail);
  }
  window.addEventListener("keydown", (e) => {
    if (e.target === quality) return;
    if (e.code === "Space") e.preventDefault();
    if (e.code === "KeyR" && !e.repeat) reset();
    keys.add(e.code);
  });
  window.addEventListener("keyup", (e) => keys.delete(e.code));
  window.addEventListener("blur", () => keys.clear());
  const forward = new T.Vector3(),
    focus = new T.Vector3(),
    offset = new T.Vector3();
  const notice = document.querySelector("output")!;
  function frame(now: number) {
    if (failed) return;
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    const p = drive.body.translation();
    if (now >= nextLoad) {
      stream.update(p.x, p.z, range).catch(fail);
      nextLoad = now + 220;
    }
    const safe = stream.safe(p.x, p.z);
    if (safe) acc += dt;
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
    forward.set(0, 0, -1).applyQuaternion(model.quaternion);
    const angle = Math.atan2(-forward.x, -forward.z);
    yaw +=
      Math.atan2(Math.sin(angle - yaw), Math.cos(angle - yaw)) *
      (1 - Math.exp(-8 * dt));
    focus.set(x, y + 1, z);
    offset.set(Math.sin(yaw) * 7, 2.56, Math.cos(yaw) * 7);
    const length = offset.length();
    offset.normalize();
    const hit = drive.world.castRay(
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
    camera.lookAt(x - Math.sin(yaw) * 4, y + 0.42, z - Math.cos(yaw) * 4);
    sky.position.copy(camera.position);
    sun.target.position.set(Math.round(x), 0, Math.round(z));
    sun.position.copy(sun.target.position).add(sunOffset);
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
    renderer.render(scene, camera);
    loading.style.display = "none";
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
start().catch(fail);
