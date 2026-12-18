// Appended to tesseract-core-lstm.wasm.js at build time. Single-use worker.
self.onmessage = async ({ data: { pixels, width, height } }) => {
  try {
    const core = await TesseractCore();
    core.FS.writeFile(
      "/rus.traineddata",
      (()=>{const raw=atob(languageModel),bytes=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);return bytes})(),
    );
    const api = new core.TessBaseAPI();
    if (api.Init("/", "rus", 1)) throw Error("model");
    api.SetPageSegMode(core.PSM_SINGLE_BLOCK);
    const ptr = core._malloc(pixels.length);
    core.HEAPU8.set(pixels, ptr);
    api.SetImage(ptr, width, height, 4, width * 4);
    api.SetSourceResolution(300);
    self.postMessage({ text: api.GetUTF8Text() });
  } catch (e) {
    self.postMessage({ error: String(e) });
  }
};
