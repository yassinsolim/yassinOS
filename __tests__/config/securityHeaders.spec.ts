import serveConfig from "public/serve.json";

// Next.js only provides webpack inside its own build
jest.mock("webpack", () => ({}), { virtual: true });

type Header = { key: string; value: string };
type NextHeaders = {
  headers: () => Promise<{ headers: Header[]; source: string }[]>;
};

const loadNextHeaders = async (
  nodeEnv: "development" | "production"
): Promise<Record<string, string>> => {
  const env = process.env as Record<string, string | undefined>;
  const { NODE_ENV: originalEnv } = env;

  env.NODE_ENV = nodeEnv;

  try {
    let config: NextHeaders | undefined;

    jest.isolateModules(() => {
      config = jest.requireActual<NextHeaders>("../../next.config.js");
    });

    const rules = (await config?.headers()) ?? [];
    const { headers = [] } =
      rules.find(({ source }) => source === "/:path*") ?? {};

    return Object.fromEntries(headers.map(({ key, value }) => [key, value]));
  } finally {
    env.NODE_ENV = originalEnv;
  }
};

const EXPECTED = {
  "Content-Security-Policy": "frame-ancestors 'self' https://yassin.app",
  "Cross-Origin-Embedder-Policy": "credentialless",
  "Cross-Origin-Opener-Policy": "same-origin",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Strict-Transport-Security": "max-age=63072000; includeSubDomains",
  "X-Content-Type-Options": "nosniff",
};

describe("security headers", () => {
  it("are sent for every path of the static export", () => {
    const rule = serveConfig.headers.find(({ source }) => source === "**");

    expect(
      Object.fromEntries(
        (rule?.headers ?? []).map(({ key, value }) => [key, value])
      )
    ).toEqual(EXPECTED);
  });

  it("match in the production Next.js config", async () => {
    await expect(loadNextHeaders("production")).resolves.toEqual(EXPECTED);
  });

  it("let local http parents frame the dev server without pinning it to https", async () => {
    const headers = await loadNextHeaders("development");

    expect(headers["Content-Security-Policy"]).toBe(
      "frame-ancestors 'self' https://yassin.app http:"
    );
    expect(headers["X-Content-Type-Options"]).toBe("nosniff");
    expect(headers).not.toHaveProperty("Strict-Transport-Security");
  });
});
