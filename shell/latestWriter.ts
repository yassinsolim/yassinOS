// Two writes to one key can finish in either order. This runs them one at a
// time and skips any version that a newer one replaced while it waited.
export const latestWriter = (
  write: (bytes: Uint8Array) => Promise<void>
): ((bytes: Uint8Array) => void) => {
  let waiting: Uint8Array | undefined;
  let writing = false;

  const writeNext = (): void => {
    if (writing || !waiting) return;

    const bytes = waiting;
    // a failed write leaves the current desktop on screen
    const done = (): void => {
      writing = false;
      writeNext();
    };

    waiting = undefined;
    writing = true;
    write(bytes).then(done, done);
  };

  return (bytes) => {
    waiting = bytes;
    writeNext();
  };
};
