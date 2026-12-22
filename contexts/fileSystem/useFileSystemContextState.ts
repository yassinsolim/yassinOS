import { basename, dirname, isAbsolute, join } from "path";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  type BFSCallback,
  type FileSystem,
} from "browserfs/dist/node/core/file_system";
import { type ApiError } from "browserfs/dist/node/core/api_error";
import { type FSModule } from "browserfs/dist/node/core/FS";
import type Stats from "browserfs/dist/node/core/node_fs_stats";
import type IZipFS from "browserfs/dist/node/backend/ZipFS";
import type IIsoFS from "browserfs/dist/node/backend/IsoFS";
import type IndexedDBFileSystem from "browserfs/dist/node/backend/IndexedDB";
import type InMemoryFileSystem from "browserfs/dist/node/backend/InMemory";
import type OverlayFS from "browserfs/dist/node/backend/OverlayFS";
import type * as IBrowserFS from "browserfs";
import useTransferDialog from "components/system/Dialogs/Transfer/useTransferDialog";
import {
  type InputChangeEvent,
  getEventData,
  handleFileInputEvent,
  iterateFileName,
  removeInvalidFilenameCharacters,
} from "components/system/Files/FileManager/functions";
import { type NewPath } from "components/system/Files/FileManager/useFolder";
import {
  getFileSystemHandles,
  get9pModifiedTime,
  get9pSize,
  hasIndexedDB,
  isMountedFolder,
  parseDirectory,
  KEYVAL_DB,
  type FS9PV4,
} from "contexts/fileSystem/core";
import useAsyncFs, {
  type AsyncFS,
  type EmscriptenFS,
  type ExtendedEmscriptenFileSystem,
  type RootFileSystem,
} from "contexts/fileSystem/useAsyncFs";
import { useProcessActions } from "contexts/process";
import { type UpdateFiles } from "contexts/session/types";
import {
  CLIPBOARD_FILE_EXTENSIONS,
  DEFAULT_MAPPED_NAME,
  DESKTOP_PATH,
  PROCESS_DELIMITER,
  TRANSITIONS_IN_MILLISECONDS,
} from "utils/constants";
import { bufferToBlob, getExtension, getMimeType } from "utils/functions";

export type FileSystemObserver = {
  disconnect: () => void;
  observe: (
    handle: FileSystemDirectoryHandle,
    options: { recursive: boolean }
  ) => Promise<void>;
};

type FileSystemChangeRecord = {
  relativePathComponents: string[];
  relativePathMovedFrom: string[] | null;
  type: "appeared" | "disappeared" | "moved";
};

type HttpRequestFs = {
  Create: (
    options: { baseUrl?: string; index: ReturnType<typeof parseDirectory> },
    cb: BFSCallback<FileSystem>
  ) => void;
};

declare global {
  interface Window {
    FileSystemObserver: new (
      callback: (records: FileSystemChangeRecord[]) => void
    ) => FileSystemObserver;
  }
}

type FilePasteOperations = Record<string, "copy" | "move">;

type FileSystemWatchers = Record<string, UpdateFiles[]>;

type IFileSystemAccess = {
  FileSystem: {
    FileSystemAccess: {
      Create: (
        opts: { handle: FileSystemDirectoryHandle },
        cb: BFSCallback<FileSystem>
      ) => void;
    };
  };
};

type FileSystemContextState = AsyncFS & {
  addFile: (
    directory: string,
    callback: NewPath,
    accept?: string,
    multiple?: boolean
  ) => Promise<string[]>;
  addFsWatcher: (folder: string, updateFiles: UpdateFiles) => void;
  copyEntries: (entries: string[]) => void;
  createPath: (
    name: string,
    directory: string,
    buffer?: Buffer,
    iteration?: number,
    overwrite?: boolean
  ) => Promise<string>;
  deletePath: (path: string) => Promise<boolean>;
  fs?: FSModule;
  mapFs: (
    directory: string,
    existingHandle?: FileSystemDirectoryHandle
  ) => Promise<string>;
  mkdirRecursive: (path: string) => Promise<void>;
  mountEmscriptenFs: (FS: EmscriptenFS, fsName?: string) => Promise<string>;
  mountFs: (url: string) => Promise<void>;
  mountHttpRequestFs: (
    mountPoint: string,
    url: string,
    baseUrl?: string
  ) => Promise<void>;
  moveEntries: (entries: string[]) => void;
  pasteList: FilePasteOperations;
  removeFsWatcher: (folder: string, updateFiles: UpdateFiles) => void;
  rootFs?: RootFileSystem;
  setPasteList: React.Dispatch<React.SetStateAction<FilePasteOperations>>;
  unMapFs: (directory: string, hasNoHandle?: boolean) => Promise<void>;
  unMountFs: (url: string) => void;
  updateFolder: (
    folder: string,
    newFile?: string,
    oldFile?: string
  ) => Promise<void>;
};

