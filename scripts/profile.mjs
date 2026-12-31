import { chromium } from "playwright";
import { preview } from "vite";
const server = await preview({ preview: { host: "127.0.0.1", port: 31989 } });
const browser = await chromium.launch({
  channel: process.env.BROWSER || "chrome",
  args: ["--force-high-performance-gpu"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1920, height: 1080 },
  });
  page.on("pageerror", console.error);
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForSelector("#loading", { state: "hidden", timeout: 60000 });
  await page.selectOption("select", process.env.QUALITY || "Medium");
  await page.waitForTimeout(3000);
  console.log(
    await page.evaluate(async () => {
      const gl = document.querySelector("#view").getContext("webgl2");
      const gpu = gl.getParameter(
        gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL,
      );
      const frames = [],
        samples = [];
      let start = performance.now(),
        last = start,
        cycle = -1,
        peak = 0;
      function key(type, code) {
        window.dispatchEvent(new KeyboardEvent(type, { code }));
      }
      await new Promise((resolve) => {
        function frame(now) {
          if (now - start >= 60000) {
            resolve();
            return;
          }
          if (now > last) frames.push(now - last);
          last = now;
          const i = Math.floor((now - start) / 12000);
          if (i !== cycle) {
            cycle = i;
            key("keydown", "KeyR");
            key("keyup", "KeyR");
            key("keydown", "KeyW");
          }
          const data = document.querySelector("main").dataset;
          peak = Math.max(peak, +document.querySelector("#speed").textContent);
          if (samples.length <= Math.floor((now - start) / 5000))
            samples.push([
              data.position,
              data.tiles,
              performance.memory?.usedJSHeapSize,
            ]);
          requestAnimationFrame(frame);
        }
        requestAnimationFrame(frame);
      });
      frames.sort((a, b) => a - b);
      return {
        gpu,
        peak,
        fps: frames.length / 60,
        p95: frames[Math.floor(frames.length * 0.95)],
        samples,
      };
    }),
  );
} finally {
  await browser.close();
  await server.close();
}
