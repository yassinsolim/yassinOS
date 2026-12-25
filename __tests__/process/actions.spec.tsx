import { act, type FC, memo, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  ProcessProvider,
  useProcessActions,
  useProcesses,
} from "contexts/process";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

describe("process actions", () => {
  test("action consumers do not re-render when processes change", () => {
    let actionRenders = 0;
    let stateRenders = 0;
    let openApp: ((id: string) => void) | undefined;

    const ActionsOnly: FC = memo(() => {
      const { open } = useProcessActions();

      actionRenders += 1;
      useEffect(() => {
        openApp = open;
      }, [open]);

      return <span />;
    });
    const Subscriber: FC = memo(() => {
      useProcesses();
      stateRenders += 1;

      return <span />;
    });
    const root = createRoot(document.createElement("div"));

    act(() =>
      root.render(
        <ProcessProvider>
          <ActionsOnly />
          <Subscriber />
        </ProcessProvider>
      )
    );

    const [actionsBefore, stateBefore] = [actionRenders, stateRenders];

    act(() => openApp?.("FileExplorer"));

    expect(stateRenders).toBeGreaterThan(stateBefore);
    expect(actionRenders).toBe(actionsBefore);

    act(() => root.unmount());
  });
});
