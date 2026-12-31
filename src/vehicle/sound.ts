// Generate the motor and filtered tire noise on the audio thread.
function createEngine() {
  const ctx = new AudioContext();
  const master = ctx.createGain();
  master.gain.value = 0;
  master.connect(ctx.destination);
  function channel() {
    const node = ctx.createGain();
    node.gain.value = 0;
    node.connect(master);
    return node;
  }
  const engine = channel(),
    tires = channel();
  const motor = ctx.createOscillator();
  motor.setPeriodicWave(
    ctx.createPeriodicWave(
      new Float32Array(9),
      new Float32Array([0, 1, 0.58, 0.35, 0.22, 0.14, 0.1, 0.06, 0.04]),
    ),
  );
  motor.frequency.value = 38;
  motor.connect(engine);
  motor.start();
  const noise = ctx.createBufferSource();
  const sample = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const wave = sample.getChannelData(0);
  for (let i = 0; i < wave.length; i++) wave[i] = Math.random() * 2 - 1;
  noise.buffer = sample;
  noise.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  noise.connect(filter).connect(tires);
  noise.start();
  return {
    ctx,
    update(
      speed: number,
      accelerating: boolean,
      skid: boolean,
      audible: boolean,
    ) {
      const t = ctx.currentTime,
        v = Math.min(Math.abs(speed), 45);
      const gear = 1 + Math.floor(v / 11) * 0.55;
      master.gain.setTargetAtTime(audible ? 0.32 : 0, t, 0.035);
      motor.frequency.setTargetAtTime(
        38 + (v * 7) / gear + (accelerating ? 13 : 0),
        t,
        0.09,
      );
      engine.gain.setTargetAtTime(
        accelerating ? 0.46 : 0.14 + v * 0.003,
        t,
        0.07,
      );
      filter.frequency.setTargetAtTime(skid ? 1450 : 340 + v * 11, t, 0.05);
      filter.Q.setTargetAtTime(skid ? 6 : 0.65, t, 0.05);
      tires.gain.setTargetAtTime(skid ? 0.8 : v * 0.008, t, 0.04);
    },
  };
}

export function drivingSound() {
  const button = document.querySelector<HTMLButtonElement>("#sound")!;
  let enabled = localStorage.getItem("sound") !== "off";
  let engine: ReturnType<typeof createEngine> | undefined;
  function label() {
    button.setAttribute("aria-pressed", String(enabled));
    button.textContent = enabled ? "Sound on" : "Sound off";
  }
  function unlock() {
    if (!enabled || !window.AudioContext) return;
    engine ??= createEngine();
    if (engine.ctx.state !== "running") void engine.ctx.resume();
  }
  label();
  button.onclick = () => {
    enabled = !enabled;
    label();
    button.blur();
    localStorage.setItem("sound", enabled ? "on" : "off");
    unlock();
  };
  window.addEventListener("keydown", (e) => {
    if (!e.repeat && ["KeyW", "KeyS", "KeyA", "KeyD", "Space"].includes(e.code))
      unlock();
  });
  // Some mobile browsers allow audio only when the first touch ends.
  const controls = document.getElementById("controls")!;
  controls.addEventListener("pointerdown", unlock);
  controls.addEventListener("pointerup", unlock);
  function silence() {
    engine?.update(0, false, false, false);
  }
  window.addEventListener("blur", silence);
  document.addEventListener("visibilitychange", silence);
  return (speed: number, keys: Set<string>, paused: boolean) => {
    const throttle = keys.has("KeyW") || keys.has("KeyS");
    engine?.update(
      speed,
      throttle,
      keys.has("Space") && Math.abs(speed) > 2,
      enabled && !paused && !document.hidden && document.hasFocus(),
    );
  };
}
