import { useEffect } from "react";
import { getNextFocusableId } from "components/system/Window/useNextFocusable";
import { useProcesses } from "contexts/process";
import { useSession } from "contexts/session";

/**
 * Hands focus to the next window when the focused one is closed by anything
 * other than its own close button (Alt+F4, an app quitting, a taskbar menu).
 */
const useForegroundRecovery = (): void => {
  const { processes } = useProcesses();
  const {
    foregroundId,
    removeFromStack,
    setForegroundId,
    stackOrder = [],
  } = useSession();

  useEffect(() => {
    if (!processes[foregroundId]?.closing) return;

    removeFromStack(foregroundId);
    setForegroundId(
      getNextFocusableId(foregroundId, stackOrder, processes)
    );
  }, [
    foregroundId,
    processes,
    removeFromStack,
    setForegroundId,
    stackOrder,
  ]);
};

export default useForegroundRecovery;
