import loadWapm from "components/apps/Terminal/loadWapm";

const mockTransform = jest.fn();

jest.mock("@wasmer/wasm-transformer", () => ({
  lowerI64Imports: (wasm: Uint8Array): unknown => mockTransform([...wasm]),
}));
jest.mock("wasi-js", () => ({ default: jest.fn() }));

const WASM = [0, 97, 115, 109];
const ATOM = [
  4, 37, 0, 0, 0, 0, 0, 0, 0, 4, 0, 0, 0, 0, 0, 0, 0, 97, 116, 111, 109,
];

const load = async (command: string, file: number[]): Promise<jest.Mock> => {
  const fetchMock = jest.fn((url: string) =>
    Promise.resolve(
      url === "https://a.com/file"
        ? { arrayBuffer: () => Promise.resolve(Uint8Array.from(file).buffer) }
        : {
            json: () =>
              Promise.resolve({
                data: {
                  getPackage: {
                    versions: [
                      {
                        distribution: {
                          piritaDownloadUrl: "https://a.com/file",
                        },
                      },
                    ],
                  },
                },
              }),
          }
    )
  );

  globalThis.fetch = fetchMock as unknown as typeof fetch;
  await loadWapm([command], jest.fn(), jest.fn());

  return fetchMock;
};

describe("wapm packages", () => {
  test("cuts the module out of the package", async () => {
    await load("cowsay", [9, 0, 97, ...WASM, 1, 2, 3, ...ATOM, 0, 97]);

    expect(mockTransform).toHaveBeenLastCalledWith([...WASM, 1, 2, 3]);
  });

  test("keeps a module which ends in the start of a magic number", async () => {
    await load("cowsay", [...WASM, 1, 2, 4]);

    expect(mockTransform).toHaveBeenLastCalledWith([...WASM, 1, 2, 4]);
  });

  test("sends the typed name as data, not as part of the query", async () => {
    const name = 'a") { id } other: getPackage(name: "b';
    const fetchMock = await load(name, WASM);
    const [, { body }] = fetchMock.mock.calls[0] as [string, { body: string }];
    const { query, variables } = JSON.parse(body) as {
      query: string;
      variables: unknown;
    };

    expect(query).not.toContain("other");
    expect(variables).toStrictEqual({ name });
  });
});
