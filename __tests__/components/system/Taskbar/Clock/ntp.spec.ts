import { getNtpAdjustedTime } from "components/system/Taskbar/Clock/ntp";

describe("network time", () => {
  test("polls again after a failed request", async () => {
    jest.useFakeTimers({ now: 1_000_000 });

    const fetchTime = jest
      .fn()
      .mockRejectedValueOnce(new Error("Offline"))
      .mockResolvedValue({ json: () => Promise.resolve({ now: 2000 }) });

    globalThis.fetch = fetchTime;

    expect(getNtpAdjustedTime().getTime()).toBe(1_000_000);

    await jest.advanceTimersByTimeAsync(300_000);

    expect(fetchTime).toHaveBeenCalledTimes(2);
    expect(getNtpAdjustedTime().getTime()).toBe(2_000_000);

    jest.useRealTimers();
  });
});
