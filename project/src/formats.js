import readXlsxFile from "read-excel-file";
import * as pdf from "pdfjs-dist/build/pdf.mjs";
import * as worker from "pdfjs-dist/build/pdf.worker.mjs";
globalThis.pdfjsWorker = worker;
function cell(x) {
  if (x instanceof Date) return x.toISOString().slice(0, 10);
  if (typeof x === "number" && x > 0 && x < 1) {
    const n = Math.round(x * 1440);
    return Math.floor(n / 60) + ":" + String(n % 60).padStart(2, "0");
  }
  return String(x ?? "").trim();
}
window.readDutyFile = async (file, ocr, signal) => {
  if (file.size > 12000000) throw Error("Максимальный размер файла — 12 МБ");
  if (/\.xlsx$/i.test(file.name)) {
    const rows = await readXlsxFile(file);
    if (rows.length > 500) throw Error("Выберите таблицу до 500 строк");
    return rows.map((row) => row.map(cell).join("  ")).join("\n");
  }
  const doc = await pdf.getDocument({
    data: await file.arrayBuffer(),
    isEvalSupported: false,
    useSystemFonts: true,
  }).promise;
  const lines = [];
  try {
    if (doc.numPages > 7) throw Error("Выберите PDF до семи страниц");
    for (let i = 1; i <= doc.numPages && !signal.aborted; i++) {
      const page = await doc.getPage(i),
        items = (await page.getTextContent()).items.filter((x) =>
          x.str?.trim(),
        );
      if (!items.length) {
        const size = page.getViewport({ scale: 1 }),
          v = page.getViewport({
            scale: 2000 / Math.max(size.width, size.height),
          });
        const canvas = document.createElement("canvas");
        canvas.width = v.width;
        canvas.height = v.height;
        await page.render({
          viewport: v,
          canvasContext: canvas.getContext("2d"),
        }).promise;
        lines.push(
          await ocr(
            await new Promise((resolve) => canvas.toBlob(resolve)),
            signal,
          ),
        );
        continue;
      }
      const groups = [];
      for (const x of items) {
        let group = groups.find((g) => Math.abs(g.y - x.transform[5]) < 3);
        if (!group) groups.push((group = { y: x.transform[5], items: [] }));
        group.items.push(x);
      }
      for (const g of groups.sort((a, b) => b.y - a.y))
        lines.push(
          g.items
            .sort((a, b) => a.transform[4] - b.transform[4])
            .map((x) => x.str)
            .join("  "),
        );
    }
    return lines.join("\n");
  } finally {
    await doc.destroy();
  }
};
