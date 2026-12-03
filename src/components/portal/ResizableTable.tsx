"use client";

import type { CSSProperties, PointerEvent as ReactPointerEvent, ReactNode } from "react";
import { useCallback, useState } from "react";

export function useResizableColumns(
  initialWeights: readonly number[],
  minWidth = 64
) {
  const [customWidths, setCustomWidths] = useState<number[] | null>(null);
  const totalInitial = initialWeights.reduce((sum, w) => sum + w, 0) || 1;

  const defaultPercentWidths = initialWeights.map(
    (w) => `${((w / totalInitial) * 100).toFixed(4)}%`
  );

  const startResize = useCallback(
    (colIndex: number, event: ReactPointerEvent<HTMLDivElement>) => {
      event.preventDefault();
      event.stopPropagation();

      const tableEl = event.currentTarget.closest("table");
      const currentThs = tableEl
        ? Array.from(tableEl.querySelectorAll("thead th"))
        : [];
      const measuredWidths =
        currentThs.length === initialWeights.length
          ? currentThs.map((th) =>
              Math.max(minWidth, Math.round(th.getBoundingClientRect().width))
            )
          : [...initialWeights];

      const baseWidths = customWidths ?? measuredWidths;
      const startX = event.clientX;
      const startWidth = baseWidths[colIndex] ?? minWidth;

      const handlePointerMove = (moveEvent: PointerEvent) => {
        const delta = moveEvent.clientX - startX;
        const nextWidth = Math.max(minWidth, Math.round(startWidth + delta));
        setCustomWidths((prev) => {
          const base = prev ? [...prev] : [...baseWidths];
          base[colIndex] = nextWidth;
          return base;
        });
      };

      const handlePointerUp = () => {
        window.removeEventListener("pointermove", handlePointerMove);
        window.removeEventListener("pointerup", handlePointerUp);
      };

      window.addEventListener("pointermove", handlePointerMove);
      window.addEventListener("pointerup", handlePointerUp);
    },
    [customWidths, initialWeights, minWidth]
  );

  const resetColumn = useCallback(
    (colIndex: number) => {
      setCustomWidths((prev) => {
        if (!prev) return null;
        const total = prev.reduce((s, w) => s + w, 0);
        const target = Math.max(
          minWidth,
          Math.round(((initialWeights[colIndex] ?? 100) / totalInitial) * total)
        );
        const updated = [...prev];
        updated[colIndex] = target;
        const allDefault = updated.every((w, i) => {
          const ideal = ((initialWeights[i] ?? 100) / totalInitial) * total;
          return Math.abs(w - ideal) <= 2;
        });
        return allDefault ? null : updated;
      });
    },
    [initialWeights, minWidth, totalInitial]
  );

  const colWidths = customWidths
    ? customWidths.map((w) => `${w}px`)
    : defaultPercentWidths;

  const customTotalWidth = customWidths
    ? customWidths.reduce((sum, w) => sum + w, 0)
    : null;

  return {
    colWidths,
    customTotalWidth,
    defaultMinWidth: totalInitial,
    startResize,
    resetColumn,
  };
}

export function TableColGroup({ widths }: { widths: readonly string[] }) {
  return (
    <colgroup>
      {widths.map((w, idx) => (
        <col key={idx} style={{ width: w }} />
      ))}
    </colgroup>
  );
}

interface ResizableThProps {
  index: number;
  onStartResize: (colIndex: number, e: ReactPointerEvent<HTMLDivElement>) => void;
  onReset: (colIndex: number) => void;
  className?: string;
  style?: CSSProperties;
  resizable?: boolean;
  stickyLeft?: boolean;
  children: ReactNode;
}

export function ResizableTh({
  index,
  onStartResize,
  onReset,
  className = "",
  style,
  resizable = true,
  stickyLeft = false,
  children,
}: ResizableThProps) {
  return (
    <th
      className={`${stickyLeft ? "p-sticky-col-head" : "relative"} select-none truncate ${className}`}
      style={style}
    >
      {children}
      {resizable && (
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize column width"
          title="Drag to resize column (double-click to reset)"
          onPointerDown={(e) => onStartResize(index, e)}
          onDoubleClick={() => onReset(index)}
          className="p-col-resizer"
        />
      )}
    </th>
  );
}
