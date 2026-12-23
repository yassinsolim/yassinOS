import { useEffect, useRef, useState } from "react";
import {
  decodePreferences,
  emptyPreferences,
  encodePreferences,
  SESSION_PREF_KEY,
  type SessionPreferences,
} from "shell/session";
import { openShellStore, type StorageDriver } from "shell/storage";

const persist = (
  store: StorageDriver | undefined,
  prefs: SessionPreferences
): void => {
  const bytes = encodePreferences(prefs);

  if (!store || !bytes) return;

  store.write(SESSION_PREF_KEY, bytes).catch(() => {
    // the choice still applies for this visit
  });
};

export const useSessionPrefs = (): {
  prefs: SessionPreferences;
  save: (change: Partial<SessionPreferences>) => void;
} => {
  const [prefs, setPrefs] = useState(emptyPreferences);
  const storeRef = useRef<StorageDriver>(undefined);
  const changesRef = useRef<Partial<SessionPreferences>>({});

  useEffect(() => {
    let cancel = false;

    openShellStore()
      .then(async (driver) => {
        if (cancel) return;

        let stored = emptyPreferences();

        try {
          stored = decodePreferences(await driver.read(SESSION_PREF_KEY));
        } catch {
          // an unreadable file starts from empty preferences
        }

        if (cancel) return;

        storeRef.current = driver;

        // what changed while storage was opening wins, field by field
        const loaded = { ...stored, ...changesRef.current };

        setPrefs(loaded);

        if (Object.keys(changesRef.current).length > 0) persist(driver, loaded);
      })
      .catch(() => {
        // the picker still opens when storage fails
      });

    return () => {
      cancel = true;
    };
  }, []);

  const save = (change: Partial<SessionPreferences>): void => {
    const next = { ...prefs, ...change };

    changesRef.current = { ...changesRef.current, ...change };
    setPrefs(next);
    persist(storeRef.current, next);
  };

  return { prefs, save };
};
