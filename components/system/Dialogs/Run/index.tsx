import { join } from "path";
import { memo, useCallback, useLayoutEffect, useRef, useState } from "react";
import { parseCommand } from "components/apps/Terminal/functions";
import useCloseOnEscape from "components/system/Dialogs/useCloseOnEscape";
import { type ComponentProcessProps } from "components/system/Apps/RenderComponent";
import StyledRun from "components/system/Dialogs/Run/StyledRun";
import StyledButton from "components/system/Dialogs/StyledButton";
import {
  getProcessByFileExtension,
  getShortcutInfo,
} from "components/system/Files/FileEntry/functions";
import useFileDrop from "components/system/Files/FileManager/useFileDrop";
import { useFileSystem } from "contexts/fileSystem";
import { useProcesses } from "contexts/process";
import processDirectory from "contexts/process/directory";
import { useSession } from "contexts/session";
import {
  DESKTOP_PATH,
  ICON_PATH,
  PACKAGE_DATA,
  PREVENT_SCROLL,
  SHORTCUT_EXTENSION,
} from "utils/constants";
import { getExtension, haltEvent, notFound } from "utils/functions";
import { getIpfsFileName, getIpfsResource } from "utils/ipfs";
import { spawnSheep } from "utils/spawnSheep";
import Icon from "styles/common/Icon";
import { ADDRESS_INPUT_PROPS } from "components/apps/FileExplorer/AddressBar";

const OPEN_ID = "open";

export const resourceAliasMap: Record<string, string> = {
  cmd: "Terminal",
  code: "MonacoEditor",
  dos: "JSDOS",
  explorer: "FileExplorer",
  monaco: "MonacoEditor",
  mspaint: "Paint",
  vlc: "VideoPlayer",
};

const MESSAGE = `Type the name of a program, folder, document, or Internet resource, and ${PACKAGE_DATA.alias} will open it for you.`;

const utilCommandMap: Record<string, () => void> = {
  esheep: spawnSheep,
  sheep: spawnSheep,
};

const findProcess = (name: string): string | undefined => {
  const lowerName = name.toLowerCase();
  const program = (resourceAliasMap[lowerName] || name).toLowerCase();

  return Object.entries(processDirectory).find(
    ([processName, { dialogProcess }]) =>
      !dialogProcess && processName.toLowerCase() === program
  )?.[0];
};

