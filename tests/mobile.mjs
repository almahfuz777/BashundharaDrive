import assert from "node:assert/strict";
import { monitorAudio } from "./audio.mjs";

export async function checkMobile(browser, url) {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await monitorAudio(page);
  await page.goto(url);
  await page.waitForSelector("main[data-wheels='4']", { timeout: 60000 });
  await page.screenshot({ path: ".cache/portrait.png", scale: "css" });
  // Playwright's tap releases immediately. Use Chrome's input API for overlapping holds.
  const client = await page.context().newCDPSession(page);
  const touch = (type, ...touchPoints) =>
    client.send("Input.dispatchTouchEvent", { type, touchPoints });
  async function point(code, id) {
    const r = await page.locator('[data-key="' + code + '"]').boundingBox();
    assert.ok(r, code);
    return { x: r.x + r.width / 2, y: r.y + r.height / 2, id };
  }
  const gas = await point("KeyW", 1),
    left = await point("KeyA", 2);
  await touch("touchStart", gas);
  await page.waitForFunction(
    () => Number(document.querySelector("#speed").textContent) > 8,
  );
  await touch("touchStart", gas, left);
  await page.waitForSelector('[data-key="KeyA"].held');
  assert.equal(await page.locator(".held").count(), 2);
  await page.waitForTimeout(350);
  await touch("touchEnd", left);
  await page.waitForSelector('[data-key="KeyA"].held', { state: "detached" });
  assert.equal(await page.locator('[data-key="KeyW"].held').count(), 1);
  await touch("touchCancel");
  assert.equal(await page.locator(".held").count(), 0);
  await page.waitForFunction(() => window.audioPeak?.() > 0.001, null, {
    timeout: 5000,
  });
  await page.tap("#reset");
  await page.waitForFunction(
    () => Number(document.querySelector("#speed").textContent) === 0,
  );
  await touch("touchStart", await point("KeyS", 3));
  await page.waitForFunction(
    () => document.querySelector("#gear").textContent === "R",
  );
  await touch("touchEnd");
  await touch("touchStart", await point("Space", 4));
  await page.waitForFunction(
    () => document.querySelector("#gear").textContent === "P",
  );
  await touch("touchEnd");
  await page.tap("#reset");
  await page.tap("#openMap");
  const rect = await page.locator("#overview").boundingBox();
  const finger = (id, dx) => ({
    id,
    x: rect.x + rect.width / 2 + dx,
    y: rect.y + rect.height / 2,
  });
  await touch("touchStart", finger(1, -25), finger(2, 25));
  await touch("touchMove", finger(1, -75), finger(2, 75));
  await touch("touchEnd");
  await page.waitForFunction(
    () => parseFloat(document.getElementById("fitMap").textContent) > 2,
  );
  assert.equal(await page.isDisabled("#remove"), true);
  await page.tap("#overview");
  await page.waitForSelector("#distance", { state: "attached" });
  assert.equal(await page.locator("#remove").isEnabled(), true);
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForTimeout(350);
  await page.screenshot({ path: ".cache/touch-map.png", scale: "css" });
  await page.touchscreen.tap(3, 3);
  await page.waitForSelector("#distance");
  await page.screenshot({ path: ".cache/landscape.png", scale: "css" });
  await page.tap("#openMap");
  await page.tap("#remove");
  await page.selectOption("#places", { label: "Bashundhara Kings Arena" });
  assert.equal(await page.innerText("#fitMap"), "4×");
  await page.tap("#remove");
  await page.tap("#closeMap");
  assert.equal(await page.locator("#distance").isVisible(), false);
  for (const [width, height] of [
    [320, 568],
    [568, 320],
    [768, 1024],
    [1024, 768],
  ]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(150);
    const blocked = await page.evaluate(() =>
      Array.from(document.querySelectorAll("main button,main select"))
        .filter((el) => {
          const r = el.getBoundingClientRect();
          return (
            r.left < 0 ||
            r.top < 0 ||
            r.right > innerWidth ||
            r.bottom > innerHeight ||
            !el.contains(
              document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2),
            )
          );
        })
        .map((el) => el.id || el.dataset.key || el.tagName),
    );
    assert.deepEqual(blocked, [], width + "x" + height);
  }
  assert.deepEqual(errors, []);
  await page.close();
  console.log(
    "Passed touch driving, cancellation, audio, map, rotation and tablet checks",
  );
}
