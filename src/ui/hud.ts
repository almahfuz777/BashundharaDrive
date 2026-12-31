import { navigation, miniScale } from "./navigation";
import type { City } from "../world/types";
export const byId = (id: string) => document.getElementById(id)!;
export function hud(city: City) {
  byId("area").textContent = city.config.name;
  const ctx = (byId("map") as HTMLCanvasElement).getContext("2d")!;
  const atlas = document.createElement("canvas");
  const scale = Math.min(
    1.5,
    (matchMedia("(any-pointer: coarse)").matches ? 2560 : 6000) /
      Math.max(city.right - city.left, city.bottom - city.top),
  );
  atlas.width = (city.right - city.left) * scale;
  atlas.height = (city.bottom - city.top) * scale;
  const g = atlas.getContext("2d")!;
  g.scale(scale, scale);
  g.translate(-city.left, -city.top);
  g.lineJoin = g.lineCap = "round";
  for (const { type, rings } of city.surfaces) {
    g.beginPath();
    for (const ring of rings) {
      g.moveTo(...ring[0]);
      for (const [x, z] of ring) g.lineTo(x, z);
      g.closePath();
    }
    g.fillStyle = type === "water" ? "#206082" : "#2e694d";
    g.fill("evenodd");
  }
  for (const road of city.roads) {
    g.beginPath();
    for (const [x, z] of road.points) g.lineTo(x, z);
    g.strokeStyle = road.width >= 8 ? "#dfe9e7" : "#91a5ac";
    g.lineWidth = road.width + 1;
    g.stroke();
  }
  const drawWaypoint = navigation(city, atlas);
  return (x: number, z: number, yaw: number, speed: number, hand: boolean) => {
    const km = Math.round(Math.abs(speed) * 3.6);
    byId("speed").textContent = String(km);
    byId("gear").textContent = hand
      ? "P"
      : km === 0
        ? "N"
        : speed < 0
          ? "R"
          : "D";
    byId("meter").style.transform =
      "scaleX(" + Math.min(1, 0.04 + km / 155) + ")";
    ctx.clearRect(0, 0, 400, 400);
    ctx.save();
    ctx.translate(200, 200);
    ctx.scale(miniScale / scale, miniScale / scale);
    ctx.drawImage(atlas, (city.left - x) * scale, (city.top - z) * scale);
    ctx.restore();
    ctx.fillStyle = "white";
    ctx.font = "bold 23px Arial";
    ctx.fillText("N", 192, 35);
    ctx.save();
    ctx.translate(200, 200);
    ctx.rotate(-yaw);
    ctx.beginPath();
    ctx.moveTo(0, -26);
    ctx.lineTo(19, 19);
    ctx.lineTo(0, 11);
    ctx.lineTo(-19, 19);
    ctx.closePath();
    ctx.lineWidth = 6;
    ctx.strokeStyle = "#112630";
    ctx.stroke();
    ctx.fillStyle = "#ccff4a";
    ctx.fill();
    ctx.restore();
    drawWaypoint(ctx, x, z);
    let dist = Infinity,
      label = "";
    for (const { p, name } of city.blocks) {
      const d = Math.hypot(p[0] - x, p[1] - z);
      if (d < dist) {
        dist = d;
        label = name;
      }
    }
    byId("block").textContent = label || "Free drive";
    let roadName = "Free drive",
      best = 16;
    for (const { name, points } of city.roads) {
      if (!name) continue;
      for (let i = 1; i < points.length; i++) {
        const [a, b] = points[i - 1],
          [c, d] = points[i];
        if (
          x < Math.min(a, c) - best ||
          x > Math.max(a, c) + best ||
          z < Math.min(b, d) - best ||
          z > Math.max(b, d) + best
        )
          continue;
        const t = Math.min(
          1,
          Math.max(
            0,
            ((x - a) * (c - a) + (z - b) * (d - b)) /
              ((c - a) ** 2 + (d - b) ** 2),
          ),
        );
        const length = Math.hypot(a + t * (c - a) - x, b + t * (d - b) - z);
        if (length < best) {
          best = length;
          roadName = name;
        }
      }
    }
    byId("road").textContent = roadName;
  };
}
