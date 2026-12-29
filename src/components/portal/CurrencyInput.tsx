"use client";

import { useRef, type InputHTMLAttributes } from "react";

/**
 * Formats a non-negative number (or numeric string) with dot thousands separators
 * (e.g. 1500000 -> "1.500.000"). Returns "" when empty or 0.
 */
export function formatDotThousands(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === "") return "";
  const digits =
    typeof value === "number"
      ? Number.isFinite(value) && value > 0
        ? String(Math.round(value))
        : ""
      : value.replace(/\D/g, "").replace(/^0+(?=\d)/, "");
  if (!digits || digits === "0") return "";
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

/**
 * Parses a dot-formatted digit string into a clean non-negative integer number.
 */
export function parseDotThousands(raw: string): number {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return 0;
  const parsed = Number.parseInt(digits, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

export interface CurrencyInputProps
  extends Omit<
    InputHTMLAttributes<HTMLInputElement>,
    "type" | "value" | "onChange" | "inputMode"
  > {
  value: number | undefined;
  onValueChange: (nextValue: number) => void;
  /** Optional prefix symbol rendered inside the input wrapper (e.g. "Rp"). */
  showPrefix?: boolean;
}

export function CurrencyInput({
  value,
  onValueChange,
  showPrefix = false,
  className = "",
  placeholder = "",
  disabled,
  ...rest
}: CurrencyInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const displayValue = formatDotThousands(value);

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const raw = e.target.value;
    const caretPos = e.target.selectionStart ?? raw.length;
    const digitsBeforeCaret = raw.slice(0, caretPos).replace(/\D/g, "").length;

    const numeric = parseDotThousands(raw);
    const formatted = formatDotThousands(numeric);
    onValueChange(numeric);

    // Restore caret position cleanly after React re-renders the formatted value
    requestAnimationFrame(() => {
      const el = inputRef.current;
      if (!el || document.activeElement !== el) return;
      if (digitsBeforeCaret === 0 || !formatted) {
        el.setSelectionRange(0, 0);
        return;
      }
      let seenDigits = 0;
      let nextCaret = formatted.length;
      for (let i = 0; i < formatted.length; i += 1) {
        if (/\d/.test(formatted[i] ?? "")) {
          seenDigits += 1;
        }
        if (seenDigits >= digitsBeforeCaret) {
          nextCaret = i + 1;
          break;
        }
      }
      el.setSelectionRange(nextCaret, nextCaret);
    });
  }

  const inputEl = (
    <input
      ref={inputRef}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      value={displayValue}
      onChange={handleChange}
      placeholder={placeholder}
      disabled={disabled}
      className={
        showPrefix
          ? `${className} pl-8`.trim()
          : className
      }
      {...rest}
    />
  );

  if (!showPrefix) {
    return inputEl;
  }

  return (
    <div className="relative w-full">
      <span
        aria-hidden="true"
        className="p-t11 p-muted pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 font-medium"
      >
        Rp
      </span>
      {inputEl}
    </div>
  );
}
