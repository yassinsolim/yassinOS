import { contextFactoryWithActions } from "contexts/contextFactory";
import useProcessContextState from "contexts/process/useProcessContextState";

const { Provider, useActions, useContext } = contextFactoryWithActions(
  useProcessContextState
);

export {
  Provider as ProcessProvider,
  useActions as useProcessActions,
  useContext as useProcesses,
};
