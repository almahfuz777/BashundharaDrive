import "./navigation.css";
import type { City, Point } from "../world/types";

export const miniScale = 1.2;
function marker(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = r * 0.3;
  ctx.strokeStyle = "#102331";
  ctx.stroke();
}

export function navigation(city: City, atlas: HTMLCanvasElement) {
  const dialog = document.querySelector("dialog")!;
  const canvas = dialog.querySelector("canvas")!;
  const ctx = canvas.getContext("2d")!;
  const remove = dialog.querySelector<HTMLButtonElement>("#remove")!;
  const distance = document.getElementById("distance")!;
  const status = document.getElementById("destination")!;
  const open = document.getElementById("openMap")!;
  const { left, top, right, bottom } = city;
  const width = right - left,
    height = bottom - top;
  const touch = matchMedia("(any-pointer: coarse)").matches;
  const pin = "#ff8965";
  let car: Point = [city.spawn.x, city.spawn.z],
    target: Point | undefined;
  dialog.querySelector("h2")!.textContent = city.config.name;
  canvas.style.aspectRatio = width + " / " + height;
  canvas.style.maxWidth =
    "calc((100dvh - " + (touch ? 150 : 220) + "px) * " + width / height + ")";

  function describe() {
    const d = target ? Math.hypot(target[0] - car[0], target[1] - car[1]) : 0;
    const text =
      d >= 1000 ? (d / 1000).toFixed(2) + " km" : Math.round(d) + " m";
    status.textContent = target
      ? "Waypoint · " + text + " away"
      : touch
        ? "Tap to set a waypoint"
        : "Click the map to set a waypoint";
    distance.hidden = !target;
    distance.textContent = target ? text : "";
    remove.disabled = !target;
  }
  function paint() {
    if (!dialog.open) return;
    const box = canvas.getBoundingClientRect();
    const ratio = Math.min(2, devicePixelRatio);
    canvas.width = Math.round(box.width * ratio);
    canvas.height = Math.round(box.height * ratio);
    ctx.scale(ratio, ratio);
    const sx = box.width / width,
      sy = box.height / height;
    const project = ([x, z]: Point): Point => [(x - left) * sx, (z - top) * sy];
    ctx.drawImage(atlas, 0, 0, box.width, box.height);
    ctx.font = "bold 12px Arial";
    ctx.textAlign = "center";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#142833";
    ctx.lineWidth = 4;
    ctx.fillStyle = "white";
    for (const block of city.blocks) {
      const [x, y] = project(block.p);
      const label =
        box.width < 850 ? block.name.replace("Block ", "") : block.name;
      ctx.strokeText(label, x, y);
      ctx.fillText(label, x, y);
    }
    const [x, y] = project(car);
    if (target) {
      const [u, v] = project(target);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(u, v);
      ctx.setLineDash([5, 5]);
      ctx.strokeStyle = pin;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.setLineDash([]);
      marker(ctx, u, v, 9, pin);
    }
    marker(ctx, x, y, 7, "#ccff4a");
    describe();
  }
  function toggle() {
    if (dialog.open) {
      dialog.close();
      return;
    }
    open.blur();
    dialog.showModal();
    paint();
  }
  function clear() {
    target = undefined;
    paint();
  }
  open.onclick = toggle;
  dialog.querySelector<HTMLButtonElement>("#closeMap")!.onclick = toggle;
  remove.onclick = clear;
  canvas.oncontextmenu = (e) => {
    e.preventDefault();
    clear();
  };
  canvas.onclick = (e) => {
    const box = canvas.getBoundingClientRect();
    const x = left + ((e.clientX - box.left) * width) / box.width;
    const z = top + ((e.clientY - box.top) * height) / box.height;
    if (
      target &&
      (Math.hypot(x - target[0], z - target[1]) * box.width) / width < 12
    ) {
      clear();
      return;
    }
    if (city.config.radius && Math.hypot(x, z) > city.config.radius) {
      status.textContent = "Choose a point inside the driving area";
      return;
    }
    target = [x, z];
    paint();
  };
  window.addEventListener("resize", paint);
  window.addEventListener("keydown", (e) => {
    if (
      e.code === "KeyM" &&
      !e.repeat &&
      !e.ctrlKey &&
      !e.metaKey &&
      !e.altKey
    ) {
      e.preventDefault();
      toggle();
    }
  });
  return (mini: CanvasRenderingContext2D, x: number, z: number) => {
    car = [x, z];
    if (!target) return;
    describe();
    const dx = (target[0] - x) * miniScale,
      dz = (target[1] - z) * miniScale;
    // Clamp distant destinations to the rim without changing their bearing.
    const factor = Math.min(1, 176 / Math.max(1, Math.hypot(dx, dz)));
    marker(mini, 200 + dx * factor, 200 + dz * factor, 14, pin);
  };
}
