import {
  useEffect,
  useMemo,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";
import { latestWriter } from "shell/latestWriter";
import {
  decodeLayout,
  encodeLayout,
  layerOnLayout,
  LAYOUT_KEY,
  shouldSaveLayout,
} from "shell/layout";
import { manifestById } from "shell/manifest";
import { emptyShell, type ShellSnapshot } from "shell/model";
import {
  openShellStore,
  resetShellData,
  type StorageDriver,
} from "shell/storage";

const displaySize = (): { height: number; width: number } => ({
  height: window.innerHeight || 900,
  width: window.innerWidth || 1600,
});

export const useShellStorage = (
  paused: boolean,
  shell: ShellSnapshot,
  setShell: Dispatch<SetStateAction<ShellSnapshot>>
): {
  resetLayout: () => Promise<void>;
  resetStorage: () => Promise<void>;
  store: StorageDriver | undefined;
} => {
  const [store, setStore] = useState<StorageDriver>();
  const [ready, setReady] = useState(false);
  const saveLayout = useMemo(
    () => store && latestWriter((bytes) => store.write(LAYOUT_KEY, bytes)),
    [store]
  );

  useEffect(() => {
    let cancel = false;

    openShellStore()
      .then(async (driver) => {
        if (cancel) return;

        setStore(driver);

        try {
          const bytes = await driver.read(LAYOUT_KEY);

          if (cancel) return;

          const restored = decodeLayout(bytes, displaySize(), manifestById);

          setShell((current) => layerOnLayout(restored, current));
        } catch {
          // an unreadable layout leaves the current desktop on screen
        }

        if (cancel) return;

        setReady(true);
      })
      .catch(() => {
        if (!cancel) setReady(true);
      });

    return () => {
      cancel = true;
    };
  }, [setShell]);

  useEffect(() => {
    if (!saveLayout || !shouldSaveLayout(ready, paused)) return;

    const bytes = encodeLayout(shell);

    if (bytes) saveLayout(bytes);
  }, [paused, ready, saveLayout, shell]);

  const resetLayout = async (): Promise<void> => {
    setShell(emptyShell());

    if (!store) return;

    try {
      await store.remove(LAYOUT_KEY);
    } catch {
      // the in-memory desktop is already clear
    }
  };

  const resetStorage = async (): Promise<void> => {
    setShell(emptyShell());

    if (!store) return;

    try {
      await resetShellData(store);
    } catch {
      // the in-memory desktop is already clear
    }
  };

  return { resetLayout, resetStorage, store };
};
