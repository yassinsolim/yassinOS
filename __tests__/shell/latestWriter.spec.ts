import { latestWriter } from "shell/latestWriter";

type Bytes = Uint8Array;

const bytes = (value: number): Bytes => Uint8Array.from([value]);

// a write that stays in flight until the test resolves it
const deferred = (): {
  promise: Promise<void>;
  reject: () => void;
  resolve: () => void;
} => Promise.withResolvers<void>();

describe("latestWriter", () => {
  test("writes one at a time and skips what a newer call replaced", async () => {
    const writes: Bytes[] = [];
    const firstWrite = deferred();
    const write = jest.fn((value: Bytes): Promise<void> => {
      writes.push(value);
      // the first write only finishes when the test resolves it
      return writes.length === 1 ? firstWrite.promise : Promise.resolve();
    });

    const writer = latestWriter(write);

    writer(bytes(1));
    // the first write starts and takes the only slot
    expect(write).toHaveBeenCalledTimes(1);

    // while it is in flight, both later calls only replace the waiting value
    writer(bytes(2));
    writer(bytes(3));
    expect(write).toHaveBeenCalledTimes(1);

    firstWrite.resolve();
    await firstWrite.promise;

    expect(writes).toEqual([bytes(1), bytes(3)]);
    expect(write).toHaveBeenCalledTimes(2);
  });

  test("a failed write still continues the queue", async () => {
    const writes: Bytes[] = [];
    const write = jest.fn((value: Bytes): Promise<void> => {
      writes.push(value);
      return value === bytes(1)
        ? Promise.reject(new Error("quota"))
        : Promise.resolve();
    });

    const writer = latestWriter(write);
    writer(bytes(1));
    writer(bytes(2));

    // let the rejected promise settle
    await new Promise((resolve) => {
      setTimeout(resolve, 0);
    });

    expect(writes).toEqual([bytes(1), bytes(2)]);
    expect(write).toHaveBeenCalledTimes(2);
  });

  test("an idle writer starts on the call", () => {
    const write = jest.fn((_: Bytes): Promise<void> => Promise.resolve());
    const writer = latestWriter(write);

    writer(bytes(7));

    expect(write).toHaveBeenCalledTimes(1);
  });
});
