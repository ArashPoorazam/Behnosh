"use client";
import { ProductStudio } from "./product-studio";
import { useProductTextures } from "./use-product-textures";
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { Box3, Group, Vector3, MathUtils, PerspectiveCamera } from "three";
import {
  Component,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  type ReactNode,
  type RefObject,
} from "react";
import {
  dadliFlavors,
  dadliProducts,
  modelUrl,
  type SceneProduct,
  type FruitKind,
} from "@/lib/showcase";
import { orbitPose } from "@/lib/orbit";
import {
  CAN_HERO_CAMERA,
  CAN_HERO_HEIGHT,
  canHeroGroupPose,
  canHeroPose,
} from "@/lib/can-hero-motion";
import { FruitMesh } from "./fruit-mesh";

const dadliFruitKinds = [...new Set(dadliFlavors.map(({ fruit }) => fruit))];

export function preloadDadliModels() {
  for (const { asset } of dadliProducts) {
    useLoader.preload(GLTFLoader, modelUrl(asset));
  }
}

class Boundary extends Component<
  { children: ReactNode; onError: () => void },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

function Product({
  item,
  index,
  progress,
  hero,
  enterFromSides,
  referenceMotion = false,
  selected = true,
  dadliSpotlight = false,
  still = false,
}: {
  selected?: boolean;
  dadliSpotlight?: boolean;
  still?: boolean;
  progress?: RefObject<number>;
  hero?: boolean;
  enterFromSides?: boolean;
  referenceMotion?: boolean;
  item: SceneProduct;
  index: number;
}) {
  const gltf = useLoader(GLTFLoader, modelUrl(item.asset));
  useProductTextures(gltf.scene);
  const group = useRef<Group>(null);
  const canMotion = useRef<Group>(null);
  const float = useRef<Group>(null);
  const presence = useRef(selected ? 1 : 0);
  const aspect = useThree((s) => s.size.width / s.size.height);
  const model = useMemo(() => {
    const scene = gltf.scene.clone(true);
    const box = new Box3().setFromObject(scene);
    const size = box.getSize(new Vector3());
    scene.position.sub(box.getCenter(new Vector3()));
    return { scene, scale: 3.45 / size.y };
  }, [gltf]);
  useFrame(({ clock, pointer }, delta) => {
    if (!group.current) return;
    const t = clock.elapsedTime;
    const o = group.current;
    if (referenceMotion && progress && canMotion.current && float.current) {
      const parent = canHeroGroupPose(progress.current);
      const pose = canHeroPose(index, progress.current, t);
      o.visible = true;
      o.position.set(parent.x, 0, 0);
      o.rotation.set(0, parent.turn, 0);
      o.scale.setScalar(1);
      canMotion.current.position.set(pose.x, pose.y, pose.z);
      canMotion.current.rotation.set(0, 0, pose.tilt);
      float.current.position.y = pose.floatY;
      float.current.rotation.set(pose.pitch, pose.yaw, pose.roll);
      return;
    }
    if (hero && progress) {
      const pose = orbitPose(
        index,
        progress.current,
        t,
        aspect < 1.1,
        enterFromSides ? aspect : undefined,
      );
      o.visible = pose.visible;
      o.position.set(pose.x, pose.y * Math.max(1, 1 / aspect), pose.z);
      o.rotation.set(
        pose.pitch + Math.sin(t * 0.55 + index) * 0.02,
        pose.turn,
        pose.rotation,
      );
      o.scale.setScalar(pose.scale);
      return;
    }
    if (dadliSpotlight) {
      const step = Math.min(delta, 1 / 30);
      const target = Number(selected);
      const amount = MathUtils.damp(presence.current, target, 10, step);
      const moving = !still && Math.abs(amount - target) > 0.015;
      presence.current = moving ? amount : target;
      o.visible = presence.current > 0.02;
      if (!o.visible) {
        if (!selected) o.position.x = 1.45;
        return;
      }
      const exit = selected ? 0 : -1.45;
      const x = moving ? MathUtils.damp(o.position.x, exit, 9, step) : exit;
      const idle = still ? 0 : t;
      const lift = (1 - Math.cos(idle * 1.15)) * 0.05;
      const turn = Math.sin(idle * 0.82) * 0.2;
      const sway = Math.sin(idle * 1.15) * 0.025;
      o.position.set(
        x,
        -0.16 - (1 - presence.current) * 0.34 + lift * presence.current,
        0,
      );
      o.rotation.set(
        0.01,
        item.rotation[1] + x * 0.42 + turn * presence.current,
        -0.025 + x * 0.16 + sway * presence.current,
      );
      o.scale.setScalar(1.38 * presence.current);
      return;
    }
    presence.current = MathUtils.damp(
      presence.current,
      selected ? 1 : 0,
      7,
      Math.min(delta, 0.05),
    );
    o.visible = presence.current > 0.015;
    o.position.x = item.position[0] + (1 - presence.current) * 3.2;
    o.scale.setScalar((item.scale ?? 1) * presence.current);
    o.position.y = MathUtils.damp(
      o.position.y,
      item.position[1] + Math.sin(t * 0.8 + index) * 0.07,
      5,
      Math.min(delta, 0.05),
    );
    o.rotation.y = MathUtils.damp(
      o.rotation.y,
      item.rotation[1] + pointer.x * 0.12,
      4,
      Math.min(delta, 0.05),
    );
    o.rotation.z = item.rotation[2] + Math.sin(t * 0.6 + index) * 0.018;
  });
  return (
    <group
      ref={group}
      visible={!dadliSpotlight && selected}
      position={item.position}
      rotation={item.rotation}
      scale={!dadliSpotlight && selected ? (item.scale ?? 1) : 0}
    >
      <group ref={canMotion}>
        <group ref={float}>
          <group
            scale={model.scale * (referenceMotion ? CAN_HERO_HEIGHT / 3.45 : 1)}
          >
            <primitive object={model.scene} dispose={null} />
          </group>
        </group>
      </group>
    </group>
  );
}
function Fruits({
  kind,
  still = false,
  offset = 0,
  selected,
}: {
  kind: FruitKind;
  still?: boolean;
  offset?: number;
  selected?: boolean;
}) {
  const group = useRef<Group>(null);
  const presence = useRef(selected === false ? 0 : 1);
  useFrame(({ clock }, delta) => {
    const model = group.current;
    if (!model) return;
    const time = still ? 0 : clock.elapsedTime;
    if (selected !== undefined) {
      const target = Number(selected);
      const amount = MathUtils.damp(
        presence.current,
        target,
        9,
        Math.min(delta, 1 / 30),
      );
      const moving = !still && Math.abs(amount - target) > 0.015;
      presence.current = moving ? amount : target;
      model.visible = presence.current > 0.03;
      model.scale.setScalar(presence.current);
      model.position.y = Math.sin(time * 1.12) * 0.07;
      model.position.z = (presence.current - 1) * 0.55;
      model.rotation.y = Math.sin(time * 0.87) * 0.13;
      model.rotation.z =
        (presence.current - 1) * 0.18 + Math.sin(time * 1.12) * 0.055;
      return;
    }
    model.position.y = Math.sin(time) * 0.08;
    model.rotation.z = Math.sin(time * 0.6) * 0.035;
  });
  return (
    <group ref={group} visible={selected === undefined}>
      <group
        position={[-1.25 - offset, 0.65, 0.1]}
        rotation={[0.16, -0.3, 0.35]}
        scale={0.73}
      >
        <FruitMesh kind={kind} />
      </group>
      <group
        position={[1.15 + offset, -0.9, 0.5]}
        rotation={[0.15, 0.25, -0.45]}
        scale={0.9}
      >
        <FruitMesh kind={kind} />
      </group>
    </group>
  );
}
function Composition({
  products,
  fruit,
  dadliSpotlight,
  still,
  onReady,
  progress,
  hero,
  enterFromSides,
  referenceMotion,
  activeAsset,
  onError,
}: {
  onError: () => void;
  activeAsset?: string;
  progress?: RefObject<number>;
  hero?: boolean;
  enterFromSides?: boolean;
  referenceMotion?: boolean;
  products: SceneProduct[];
  fruit?: FruitKind;
  dadliSpotlight: boolean;
  still: boolean;
  onReady: () => void;
}) {
  const { width, height } = useThree((s) => s.size);
  const { gl, scene, camera, advance, invalidate } = useThree();
  const desktopHero = !!hero && !!referenceMotion;
  const sceneScale = dadliSpotlight
    ? Math.min(1, width / (height * 0.94))
    : hero && !desktopHero
      ? Math.min(1, (width / height) * 0.78)
      : 1;
  useEffect(() => {
    if (dadliSpotlight) invalidate();
  }, [dadliSpotlight, still, activeAsset, fruit, invalidate]);
  useEffect(() => {
    if (!(camera instanceof PerspectiveCamera)) return;
    camera.position.z = desktopHero
      ? CAN_HERO_CAMERA.distance
      : hero
        ? 10.8
        : 8.6;
    camera.fov = desktopHero ? CAN_HERO_CAMERA.fov : 34;
    camera.updateProjectionMatrix();
  }, [camera, desktopHero, hero]);
  useEffect(() => {
    let cancelled = false;
    // Warm up materials for all products, including models outside the display.
    void gl
      .compileAsync(scene, camera)
      .then(() => {
        if (cancelled) return;
        advance(performance.now() / 1000);
        onReady();
      })
      .catch(() => {
        if (!cancelled) onError();
      });
    return () => {
      cancelled = true;
    };
  }, [gl, scene, camera, advance, onReady, onError]);
  return (
    <group scale={sceneScale}>
      {products.map((p, i) => (
        <Product
          key={`${p.asset}-${i}-${desktopHero}`}
          item={p}
          index={i}
          progress={progress}
          hero={hero}
          enterFromSides={enterFromSides}
          referenceMotion={desktopHero}
          selected={!activeAsset || p.asset === activeAsset}
          dadliSpotlight={dadliSpotlight}
          still={still}
        />
      ))}
      {dadliSpotlight
        ? dadliFruitKinds.map((kind) => (
            <Fruits
              key={kind}
              kind={kind}
              selected={kind === fruit}
              still={still}
              offset={0.28}
            />
          ))
        : activeAsset
          ? dadliFlavors.map((f) => (
              <group key={f.id} visible={activeAsset === `dadli-${f.id}`}>
                <Fruits kind={f.fruit} />
              </group>
            ))
          : fruit && <Fruits kind={fruit} still={still} />}
    </group>
  );
}
export default function ShowcaseCanvas({
  products,
  fruit,
  dadliSpotlight = false,
  active,
  still = false,
  progress,
  hero,
  enterFromSides,
  referenceMotion,
  activeAsset,
  onReady,
  onError,
}: {
  progress?: RefObject<number>;
  hero?: boolean;
  enterFromSides?: boolean;
  referenceMotion?: boolean;
  activeAsset?: string;
  products: SceneProduct[];
  fruit?: FruitKind;
  dadliSpotlight?: boolean;
  active: boolean;
  still?: boolean;
  onReady: () => void;
  onError: () => void;
}) {
  return (
    <Boundary onError={onError}>
      <Canvas
        resize={{ offsetSize: true }}
        frameloop={active ? (still ? "demand" : "always") : "never"}
        dpr={[1, 1.75]}
        camera={{ position: [0, 0, hero ? 10.8 : 8.6], fov: 34 }}
        gl={{ alpha: true, antialias: true, powerPreference: "low-power" }}
        onCreated={({ gl }) => {
          gl.domElement.setAttribute("aria-hidden", "true");
          gl.domElement.addEventListener("webglcontextlost", onError, {
            once: true,
          });
        }}
      >
        <ProductStudio />
        <Suspense fallback={null}>
          <Composition
            products={products}
            fruit={fruit}
            dadliSpotlight={dadliSpotlight}
            still={still}
            onReady={onReady}
            onError={onError}
            progress={progress}
            hero={hero}
            enterFromSides={enterFromSides}
            referenceMotion={referenceMotion}
            activeAsset={activeAsset}
          />
        </Suspense>
      </Canvas>
    </Boundary>
  );
}
