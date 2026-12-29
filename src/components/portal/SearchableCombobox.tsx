"use client";

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { createPortal } from "react-dom";
import { CaretDown, Check, MagnifyingGlass, X } from "@phosphor-icons/react";

export interface SearchableComboboxOption {
  value: string;
  label?: string;
  subtitle?: string;
  badge?: string;
  badgeTone?: "contract" | "ok" | "warn" | "muted";
}

export interface SearchableComboboxProps {
  id?: string;
  value: string;
  /** Called strictly when the user types or clears text — never auto-fills sibling fields. */
  onChange: (nextValue: string) => void;
  /** Called strictly when the user explicitly picks an option from the dropdown list. */
  onSelectOption?: (option: SearchableComboboxOption) => void;
  options: readonly SearchableComboboxOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  ariaLabel?: string;
  className?: string;
  disabled?: boolean;
  dataRequiredField?: boolean;
}

interface PopoverCoords {
  top: number;
  left: number;
  width: number;
  maxHeight: number;
  openUpward: boolean;
}

const POPOVER_MAX_HEIGHT = 248;
const POPOVER_MIN_WIDTH = 250;

export function SearchableCombobox({
  id,
  value,
  onChange,
  onSelectOption,
  options,
  placeholder = "Type or choose...",
  searchPlaceholder = "Search list...",
  emptyText = "No matching options.",
  ariaLabel,
  className = "p-field-pill",
  disabled = false,
  dataRequiredField = false,
}: SearchableComboboxProps) {
  const listboxId = useId();
  const wrapperRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [useMainValueFilter, setUseMainValueFilter] = useState(false);
  const [highlightedIdx, setHighlightedIdx] = useState(-1);
  const [coords, setCoords] = useState<PopoverCoords>({
    top: 0,
    left: 0,
    width: POPOVER_MIN_WIDTH,
    maxHeight: POPOVER_MAX_HEIGHT,
    openUpward: false,
  });

  const activeFilter = useMainValueFilter ? value : searchQuery;

  const filteredOptions = useMemo(() => {
    const q = activeFilter.trim().toLowerCase();
    if (!q) return options;
    return options.filter((opt) => {
      const hay = [opt.value, opt.label, opt.subtitle, opt.badge]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [options, activeFilter]);

  function updatePosition() {
    const el = wrapperRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const vh = window.innerHeight;
    const vw = window.innerWidth;
    const width = Math.min(Math.max(rect.width, POPOVER_MIN_WIDTH), vw - 16);
    const left = Math.max(8, Math.min(rect.left, vw - width - 8));
    const spaceBelow = Math.max(0, vh - rect.bottom - 12);
    const spaceAbove = Math.max(0, rect.top - 12);
    const openUpward = spaceBelow < POPOVER_MAX_HEIGHT && spaceAbove > spaceBelow;
    const availableSpace = openUpward ? spaceAbove : spaceBelow;
    const maxHeight = Math.min(POPOVER_MAX_HEIGHT, Math.max(148, availableSpace));
    const top = openUpward ? rect.top - 6 : rect.bottom + 6;
    setCoords({ top, left, width, maxHeight, openUpward });
  }

  function openDropdown(focusSearch = false, filterFromValue = false) {
    if (disabled) return;
    updatePosition();
    setSearchQuery("");
    setUseMainValueFilter(filterFromValue && value.trim().length > 0);
    setHighlightedIdx(-1);
    setIsOpen(true);
    if (focusSearch) {
      requestAnimationFrame(() => {
        searchInputRef.current?.focus();
      });
    }
  }

  function closeDropdown() {
    setIsOpen(false);
    setSearchQuery("");
    setUseMainValueFilter(false);
    setHighlightedIdx(-1);
  }

  function handlePickOption(opt: SearchableComboboxOption) {
    onChange(opt.value);
    onSelectOption?.(opt);
    closeDropdown();
    requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
  }

  useEffect(() => {
    if (!isOpen) return;

    function handleMouseDown(e: MouseEvent) {
      const target = e.target as Node | null;
      if (
        wrapperRef.current?.contains(target) ||
        popoverRef.current?.contains(target)
      ) {
        return;
      }
      closeDropdown();
    }

    function handleReposition() {
      updatePosition();
    }

    document.addEventListener("mousedown", handleMouseDown);
    window.addEventListener("resize", handleReposition);
    window.addEventListener("scroll", handleReposition, true);
    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      window.removeEventListener("resize", handleReposition);
      window.removeEventListener("scroll", handleReposition, true);
    };
  }, [isOpen]);

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Escape" && isOpen) {
      e.preventDefault();
      e.stopPropagation();
      closeDropdown();
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!isOpen) {
        openDropdown(false, false);
        setHighlightedIdx(0);
      } else {
        setHighlightedIdx((prev) =>
          filteredOptions.length === 0
            ? -1
            : (prev + 1) % filteredOptions.length
        );
      }
      return;
    }
    if (e.key === "ArrowUp" && isOpen) {
      e.preventDefault();
      setHighlightedIdx((prev) =>
        filteredOptions.length === 0
          ? -1
          : prev <= 0
            ? filteredOptions.length - 1
            : prev - 1
      );
      return;
    }
    if (e.key === "Enter" && isOpen && highlightedIdx >= 0) {
      const picked = filteredOptions[highlightedIdx];
      if (picked) {
        e.preventDefault();
        e.stopPropagation();
        handlePickOption(picked);
      }
    }
  }

  const portalContainer =
    typeof document !== "undefined"
      ? document.querySelector(".portal-theme") ?? document.body
      : null;

  const popoverStyle: CSSProperties = {
    position: "fixed",
    left: `${coords.left}px`,
    width: `${coords.width}px`,
    ...(coords.openUpward
      ? { top: `${coords.top}px`, transform: "translateY(-100%)" }
      : { top: `${coords.top}px` }),
    height: "auto",
    minHeight: 0,
    maxHeight: `${coords.maxHeight}px`,
    backgroundColor: "var(--p-surface)",
    borderColor: "var(--p-border-strong)",
    boxShadow: "0 14px 36px rgba(29, 28, 26, 0.14)",
    zIndex: 70,
  };

  const trimmedValue = value.trim();
  const hasExactMatch = options.some(
    (opt) => opt.value.toUpperCase() === trimmedValue.toUpperCase()
  );

  return (
    <div ref={wrapperRef} className="relative w-full">
      <input
        ref={inputRef}
        id={id}
        type="text"
        role="combobox"
        aria-controls={listboxId}
        aria-expanded={isOpen}
        aria-autocomplete="list"
        aria-label={ariaLabel}
        autoComplete="off"
        disabled={disabled}
        data-required-field={dataRequiredField ? "true" : undefined}
        value={value}
        onChange={(e) => {
          const nextVal = e.target.value;
          onChange(nextVal);
          if (!isOpen) {
            updatePosition();
            setIsOpen(true);
          }
          setSearchQuery("");
          setUseMainValueFilter(nextVal.trim().length > 0);
          setHighlightedIdx(-1);
        }}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        className={`${className} pr-8`.trim()}
      />

      <button
        type="button"
        tabIndex={-1}
        disabled={disabled}
        aria-label={isOpen ? "Close options" : "Open options"}
        onClick={() => {
          if (isOpen) {
            closeDropdown();
          } else {
            openDropdown(true, false);
          }
        }}
        className="p-muted absolute top-1/2 right-2 flex h-6 w-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full transition hover:text-[var(--p-ink)] disabled:cursor-default disabled:opacity-40"
      >
        <CaretDown
          size={13}
          weight="bold"
          className={`transition-transform duration-150 ${isOpen ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </button>

      {isOpen &&
        portalContainer &&
        createPortal(
          <div
            ref={popoverRef}
            className="flex flex-col overflow-hidden rounded-xl border"
            style={popoverStyle}
          >
            {/* Dedicated Search Bar inside Dropdown */}
            <div
              className="flex items-center gap-2 border-b px-2.5 py-2"
              style={{
                borderColor: "var(--p-border)",
                backgroundColor: "var(--p-accent-wash)",
              }}
            >
              <MagnifyingGlass
                size={14}
                className="p-muted shrink-0"
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                type="text"
                data-auto-advance="skip"
                value={activeFilter}
                onChange={(e) => {
                  setUseMainValueFilter(false);
                  setSearchQuery(e.target.value);
                  setHighlightedIdx(0);
                }}
                onKeyDown={handleKeyDown}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                className="p-t12 p-ink w-full bg-transparent focus:outline-none"
              />
              {activeFilter && (
                <button
                  type="button"
                  onClick={() => {
                    setUseMainValueFilter(false);
                    setSearchQuery("");
                    setHighlightedIdx(-1);
                    searchInputRef.current?.focus();
                  }}
                  aria-label="Clear search"
                  className="p-muted flex h-4 w-4 shrink-0 cursor-pointer items-center justify-center rounded-full hover:text-[var(--p-ink)]"
                >
                  <X size={11} weight="bold" aria-hidden="true" />
                </button>
              )}
            </div>

            {/* Bounded Scrollable Options List */}
            <ul
              id={listboxId}
              role="listbox"
              className="min-h-0 flex-1 overflow-y-auto py-1"
              style={{ maxHeight: `${Math.max(96, coords.maxHeight - 52)}px` }}
            >
              {filteredOptions.length === 0 ? (
                <li className="p-t12 p-muted px-3 py-3 text-center">
                  {emptyText}
                </li>
              ) : (
                filteredOptions.map((opt, idx) => {
                  const isSelected =
                    trimmedValue.toUpperCase() === opt.value.toUpperCase();
                  const isHighlighted = idx === highlightedIdx;
                  const badgeClass =
                    opt.badgeTone === "contract"
                      ? "p-badge-contract"
                      : opt.badgeTone === "ok"
                        ? "p-badge-ok"
                        : opt.badgeTone === "warn"
                          ? "p-badge-warn"
                          : "p-badge-muted";

                  return (
                    <li
                      key={`${opt.value}-${idx}`}
                      role="option"
                      aria-selected={isSelected}
                      onMouseEnter={() => setHighlightedIdx(idx)}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        handlePickOption(opt);
                      }}
                      className="flex cursor-pointer items-start justify-between gap-2 px-3 py-2 transition-colors"
                      style={{
                        backgroundColor: isHighlighted
                          ? "var(--p-accent-wash)"
                          : isSelected
                            ? "var(--p-surface-subtle)"
                            : "transparent",
                      }}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="p-t12 p-ink truncate font-medium">
                            {opt.label || opt.value}
                          </span>
                          {opt.badge && (
                            <span className={`${badgeClass} shrink-0`}>
                              {opt.badge}
                            </span>
                          )}
                        </div>
                        {opt.subtitle && (
                          <p className="p-t10 p-muted mt-0.5 truncate tabular-nums">
                            {opt.subtitle}
                          </p>
                        )}
                      </div>
                      {isSelected && (
                        <Check
                          size={13}
                          weight="bold"
                          className="mt-0.5 shrink-0"
                          style={{ color: "var(--p-accent)" }}
                          aria-hidden="true"
                        />
                      )}
                    </li>
                  );
                })
              )}
            </ul>

            {trimmedValue && !hasExactMatch && (
              <div
                className="p-t10 p-muted border-t px-3 py-1.5"
                style={{
                  borderColor: "var(--p-border)",
                  backgroundColor: "var(--p-surface-subtle)",
                }}
              >
                Keep <strong className="p-ink font-medium">&ldquo;{trimmedValue}&rdquo;</strong> as custom entry
              </div>
            )}
          </div>,
          portalContainer
        )}
    </div>
  );
}
