import { useMemo } from "react";
import { useProcesses } from "contexts/process";
import { type Processes } from "contexts/process/types";
import { useSession } from "contexts/session";

export const getNextFocusableId = (
  id: string,
  stackOrder: string[],
  processes: Processes
): string =>
  stackOrder.find((stackId) => {
    const process = processes[stackId];

    // The stack can still hold ids of processes that are already gone
    return (
      stackId !== id && process && !process.closing && !process.minimized
    );
  }) || "";

const useNextFocusable = (id: string): string => {
  const { stackOrder = [] } = useSession();
  const { processes } = useProcesses();

  return useMemo(
    () => getNextFocusableId(id, stackOrder, processes),
    [id, processes, stackOrder]
  );
};

export default useNextFocusable;
