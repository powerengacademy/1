import type * as React from 'react';

/**
 * Keyboard support for a custom radiogroup built from role="radio" buttons (WAI-ARIA
 * radiogroup pattern). Returns roving `tabIndex` (only the selected — or first — radio is
 * tabbable) and an `onKeyDown` that moves selection with the arrow keys + Home/End, focusing
 * the new radio. The container must have role="radiogroup" and each option role="radio".
 */
export function useRadioGroupKeys<T extends string>(
  values: readonly T[],
  selected: T | null,
  onSelect: (value: T) => void,
) {
  function focusRadioAt(index: number, fromEl: HTMLElement) {
    const group = fromEl.closest('[role="radiogroup"]');
    const radios = group?.querySelectorAll<HTMLElement>('[role="radio"]');
    radios?.[index]?.focus();
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLElement>, value: T) {
    const i = values.indexOf(value);
    if (i < 0) return;
    let next = -1;
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') next = (i + 1) % values.length;
    else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') next = (i - 1 + values.length) % values.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = values.length - 1;
    else return;
    e.preventDefault();
    const target = values[next];
    if (target !== undefined) {
      onSelect(target);
      focusRadioAt(next, e.currentTarget);
    }
  }

  function tabIndex(value: T): 0 | -1 {
    if (selected === value) return 0;
    if (selected === null && values[0] === value) return 0;
    return -1;
  }

  return { onKeyDown, tabIndex };
}
