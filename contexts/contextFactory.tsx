import { createContext, memo, useContext } from "react";

const contextFactory = <T,>(
  useContextState: () => T,
  ContextComponent?: React.JSX.Element
): {
  Provider: React.MemoExoticComponent<FC>;
  useContext: () => T;
} => {
  const Context = createContext(Object.create(null) as T);

  return {
    Provider: memo<FC>(({ children }) => (
      <Context value={useContextState()}>
        {children}
        {ContextComponent}
      </Context>
    )),
    useContext: () => useContext(Context),
  };
};

export default contextFactory;

/**
 * Adds a second context holding only the state's stable `actions`, so
 * components that just call them don't re-render when the state changes.
 */
export const contextFactoryWithActions = <T extends { actions: object }>(
  useContextState: () => T,
  ContextComponent?: React.JSX.Element
): {
  Provider: React.MemoExoticComponent<FC>;
  useActions: () => T["actions"];
  useContext: () => T;
} => {
  const Context = createContext(Object.create(null) as T);
  const ActionsContext = createContext(Object.create(null) as T["actions"]);

  return {
    Provider: memo<FC>(({ children }) => {
      const state = useContextState();

      return (
        <ActionsContext value={state.actions}>
          <Context value={state}>
            {children}
            {ContextComponent}
          </Context>
        </ActionsContext>
      );
    }),
    useActions: () => useContext(ActionsContext),
    useContext: () => useContext(Context),
  };
};
