import { basename } from "path";
import { useEffect, useRef } from "react";
import { type ContainerHookProps } from "components/system/Apps/AppContainer";
import { useProcesses } from "contexts/process";
import {
  bufferToUrl,
  cleanUpBufferUrl,
  haltEvent,
  loadFiles,
} from "utils/functions";
import { useFileSystem } from "contexts/fileSystem";
import useTitle from "components/system/Window/useTitle";
import useIsolatedContentWindow from "hooks/useIsolatedContentWindow";

const useTic80 = ({
  containerRef,
  id,
  setLoading,
  url,
}: ContainerHookProps): void => {
  const { processes: { [id]: { closing, libs = [] } = {} } = {} } =
    useProcesses();
  const { readFile } = useFileSystem();
  const loadedUrl = useRef<string>(undefined);
  const cartUrl = useRef("");
  const { appendFileToTitle } = useTitle(id);
  const getContentWindow = useIsolatedContentWindow(
    id,
    containerRef,
    undefined,
    "canvas { image-rendering: pixelated; }",
    true
  );

  useEffect(() => {
    let isStale = false;
    const loadComputer = async (): Promise<void> => {
      const cart = url ? await readFile(url) : undefined;

      if (isStale) return;

      const contentWindow = getContentWindow?.();

      if (!contentWindow) return;

      loadedUrl.current = url;
      setLoading(true);

      if (cartUrl.current) cleanUpBufferUrl(cartUrl.current);

      cartUrl.current = cart ? bufferToUrl(cart) : "";

      const canvas = contentWindow.document.querySelector(
        "#canvas"
      ) as HTMLCanvasElement;

      canvas.addEventListener("contextmenu", haltEvent);

      contentWindow.Module = {
        arguments: cartUrl.current ? [`${cartUrl.current}?e=.tic`] : undefined,
        canvas,
        postRun: () => setLoading(false),
      };

      await loadFiles(libs, undefined, undefined, undefined, contentWindow);

      if (url && url === loadedUrl.current) appendFileToTitle(basename(url));
    };

    if (getContentWindow && !closing && url !== loadedUrl.current) {
      loadComputer().catch(() => {
        // Don't wait forever for a cartridge which can't be read
        if (!isStale) setLoading(false);
      });
    }

    return () => {
      isStale = true;
    };
  }, [
    appendFileToTitle,
    closing,
    getContentWindow,
    libs,
    readFile,
    setLoading,
    url,
  ]);

  useEffect(
    () => () => {
      if (cartUrl.current) cleanUpBufferUrl(cartUrl.current);
    },
    []
  );
};

export default useTic80;
