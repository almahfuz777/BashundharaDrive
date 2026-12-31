import type { Point } from "../world/types";

// Store the visible origin in fractions of the full map so rotation preserves the view.
export function mapViewport(
  canvas: HTMLCanvasElement,
  paint: () => void,
  place: (u: number, v: number, zoom: number) => void,
) {
  const plus = document.querySelector<HTMLButtonElement>("#zoomIn")!;
  const minus = document.querySelector<HTMLButtonElement>("#zoomOut")!;
  const fit = document.querySelector<HTMLButtonElement>("#fitMap")!;
  const dialog = canvas.closest("dialog")!;
  const fingers = new Map<number, Point>();
  let zoom = 1,
    u = 0,
    v = 0;
  let tap: Point | undefined;
  const center: Point = [0.5, 0.5];
  function transform(next: number, from: Point, to = from) {
    next = Math.max(1, Math.min(8, next));
    // The map point under the old gesture center follows the new center.
    const clamp = (value: number) => Math.min(1 - 1 / next, Math.max(0, value));
    u = clamp(u + from[0] / zoom - to[0] / next);
    v = clamp(v + from[1] / zoom - to[1] / next);
    zoom = next;
    plus.disabled = zoom === 8;
    minus.disabled = zoom === 1;
    fit.textContent = Number(zoom.toFixed(1)) + "×";
    canvas.style.cursor = zoom === 1 ? "crosshair" : "grab";
    paint();
  }
  function local(e: MouseEvent): Point {
    const box = canvas.getBoundingClientRect();
    return [
      (e.clientX - box.left) / box.width,
      (e.clientY - box.top) / box.height,
    ];
  }
  function gesture() {
    const [a, b = a] = fingers.values();
    const midpoint: Point = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const span = Math.hypot(
      (a[0] - b[0]) * canvas.clientWidth,
      (a[1] - b[1]) * canvas.clientHeight,
    );
    return { midpoint, span: Math.max(1, span) };
  }
  canvas.onpointerdown = (e) => {
    if (e.button !== 0 || fingers.size >= 2) return;
    canvas.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, local(e));
    tap = fingers.size === 1 ? [e.clientX, e.clientY] : undefined;
  };
  canvas.onpointermove = (e) => {
    if (!fingers.has(e.pointerId)) return;
    if (tap && Math.hypot(e.clientX - tap[0], e.clientY - tap[1]) < 6) return;
    tap = undefined;
    const before = gesture();
    fingers.set(e.pointerId, local(e));
    const after = gesture();
    transform(
      (zoom * after.span) / before.span,
      before.midpoint,
      after.midpoint,
    );
  };
  canvas.onpointerup = (e) => {
    if (!fingers.delete(e.pointerId)) return;
    if (tap) {
      const [x, y] = local(e);
      if (x >= 0 && x <= 1 && y >= 0 && y <= 1)
        place(u + x / zoom, v + y / zoom, zoom);
    }
    tap = undefined;
  };
  canvas.onpointercancel = canvas.onlostpointercapture = (e: PointerEvent) => {
    if (fingers.delete(e.pointerId)) tap = undefined;
  };
  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      transform(zoom * Math.exp(-Math.sign(e.deltaY) * 0.25), local(e));
    },
    { passive: false },
  );
  plus.onclick = () => transform(zoom * 2, center);
  minus.onclick = () => transform(zoom / 2, center);
  function reset() {
    fingers.clear();
    tap = undefined;
    transform(1, center);
  }
  fit.onclick = reset;
  dialog.addEventListener("close", reset);
  // Backdrop events target the dialog itself. Keep clicks on its padding inside.
  dialog.addEventListener("click", (e) => {
    if (e.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (
      e.clientX < box.left ||
      e.clientX > box.right ||
      e.clientY < box.top ||
      e.clientY > box.bottom
    )
      dialog.close();
  });
  return {
    read: () => ({ u, v, zoom }),
    focus(x: number, y: number) {
      transform(4, [(x - u) * zoom, (y - v) * zoom], center);
    },
  };
}
