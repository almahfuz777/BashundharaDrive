import { layer, flatSurface } from "./layers";
import * as T from "three";
import type { City } from "../world/types";
import { streets } from "../world/roads";
import { addRoadsideTrees } from "../world/vegetation";
export function createScene(
  city: City,
  canvas: HTMLCanvasElement,
  quality: HTMLSelectElement,
) {
  const touch = matchMedia("(any-pointer: coarse)").matches;
  const renderer = new T.WebGLRenderer({
    canvas: canvas,
    antialias: touch,
    powerPreference: "high-performance",
  });
  const gl = renderer.getContext(),
    info = gl.getExtension("WEBGL_debug_renderer_info");
  const integrated =
    info &&
    /Intel|SwiftShader/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(62, 1, 0.45, 650);
  const sunOffset = new T.Vector3(-54, 84, -38);
  const sun = new T.DirectionalLight(0xffedd1, 2.25);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -55,
    right: 55,
    top: 55,
    bottom: -55,
    near: 0.5,
    far: 250,
  });
  sun.shadow.normalBias = 0.035;
  sun.shadow.bias = -0.0003;
  scene.add(sun, sun.target, new T.HemisphereLight(0xfffaff, 0xe1c6ae, 1.65));
  const sky = new T.Mesh(
    new T.SphereGeometry(550, 32, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      ...flatSurface,
      vertexShader:
        "varying float h; void main(){h=position.y/550.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:
        "varying float h;void main(){gl_FragColor=vec4(mix(vec3(.91,.94,.94),vec3(.17,.59,.93),smoothstep(0.,.65,h)),1.);}",
    }),
  );
  const floor = new T.Mesh(
    new T.PlaneGeometry(50000, 50000),
    new T.MeshLambertMaterial({ color: "#98b77a" }),
  );
  sky.renderOrder = layer.sky;
  floor.renderOrder = layer.ground;
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(sky, floor, streets(city));
  addRoadsideTrees(scene, city);
  let range = 300;
  function configure() {
    const mode =
      quality.value === "Auto"
        ? touch || integrated || navigator.hardwareConcurrency < 6
          ? "Low"
          : "Medium"
        : quality.value;
    const low = mode === "Low",
      high = mode === "High";
    range = low ? 190 : high ? 425 : 285;
    camera.far = range + 15;
    sky.scale.setScalar(range / 550);
    scene.fog = new T.Fog(0xe7eff1, range * 0.12, range - 25);
    const pixelRatio = Math.min(
      devicePixelRatio,
      high ? 1.5 : low && !touch ? 0.72 : 1,
    );
    // Mobile browsers fire redundant resize events as the URL bar moves.
    if (
      canvas.width !== Math.floor(innerWidth * pixelRatio) ||
      canvas.height !== Math.floor(innerHeight * pixelRatio) ||
      pixelRatio !== renderer.getPixelRatio()
    ) {
      renderer.setDrawingBufferSize(innerWidth, innerHeight, pixelRatio);
    }
    renderer.shadowMap.enabled = !low;
    renderer.shadowMap.type = T.PCFShadowMap;
    const resolution = high ? 2048 : 1024;
    if (sun.shadow.mapSize.width !== resolution) {
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
      sun.shadow.mapSize.setScalar(resolution);
    }
    camera.aspect = innerWidth / innerHeight;
    // Widen the portrait view so the car leaves room for the surrounding street.
    camera.fov = touch && camera.aspect < 1 ? 78 : 62;
    camera.updateProjectionMatrix();
  }
  quality.value = localStorage.getItem("quality") || "Auto";
  quality.onchange = () => {
    localStorage.setItem("quality", quality.value);
    configure();
    quality.blur();
  };
  window.addEventListener("resize", configure);
  configure();

  return {
    scene,
    camera,
    get range() {
      return range;
    },
    render() {
      sky.position.copy(camera.position);
      sun.target.position.set(
        Math.round(camera.position.x),
        0,
        Math.round(camera.position.z),
      );
      sun.position.copy(sun.target.position).add(sunOffset);
      renderer.render(scene, camera);
    },
  };
}
