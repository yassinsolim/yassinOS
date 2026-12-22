import Menu from "components/system/Menu";
import { contextFactoryWithActions } from "contexts/contextFactory";
import useMenuContextState from "contexts/menu/useMenuContextState";

const { Provider, useActions, useContext } = contextFactoryWithActions(
  useMenuContextState,
  <Menu />
);

export {
  Provider as MenuProvider,
  useContext as useMenu,
  useActions as useMenuActions,
};
