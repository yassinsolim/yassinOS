import { act, type FC } from "react";
import { createRoot } from "react-dom/client";
import { useSearch } from "utils/search";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

jest.mock("contexts/fileSystem", () => {
  const fileSystem = {
    readFile: () => Promise.resolve(Buffer.from("")),
    rootFs: undefined,
  };

  return { useFileSystem: () => fileSystem };
});

const flush = async (): Promise<void> => {
  await act(async () => {
    const { promise, resolve } = Promise.withResolvers<void>();

    setTimeout(resolve, 0);
    await promise;
  });
};

describe("search results", () => {
  test("a slow lookup for an older term does not replace newer results", async () => {
    const { promise: indexLoaded, resolve: releaseIndex } =
      Promise.withResolvers<void>();
    const index = {
      search: (term: string) => [{ ref: `/${term}`, score: 1 }],
      toJSON: () => ({}),
    };

    Object.assign(window, {
      lunr: Object.assign(() => index, { Index: { load: () => index } }),
    });
    Object.assign(globalThis, {
      fetch: () =>
        indexLoaded.then(() => ({
          text: () => Promise.resolve(JSON.stringify({ paths: [] })),
        })),
    });

    let refs: string[] = [];
    const Results: FC<{ term: string }> = ({ term }) => {
      refs = useSearch(term).map(({ ref }) => ref);

      return <span />;
    };
    const root = createRoot(document.createElement("div"));

    await act(() => Promise.resolve(root.render(<Results term="old" />)));
    await act(() => Promise.resolve(root.render(<Results term="" />)));

    releaseIndex();
    await flush();

    expect(refs).toEqual([]);

    act(() => root.unmount());
  });
});
