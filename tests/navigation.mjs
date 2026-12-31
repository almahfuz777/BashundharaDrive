import assert from "node:assert/strict";

export async function checkNavigation(page) {
  const map = page.locator("#overview");
  const position = () => page.locator("main").getAttribute("data-position");
  const origin = await position();
  await page.keyboard.press("m");
  await map.waitFor({ state: "visible" });
  await page.keyboard.down("w");
  await page.waitForTimeout(350);
  await page.keyboard.up("w");
  assert.equal(await position(), origin);
  await map.click({ position: { x: 120, y: 100 } });
  const initial = await page.locator("#destination").innerText();
  await map.click();
  assert.notEqual(await page.locator("#destination").innerText(), initial);
  await page.screenshot({ path: ".cache/overview.png" });
  await page.keyboard.press("m");
  await page.locator("#distance").waitFor({ state: "visible" });
  await page.locator("#openMap").click();
  await page.locator("#remove").click();
  assert.equal(await page.locator("#distance").isVisible(), false);
  await map.click();
  await map.click();
  assert.equal(await page.locator("#remove").isDisabled(), true);
  await map.click();
  await map.click({ button: "right" });
  assert.equal(await page.locator("#remove").isDisabled(), true);
  await page.click("#zoomIn");
  const fit = page.locator("#fitMap");
  assert.equal(await fit.innerText(), "2×");
  const box = await map.boundingBox();
  await page.mouse.move(box.x + 80, box.y + 90);
  await page.mouse.down();
  await page.mouse.move(box.x + 160, box.y + 120, { steps: 4 });
  await page.mouse.up();
  assert.equal(await page.isDisabled("#remove"), true);
  await page.mouse.wheel(0, -120);
  await page.waitForFunction(
    () => parseFloat(document.getElementById("fitMap").textContent) > 2,
  );
  await map.click();
  assert.equal(await page.isEnabled("#remove"), true);
  await fit.click();
  assert.equal(await fit.innerText(), "1×");
  await page.mouse.click(3, 3);
  await map.waitFor({ state: "hidden" });
  await page.keyboard.press("m");
  await page.keyboard.press("Escape");
  await map.waitFor({ state: "hidden" });
  console.log("Passed full map, pause and waypoint checks");
}
