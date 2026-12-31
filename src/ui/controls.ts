import "./touch.css";

// Track each finger independently so releasing a steering button never cuts the throttle.
export function drivingControls(dialog: HTMLDialogElement, reset: () => void) {
  const keys = new Set<string>();
  const keyboard = new Set<string>();
  const pointers = new Map<number, string>();
  const pad = document.querySelector<HTMLElement>("#controls")!;
  const buttons = pad.querySelectorAll<HTMLButtonElement>("[data-key]");
  function sync() {
    keys.clear();
    for (const code of keyboard) keys.add(code);
    for (const code of pointers.values()) keys.add(code);
    for (const button of buttons)
      button.classList.toggle("held", keys.has(button.dataset.key!));
  }
  function clear() {
    if (!keys.size) return;
    keyboard.clear();
    pointers.clear();
    sync();
  }
  function release(e: PointerEvent) {
    if (pointers.delete(e.pointerId)) sync();
  }
  for (const button of buttons) {
    button.addEventListener("pointerdown", (e) => {
      if (dialog.open || e.button !== 0) return;
      e.preventDefault();
      button.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, button.dataset.key!);
      sync();
    });
    button.addEventListener("pointerup", release);
    button.addEventListener("lostpointercapture", release);
    button.addEventListener("pointercancel", release);
  }
  pad.oncontextmenu = (e) => e.preventDefault();
  document.getElementById("reset")!.onclick = reset;
  window.addEventListener("keydown", (e) => {
    if (
      dialog.open ||
      e.target instanceof HTMLSelectElement ||
      e.repeat ||
      e.ctrlKey ||
      e.metaKey ||
      e.altKey
    )
      return;
    if (e.code === "KeyR") {
      reset();
      return;
    }
    if (!["KeyW", "KeyA", "KeyS", "KeyD", "Space"].includes(e.code)) return;
    e.preventDefault();
    keyboard.add(e.code);
    sync();
  });
  window.addEventListener("keyup", (e) => {
    if (keyboard.delete(e.code)) sync();
  });
  window.addEventListener("blur", clear);
  document.addEventListener("visibilitychange", clear);
  window.addEventListener("pagehide", clear);
  window.addEventListener("orientationchange", clear);
  return { keys, clear };
}
