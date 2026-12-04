"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { ArrowsInSimple, ArrowsOutSimple } from "@phosphor-icons/react";

interface ChartFullscreenContextValue {
  expandedChartId: string | null;
  setExpandedChartId: (id: string | null) => void;
  hostEl: HTMLDivElement | null;
}

const ChartFullscreenContext =
  createContext<ChartFullscreenContextValue | null>(null);

interface ChartFullscreenWorkspaceProps {
  resetKey: string;
  className?: string;
  children: ReactNode;
}

export function ChartFullscreenWorkspace({
  resetKey,
  className = "relative flex min-w-0 flex-1 flex-col overflow-hidden",
  children,
}: ChartFullscreenWorkspaceProps) {
  const [expandedState, setExpandedState] = useState<{
    id: string;
    resetKey: string;
  } | null>(null);
  const [hostEl, setHostEl] = useState<HTMLDivElement | null>(null);

  const expandedChartId =
    expandedState && expandedState.resetKey === resetKey
      ? expandedState.id
      : null;

  const setExpandedChartId = useCallback(
    (id: string | null) => {
      setExpandedState(id ? { id, resetKey } : null);
    },
    [resetKey]
  );

  useEffect(() => {
    if (!expandedChartId) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setExpandedState(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [expandedChartId]);

  return (
    <ChartFullscreenContext.Provider
      value={{ expandedChartId, setExpandedChartId, hostEl }}
    >
      <div className={className}>
        {children}

        {/* Confined overlay inside the right workspace pane so desktop sidebar remains visible */}
        <div
          ref={setHostEl}
          aria-hidden={!expandedChartId}
          className={
            expandedChartId
              ? "absolute inset-0 z-30 flex flex-col p-4 sm:p-6"
              : "pointer-events-none absolute inset-0 z-30 opacity-0"
          }
          style={
            expandedChartId
              ? { backgroundColor: "var(--p-bg)" }
              : undefined
          }
        />
      </div>
    </ChartFullscreenContext.Provider>
  );
}

interface ExpandableChartFrameProps {
  chartId?: string;
  ariaLabel: string;
  className?: string;
  expandedClassName?: string;
  children: (ctx: {
    isExpanded: boolean;
    toggleExpanded: () => void;
    closeExpanded: () => void;
  }) => ReactNode;
}

export function ExpandableChartFrame({
  chartId,
  ariaLabel,
  className = "p-card flex flex-col justify-between p-5 sm:p-6",
  expandedClassName = "p-card flex h-full min-h-0 w-full flex-col justify-between p-5 sm:p-7",
  children,
}: ExpandableChartFrameProps) {
  const autoId = useId();
  const resolvedId = chartId ?? autoId;
  const ctx = useContext(ChartFullscreenContext);

  const isExpanded = Boolean(
    ctx && ctx.hostEl && ctx.expandedChartId === resolvedId
  );

  const toggleExpanded = useCallback(() => {
    if (!ctx) return;
    ctx.setExpandedChartId(
      ctx.expandedChartId === resolvedId ? null : resolvedId
    );
  }, [ctx, resolvedId]);

  const closeExpanded = useCallback(() => {
    ctx?.setExpandedChartId(null);
  }, [ctx]);

  const content = (
    <section
      aria-label={ariaLabel}
      data-chart-expanded={isExpanded ? "true" : "false"}
      className={isExpanded ? expandedClassName : className}
    >
      {children({ isExpanded, toggleExpanded, closeExpanded })}
    </section>
  );

  if (isExpanded && ctx?.hostEl) {
    return createPortal(content, ctx.hostEl);
  }

  return content;
}

interface ChartExpandButtonProps {
  isExpanded: boolean;
  onToggle: () => void;
  label?: string;
}

export function ChartExpandButton({
  isExpanded,
  onToggle,
  label = "chart",
}: ChartExpandButtonProps) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={isExpanded}
      aria-label={
        isExpanded ? `Exit focus mode for ${label}` : `Expand ${label}`
      }
      title={isExpanded ? "Exit focus view (Esc)" : "Focus view"}
      className={
        isExpanded
          ? "p-btn-sm inline-flex shrink-0 cursor-pointer items-center gap-1.5"
          : "inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full border transition-colors hover:bg-[var(--p-surface-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p-accent)]"
      }
      style={
        isExpanded
          ? undefined
          : {
              borderColor: "var(--p-border)",
              color: "var(--p-charcoal)",
              backgroundColor: "var(--p-surface)",
            }
      }
    >
      {isExpanded ? (
        <>
          <ArrowsInSimple size={14} weight="bold" aria-hidden="true" />
          <span>Exit Focus</span>
        </>
      ) : (
        <ArrowsOutSimple size={14} aria-hidden="true" />
      )}
    </button>
  );
}
