import { basename, extname } from "path";
import { useEffect, useState } from "react";
import { type RufflePlayer } from "components/apps/Ruffle/types";
import { type ContainerHookProps } from "components/system/Apps/AppContainer";
import useTitle from "components/system/Window/useTitle";
import { useFileSystem } from "contexts/fileSystem";
import { useProcesses } from "contexts/process";
import { loadFiles } from "utils/functions";

const useRuffle = ({
  containerRef,
  id,
  setLoading,
  url,
}: ContainerHookProps): void => {
  const {
    argument,
    linkElement,
    processes: { [id]: { libs = [] } = {} } = {},
  } = useProcesses();
  const [player, setPlayer] = useState<RufflePlayer>();
  const { appendFileToTitle } = useTitle(id);
  const { readFile } = useFileSystem();

  useEffect(() => {
    let isUnmounted = false;

    loadFiles(libs).then(() => {
      if (window.RufflePlayer && !isUnmounted) {
        window.RufflePlayer.config = {
          allowScriptAccess: false,
          autoplay: "on",
          backgroundColor: "#000000",
          letterbox: "on",
          menu: false,
          polyfills: false,
          preloader: false,
          unmuteOverlay: "hidden",
        };

        setPlayer(window.RufflePlayer.newest().createPlayer());
      }
    });

    return () => {
      isUnmounted = true;
    };
  }, [libs]);

  useEffect(() => {
    if (containerRef.current && player) {
      containerRef.current.append(player);
      linkElement(id, "peekElement", player);
      argument(id, "play", () => {
        player.play();
        argument(id, "paused", false);
      });
      argument(id, "pause", () => {
        player.pause();
        argument(id, "paused", true);
      });
      player.addEventListener("click", () =>
        argument(id, "paused", !player?.isPlaying)
      );
    }

    return () => player?.remove();
  }, [argument, containerRef, id, linkElement, player]);

  useEffect(() => {
    let isStale = false;
    const loadFlash = async (): Promise<void> => {
      containerRef.current?.classList.remove("drop");

      try {
        const data = await readFile(url);

        if (!isStale) await player?.load({ data });
      } finally {
        if (!isStale) {
          setLoading(false);
          appendFileToTitle(basename(url, extname(url)));
        }
      }
    };

    if (containerRef.current && player) {
      if (url) {
        loadFlash().catch(() => {
          // Ruffle handles error reporting
        });
      } else {
        containerRef.current.classList.add("drop");
        setLoading(false);
      }
    }

    return () => {
      isStale = true;
    };
  }, [appendFileToTitle, containerRef, player, readFile, setLoading, url]);
};

export default useRuffle;
