import { contextFactoryWithActions } from "contexts/contextFactory";
import useSessionContextState from "contexts/session/useSessionContextState";

const { Provider, useActions, useContext } = contextFactoryWithActions(
  useSessionContextState
);

export {
  Provider as SessionProvider,
  useContext as useSession,
  useActions as useSessionActions,
};
