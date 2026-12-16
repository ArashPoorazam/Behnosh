"use client";

import type { KeyboardEvent } from "react";
import { dadliFlavors, posterUrl } from "@/lib/showcase";
import styles from "./flavor-selector.module.css";

export function FlavorSelector({
  selected,
  onSelect,
  shelf = false,
}: {
  selected: number;
  onSelect: (index: number) => void;
  shelf?: boolean;
}) {
  function navigate(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const count = dadliFlavors.length;
    let next: number;
    switch (event.key) {
      case "ArrowLeft":
        next = (index + 1) % count;
        break;
      case "ArrowRight":
        next = (index - 1 + count) % count;
        break;
      case "Home":
        next = 0;
        break;
      case "End":
        next = count - 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    onSelect(next);
    const tab = event.currentTarget.parentElement?.children[next];
    if (tab instanceof HTMLButtonElement) tab.focus({ preventScroll: shelf });
  }

  return (
    <div
      className={shelf ? "dadli-shelf" : styles.options}
      role="tablist"
      aria-label="انتخاب طعم دادلی"
    >
      {dadliFlavors.map((flavor, index) => (
        <button
          key={flavor.id}
          type="button"
          id={`flavor-tab-${index}`}
          role="tab"
          aria-label={flavor.name}
          title={shelf ? undefined : flavor.name}
          aria-selected={index === selected}
          aria-controls="flavor-panel"
          tabIndex={index === selected ? 0 : -1}
          className={shelf ? "dadli-shelf-slot" : styles.option}
          onClick={() => onSelect(index)}
          onKeyDown={(event) => navigate(event, index)}
        >
          {!shelf && (
            <img
              src={posterUrl(`dadli-${flavor.id}`)}
              alt=""
              width={72}
              height={90}
            />
          )}
        </button>
      ))}
    </div>
  );
}