const SYSTEM_DIRECTORIES = new Set(["/OPFS"]);

const useFileSystemContextState = (): FileSystemContextState => {
  const asyncFs = useAsyncFs();
  const {
    exists,
    mkdir,
    readdir,
    readFile,
    rename,
    rmdir,
    rootFs,
    unlink,
    writeFile,
  } = asyncFs;
  const { closeWithTransition } = useProcessActions();
  const fsWatchersRef = useRef<FileSystemWatchers>(
    Object.create(null) as FileSystemWatchers
  );
  const [pasteList, setPasteList] = useState<FilePasteOperations>(
    Object.create(null) as FilePasteOperations
  );
  const updatePasteEntries = useCallback(
    (entries: string[], operation: "copy" | "move"): void =>
      setPasteList(
        Object.fromEntries(entries.map((entry) => [entry, operation]))
      ),
    []
  );
  const copyToClipboard = useCallback(
    (entry: string) => {
      if (!CLIPBOARD_FILE_EXTENSIONS.has(getExtension(entry))) return;

      let type = getMimeType(entry);

      if (!type) return;

      // Bypass "Type image/jpeg not supported on write."
      if (type === "image/jpeg") type = "image/png";

      try {
        navigator.clipboard
          ?.write?.([
            new ClipboardItem({
              [type]: readFile(entry).then((buffer) =>
                bufferToBlob(buffer, type)
              ),
            }),
          ])
          ?.catch(() => {
            // Ignore failure to copy image to clipboard
          });
      } catch {
        // Ignore failure to copy image to clipboard
      }
    },
    [readFile]
  );
  const copyEntries = useCallback(
    (entries: string[]): void => {
      if (entries.length === 1) copyToClipboard(entries[0]);
      updatePasteEntries(entries, "copy");
    },
    [copyToClipboard, updatePasteEntries]
  );
  const moveEntries = useCallback(
    (entries: string[]): void => updatePasteEntries(entries, "move"),
    [updatePasteEntries]
  );
  const addFsWatcher = useCallback(
    (folder: string, updateFiles: UpdateFiles): void => {
      fsWatchersRef.current[folder] = [
        ...(fsWatchersRef.current[folder] || []),
        updateFiles,
      ];
    },
    []
  );
  const unusedMountsCleanupTimerRef = useRef(0);
  const cleanupUnusedMounts = useCallback(
    (secondCheck?: boolean) => {
      if (rootFs) {
        const mountedPaths = Object.keys(rootFs.mntMap || {}).filter(
          (mountedPath) => mountedPath !== "/"
        );

        if (mountedPaths.length === 0) return;

        const watchedPaths = Object.keys(fsWatchersRef.current).filter(
          (watchedPath) => fsWatchersRef.current[watchedPath].length > 0
        );

        mountedPaths.forEach((mountedPath) => {
          if (
            !watchedPaths.some(
              (watchedPath) =>
                watchedPath === mountedPath ||
                watchedPath.startsWith(`${mountedPath}/`)
            ) &&
            !isMountedFolder(rootFs.mntMap[mountedPath])
          ) {
            if (secondCheck) {
              rootFs.umount?.(mountedPath);
            } else {
              unusedMountsCleanupTimerRef.current = window.setTimeout(
                () => cleanupUnusedMounts(true),
                TRANSITIONS_IN_MILLISECONDS.WINDOW
              );
            }
          }
        });
      }
    },
    [rootFs]
  );
  const removeFsWatcher = useCallback(
    (folder: string, updateFiles: UpdateFiles): void => {
      const folderWatchers = (fsWatchersRef.current[folder] || []).filter(
        (updateFilesInstance) => updateFilesInstance !== updateFiles
      );

      if (folderWatchers.length > 0) {
        fsWatchersRef.current[folder] = folderWatchers;
      } else {
        delete fsWatchersRef.current[folder];
      }

      if (unusedMountsCleanupTimerRef.current) {
        window.clearTimeout(unusedMountsCleanupTimerRef.current);
      }
      unusedMountsCleanupTimerRef.current = window.setTimeout(
        cleanupUnusedMounts,
        TRANSITIONS_IN_MILLISECONDS.WINDOW
      );
    },
    [cleanupUnusedMounts]
  );
  useEffect(() => () => {
      if (unusedMountsCleanupTimerRef.current) {
        window.clearTimeout(unusedMountsCleanupTimerRef.current);
      }
    }, []);

  const updateFolder = useCallback(
    async (
      folder: string,
      newFile?: string,
      oldFile?: string
    ): Promise<void> => {
      const { [folder]: folderWatchers } = fsWatchersRef.current;

      if (folderWatchers) {
        await Promise.all(
          folderWatchers.map((updateFiles) => updateFiles(newFile, oldFile))
        );
      }
    },
    []
  );
  const mountEmscriptenFs = useCallback(
    async (FS: EmscriptenFS, fsName?: string) =>
      new Promise<string>((resolve, reject) => {
        import("public/System/BrowserFS/extrafs.min.js")
          .then((ExtraFS) => {
            const {
              FileSystem: { Emscripten },
            } = ExtraFS as typeof IBrowserFS;

            if (!Emscripten?.Create) {
              reject(new Error("Error while mounting Emscripten FS."));
              return;
            }

            Emscripten.Create({ FS }, (error, newFs) => {
              const emscriptenFS =
                newFs as unknown as ExtendedEmscriptenFileSystem;

              if (error || !newFs || !emscriptenFS._FS?.DB_NAME) {
                reject(new Error("Error while mounting Emscripten FS."));
                return;
              }

              const dbName =
                fsName ||
                `${emscriptenFS._FS?.DB_NAME().replace(/\/+$/, "")}${
                  emscriptenFS._FS?.DB_STORE_NAME
                }`;

              try {
                if (!rootFs) throw new Error("Root FS is not mounted.");

                rootFs.mount(join("/", dbName), newFs);
              } catch {
                reject(new Error("Error while mounting Emscripten FS."));
                return;
              }

              resolve(dbName);
            });
          })
          .catch(reject);
      }),
    [rootFs]
  );
  const mountHttpRequestFs = useCallback(
    async (
      mountPoint: string,
      url: string,
      baseUrl?: string
    ): Promise<void> => {
      const index = (await (await fetch(url)).json()) as object;

      if (!(index && typeof index === "object" && "fsroot" in index)) {
        throw new Error("Invalid HTTPRequest FS object.");
      }

      const { FileSystem: browserFsFileSystem } = (await import(
        "public/System/BrowserFS/browserfs.min.js"
      )) as unknown as {
        FileSystem?: {
          HTTPRequest?: HttpRequestFs;
          XmlHttpRequest?: HttpRequestFs;
        };
      };
      const httpRequestFs =
        browserFsFileSystem?.HTTPRequest ?? browserFsFileSystem?.XmlHttpRequest;

      return new Promise((resolve, reject) => {
        if (!httpRequestFs?.Create) {
          reject(new Error("HTTPRequest FS not available."));
          return;
        }

        httpRequestFs.Create(
          { baseUrl, index: parseDirectory(index.fsroot as FS9PV4[]) },
          (error, newFs) => {
            if (error || !newFs || !rootFs) {
              reject(new Error("Error while mounting HTTPRequest FS."));
              return;
            }

            try {
              rootFs.mount(mountPoint, newFs);
              resolve();
            } catch {
              reject(new Error("Error while mounting HTTPRequest FS."));
            }
          }
        );
      });
    },
    [rootFs]
  );
  const mapFs = useCallback(
    async (
      directory: string,
      existingHandle?: FileSystemDirectoryHandle
    ): Promise<string> => {
      let handle: FileSystemDirectoryHandle;
      const { showDirectoryPicker } = window as {
        showDirectoryPicker?: (...args: unknown[]) => unknown;
      };

      try {
        handle =
          existingHandle ??
          ((await (
            showDirectoryPicker as (options: unknown) => Promise<unknown>
          )?.({
            id: "MapDirectoryPicker",
            mode: "readwrite",
            startIn: "desktop",
          })) as FileSystemDirectoryHandle);
      } catch {
        // Ignore cancelling the dialog
      }

      return new Promise((resolve, reject) => {
        if (handle instanceof FileSystemDirectoryHandle) {
          import("public/System/BrowserFS/extrafs.min.js")
            .then((ExtraFS) => {
              const {
                FileSystem: { FileSystemAccess },
              } = ExtraFS as IFileSystemAccess;

              if (!FileSystemAccess?.Create) {
                reject(new Error("Error while mounting FileSystemAccess FS."));
                return;
              }

              FileSystemAccess?.Create({ handle }, (error, newFs) => {
                if (error || !newFs) {
                  reject(
                    new Error("Error while mounting FileSystemAccess FS.")
                  );
                  return;
                }

                const systemDirectory = SYSTEM_DIRECTORIES.has(directory);
                const mappedName =
                  removeInvalidFilenameCharacters(handle.name).trim() ||
                  (systemDirectory ? "" : DEFAULT_MAPPED_NAME);
                const mappedPath = join(directory, mappedName);

                try {
                  if (!rootFs) throw new Error("Root FS is not mounted.");

                  rootFs.mount(mappedPath, newFs);
                } catch {
                  reject(
                    new Error("Error while mounting FileSystemAccess FS.")
                  );
                  return;
                }

                resolve(systemDirectory ? directory : mappedName);

                let observer: FileSystemObserver | undefined;

                if ("FileSystemObserver" in window) {
                  observer = new window.FileSystemObserver(([record]) => {
                    const {
                      relativePathComponents,
                      relativePathMovedFrom,
                      type,
                    } = record;
                    let newFile = "";
                    let oldFile = "";

                    if (type === "appeared") {
                      newFile =
                        relativePathComponents[
                          relativePathComponents.length - 1
                        ];
                    } else if (type === "disappeared") {
                      oldFile =
                        relativePathComponents[
                          relativePathComponents.length - 1
                        ];
                    } else if (relativePathMovedFrom && type === "moved") {
                      oldFile =
                        relativePathMovedFrom[relativePathMovedFrom.length - 1];
                      newFile =
                        relativePathComponents[
                          relativePathComponents.length - 1
                        ];
                    }

                    if (newFile || oldFile) {
                      updateFolder(
                        join(
                          mappedPath,
                          ...relativePathComponents.slice(0, -1)
                        ),
                        newFile,
                        oldFile
                      ).catch(() => {
                        // Ignore failure to update folder after file-system change
                      });
                    }
                  });

                  try {
                    observer
                      .observe(handle, { recursive: true })
                      .catch(() => observer?.disconnect());
                  } catch {
                    observer = undefined;
                  }
                }

                import("contexts/fileSystem/functions")
                  .then(({ addFileSystemHandle }) =>
                    addFileSystemHandle(directory, handle, mappedName, observer)
                  )
                  .catch(() => observer?.disconnect());
              });
            })
            .catch(reject);
        } else {
          reject(new Error("Unsupported FileSystemDirectoryHandle type."));
        }
      });
    },
    [rootFs, updateFolder]
  );
  const mountFs = useCallback(
    async (url: string): Promise<void> => {
      const fileData = await readFile(url);

      return new Promise((resolve, reject) => {
        const isIso = getExtension(url) === ".iso";
        const createFs: BFSCallback<IIsoFS | IZipFS> = (createError, newFs) => {
          if (createError || !newFs || !rootFs) {
            reject(
              new Error(`Error while mounting ${isIso ? "ISO" : "ZIP"} FS.`)
            );
            return;
          }

          try {
            rootFs.mount(url, newFs);
            resolve();
          } catch {
            reject(
              new Error(`Error while mounting ${isIso ? "ISO" : "ZIP"} FS.`)
            );
          }
        };

        import("public/System/BrowserFS/extrafs.min.js")
          .then((ExtraFS) => {
            const {
              FileSystem: { IsoFS, ZipFS },
            } = ExtraFS as typeof IBrowserFS;

            if (isIso) {
              if (!IsoFS?.Create) {
                reject(new Error("Error while mounting ISO FS."));
                return;
              }

              IsoFS.Create({ data: fileData }, createFs);
            } else {
              if (!ZipFS?.Create) {
                reject(new Error("Error while mounting ZIP FS."));
                return;
              }

              ZipFS.Create({ zipData: fileData }, createFs);
            }
          })
          .catch(reject);
      });
    },
    [readFile, rootFs]
  );
  const unMountFs = useCallback(
    (url: string): void => rootFs?.umount?.(url),
    [rootFs]
  );
  const unMapFs = useCallback(
    async (directory: string, hasNoHandle?: boolean): Promise<void> => {
      unMountFs(directory);
      await updateFolder(dirname(directory), undefined, directory);

      if (hasNoHandle) return;

      const { removeFileSystemHandle } = await import(
        "contexts/fileSystem/functions"
      );

      await removeFileSystemHandle(directory);
    },
    [unMountFs, updateFolder]
  );
  const { openTransferDialog } = useTransferDialog();
  const addFile = useCallback(
    (
      directory: string,
      callback: NewPath,
      accept?: string,
      multiple = true
    ): Promise<string[]> =>
      new Promise((resolve) => {
        const fileInput = document.createElement("input");

        fileInput.type = "file";
        fileInput.multiple = multiple;
        if (accept) fileInput.accept = accept;
        fileInput.setAttribute("style", "display: none");
        fileInput.addEventListener(
          "change",
          (event) => {
            handleFileInputEvent(
              event as InputChangeEvent,
              callback,
              directory,
              openTransferDialog
            );

            const { files } = getEventData(event as InputChangeEvent);

            if (files) {
              resolve(
                [...files].map((file) =>
                  files instanceof FileList
                    ? (file as File).name
                    : (
                        (
                          file as DataTransferItem
                        ).webkitGetAsEntry() as FileSystemEntry
                      ).name
                )
              );
            }

            fileInput.remove();
          },
          { once: true }
        );
        document.body.append(fileInput);
        fileInput.click();
      }),
    [openTransferDialog]
  );
  const mkdirRecursive = useCallback(
    async (path: string): Promise<void> => {
      const pathParts = path.split("/").filter(Boolean);
      const recursePath = async (position = 1, retry = 0): Promise<void> => {
        const makePath = join("/", pathParts.slice(0, position).join("/"));
        let created: boolean;

        try {
          created = (await exists(makePath)) || (await mkdir(makePath));
        } catch {
          created = false;
        }

        if (created) {
          if (position !== pathParts.length) {
            await recursePath(position + 1);
          }
        } else if (retry < 3) {
          await recursePath(position, retry + 1);
        }
      };

      await recursePath();
    },
    [exists, mkdir]
  );
  const deletePath = useCallback(
    async (path: string): Promise<boolean> => {
      let deleted = false;

      try {
        deleted = await unlink(path);
      } catch (error) {
        if ((error as ApiError).code === "EISDIR") {
          const dirContents = await readdir(path);

          await Promise.all(
            dirContents.map((entry) => deletePath(join(path, entry)))
          );
          deleted = await rmdir(path);
        }
      }

      if (Object.keys(fsWatchersRef.current || {}).includes(path)) {
        closeWithTransition(`FileExplorer${PROCESS_DELIMITER}${path}`);
      }

      return deleted;
    },
    [closeWithTransition, readdir, rmdir, unlink]
  );
  const createPath = useCallback(
    async (
      name: string,
      directory: string,
      buffer?: Buffer,
      iteration = 0,
      overwrite = false
    ): Promise<string> => {
      if (!name.trim()) return "";

      const isInternal = !buffer && isAbsolute(name);
      const baseName = isInternal ? basename(name) : name;
      const uniqueName = iteration
        ? iterateFileName(baseName, iteration)
        : baseName;
      const fullNewPath = join(directory, uniqueName);

      if (isInternal) {
        if (
          name !== fullNewPath &&
          directory !== name &&
          !directory.startsWith(`${name}/`) &&
          !rootFs?.mntMap[name]
        ) {
          if (await exists(fullNewPath)) {
            return createPath(name, directory, buffer, iteration + 1);
          }

          if (await rename(name, fullNewPath)) {
            updateFolder(dirname(name), "", name);
          }

          return uniqueName;
        }
      } else {
        const maybeMakePath = async (makePath: string): Promise<void> => {
          try {
            if (!(await exists(makePath))) {
              await mkdir(makePath);
              updateFolder(dirname(makePath), basename(makePath));
            }
          } catch (error) {
            if ((error as ApiError).code === "ENOENT") {
              await maybeMakePath(dirname(makePath));
              await maybeMakePath(makePath);
            }
          }
        };

        await maybeMakePath(dirname(fullNewPath));

        try {
          if (
            buffer
              ? await writeFile(fullNewPath, buffer, overwrite)
              : await mkdir(fullNewPath)
          ) {
            return uniqueName;
          }
        } catch (error) {
          if ((error as ApiError)?.code === "EEXIST") {
            return createPath(name, directory, buffer, iteration + 1);
          }
        }
      }

      return "";
    },
    [exists, mkdir, rename, rootFs?.mntMap, updateFolder, writeFile]
  );
  const restoredFsHandles = useRef(false);

  useEffect(() => {
    if (!restoredFsHandles.current && rootFs) {
      const restoreFsHandles = async (): Promise<void> => {
        restoredFsHandles.current = true;

        let mappedOntoDesktop = false;

        if (await hasIndexedDB(KEYVAL_DB)) {
          await Promise.all(
            Object.entries(await getFileSystemHandles()).map(
              async ([handleDirectory, handle]) => {
                if (!(await exists(handleDirectory))) {
                  try {
                    const mapDirectory = SYSTEM_DIRECTORIES.has(handleDirectory)
                      ? handleDirectory
                      : dirname(handleDirectory);

                    await mapFs(mapDirectory, handle);

                    if (mapDirectory === DESKTOP_PATH) mappedOntoDesktop = true;
                  } catch {
                    // Ignore failure
                  }
                }
              }
            )
          );
        }

        if (mappedOntoDesktop) updateFolder(DESKTOP_PATH);
      };

      restoreFsHandles();
    }
  }, [exists, mapFs, rootFs, updateFolder]);

  useEffect(() => {
    if (!rootFs) return;

    const overlayFs = rootFs?._getFs?.("/")?.fs as OverlayFS | undefined;
    const writable = overlayFs?.getOverlayedFileSystems?.()?.writable as
      | IndexedDBFileSystem
      | InMemoryFileSystem
      | undefined;

    if (!writable) return;

    const resumePath = join(DESKTOP_PATH, "Resume.pdf");
    const expectedMtime = get9pModifiedTime(resumePath);
    const expectedSize = get9pSize(resumePath);

    // no longer on the site: a copy this browser cached goes too
    const shipped = expectedMtime > 0 || expectedSize > 0;

    writable.stat(
      resumePath,
      false,
      (statError?: ApiError | null, stats?: Stats) => {
        if (statError || !stats) return;

        const statWithMs = stats as Stats & { mtimeMs?: number };
        const mtimeMs =
          typeof statWithMs.mtimeMs === "number"
            ? statWithMs.mtimeMs
            : stats.mtime instanceof Date
              ? stats.mtime.getTime()
              : 0;
        const isStale =
          !shipped ||
          (expectedMtime > 0 && mtimeMs > 0 && mtimeMs < expectedMtime) ||
          (expectedSize > 0 && stats.size >= 0 && stats.size !== expectedSize);

        if (!isStale) return;

        // Drop the cached copy so the desktop shows what the site ships.
        writable.unlink(resumePath, () => updateFolder(DESKTOP_PATH));
      }
    );
  }, [rootFs, updateFolder]);

  return useMemo(
    () => ({
      addFile,
      addFsWatcher,
      copyEntries,
      createPath,
      deletePath,
      mapFs,
      mkdirRecursive,
      mountEmscriptenFs,
      mountFs,
      mountHttpRequestFs,
      moveEntries,
      pasteList,
      removeFsWatcher,
      setPasteList,
      unMapFs,
      unMountFs,
      updateFolder,
      ...asyncFs,
    }),
    [
      addFile,
      addFsWatcher,
      asyncFs,
      copyEntries,
      createPath,
      deletePath,
      mapFs,
      mkdirRecursive,
      mountEmscriptenFs,
      mountFs,
      mountHttpRequestFs,
      moveEntries,
      pasteList,
      removeFsWatcher,
      unMapFs,
      unMountFs,
      updateFolder,
    ]
  );
};

export default useFileSystemContextState;
