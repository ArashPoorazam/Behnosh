"use client";

import { useEffect } from "react";
import { useThree } from "@react-three/fiber";
import { Mesh, MeshStandardMaterial, type Object3D } from "three";

/** Preserve small print at grazing angles while retaining the GLTF loader cache. */
export function useProductTextures(scene: Object3D) {
  const gl = useThree((state) => state.gl);
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => {
    const anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
    scene.traverse((object) => {
      if (!(object instanceof Mesh)) return;
      const materials = Array.isArray(object.material)
        ? object.material
        : [object.material];
      for (const material of materials) {
        if (!(material instanceof MeshStandardMaterial) || !material.map)
          continue;
        if (material.map.anisotropy === anisotropy) continue;
        material.map.anisotropy = anisotropy;
        material.map.needsUpdate = true;
      }
    });
    invalidate();
  }, [gl, scene, invalidate]);
}
