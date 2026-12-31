import { checkMobile } from "./mobile.mjs";
import { checkSound, monitorAudio } from "./audio.mjs";
import { checkNavigation } from "./navigation.mjs";
import { chromium } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
const server = await preview({ preview: { host: "127.0.0.1", port: 31987 } });
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch({
  channel: process.env.BROWSER || "chrome",
  args: ["--force-high-performance-gpu"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 720 },
  });
  const errors = [];
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  page.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 200));
  });
  await page.route("**/*", (r) =>
    r.request().url().startsWith(url) ? r.continue() : r.abort(),
  );
  await monitorAudio(page);
  await page.goto(url);
  await page.waitForSelector("#loading", { state: "hidden", timeout: 45000 });
  await page.waitForTimeout(700);
  await checkNavigation(page);
  await checkSound(page);
  await page.screenshot({ path: ".cache/start.png" });
  console.log(await page.locator("main").innerText());
  assert.equal(await page.locator("main").getAttribute("data-wheels"), "4");
  const origin = await page.locator("main").getAttribute("data-position");
  await page.keyboard.down("w");
  await page.waitForFunction(
    () => document.querySelector("main").dataset.collision === "building",
    null,
    { timeout: 45000 },
  );
  console.log(
    "Building collision",
    origin,
    await page.locator("main").getAttribute("data-position"),
  );
  await page.screenshot({ path: ".cache/contact.png" });
  await page.keyboard.up("w");
  await page.keyboard.press("r");
  await page.waitForFunction(
    (pos) => document.querySelector("main").dataset.position === pos,
    origin,
  );
  await page.keyboard.down("w");
  await page.waitForFunction(
    () => +document.getElementById("speed").textContent > 24,
  );
  await page.waitForFunction(
    () =>
      Number(document.querySelector("main").dataset.position.split(",")[1]) > 8,
  );
  await page.keyboard.up("w");
  await page.keyboard.down("s");
  await page.waitForFunction(
    () =>
      Number(document.querySelector("main").dataset.position.split(",")[1]) <
      -3,
  );
  await page.keyboard.up("s");
  assert.equal(await page.locator("main").getAttribute("data-wheels"), "4");
  console.log("Crossed intersection and tile seam in both directions");
  await page.keyboard.press("r");
  await page.keyboard.down("w");
  await page.waitForFunction(
    () => +document.getElementById("speed").textContent > 24,
  );
  await page.keyboard.down("a");
  await page.waitForTimeout(540);
  await page.keyboard.up("a");
  await page.keyboard.up("w");
  await page.screenshot({ path: ".cache/drive.png" });
  await page.keyboard.down("Space");
  await page.waitForTimeout(1200);
  await page.keyboard.up("Space");
  await page.keyboard.press("r");
  await page.waitForFunction(
    () => +document.getElementById("speed").textContent === 0,
  );
  await page.keyboard.down("s");
  await page.waitForFunction(
    () => document.getElementById("gear").textContent === "R",
  );
  await page.keyboard.up("s");
  await page.keyboard.press("r");
  for (const mode of ["High", "Low", "Medium", "Auto"]) {
    await page.selectOption("main select", mode);
    await page.waitForTimeout(250);
  }
  assert.deepEqual(errors, []);
  console.log("Offline browser drive passed");
  await page.close();
  await checkMobile(browser, url);
} finally {
  await browser.close();
  await server.close();
}
