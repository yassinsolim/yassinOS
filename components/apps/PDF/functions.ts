import { type TextItem } from "pdfjs-dist/types/src/display/api";
import { loadFiles } from "utils/functions";

export const readPdfText = async (pdfDoc: Buffer): Promise<string> => {
  await loadFiles(["/Program Files/PDF.js/pdf.js"]);

  const pages: string[] = [];

  if (window.pdfjsLib) {
    window.pdfjsLib.GlobalWorkerOptions.workerSrc =
      "/Program Files/PDF.js/pdf.worker.js";

    const loadingTask = window.pdfjsLib.getDocument(pdfDoc);

    try {
      const doc = await loadingTask.promise;

      for (let p = 0; p < doc.numPages; p += 1) {
        // eslint-disable-next-line no-await-in-loop
        const content = await (await doc.getPage(p + 1)).getTextContent();

        pages.push(
          content.items
            .map((item) => (item as TextItem).str || "")
            .filter(Boolean)
            .join(" ")
        );
      }
    } catch {
      // Ignore failure to read PDF
    } finally {
      // Each loading task starts its own worker
      loadingTask.destroy();
    }
  }

  return pages.join("\n");
};
