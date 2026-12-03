"use client";

import { useCallback, useRef, type FormEvent, type KeyboardEvent, type RefObject } from "react";

const ADVANCEABLE_SELECTOR = [
  'input:not([type="hidden"]):not([type="submit"]):not([type="button"]):not([type="reset"]):not(:disabled)',
  "select:not(:disabled)",
  "textarea:not(:disabled)",
  '[data-auto-advance="include"]:not(:disabled)',
].join(", ");

function isControlVisible(el: HTMLElement): boolean {
  if (el.dataset.autoAdvance === "skip") return false;
  if (el.tabIndex < 0) return false;
  if (el.offsetParent === null && getComputedStyle(el).position !== "fixed") {
    return false;
  }
  return true;
}

function getControlValue(el: HTMLElement): string {
  if (
    el instanceof HTMLInputElement ||
    el instanceof HTMLSelectElement ||
    el instanceof HTMLTextAreaElement
  ) {
    return el.value;
  }
  return "1";
}

function isRequiredAndEmpty(el: HTMLElement): boolean {
  const isRequired =
    el.hasAttribute("required") ||
    el.getAttribute("aria-required") === "true" ||
    el.dataset.requiredField === "true";
  if (!isRequired) return false;
  return getControlValue(el).trim().length === 0;
}

/**
 * Provides smooth keyboard & discrete-selection auto-advance ("auto enter") across form fields:
 * - Pressing Enter on a filled/optional input or select advances focus to the next field.
 * - Picking a select option (via click or Enter) or picking a calendar date via pointer advances
 *   automatically to the next field and scrolls it cleanly into view.
 */
export function useFormAutoAdvance(
  formRef: RefObject<HTMLFormElement | null>,
  options: { submitOnLastEnter?: boolean } = {}
) {
  const lastKeyDownTimeRef = useRef(0);
  const arrowNavigatingSelectRef = useRef<HTMLSelectElement | null>(null);

  const focusNextField = useCallback(
    (currentEl: HTMLElement): boolean => {
      const form = formRef.current;
      if (!form) return false;
      if (isRequiredAndEmpty(currentEl)) return false;

      const controls = Array.from(
        form.querySelectorAll<HTMLElement>(ADVANCEABLE_SELECTOR)
      ).filter(isControlVisible);

      const currentIdx = controls.indexOf(currentEl);
      if (currentIdx === -1) return false;

      const nextEl = controls[currentIdx + 1];
      if (!nextEl) return false;

      nextEl.focus({ preventScroll: true });
      nextEl.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
        inline: "nearest",
      });

      if (nextEl instanceof HTMLInputElement && nextEl.type === "number") {
        nextEl.select();
      }
      return true;
    },
    [formRef]
  );

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLFormElement>) => {
      const target = event.target;
      if (!(target instanceof HTMLElement)) return;

      if (target instanceof HTMLSelectElement) {
        if (event.key === "ArrowUp" || event.key === "ArrowDown") {
          arrowNavigatingSelectRef.current = target;
          return;
        }
        if (event.key === "Enter" || event.key === "Escape") {
          arrowNavigatingSelectRef.current = null;
        }
      }

      if (
        event.key !== "Enter" ||
        event.shiftKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey
      ) {
        lastKeyDownTimeRef.current = Date.now();
        return;
      }

      if (
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLButtonElement
      ) {
        return;
      }

      // Let tag input add a tag when non-empty; advance to next field when empty.
      if (
        target instanceof HTMLInputElement &&
        target.dataset.tagInput === "true" &&
        target.value.trim().length > 0
      ) {
        return;
      }

      if (isRequiredAndEmpty(target)) {
        event.preventDefault();
        return;
      }

      const form = formRef.current;
      if (!form) return;

      const controls = Array.from(
        form.querySelectorAll<HTMLElement>(ADVANCEABLE_SELECTOR)
      ).filter(isControlVisible);
      const currentIdx = controls.indexOf(target);

      if (
        options.submitOnLastEnter &&
        currentIdx !== -1 &&
        currentIdx === controls.length - 1
      ) {
        // Allow native form submission on the final control (e.g. Login password field).
        return;
      }

      if (currentIdx !== -1 && currentIdx < controls.length - 1) {
        event.preventDefault();
        focusNextField(target);
      }
    },
    [focusNextField, formRef, options.submitOnLastEnter]
  );

  const handlePointerDown = useCallback(() => {
    arrowNavigatingSelectRef.current = null;
  }, []);

  const handleChange = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      const target = event.target;
      if (!(target instanceof HTMLElement)) return;

      if (target instanceof HTMLSelectElement) {
        if (arrowNavigatingSelectRef.current === target) {
          return;
        }
        if (target.value.trim().length === 0) return;
        window.requestAnimationFrame(() => {
          focusNextField(target);
        });
        return;
      }

      if (
        target instanceof HTMLInputElement &&
        target.type === "date" &&
        /^\d{4}-\d{2}-\d{2}$/.test(target.value) &&
        Date.now() - lastKeyDownTimeRef.current > 250
      ) {
        window.requestAnimationFrame(() => {
          focusNextField(target);
        });
      }
    },
    [focusNextField]
  );

  return {
    handleKeyDown,
    handlePointerDown,
    handleChange,
    focusNextField,
  };
}
