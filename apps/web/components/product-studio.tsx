"use client";

import { useEffect } from "react";
import { useThree } from "@react-three/fiber";
import {
  Color,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
} from "three";

/** Local studio cards produce broad reflections without an external HDRI. */
export function ProductStudio({ warm = false }: { warm?: boolean }) {
  const { gl, scene, invalidate } = useThree();
  useEffect(() => {
    const studio = new Scene();
    studio.background = new Color(0.075, 0.085, 0.105);
    const geometry = new PlaneGeometry(1, 1);
    const cards = [
      { at: [-4, 2, 5], size: [3.5, 7], power: 5.5 },
      { at: [4, 1, 3], size: [1.4, 6], power: 7 },
      { at: [0, 6, 1], size: [5, 4], power: 6 },
      { at: [2, 1, -4], size: [2.5, 6], power: 4.5 },
      { at: [0, -3, 4], size: [4, 2], power: 1.2 },
    ];
    for (const card of cards) {
      const material = new MeshBasicMaterial({
        color: warm
          ? new Color(1, 0.81, 0.65).multiplyScalar(card.power * 0.69)
          : new Color().setScalar(card.power),
      });
      const panel = new Mesh(geometry, material);
      panel.position.set(card.at[0], card.at[1], card.at[2]);
      panel.scale.set(card.size[0], card.size[1], 1);
      panel.lookAt(0, 0, 0);
      studio.add(panel);
    }
    const generator = new PMREMGenerator(gl);
    const target = generator.fromScene(studio, 0.025);
    const previous = {
      environment: scene.environment,
      intensity: scene.environmentIntensity,
    };
    scene.environment = target.texture;
    scene.environmentIntensity = warm ? 0.67 : 0.85;
    geometry.dispose();
    for (const panel of studio.children) {
      if (panel instanceof Mesh)
        (panel.material as MeshBasicMaterial).dispose();
    }
    generator.dispose();
    invalidate();
    return () => {
      scene.environment = previous.environment;
      scene.environmentIntensity = previous.intensity;
      target.dispose();
    };
  }, [gl, scene, invalidate, warm]);
  return (
    <>
      <ambientLight intensity={warm ? 0.34 : 0.25} />
      <directionalLight position={[-3.5, 5, 6]} intensity={warm ? 1.18 : 1.8} />
      <directionalLight position={[4, 1, 2]} intensity={warm ? 0.38 : 0.65} />
      <directionalLight position={[1, 4, -4]} intensity={warm ? 1.35 : 1.6} />
    </>
  );
}
