import { useCallback, useEffect, useRef } from "react";
import { useFileSystem } from "contexts/fileSystem";
import { type EmscriptenFS } from "contexts/fileSystem/useAsyncFs";

type EmscriptenMounter = (FS?: EmscriptenFS, fsName?: string) => Promise<void>;

const useEmscriptenMount = (): EmscriptenMounter => {
  const { mountEmscriptenFs, unMapFs, updateFolder } = useFileSystem();
  const mounted = useRef(false);
  const mountName = useRef("");
  const unMount = useCallback(
    (name: string): void => {
      unMapFs(name, true)
        .then(() => updateFolder("/", undefined, name))
        .catch(() => {
          // Ignore error during unmounting
        });
    },
    [unMapFs, updateFolder]
  );

  useEffect(() => {
    mounted.current = true;

    return () => {
      mounted.current = false;

      if (mountName.current) {
        unMount(mountName.current);
        mountName.current = "";
      }
    };
  }, [unMount]);

  return useCallback(
    async (FS?: EmscriptenFS, fsName?: string): Promise<void> => {
      if (!FS) return;

      let name = "";

      try {
        name = await mountEmscriptenFs(FS, fsName);
      } catch {
        // Ignore error during mounting
      }

      if (name && mounted.current) {
        updateFolder("/", name);
        mountName.current = name;
      } else if (name) {
        // The app was closed while its file system was still mounting
        unMount(name);
      }
    },
    [mountEmscriptenFs, unMount, updateFolder]
  );
};

export default useEmscriptenMount;
