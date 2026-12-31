import { basename, dirname, extname, join } from "path";
import { type FFmpeg } from "@ffmpeg/ffmpeg";
import { type FFmpegTranscodeFile } from "utils/ffmpeg/types";
import { cleanUpBufferUrl, fetchBlob } from "utils/functions";

export const getFFmpeg = async (
  printLn: (message: string) => void = console.info
): Promise<FFmpeg> => {
  const { FFmpeg: CreateFFmpeg } = await import("@ffmpeg/ffmpeg");
  const ffmpeg = new CreateFFmpeg();

  ffmpeg.on("log", ({ message }) => printLn(message));

  const urls: string[] = [];
  const fetchToUrl = async (path: string): Promise<string> => {
    const url = URL.createObjectURL(await fetchBlob(path));

    urls.push(url);

    return url;
  };

  try {
    await ffmpeg.load({
      coreURL: await fetchToUrl("/System/ffmpeg/ffmpeg-core.js"),
      wasmURL: await fetchToUrl("/System/ffmpeg/ffmpeg-core.wasm"),
    });
  } catch (error) {
    ffmpeg.terminate();
    throw error;
  } finally {
    urls.forEach((url) => cleanUpBufferUrl(url));
  }

  return ffmpeg;
};

export const transcode = async (
  files: FFmpegTranscodeFile[],
  extension: string,
  printLn?: (message: string) => void
): Promise<FFmpegTranscodeFile[]> => {
  const ffmpeg = await getFFmpeg(printLn);
  const returnFiles: FFmpegTranscodeFile[] = [];

  try {
    await Promise.all(
      files.map(async ([fileName, fileData]) => {
        const baseName = basename(fileName);
        const newName = `${basename(fileName, extname(fileName))}.${extension}`;

        await ffmpeg.writeFile(baseName, fileData);
        await ffmpeg.exec(["-i", baseName, newName]);

        returnFiles.push([
          join(dirname(fileName), newName),
          Buffer.from((await ffmpeg.readFile(newName)) as Uint8Array),
        ]);
      })
    );
  } finally {
    // Stops the worker, which holds the wasm memory and the files
    ffmpeg.terminate();
  }

  return returnFiles;
};
