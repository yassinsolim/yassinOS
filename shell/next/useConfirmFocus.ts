import { useEffect, useRef } from "react";

/**
 * Keeps keyboard focus with a confirmation step: onto its cancel button when it
 * opens or changes, and back to the button that opened it when it closes.
 * `triggerId` is the id of that button while the step is open.
 */
export const useConfirmFocus = (
  triggerId: string | undefined,
  step = triggerId
): React.RefObject<HTMLButtonElement | null> => {
  const cancelRef = useRef<HTMLButtonElement>(null);
  const lastTriggerId = useRef<string>(undefined);

  useEffect(() => {
    const openedBy = triggerId ?? lastTriggerId.current;
    const { activeElement } = document;

    lastTriggerId.current = triggerId;

    // Never take focus from something the user has since moved on to
    if (
      openedBy &&
      (!activeElement ||
        activeElement === document.body ||
        activeElement.id === openedBy)
    ) {
      const target = triggerId
        ? cancelRef.current
        : document.querySelector<HTMLElement>(`#${openedBy}`);

      target?.focus();
    }
  }, [/* effect dep */ step, triggerId]);

  return cancelRef;
};
