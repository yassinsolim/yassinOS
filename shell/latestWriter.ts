// Two writes to one key can finish in either order. This runs them one at a
// time and skips any version that a newer one replaced while it waited.
export const latestWriter = (
  write: (bytes: Uint8Array) => Promise<void>
): ((bytes: Uint8Array) => void) => {
  let waiting: Uint8Array | undefined;
  let writing = false;

  const drain = async (): Promise<void> => {
    writing = true;

    while (waiting) {
      const bytes = waiting;

      waiting = undefined;

      try {
        // eslint-disable-next-line no-await-in-loop
        await write(bytes);
      } catch {
        // a failed write leaves the current desktop on screen
      }
    }

    writing = false;
  };

  return (bytes) => {
    waiting = bytes;

    if (!writing) drain();
  };
};
