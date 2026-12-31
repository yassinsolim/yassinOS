import { type Props, type RndResizeCallback } from "react-rnd";
import { type DraggableEventHandler } from "react-draggable";
import { useCallback, useEffect, useMemo, useRef } from "react";
import rndDefaults, {
  RESIZING_DISABLED,
  RESIZING_ENABLED,
} from "components/system/Window/RndWindow/rndDefaults";
import useDraggable from "components/system/Window/RndWindow/useDraggable";
import useResizable from "components/system/Window/RndWindow/useResizable";
import { isWindowOutsideBounds } from "components/system/Window/functions";
import { useProcesses } from "contexts/process";
import { useSession } from "contexts/session";
import { getWindowViewport, pxToNum } from "utils/functions";

const enableIframeCapture = (enable = true): void =>
  document.querySelectorAll("iframe").forEach((iframe) => {
    // eslint-disable-next-line no-param-reassign
    iframe.style.pointerEvents = enable ? "initial" : "none";
  });

const useRnd = (id: string): Props => {
  const {
    processes: {
      [id]: {
        allowResizing = true,
        autoSizing = false,
        lockAspectRatio = false,
        maximized = false,
      } = {},
    },
  } = useProcesses();
  const { setWindowStates } = useSession();
  const [size, setSize] = useResizable(id, autoSizing);
  const [position, setPosition] = useDraggable(id, size);
  const iframeCaptureDisabled = useRef(false);
  const toggleIframeCapture = useCallback((enable: boolean) => {
    iframeCaptureDisabled.current = !enable;
    enableIframeCapture(enable);
  }, []);
  // once it's moving the window gets a layer of its own that the compositor
  // just moves, rather than it and all it uncovers being repainted every frame
  const onDrag: DraggableEventHandler = useCallback(
    (_event, { node }) => node.style.setProperty("will-change", "transform"),
    []
  );
  const onDragStop: DraggableEventHandler = useCallback(
    (_event, { node, x, y }) => {
      node.style.removeProperty("will-change");
      toggleIframeCapture(true);

      const newPosition = { x, y };

      if (
        !isWindowOutsideBounds(
          { position: newPosition, size },
          getWindowViewport(),
          true
        )
      ) {
        setPosition(newPosition);
        setWindowStates((currentWindowStates) => ({
          ...currentWindowStates,
          [id]: {
            ...currentWindowStates[id],
            position: newPosition,
          },
        }));
      }
    },
    [id, setPosition, setWindowStates, size, toggleIframeCapture]
  );
  const onResizeStop: RndResizeCallback = useCallback(
    (
      _event,
      _direction,
      { style: { height, width, transform } },
      _delta,
      resizePosition
    ) => {
      const [, x, y] =
        /translate\((-?\d+)px, (-?\d+)px\)/.exec(transform) || [];
      const newPosition =
        typeof x === "string" && typeof y === "string"
          ? { x: pxToNum(x), y: pxToNum(y) }
          : resizePosition;

      toggleIframeCapture(true);

      const newSize = { height: pxToNum(height), width: pxToNum(width) };

      if (newPosition.y < 0) {
        newSize.height += newPosition.y;
        newPosition.y = 0;
      }

      if (
        !isWindowOutsideBounds(
          { position: newPosition, size: newSize },
          getWindowViewport(),
          true
        )
      ) {
        setSize(newSize);
        setPosition(newPosition);
        setWindowStates((currentWindowStates) => ({
          ...currentWindowStates,
          [id]: {
            ...currentWindowStates[id],
            position: newPosition,
            size: newSize,
          },
        }));
      }
    },
    [id, setPosition, setSize, setWindowStates, toggleIframeCapture]
  );
  const disableIframeCapture = useCallback(
    () => toggleIframeCapture(false),
    [toggleIframeCapture]
  );
  const enableResizing = useMemo(
    () => (allowResizing && !maximized ? RESIZING_ENABLED : RESIZING_DISABLED),
    [allowResizing, maximized]
  );

  // a window that closes mid-drag never gets its stop event
  useEffect(
    () => () => {
      if (iframeCaptureDisabled.current) enableIframeCapture();
    },
    []
  );

  return {
    disableDragging: maximized,
    enableResizing,
    lockAspectRatio,
    onDrag,
    onDragStart: disableIframeCapture,
    onDragStop,
    onResizeStart: disableIframeCapture,
    onResizeStop,
    position,
    size,
    ...rndDefaults,
  };
};

export default useRnd;
