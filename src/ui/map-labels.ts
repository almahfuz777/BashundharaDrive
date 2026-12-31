import type { City, Point, Place } from "../world/types";

const colors: Record<string, string> = {
  Education: "#94e7ff",
  Health: "#ffacbe",
  Recreation: "#a4edac",
  Shopping: "#ffda93",
  Worship: "#e3c2ff",
  Food: "#ffce94",
  Services: "#d5dfef",
};

export function placePicker(places: Place[], choose: (place: Place) => void) {
  const select = document.querySelector<HTMLSelectElement>("#places")!;
  for (const group of Object.keys(colors)) {
    const entries = places
      .filter((p) => p.group === group)
      .sort((a, b) => a.name.localeCompare(b.name));
    if (!entries.length) continue;
    const list = document.createElement("optgroup");
    list.label = group;
    for (const p of entries)
      list.append(new Option(p.name, String(places.indexOf(p))));
    select.append(list);
  }
  select.disabled = !places.length;
  select.onchange = () => {
    select.blur();
    if (select.value !== "") choose(places[Number(select.value)]);
  };
  return select;
}

// Reserve label boxes in priority order. Only draw text that fits in the viewport.
export function mapLabels(city: City) {
  const roads = city.roads
    .filter((r) => r.name)
    .sort((a, b) => b.width - a.width);
  return (
    ctx: CanvasRenderingContext2D,
    project: (p: Point) => Point,
    w: number,
    h: number,
    zoom: number,
    car: Point,
    target?: Point,
  ) => {
    const occupied: number[][] = [];
    for (const pin of [car, target])
      if (pin) {
        const [x, y] = project(pin);
        occupied.push([x - 12, y - 12, x + 12, y + 12]);
      }
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#0a1e2c";
    ctx.lineWidth = 4;
    const density = w * zoom;
    function label(
      text: string,
      x: number,
      y: number,
      color: string,
      offsets: number[],
    ) {
      if (x < 0 || x > w || y < 0 || y > h) return false;
      const half = ctx.measureText(text).width / 2 + 5;
      if (half * 2 > w) return false;
      const cx = Math.min(w - half, Math.max(half, x));
      for (const offset of offsets) {
        const cy = y + offset;
        if (
          cy < 10 ||
          cy > h - 10 ||
          occupied.some(
            ([l, t, r, b]) =>
              cx + half > l && cx - half < r && cy + 10 > t && cy - 10 < b,
          )
        )
          continue;
        occupied.push([cx - half, cy - 10, cx + half, cy + 10]);
        ctx.fillStyle = color;
        ctx.strokeText(text, cx, cy);
        ctx.fillText(text, cx, cy);
        return true;
      }
      return false;
    }
    ctx.font = "bold 12px Arial";
    for (const block of city.blocks) {
      const [x, y] = project(block.p);
      label(
        density < 850 ? block.name.replace("Block ", "") : block.name,
        x,
        y,
        "white",
        [0, -14, 14],
      );
    }
    const seen = new Set<string>();
    for (const place of city.places) {
      if (place.rank > 1 && density < [0, 0, 1350, 2600, 4200][place.rank])
        continue;
      const [x, y] = project(place.p);
      const color = colors[place.group];
      ctx.font = place.rank === 1 ? "bold 12px Arial" : "600 11px Arial";
      if (
        seen.has(place.name) ||
        !label(place.name, x, y, color, [-16, 16, -26, 26])
      )
        continue;
      seen.add(place.name);
      if (
        occupied.some(
          ([l, t, r, b]) => x + 4 > l && x - 4 < r && y + 4 > t && y - 4 < b,
        )
      )
        continue;
      occupied.push([x - 4, y - 4, x + 4, y + 4]);
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fill();
    }
    ctx.font = "11px Arial";
    for (const road of roads) {
      if (seen.has(road.name) || density < (road.width >= 8 ? 1200 : 2200))
        continue;
      const [x, y] = project(road.points[Math.floor(road.points.length / 2)]);
      if (label(road.name, x, y, "#f5e8c8", [0])) seen.add(road.name);
    }
    ctx.restore();
  };
}
