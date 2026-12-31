import { getIpfsFileName, getIpfsResource } from "utils/ipfs";

// Both packages only have ESM exports, which Jest doesn't resolve
jest.mock(
  "multiformats",
  () => ({ CID: { parse: (cid: string) => ({ toV1: () => cid }) } }),
  { virtual: true }
);
jest.mock(
  "file-type",
  () => ({ fileTypeFromBuffer: () => Promise.resolve({ ext: "png" }) }),
  { virtual: true }
);

const setGatewaysAvailable = (available: boolean): void => {
  window.Image = jest.fn(() => {
    const listeners: Record<string, () => void> = {};

    return {
      addEventListener: (type: string, listener: () => void) => {
        listeners[type] = listener;
      },
      set src(_src: string) {
        listeners[available ? "load" : "error"]();
      },
    };
  }) as unknown as typeof window.Image;
};

// jsdom has no `Response`
class MockResponse {
  public readonly ok: boolean;

  public constructor(
    private readonly body: number[],
    public readonly status = 200
  ) {
    this.ok = status === 200;
  }

  public arrayBuffer(): Promise<ArrayBuffer> {
    return Promise.resolve(new Uint8Array(this.body).buffer);
  }
}

describe("IPFS resources", () => {
  const fetchResource = jest.fn();

  beforeEach(() => {
    fetchResource.mockReset();
    window.fetch = fetchResource;
    Object.assign(globalThis, { Response: MockResponse });
  });

  test("doesn't load the current page without a gateway", async () => {
    setGatewaysAvailable(false);

    await expect(getIpfsResource("ipfs://cid")).rejects.toThrow("gateway");
    expect(fetchResource).not.toHaveBeenCalled();
  });

  test("isn't an error page", async () => {
    setGatewaysAvailable(true);
    fetchResource.mockResolvedValue(new MockResponse([1], 504));

    await expect(getIpfsResource("ipfs://cid")).rejects.toThrow("504");
  });

  test("is loaded from another gateway after a network failure", async () => {
    setGatewaysAvailable(true);
    fetchResource
      .mockRejectedValueOnce(
        new TypeError("NetworkError when attempting to fetch resource.")
      )
      .mockResolvedValue(new MockResponse([1, 2]));

    expect([...(await getIpfsResource("ipfs://cid"))]).toStrictEqual([1, 2]);

    const [[firstUrl], [secondUrl]] = fetchResource.mock.calls as string[][];

    expect(firstUrl).not.toBe(secondUrl);
  });

  test.each([
    ["ipfs://cid?filename=photo.png", "photo.png"],
    ["ipfs://cid?filename=../../System/photo.png", "photo.png"],
    ["ipfs://cid?filename=..", "cid.png"],
  ])("%s is saved as %s", async (url, fileName) => {
    expect(await getIpfsFileName(url, Buffer.from(""))).toBe(fileName);
  });
});