const Run: FC<ComponentProcessProps> = ({ id }) => {
  const {
    open,
    closeWithTransition,
    processes: { Run: runProcess } = {},
  } = useProcesses();
  const { createPath, exists, lstat, readFile, updateFolder } = useFileSystem();
  const { foregroundId, runHistory, setRunHistory, updateRecentFiles } =
    useSession();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isInputFocused, setIsInputFocused] = useState(true);
  const [isEmptyInput, setIsEmptyInput] = useState(!runHistory[0]);
  const [running, setRunning] = useState(false);
  const checkIsEmpty: React.KeyboardEventHandler | React.ChangeEventHandler =
    useCallback(
      ({ target }: React.KeyboardEvent | React.ChangeEvent): void =>
        setIsEmptyInput(!(target as HTMLInputElement)?.value),
      []
    );
  const closeOnEscape = useCloseOnEscape(id);
  const downloadIpfsFile = useCallback(
    async (ipfsUrl: string): Promise<string> => {
      const ipfsData = await getIpfsResource(ipfsUrl);
      const fileName = await createPath(
        await getIpfsFileName(ipfsUrl, ipfsData),
        DESKTOP_PATH,
        ipfsData
      );

      await updateFolder(DESKTOP_PATH, fileName);

      return join(DESKTOP_PATH, fileName);
    },
    [createPath, updateFolder]
  );
  const openWith = useCallback(
    (pid: string, url: string): void => {
      open(pid, { url });
      if (url) updateRecentFiles(url, pid);
    },
    [open, updateRecentFiles]
  );
  const openPath = useCallback(
    async (
      path: string,
      browserUrl: string,
      program?: string
    ): Promise<boolean> => {
      if ((await lstat(path)).isDirectory()) {
        open("FileExplorer", { url: path }, "");

        return true;
      }

      if (program) {
        const pid = findProcess(program);

        if (pid) openWith(pid, pid === "Browser" ? browserUrl : path);
        else notFound(program);

        return Boolean(pid);
      }

      const extension = getExtension(path);

      if (extension === SHORTCUT_EXTENSION) {
        const { pid, url } = getShortcutInfo(await readFile(path));

        if (pid) openWith(pid, url);
      } else {
        const pid = getProcessByFileExtension(extension) || "OpenWith";

        openWith(pid, pid === "Browser" ? browserUrl : path);
      }

      return true;
    },
    [lstat, open, openWith, readFile]
  );
  const openResource = useCallback(
    async (resource: string): Promise<boolean> => {
      if (await exists(resource)) return openPath(resource, resource);

      const [program, ...args] = parseCommand(resource);
      const target = args.length > 0 ? args.join(" ") : program;
      const targetProgram = args.length > 0 ? program : undefined;

      if (target.startsWith("nostr:")) {
        open("Messenger", { url: target });

        return true;
      }

      if (target.startsWith("ipfs://")) {
        return openPath(await downloadIpfsFile(target), target, targetProgram);
      }

      if (await exists(target)) return openPath(target, target, targetProgram);

      const pid = findProcess(program);

      if (pid) {
        open(pid, target === program ? undefined : { url: target });

        return true;
      }

      const utilCommand = utilCommandMap[resource.toLowerCase()];

      if (utilCommand) {
        utilCommand();

        return true;
      }

      notFound(resource);

      return false;
    },
    [downloadIpfsFile, exists, open, openPath]
  );
  const runResource = useCallback(
    async (resource?: string) => {
      if (!resource) return;

      let opened = false;

      setRunning(true);

      try {
        opened = await openResource(resource);
      } catch {
        notFound(resource);
      }

      setRunning(false);

      if (opened) {
        setRunHistory((currentRunHistory) =>
          currentRunHistory[0] === resource
            ? currentRunHistory
            : [resource, ...currentRunHistory]
        );
        closeWithTransition(id);
      }
    },
    [closeWithTransition, id, openResource, setRunHistory]
  );

  useLayoutEffect(() => {
    // The input can't keep the focus while it's disabled
    if (foregroundId === id && !running) {
      inputRef.current?.focus(PREVENT_SCROLL);
      if (inputRef.current?.value) inputRef.current?.select();
    }
  }, [foregroundId, id, running]);

  useLayoutEffect(() => {
    if (runProcess?.url && inputRef.current) {
      inputRef.current.value = `${inputRef.current.value.trimEnd()} ${
        runProcess.url
      }`.trim();
      setIsEmptyInput(false);
    }
  }, [runProcess?.url]);

  return (
    <StyledRun
      {...useFileDrop({ id })}
      onContextMenu={(event) => {
        if (!(event.target instanceof HTMLInputElement)) {
          haltEvent(event);
        }
      }}
      {...closeOnEscape}
    >
      <figure>
        <Icon alt="Run" imgSize={32} src={`${ICON_PATH}/run.webp`} />
        <figcaption>{MESSAGE}</figcaption>
      </figure>
      <div>
        <label htmlFor={OPEN_ID}>Open:</label>
        <div>
          <input
            ref={inputRef}
            defaultValue={runHistory[0]}
            disabled={running}
            id={OPEN_ID}
            onBlurCapture={({ relatedTarget }) => {
              const isControl =
                relatedTarget instanceof HTMLButtonElement ||
                relatedTarget instanceof HTMLSelectElement;

              if (
                !isControl &&
                (!runProcess?.componentWindow ||
                  runProcess.componentWindow.contains(relatedTarget))
              ) {
                inputRef.current?.focus(PREVENT_SCROLL);
              } else {
                setIsInputFocused(false);
              }
            }}
            onChange={
              checkIsEmpty as React.ChangeEventHandler<HTMLInputElement>
            }
            onFocusCapture={() => setIsInputFocused(true)}
            onKeyDownCapture={({ key }) => {
              if (key === "Enter") runResource(inputRef.current?.value.trim());
            }}
            onKeyUp={
              checkIsEmpty as React.KeyboardEventHandler<HTMLInputElement>
            }
            {...ADDRESS_INPUT_PROPS}
          />
          <select
            aria-label="Run history"
            disabled={runHistory.length === 0}
            name="addressHistory"
            onChange={({ target }) => {
              if (inputRef.current) {
                inputRef.current.value = target.value;
                setIsEmptyInput(false);
              }
            }}
            onClick={({ target }) => {
              if (
                target instanceof HTMLSelectElement &&
                target.selectedIndex !== -1
              ) {
                // eslint-disable-next-line no-param-reassign
                target.selectedIndex = -1;
              }
            }}
          >
            {runHistory.map((entry, index) => (
              // eslint-disable-next-line react/no-array-index-key
              <option key={`${entry}-${index}`} value={entry}>
                {entry}
              </option>
            ))}
          </select>
        </div>
      </div>
      <nav>
        <StyledButton
          className={isInputFocused ? "focus" : ""}
          disabled={isEmptyInput || running}
          onClick={() => runResource(inputRef.current?.value.trim())}
        >
          OK
        </StyledButton>
        <StyledButton
          disabled={running}
          onClick={() => closeWithTransition(id)}
        >
          Cancel
        </StyledButton>
      </nav>
    </StyledRun>
  );
};

export default memo(Run);
