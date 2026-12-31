type ResizeImageWorkerData = {
  data: {
    blob: Blob;
    canvas: OffscreenCanvas;
    maxDimension: number;
  };
};

globalThis.addEventListener(
  "message",
  async ({
    data: { blob, canvas, maxDimension },
  }: ResizeImageWorkerData): Promise<void> => {
    let resizedImage: Blob | undefined;

    try {
      const ctx = canvas.getContext("2d");

      if (ctx) {
        const bitmap = await createImageBitmap(blob);
        const offscreenCanvas = canvas;
        const ratio = Math.min(
          maxDimension / bitmap.width,
          maxDimension / bitmap.height
        );
        const dw = Math.round(bitmap.width * ratio);
        const dh = Math.round(bitmap.height * ratio);

        offscreenCanvas.width = dw;
        offscreenCanvas.height = dh;

        ctx.drawImage(bitmap, 0, 0, dw, dh);

        resizedImage = await offscreenCanvas.convertToBlob({
          type: "image/png",
        });
      }
    } catch {
      // The blob can't be decoded here (SVG, corrupt file), so keep it as it is
    }

    // Always answer: without a message the caller waits for its timeout
    globalThis.postMessage(resizedImage);
  },
  { passive: true }
);
