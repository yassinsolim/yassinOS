import { type MotionProps, useReducedMotion } from "motion/react";
import { useMemo } from "react";
import { TASKBAR_HEIGHT, TRANSITIONS_IN_SECONDS } from "utils/constants";
import { viewHeight } from "utils/functions";

const useTaskbarItemTransition = (
  maxHeight: number,
  dynamicPadding = true,
  paddingOffset = 0.5,
  heightOffset = 0.75
): MotionProps => {
  const height = useMemo(
    () => Math.min(maxHeight, viewHeight() - TASKBAR_HEIGHT),
    [maxHeight]
  );
  const taskbarItemDuration = useReducedMotion()
    ? 0
    : TRANSITIONS_IN_SECONDS.TASKBAR_ITEM;

  return {
    animate: "active",
    exit: {
      height: `${height * heightOffset}px`,
      transition: {
        duration: taskbarItemDuration / 10,
        ease: "circIn",
      },
    },
    initial: "initial",
    transition: {
      duration: taskbarItemDuration,
      ease: "circOut",
    },
    variants: {
      active: {
        height: `${height}px`,
        paddingTop: 0,
      },
      initial: {
        height: `${height * heightOffset}px`,
        paddingTop: dynamicPadding ? `${height * paddingOffset}px` : 0,
      },
    },
  };
};

export default useTaskbarItemTransition;
