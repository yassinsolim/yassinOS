/* eslint-disable @typescript-eslint/require-await -- act waits for updates when given an async function */
import { act, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  HistoryProvider,
  useHistoryContext,
} from "components/apps/Messenger/HistoryContext";

const mockReadFile = jest.fn();
const mockWriteFile = jest.fn();

jest.mock("contexts/fileSystem", () => ({
  useFileSystem: () => ({ readFile: mockReadFile, writeFile: mockWriteFile }),
}));

const SeeEvent: FC = () => {
  const { setSeenEventIds } = useHistoryContext();

  useEffect(() => {
    setSeenEventIds((currentIds) => [...currentIds, "new"]);
  }, [setSeenEventIds]);

  return <div />;
};

test("keeps the saved seen events when one is seen before they load", async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

  let finishReading: ((file: Buffer) => void) | undefined;

  mockReadFile.mockReturnValue(
    new Promise<Buffer>((resolve) => {
      finishReading = resolve;
    })
  );

  const root = createRoot(document.createElement("div"));

  await act(async () =>
    root.render(
      <HistoryProvider>
        <SeeEvent />
      </HistoryProvider>
    )
  );

  expect(mockWriteFile).not.toHaveBeenCalled();

  await act(async () => finishReading?.(Buffer.from('["saved"]')));

  const [, savedIds] = mockWriteFile.mock.lastCall as [string, string];

  expect(new Set(JSON.parse(savedIds) as string[])).toEqual(
    new Set(["new", "saved"])
  );

  await act(async () => root.unmount());
});
