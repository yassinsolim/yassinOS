import { getMountUrl } from "contexts/fileSystem/core";
import { type Mount } from "contexts/fileSystem/useAsyncFs";

describe("getMountUrl", () => {
  const mount = {} as Mount;
  const mounts = {
    "/": mount,
    "/Drive": mount,
    "/Drive/Archive": mount,
  };

  test("finds the innermost mount of a path", () => {
    expect(getMountUrl("/Drive/Archive/file.txt", mounts)).toBe(
      "/Drive/Archive"
    );
    expect(getMountUrl("/Drive/file.txt", mounts)).toBe("/Drive");
    expect(getMountUrl("/Drive/Archive 2/file.txt", mounts)).toBe("/Drive");
    expect(getMountUrl("/Users/file.txt", mounts)).toBeUndefined();
  });
});
