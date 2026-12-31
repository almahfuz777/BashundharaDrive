import assert from "node:assert/strict";

// Monitor only the game's output without recording the computer's audio.
export async function monitorAudio(page) {
  await page.addInitScript(() => {
    const connect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (destination, ...args) {
      if (destination instanceof AudioDestinationNode) {
        const analyser = this.context.createAnalyser();
        connect.call(this, analyser);
        const samples = new Float32Array(analyser.fftSize);
        window.audioPeak = () => {
          analyser.getFloatTimeDomainData(samples);
          return Math.max(...samples.map(Math.abs));
        };
      }
      return connect.call(this, destination, ...args);
    };
  });
}
export async function checkSound(page) {
  const button = page.locator("#sound");
  await page.keyboard.press("w");
  await page.waitForFunction(() => window.audioPeak?.() > 0.001, null, {
    timeout: 5000,
  });
  await button.click();
  assert.equal(await button.getAttribute("aria-pressed"), "false");
  await page.waitForFunction(() => window.audioPeak() < 0.0001, null, {
    timeout: 5000,
  });
  await button.click();
  await page.waitForFunction(() => window.audioPeak() > 0.001, null, {
    timeout: 5000,
  });
  await page.keyboard.press("r");
  // Reset drops the chassis slightly above the road. Wait for the springs to settle.
  await page.waitForTimeout(500);
  await page.waitForSelector("main[data-wheels='4']", { timeout: 3000 });
  console.log("Passed audio output, mute and resume checks");
}
