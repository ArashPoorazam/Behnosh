import { useEffect, useState } from "react";

export function useScrollVisibility(pathname: string, enabled = true) {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    if (!enabled) return;
    setVisible(true);
    let last = Math.max(0, window.scrollY);
    let accumulated = 0;

    const onScroll = () => {
      const next = Math.max(0, window.scrollY);
      const delta = next - last;
      accumulated =
        Math.sign(delta) === Math.sign(accumulated)
          ? accumulated + delta
          : delta;
      if (next < 80 || accumulated < -12) setVisible(true);
      else if (accumulated > 24) setVisible(false);
      last = next;
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [enabled, pathname]);

  return visible;
}
