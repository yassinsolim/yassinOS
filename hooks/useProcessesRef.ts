import { useProcessActions } from "contexts/process";
import { type Processes } from "contexts/process/types";

export const useProcessesRef = (): React.RefObject<Processes> =>
  useProcessActions().processesRef;
