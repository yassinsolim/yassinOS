/* eslint-disable @typescript-eslint/require-await -- act waits for updates when given an async function */
import { act } from "react";
import { createRoot } from "react-dom/client";
import Page from "components/apps/PDF/Page";
import { readPdfText } from "components/apps/PDF/functions";

const mockArgument = jest.fn();
const mockComponentWindow = document.createElement("div");

jest.mock("contexts/process", () => ({
  useProcesses: () => ({
    argument: mockArgument,
    processes: { PDF: { componentWindow: mockComponentWindow } },
  }),
}));
jest.mock("utils/functions", () => ({ loadFiles: () => Promise.resolve() }));

describe("current PDF page", () => {
  type Entry = Pick<
    IntersectionObserverEntry,
    "intersectionRatio" | "isIntersecting"
  > & { height: number };
  let intersect = (_entry: Entry): void => undefined;

  beforeEach(async () => {
    mockArgument.mockClear();
    Object.assign(globalThis, {
      IS_REACT_ACT_ENVIRONMENT: true,
      IntersectionObserver: class {
        public disconnect = jest.fn();

        public observe = jest.fn();

        public constructor(callback: IntersectionObserverCallback) {
          intersect = ({ height, ...entry }) =>
            callback(
              [
                {
                  ...entry,
                  intersectionRect: { height },
                  rootBounds: { height: 400 },
                } as IntersectionObserverEntry,
              ],
              this as unknown as IntersectionObserver
            );
        }
      },
    });
    await act(async () =>
      createRoot(document.createElement("div")).render(
        <Page element={document.createElement("div")} id="PDF" page={3} />
      )
    );
  });

  test("is updated once a zoomed page fills the window", () => {
    // 10% of a page which is 10 times as tall as the window
    intersect({ height: 100, intersectionRatio: 0.025, isIntersecting: false });

    expect(mockArgument).not.toHaveBeenCalled();

    intersect({ height: 400, intersectionRatio: 0.1, isIntersecting: false });
    intersect({ height: 400, intersectionRatio: 0.1, isIntersecting: false });

    expect(mockArgument).toHaveBeenCalledTimes(1);
    expect(mockArgument).toHaveBeenCalledWith("PDF", "page", 3);
  });
});

describe("PDF text", () => {
  const destroy = jest.fn();
  const loadPdf = (promise: Promise<unknown>): void => {
    Object.assign(window, {
      pdfjsLib: {
        GlobalWorkerOptions: {},
        getDocument: () => ({ destroy, promise }),
      },
    });
  };

  beforeEach(() => destroy.mockClear());

  test("keeps the pages apart and stops the worker", async () => {
    loadPdf(
      Promise.resolve({
        getPage: (page: number) =>
          Promise.resolve({
            getTextContent: () =>
              Promise.resolve({ items: [{ str: "page" }, { str: `${page}` }] }),
          }),
        numPages: 2,
      })
    );

    expect(await readPdfText(Buffer.from(""))).toBe("page 1\npage 2");
    expect(destroy).toHaveBeenCalledTimes(1);
  });

  test("stops the worker when the file is malformed", async () => {
    loadPdf(Promise.reject(new Error("Invalid PDF structure")));

    expect(await readPdfText(Buffer.from(""))).toBe("");
    expect(destroy).toHaveBeenCalledTimes(1);
  });
});
