"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import { dadliProducts, type FruitKind } from "@/lib/showcase";

const ShowcaseCanvas = dynamic(
  async () => {
    const canvas = await import("./showcase-canvas");
    canvas.preloadDadliModels();
    return canvas.default;
  },
  { ssr: false },
);

export function DadliDisplayStage({
  asset,
  fruit,
}: {
  asset: string;
  fruit: FruitKind;
}) {
  const [available, setAvailable] = useState(false);
  const [ready, setReady] = useState(false);
  const [still, setStill] = useState(true);
  const [visible, setVisible] = useState(true);
  const onReady = useCallback(() => setReady(true), []);
  const onError = useCallback(() => setAvailable(false), []);

  useEffect(() => {
    let probe: WebGL2RenderingContext | null = null;
    try {
      probe = document.createElement("canvas").getContext("webgl2");
    } catch {
      return;
    }
    if (!probe) return;
    probe.getExtension("WEBGL_lose_context")?.loseContext();
    setAvailable(true);

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updateMotion = () => setStill(motion.matches);
    const updateVisibility = () => setVisible(!document.hidden);
    updateMotion();
    updateVisibility();
    motion.addEventListener("change", updateMotion);
    document.addEventListener("visibilitychange", updateVisibility);
    return () => {
      motion.removeEventListener("change", updateMotion);
      document.removeEventListener("visibilitychange", updateVisibility);
    };
  }, []);

  return (
    <div
      className="dadli-display-stage"
      data-ready={available && ready}
      data-asset={asset}
      data-fruit={fruit}
      aria-hidden="true"
    >
      {available && (
        <ShowcaseCanvas
          products={dadliProducts}
          activeAsset={asset}
          fruit={fruit}
          dadliSpotlight
          active={visible}
          still={still}
          onReady={onReady}
          onError={onError}
        />
      )}
    </div>
  );
}
