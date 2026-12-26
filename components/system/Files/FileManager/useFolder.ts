import { basename, dirname, extname, join, relative } from "path";
import {
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { type AsyncZipOptions, type AsyncZippable } from "fflate";
import { type ApiError } from "browserfs/dist/node/core/api_error";
import type Stats from "browserfs/dist/node/core/node_fs_stats";
import useTransferDialog, {
  type ObjectReader,
} from "components/system/Dialogs/Transfer/useTransferDialog";
import {
  createShortcut,
  filterSystemFiles,
  getCachedShortcut,
  getShortcutInfo,
  isExistingFile,
  makeExternalShortcut,
} from "components/system/Files/FileEntry/functions";
import {
  type FileStat,
  findPathsRecursive,
  removeInvalidFilenameCharacters,
  sortByDate,
  sortBySize,
  sortContents,
  getParentDirectories,
} from "components/system/Files/FileManager/functions";
import { type FocusEntryFunctions } from "components/system/Files/FileManager/useFocusableEntries";
import useSortBy, {
  type SetSortBy,
  type SortByOrder,
} from "components/system/Files/FileManager/useSortBy";
import { useFileSystem } from "contexts/fileSystem";
import { useProcessActions } from "contexts/process";
import { useSession } from "contexts/session";
import {
  BASE_ZIP_CONFIG,
  DESKTOP_PATH,
  MILLISECONDS_IN_SECOND,
  PROCESS_DELIMITER,
  SHORTCUT_APPEND,
  SHORTCUT_EXTENSION,
  SYSTEM_SHORTCUT_DIRECTORIES,
  ZIP_EXTENSIONS,
} from "utils/constants";
import {
  bufferToUrl,
  cleanUpBufferUrl,
  getExtension,
  getIteratedNames,
  saveUnpositionedDesktopIcons,
  updateIconPositions,
} from "utils/functions";
import { type CaptureTriggerEvent } from "contexts/menu/useMenuContextState";

export type FileActions = {
  archiveFiles: (paths: string[]) => Promise<void>;
  deleteLocalPath: (path: string) => Promise<void>;
  downloadFiles: (paths: string[]) => Promise<void>;
  extractFiles: (path: string) => Promise<void>;
  newShortcut: (path: string, process: string) => void;
  renameFile: (path: string, name?: string) => Promise<void>;
};

export type CompleteAction = "rename" | "updateUrl";

export const COMPLETE_ACTION: Record<string, CompleteAction> = {
  RENAME: "rename",
  UPDATE_URL: "updateUrl",
};

export type NewPath = (
  fileName: string,
  buffer?: Buffer,
  completeAction?: CompleteAction,
  earlyNameCallback?: (newName: string) => void
) => Promise<string>;

export type FolderActions = {
  addToFolder: () => Promise<string[]>;
  newPath: NewPath;
  pasteToFolder: (event?: CaptureTriggerEvent) => void;
  resetFiles: () => void;
  sortByOrder: [SortByOrder, SetSortBy];
};

type ZipFile = [string, Buffer];

export type Files = Record<string, FileStat>;

type Folder = {
  fileActions: FileActions;
  files: Files;
  folderActions: FolderActions;
  isLoading: boolean;
  updateFiles: (newFile?: string, oldFile?: string) => void;
};

type FolderFlags = {
  hideFolders?: boolean;
  isDesktop?: boolean;
  skipFsWatcher?: boolean;
  skipSorting?: boolean;
};

const NO_FILES = undefined;

const useFolder = (
  directory: string,
  setRenaming: React.Dispatch<React.SetStateAction<string>>,
  { blurEntry, focusEntry }: FocusEntryFunctions,
  { hideFolders, isDesktop, skipFsWatcher, skipSorting }: FolderFlags
): Folder => {
  const [files, setFiles] = useState<Files | typeof NO_FILES>();
  const [isLoading, setIsLoading] = useState(true);
  const {
    addFile,
    addFsWatcher,
    copyEntries,
    createPath,
    deletePath,
    exists,
    fs,
    lstat,
    mkdir,
    mkdirRecursive,
    pasteList,
    readdir,
    readFile,
    removeFsWatcher,
    rename,
    setPasteList,
    stat,
    updateFolder,
    writeFile,
  } = useFileSystem();
  const {
    iconPositions,
    sessionLoaded,
    setIconPositions,
    setSortOrder,
    sortOrders,
  } = useSession();
  const { [directory]: [sortOrder, sortBy, sortAscending] = [] } =
    sortOrders || {};
  const [currentDirectory, setCurrentDirectory] = useState(directory);
  const currentDirectoryRef = useRef(directory);
  currentDirectoryRef.current = directory;
  const updateFilesAbortControllerRef = useRef(new AbortController());
  useEffect(() => {
    const abortController = new AbortController();

    updateFilesAbortControllerRef.current = abortController;

    return () => abortController.abort();
  }, [/* effect dep */ directory]);
  const { close, closeProcessesByUrl } = useProcessActions();
  const statsWithShortcutInfo = useCallback(
    async (fileName: string, stats: Stats): Promise<FileStat> => {
      if (
        SYSTEM_SHORTCUT_DIRECTORIES.has(directory) &&
        getExtension(fileName) === SHORTCUT_EXTENSION
      ) {
        const shortcutPath = join(directory, fileName);
        const { type } = isExistingFile(stats)
          ? getCachedShortcut(shortcutPath)
          : getShortcutInfo(await readFile(shortcutPath));

        return Object.assign(stats, { systemShortcut: type === "System" });
      }

      return stats;
    },
    [directory, readFile]
  );
  const isSimpleSort = useMemo(
    () => skipSorting || !sortBy || sortBy === "name" || sortBy === "type",
    [skipSorting, sortBy]
  );
  const updateFiles = useCallback(
    async (newFile?: string, oldFile?: string) => {
      const { signal } = updateFilesAbortControllerRef.current;
      const canUpdate = (): boolean =>
        !signal.aborted && currentDirectoryRef.current === directory;

      if (!canUpdate()) return;

      if (oldFile) {
        if (!(await exists(join(directory, oldFile)))) {
          if (!canUpdate()) return;

          const oldName = basename(oldFile);

          if (newFile) {
            setFiles((currentFiles) => {
              if (!canUpdate()) return currentFiles;

              return Object.entries(currentFiles ?? {}).reduce<Files>(
                (newFiles, [fileName, fileStats]) => {
                  // eslint-disable-next-line no-param-reassign
                  newFiles[
                    fileName === oldName ? basename(newFile) : fileName
                  ] = fileStats;

                  return newFiles;
                },
                {}
              );
            });
          } else {
            blurEntry(oldName);
            setFiles((currentFiles) => {
              if (!canUpdate()) return currentFiles;

              const { [oldName]: _fileStats, ...rest } = currentFiles ?? {};

              return rest;
            });
          }
        }
      } else if (newFile) {
        const baseName = basename(newFile);
        const filePath = join(directory, newFile);
        const fileStats = await statsWithShortcutInfo(
          baseName,
          isSimpleSort ? await lstat(filePath) : await stat(filePath)
        );
        if (!canUpdate()) return;

        setFiles((currentFiles) => {
          if (!canUpdate()) return currentFiles;

          const nextFiles = currentFiles ?? {};

          return { ...nextFiles, [baseName]: fileStats };
        });
      } else {
        setIsLoading((currentlyLoading) =>
          canUpdate() ? true : currentlyLoading
        );

        try {
          const dirContents = (await readdir(directory)).filter(
            filterSystemFiles(directory)
          );
          if (!canUpdate()) return;

          const sortedFiles = await dirContents.reduce(
            async (processedFiles, file) => {
              if (!canUpdate()) return processedFiles;

              try {
                const filePath = join(directory, file);
                const fileStats = isSimpleSort
                  ? await lstat(filePath)
                  : await stat(filePath);
                if (!canUpdate()) return await processedFiles;

                const hideEntry = hideFolders && fileStats.isDirectory();
                let newFiles = await processedFiles;

                if (!hideEntry) {
                  newFiles[file] = await statsWithShortcutInfo(file, fileStats);
                  newFiles = sortContents(
                    newFiles,
                    (!skipSorting && sortOrder) || [],
                    isSimpleSort
                      ? undefined
                      : sortBy === "date"
                        ? sortByDate(directory)
                        : sortBySize,
                    sortAscending
                  );
                }

                return newFiles;
              } catch {
                return processedFiles;
              }
            },
            Promise.resolve({} as Files)
          );
          if (!canUpdate()) return;

          if (dirContents.length > 0) {
            // one commit for the whole folder: one per file renders every
            // entry again for each file. as a transition it doesn't block
            startTransition(() =>
              setFiles((currentFiles) =>
                canUpdate() ? sortedFiles : currentFiles
              )
            );

            const newSortOrder = Object.keys(sortedFiles);

            if (
              !skipSorting &&
              (!sortOrder ||
                sortOrder?.some(
                  (entry, index) => newSortOrder[index] !== entry
                ))
            ) {
              window.requestAnimationFrame(() => {
                // not before the files, or they'd be loaded again
                if (canUpdate()) {
                  startTransition(() => setSortOrder(directory, newSortOrder));
                }
              });
            }
          } else if (canUpdate()) {
            startTransition(() => setFiles(Object.create(null) as Files));
          }
        } catch (error) {
          if (canUpdate() && (error as ApiError).code === "ENOENT") {
            closeProcessesByUrl(directory);
          }
        }

        // with the files above, or it'd show as an empty folder before them
        if (canUpdate()) startTransition(() => setIsLoading(false));
      }
    },
    [
      blurEntry,
      closeProcessesByUrl,
      directory,
      exists,
      hideFolders,
      isSimpleSort,
      lstat,
      readdir,
      setSortOrder,
      skipSorting,
      sortAscending,
      sortBy,
      sortOrder,
      stat,
      statsWithShortcutInfo,
    ]
  );
  const deleteLocalPath = useCallback(
    async (path: string): Promise<void> => {
      if (await deletePath(path)) {
        updateFolder(directory, undefined, basename(path));
      }
    },
    [deletePath, directory, updateFolder]
  );
  const triggerDownload = useCallback(
    async (contents: Buffer, fileName?: string): Promise<void> => {
      const extension = fileName ? getExtension(fileName) : undefined;
      const name = fileName
        ? extension
          ? fileName
          : `${fileName}.zip`
        : "download.zip";
      const saveFilePicker = (
        window as { showSaveFilePicker?: (...args: unknown[]) => unknown }
      ).showSaveFilePicker;

      if (saveFilePicker && extension !== SHORTCUT_EXTENSION) {
        try {
          const filePickerHandle = await (
            saveFilePicker as (options: unknown) => Promise<unknown>
          )({
            id: "SaveFilePicker",
            startIn: "desktop",
            suggestedName: name,
          });
          const fileWriter = await (
            filePickerHandle as {
              createWritable: () => Promise<{
                close: () => Promise<void> | void;
                write: (data: BufferSource) => Promise<void> | void;
              }>;
            }
          ).createWritable();

          await fileWriter.write(contents as BufferSource);
          await fileWriter.close();
        } catch {
          // Ignore failure with file picker
        }
      } else {
        const link = document.createElement("a");
        const href = bufferToUrl(contents);

        link.href = href;
        link.download = name;

        link.click();
        link.remove();

        setTimeout(() => {
          cleanUpBufferUrl(href);
          link.remove();
        }, MILLISECONDS_IN_SECOND);
      }
    },
    []
  );
  const getFile = useCallback(
    async (path: string): Promise<ZipFile> => [
      relative(directory, path),
      await readFile(path),
    ],
    [directory, readFile]
  );
  const renameFile = useCallback(
    async (path: string, name?: string): Promise<void> => {
      let newName = removeInvalidFilenameCharacters(name).trim();

      if (newName?.endsWith(".")) {
        newName = newName.slice(0, -1);
      }

      if (newName) {
        const renamedPath = join(
          directory,
          `${newName}${
            path.endsWith(SHORTCUT_EXTENSION) ? SHORTCUT_EXTENSION : ""
          }`
        );

        if (!(await exists(renamedPath)) && (await rename(path, renamedPath))) {
          if (isDesktop) {
            saveUnpositionedDesktopIcons(setIconPositions);

            setIconPositions((currentPositions) => ({
              ...currentPositions,
              ...(currentPositions[path]
                ? { [renamedPath]: currentPositions[path] }
                : undefined),
            }));

            await updateFolder(directory, renamedPath, path);

            requestAnimationFrame(() =>
              setIconPositions((currentPositions) => {
                const { [path]: iconPosition, ...newPositions } =
                  currentPositions;

                if (iconPosition) {
                  newPositions[renamedPath] = iconPosition;
                }

                return newPositions;
              })
            );
          } else {
            await updateFolder(directory, renamedPath, path);
          }
        }
      }
    },
    [directory, exists, isDesktop, rename, setIconPositions, updateFolder]
  );
  const newPath = useCallback(
    async (
      name: string,
      buffer?: Buffer,
      completeAction?: CompleteAction,
      earlyNameCallback?: (newName: string) => void
    ): Promise<string> => {
      const uniqueName = await createPath(name, directory, buffer);

      if (uniqueName && !uniqueName.includes("/")) {
        earlyNameCallback?.(uniqueName);
        await updateFolder(directory, uniqueName);

        if (completeAction === "rename") setRenaming(uniqueName);
        else {
          blurEntry();
          focusEntry(uniqueName);
        }
      }

      return uniqueName;
    },
    [blurEntry, createPath, directory, focusEntry, setRenaming, updateFolder]
  );
  const newShortcut = useCallback(
    (path: string, process: string): void => {
      const pathExtension = getExtension(path);

      if (pathExtension === SHORTCUT_EXTENSION) {
        fs?.readFile(path, (_readError, contents = Buffer.from("")) =>
          newPath(basename(path), contents)
        );
        return;
      }

      const baseName = basename(path);
      const shortcutPath = `${baseName}${SHORTCUT_APPEND}${SHORTCUT_EXTENSION}`;
      const shortcutData = createShortcut({ BaseURL: process, URL: path });

      newPath(shortcutPath, Buffer.from(shortcutData));
    },
    [fs, newPath]
  );
  const createZipFile = useCallback(
    async (paths: string[]): Promise<AsyncZippable> => {
      const allPaths = await findPathsRecursive(paths, readdir, stat);
      const filePaths = await Promise.all(
        allPaths.map((path) => getFile(path))
      );
      const { addEntryToZippable, createZippable } = await import(
        "utils/zipFunctions"
      );

      return filePaths
        .filter(Boolean)
        .map(
          ([path, file]) =>
            [
              path,
              getExtension(path) === SHORTCUT_EXTENSION
                ? makeExternalShortcut(file)
                : file,
            ] as [string, Buffer]
        )
        .reduce<AsyncZippable>(
          (accFiles, [path, file]) =>
            addEntryToZippable(accFiles, createZippable(path, file)),
          {}
        );
    },
    [getFile, readdir, stat]
  );
  const archiveFiles = useCallback(
    async (paths: string[]): Promise<void> => {
      const { zip } = await import("fflate");

      zip(
        await createZipFile(paths),
        BASE_ZIP_CONFIG,
        (_zipError, newZipFile) => {
          if (newZipFile) {
            newPath(
              `${basename(directory) || "archive"}.zip`,
              Buffer.from(newZipFile)
            );
          }
        }
      );
    },
    [createZipFile, directory, newPath]
  );
  const downloadFiles = useCallback(
    async (paths: string[]): Promise<void> => {
      const zipFiles = await createZipFile(paths);
      const zipEntries = Object.entries(zipFiles);
      const [[path, file]] = zipEntries.length === 0 ? [["", ""]] : zipEntries;
      const singleParentEntry = zipEntries.length === 1;

      if (singleParentEntry && extname(path)) {
        const [contents] = file as [Uint8Array, AsyncZipOptions];

        triggerDownload(contents as Buffer, basename(path));
      } else {
        const { zip } = await import("fflate");

        zip(
          singleParentEntry ? (file as AsyncZippable) : zipFiles,
          BASE_ZIP_CONFIG,
          (_zipError, newZipFile) => {
            if (newZipFile) {
              triggerDownload(
                Buffer.from(newZipFile),
                singleParentEntry ? path : undefined
              );
            }
          }
        );
      }
    },
    [triggerDownload, createZipFile]
  );
  const { openTransferDialog } = useTransferDialog();
  const extractFiles = useCallback(
    async (path: string): Promise<void> => {
      openTransferDialog(undefined, path, "Extracting");

      const closeDialog = (): void =>
        close(`Transfer${PROCESS_DELIMITER}${path}`);

      try {
        const { unarchive, unzip } = await import("utils/zipFunctions");
        const data = await readFile(path);
        const unzippedFiles = Object.entries(
          ZIP_EXTENSIONS.has(getExtension(path))
            ? await unzip(data)
            : await unarchive(path, data)
        );

        if (unzippedFiles.length === 0) closeDialog();
        else {
          const zipFolderName = basename(
            path,
            path.toLowerCase().endsWith(".tar.gz") ? ".tar.gz" : extname(path)
          );
          const uniqueName = await createPath(zipFolderName, directory);
          const objectReaders = unzippedFiles.map<ObjectReader>(
            ([extractPath, fileContents]) => {
              let aborted = false;

              return {
                abort: () => {
                  aborted = true;
                },
                directory: join(directory, uniqueName),
                done: () => updateFolder(directory, uniqueName),
                name: extractPath,
                operation: "Extracting",
                read: async () => {
                  if (aborted) return;

                  try {
                    const localPath = join(directory, uniqueName, extractPath);

                    if (
                      fileContents.length === 0 &&
                      extractPath.endsWith("/")
                    ) {
                      await mkdir(localPath);
                    } else {
                      if (!(await exists(dirname(localPath)))) {
                        await mkdirRecursive(dirname(localPath));
                      }

                      await writeFile(localPath, Buffer.from(fileContents));
                    }
                  } catch {
                    // Ignore failure to extract
                  }
                },
              };
            }
          );

          openTransferDialog(objectReaders, path);
        }
      } catch (error) {
        closeDialog();

        if ("message" in (error as Error)) {
          console.error((error as Error).message);
        }
      }
    },
    [
      close,
      createPath,
      directory,
      exists,
      mkdir,
      mkdirRecursive,
      openTransferDialog,
      readFile,
      updateFolder,
      writeFile,
    ]
  );
  const pasteToFolder = useCallback(
    (event?: CaptureTriggerEvent): void => {
      [directory, ...getParentDirectories(directory)].forEach(
        (parentDirectory) =>
          pasteList[parentDirectory] && delete pasteList[parentDirectory]
      );

      const pasteEntries = Object.entries(pasteList);
      const moving = pasteEntries.some(([, operation]) => operation === "move");
      const copyFiles = async (entry: string, basePath = ""): Promise<void> => {
        const newBasePath = join(basePath, basename(entry));
        let uniquePath = "";

        try {
          if ((await lstat(entry)).isDirectory()) {
            uniquePath = await createPath(newBasePath, directory);

            await Promise.all(
              (await readdir(entry)).map((dirEntry) =>
                copyFiles(join(entry, dirEntry), uniquePath)
              )
            );
          } else {
            uniquePath = await createPath(
              newBasePath,
              directory,
              await readFile(entry)
            );
          }
        } catch (error) {
          const { code, path } = error as ApiError;

          if (path && code === "ENOENT") {
            setPasteList(
              ({ [path]: _missingFile, ...currentPasteList }) =>
                currentPasteList
            );
          }
        }

        if (uniquePath && !basePath) updateFolder(directory, uniquePath);
      };
      const objectReaders = pasteEntries.map<ObjectReader>(([pasteEntry]) => {
        let aborted = false;

        return {
          abort: () => {
            aborted = true;
          },
          directory,
          done: () => {
            if (moving) copyEntries([]);
          },
          name: pasteEntry,
          operation: moving ? "Moving" : "Copying",
          read: async () => {
            if (aborted) return;

            if (moving) {
              updateFolder(directory, await createPath(pasteEntry, directory));
            } else await copyFiles(pasteEntry);
          },
        };
      });

      if (event) {
        const { clientX: x, clientY: y } =
          "TouchEvent" in window && event.nativeEvent instanceof TouchEvent
            ? event.nativeEvent.touches[0]
            : (event.nativeEvent as MouseEvent);

        getIteratedNames(
          pasteEntries.map(([entry]) => basename(entry)),
          directory,
          iconPositions,
          exists
        ).then((entries) =>
          updateIconPositions(
            directory,
            event.target as HTMLElement,
            iconPositions,
            sortOrders,
            { x, y },
            entries,
            setIconPositions,
            exists
          )
        );
      }

      if (
        moving &&
        pasteEntries.some(([entry]) => dirname(entry) === DESKTOP_PATH)
      ) {
        saveUnpositionedDesktopIcons(setIconPositions);
      }

      openTransferDialog(objectReaders);
    },
    [
      copyEntries,
      createPath,
      directory,
      exists,
      iconPositions,
      lstat,
      openTransferDialog,
      pasteList,
      readFile,
      readdir,
      setIconPositions,
      setPasteList,
      sortOrders,
      updateFolder,
    ]
  );
  const sortByOrder = useSortBy(directory, files);
  const folderActions = useMemo(
    () => ({
      addToFolder: () => addFile(directory, newPath),
      newPath,
      pasteToFolder,
      resetFiles: () => setFiles(NO_FILES),
      sortByOrder,
    }),
    [addFile, directory, newPath, pasteToFolder, sortByOrder]
  );
  // Signal of the in-flight refresh. An aborted one (new directory, or a
  // StrictMode effect replay) must not block the next refresh.
  const updatingSignalRef = useRef<AbortSignal>(undefined);

  useEffect(() => {
    if (directory !== currentDirectory) {
      setIsLoading(true);
      setCurrentDirectory(directory);
      setFiles(NO_FILES);
    }
  }, [currentDirectory, directory]);

  useEffect(() => {
    if (sessionLoaded) {
      if (files) {
        const fileNames = Object.keys(files);

        if (
          sortOrder &&
          fileNames.length === sortOrder.length &&
          directory === currentDirectory
        ) {
          if (fileNames.some((file) => !sortOrder.includes(file))) {
            const oldName = sortOrder.find(
              (entry) => !fileNames.includes(entry)
            );
            const newName = fileNames.find(
              (entry) => !sortOrder.includes(entry)
            );

            if (oldName && newName) {
              setSortOrder(
                directory,
                sortOrder.map((entry) => (entry === oldName ? newName : entry))
              );
            }
          } else if (
            fileNames.some((file, index) => file !== sortOrder[index])
          ) {
            setFiles((currentFiles) =>
              sortContents(currentFiles || files, sortOrder)
            );
          }
        }
      } else {
        const { signal } = updateFilesAbortControllerRef.current;

        if (updatingSignalRef.current !== signal) {
          updatingSignalRef.current = signal;
          updateFiles()
            .catch(() => {
              // Ignore failure to refresh folder contents
            })
            .finally(() => {
              if (updatingSignalRef.current === signal) {
                updatingSignalRef.current = undefined;
              }
            });
        }
      }
    }
  }, [
    currentDirectory,
    directory,
    files,
    sessionLoaded,
    setSortOrder,
    sortOrder,
    updateFiles,
  ]);

  useEffect(() => {
    if (!skipFsWatcher) addFsWatcher?.(directory, updateFiles);

    return () => {
      if (!skipFsWatcher) removeFsWatcher?.(directory, updateFiles);
    };
  }, [addFsWatcher, directory, removeFsWatcher, skipFsWatcher, updateFiles]);

  const fileActions = useMemo(
    () => ({
      archiveFiles,
      deleteLocalPath,
      downloadFiles,
      extractFiles,
      newShortcut,
      renameFile,
    }),
    [
      archiveFiles,
      deleteLocalPath,
      downloadFiles,
      extractFiles,
      newShortcut,
      renameFile,
    ]
  );

  return {
    fileActions,
    files: files || {},
    folderActions,
    isLoading,
    updateFiles,
  };
};

export default useFolder;
