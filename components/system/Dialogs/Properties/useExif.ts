import { useEffect } from "react";
import { type PropertiesMetaData } from "components/system/Dialogs/Properties";

type NumberObject = { toString: () => string };

type EXIFData = string | number | NumberObject | undefined;

type EXIFObject = Record<string, EXIFData>;

// exif-js stores the tags it doesn't know under the key "undefined"
const FILTER_KEYS = new Set(["UserComment", "undefined"]);

// ... and the values it can't read as undefined
const toMetaData = (data: EXIFObject): Record<string, string | number> =>
  Object.fromEntries(
    Object.entries(data)
      .filter(([key, value]) => !FILTER_KEYS.has(key) && value !== undefined)
      .map(([key, value]) => [
        key,
        typeof value === "number" ? value : String(value),
      ])
  );

const useExif = (
  fileData: Buffer | undefined,
  currentExif: Record<string, unknown> | undefined,
  setMetaData: React.Dispatch<React.SetStateAction<PropertiesMetaData>>
): void => {
  useEffect(() => {
    if (!fileData || currentExif) return;

    let canceled = false;

    import("exif-js")
      .then(({ default: EXIF }) => {
        if (canceled) return;

        // Copied, as fileData can be a view into a larger buffer
        const { thumbnail, ...data } = (EXIF.readFromBinaryFile(
          new Uint8Array(fileData).buffer
        ) || {}) as EXIFObject;
        const { blob, ...thumbnailData } = (thumbnail || {}) as EXIFObject;
        const exifMetaData = toMetaData(data);
        const thumbMetaData = toMetaData(thumbnailData);
        const hasExifData = Object.keys(exifMetaData).length > 0;
        const hasThumbData = Object.keys(thumbMetaData).length > 0;

        if (!hasExifData && !hasThumbData) return;

        if (hasThumbData && blob) {
          thumbMetaData.Image = URL.createObjectURL(blob as Blob);
        }

        setMetaData((currentMetaData) => ({
          ...currentMetaData,
          exif: {
            ...(hasExifData ? { EXIF: exifMetaData } : {}),
            ...(hasThumbData ? { Thumbnail: thumbMetaData } : {}),
          },
        }));
      })
      .catch(() => {
        // Malformed EXIF data, there is none to show
      });

    // eslint-disable-next-line consistent-return
    return () => {
      canceled = true;
    };
  }, [currentExif, fileData, setMetaData]);
};

export default useExif;
