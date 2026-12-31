import { useCallback, useRef } from "react";
import { TRANSITIONS_IN_MILLISECONDS } from "utils/constants";

const MAX_MOVES = 12;

const useDoubleClick = (
  handler: React.MouseEventHandler,
  singleClick = false
): { onClick: React.MouseEventHandler } => {
  const forgetFirstClick = useRef<() => void>(undefined);
  const onClick: React.MouseEventHandler = useCallback(
    (event) => {
      const runHandler = (): void => {
        event.stopPropagation();
        handler(event);
      };

      if (singleClick) {
        runHandler();
      } else if (forgetFirstClick.current) {
        forgetFirstClick.current();
        runHandler();
      } else {
        const { target } = event;
        let moveCount = 0;
        let timer = 0;
        const onPointerMove = (): void => {
          if (moveCount >= MAX_MOVES) forgetFirstClick.current?.();
          else moveCount += 1;
        };

        forgetFirstClick.current = () => {
          clearTimeout(timer);
          target.removeEventListener("pointermove", onPointerMove);
          forgetFirstClick.current = undefined;
        };
        timer = window.setTimeout(
          forgetFirstClick.current,
          TRANSITIONS_IN_MILLISECONDS.DOUBLE_CLICK
        );
        target.addEventListener("pointermove", onPointerMove, {
          passive: true,
        });
      }
    },
    [handler, singleClick]
  );

  return { onClick };
};

export default useDoubleClick;
