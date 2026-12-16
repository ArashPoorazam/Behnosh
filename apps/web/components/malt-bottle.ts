import {
  AmbientLight,
  Box3,
  DirectionalLight,
  Group,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  Scene,
  Vector3,
  WebGLRenderer,
  MathUtils,
  ShaderMaterial,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

// Studio strips reflected in amber glass. The condensation follows object
// coordinates so the droplets travel with the bottle as the label rotates.
function amberGlass() {
  return new ShaderMaterial({
    vertexShader: `
      varying vec3 surface, n, eye;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.);
        surface = position;
        n = normalMatrix * normal;
        eye = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      varying vec3 surface, n, eye;
      vec2 hash(vec2 p) {
        return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)))) * 43758.5453);
      }
      float strip(float x, float center, float width) {
        float d = (x - center) / width;
        return exp(-d * d);
      }
      void main() {
        vec3 N = normalize(n);
        vec3 view = normalize(eye);
        float rim = 1. - max(0., dot(N, view));
        float angle = atan(surface.x, surface.z);
        vec2 uv = vec2(angle * .031, surface.y) * 235.;
        vec2 cell = hash(floor(uv));
        vec2 q = fract(uv) - .25 - .5 * cell;
        float radius = .035 + .205 * pow(cell.x, 3.);
        float drop = 1. - smoothstep(radius - .035, radius + .035, length(q));
        N = normalize(N + vec3(q / radius, 0.) * drop * .7);
        float x = N.x;
        float warmth = smoothstep(.005, .045, surface.y) * (1. - smoothstep(.232,.26,surface.y));
        vec3 base = vec3(.027,.005,.002) + vec3(.235,.044,.002) * warmth *
          (.24 + .18 * sin(surface.y*33.+1.) + .99 * strip(x,.64,.29));
        base += vec3(.53,.105,.006) * strip(rim,.46,.18) * warmth;
        base *= 1. - .94 * smoothstep(.55, .88, rim);
        float soft = .24 * strip(x,-.48,.13) + .11 * strip(x,.52,.085);
        float hard = .72 * strip(x,-.64,.028) + .41 * strip(x,.64,.022);
        vec3 light = vec3(1.,.84,.64) * (soft + hard) * (.66 + .34 * N.y);
        light += vec3(1.,.65,.23) * (.78 * strip(rim,.78,.08) + .19 * strip(N.y,.42,.09) * strip(x,-.45,.42));
        light += drop * vec3(1.,.88,.61) * pow(max(0., dot(N,normalize(vec3(-.4,.58,.7)))),22.);
        gl_FragColor = vec4(base + light,1.);
        #include <colorspace_fragment>
      }`,
  });
}

export async function createMaltBottle(
  canvas: HTMLCanvasElement,
  signal: AbortSignal,
) {
  const gltf = await new GLTFLoader().loadAsync("/assets/classic-v1.glb");
  const model = gltf.scene;
  const dispose = () =>
    model.traverse((part) => {
      if (!(part instanceof Mesh)) return;
      part.geometry.dispose();
      part.material.map?.dispose();
      part.material.dispose();
    });
  if (signal.aborted) {
    dispose();
    return;
  }
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
  const scene = new Scene();
  const camera = new PerspectiveCamera(22, 1, 0.01, 2);
  const bounds = new Box3().setFromObject(model);
  model.position.sub(bounds.getCenter(new Vector3()));
  const pivot = new Group();
  pivot.add(model);
  scene.add(pivot);
  model.traverse((part) => {
    if (
      !(part instanceof Mesh) ||
      !(part.material instanceof MeshStandardMaterial)
    )
      return;
    if (part.material.name === "Amber brown glass") {
      part.material.dispose();
      part.material = amberGlass();
    } else {
      if (part.material.map) part.material.map.anisotropy = 4;
      part.material.metalness *= 0.55;
    }
  });
  const key = new DirectionalLight(0xfff4e3, 2.2);
  key.position.set(-2, 3, 4);
  const edge = new DirectionalLight(0xffd69a, 2.9);
  edge.position.set(3, 2, -1);
  scene.add(new AmbientLight(0xffffff, 1.55), key, edge);
  let position = 0;
  function render(value: number) {
    position = value;
    const turn = MathUtils.smoothstep(value, 0.18, 0.86);
    const finish = MathUtils.smoothstep(value, 1.14, 1.86);
    pivot.rotation.y = -0.29 + turn * 0.66 + finish * (Math.PI * 2 - 0.37);
    pivot.rotation.x = 0.13 * Math.cos(value * Math.PI) - 0.035;
    renderer.render(scene, camera);
  }
  const resize = () => {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.position.z =
      (bounds.getSize(new Vector3()).y * 0.54) /
      Math.tan(MathUtils.degToRad(camera.fov / 2));
    camera.updateProjectionMatrix();
    render(position);
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  canvas.addEventListener(
    "webglcontextlost",
    () => {
      canvas.parentElement?.removeAttribute("data-ready");
    },
    { signal },
  );
  signal.addEventListener(
    "abort",
    () => {
      observer.disconnect();
      dispose();
      renderer.dispose();
    },
    { once: true },
  );
  return render;
}
