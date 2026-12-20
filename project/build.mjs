import { clientConfig } from "./client.mjs";
import { resolve, dirname } from "node:path";
import { unlinkSync } from "node:fs";
import { build, transformSync } from "esbuild";
import {
  readFileSync as read,
  writeFileSync as write,
  mkdirSync,
  copyFileSync,
} from "node:fs";
import { execFileSync } from "node:child_process";
import { gzipSync, gunzipSync } from "node:zlib";
// Inline the worker and Russian LSTM data so even the offline APK never sends a photo.
const engine = read(
  "node_modules/tesseract.js-core/tesseract-core-lstm.wasm.js",
  "utf8",
);
const model = gunzipSync(
  read("node_modules/@tesseract.js-data/rus/4.0.0_best_int/rus.traineddata.gz"),
).toString("base64");
const license = read("node_modules/tesseract.js-core/LICENSE", "utf8");
const worker =
  "/* Tesseract.js Core and Russian tessdata (Apache 2.0)\n" +
  license +
  "*/\n" +
  engine +
  "\nconst languageModel=" +
  JSON.stringify(model) +
  ";\n" +
  read("public/ocr-worker.js", "utf8");
const ocr =
  '<script type="text/plain" id="engine">' +
  worker.replaceAll("</script", "<\\/script") +
  "</script>";
const web = process.env.DUTY_WEB_CONFIG
  ? clientConfig(process.env.DUTY_WEB_CONFIG)
  : null;
const team =
  process.argv[2] === "--team" ? JSON.parse(process.env.DUTY_CLIENT) : null;
if (!team) {
  mkdirSync("dist", { recursive: true });
  mkdirSync("android/assets", { recursive: true });
  write("dist/ocr-4.js", worker);
  for (const name of [
    "manifest.webmanifest",
    "sw.js",
    "icon-192.png",
    "icon-512.png",
  ])
    copyFileSync("public/" + name, "dist/" + name);
}
// Android streams the bundled worker on first import. Keep file:// demo self-contained.
write(
  resolve(team ? dirname(process.argv[3]) : "android/assets", "ocr-4.js.gz"),
  gzipSync(worker),
);
execFileSync(process.execPath, [
  "node_modules/tailwindcss/lib/cli.js",
  "-i",
  "src/theme.css",
  "-o",
  "theme.min.css",
  "--minify",
]);
const formats = await build({
  entryPoints: ["src/formats.js"],
  write: false,
  bundle: true,
  minify: true,
  format: "iife",
  target: "es2022",
  define: {
    "import.meta.url": '"https://appassets.androidplatform.net/formats-41.js"',
  },
});
const formatsJS = formats.outputFiles[0].contents;
if (!team) write("dist/formats-41.js", formatsJS);
write(
  resolve(
    team ? dirname(process.argv[3]) : "android/assets",
    "formats-41.js.gz",
  ),
  gzipSync(formatsJS),
);
for (const demo of team ? [false] : [false, true]) {
  const bundle = await build({
    entryPoints: ["src/main.tsx"],
    bundle: true,
    write: false,
    charset: "utf8",
    target: "es2020",
    minify: true,
    define: {
      ...Object.fromEntries(
        ["url", "key", "room", "bot", "version"].map((k) => [
          "DUTY_CLIENT." + k,
          JSON.stringify((demo ? null : team || web)?.[k] ?? null),
        ]),
      ),
      DEMO: String(demo),
      "process.env.NODE_ENV": '"production"',
    },
    plugins: demo
      ? [
          {
            name: "sandbox",
            setup(ctx) {
              ctx.onResolve({ filter: /^\.\/connection$/ }, () => ({
                path: resolve("src/sandbox.js"),
              }));
            },
          },
        ]
      : [],
  });
  let header = read("public/start.html", "utf8");
  if (demo)
    header = header
      .replace(/<link rel="manifest"[^]*?<title>/, "<title>")
      .replace(/<script src=.*?<\/script>/, "");
  const html =
    header +
    (demo ? ocr : "") +
    "<style>" +
    read("theme.min.css", "utf8") +
    transformSync(read("src/glass.css", "utf8"), {
      loader: "css",
      minify: true,
    }).code +
    '</style></head><body><div id="root"></div><script>' +
    bundle.outputFiles[0].text.replaceAll("</script", "<\\/script") +
    "</script></body></html>";
  if (demo)
    write(
      "android/assets/demo.html",
      forAndroid(html.replace(ocr, ""), "https://example.invalid"),
    );
  if (team) {
    write(
      process.argv[3],
      forAndroid(html, team.url).replace(
        /(Контроль взвода · )[0-9.]+/,
        "Duty Team · " + team.version,
      ),
    );
  } else write(demo ? "Duty-Demo.html" : "dist/index.html", html);
}
unlinkSync("theme.min.css");
if (!team) copyFileSync("dist/index.html", "dist/telegram.html");
function forAndroid(html, url) {
  return html
    .replace(
      /<link rel="manifest"[^]*?<title>/,
      '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; connect-src ' +
        url +
        "; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; worker-src 'self' blob:; style-src 'unsafe-inline'; img-src data:; frame-src 'none'; base-uri 'none'; form-action 'none'\"><title>",
    )
    .replace(/<script src=.*?<\/script>/, "");
}
if (!team)
  write(
    "android/assets/index.html",
    forAndroid(
      read("dist/index.html", "utf8"),
      web?.url || "https://example.invalid",
    ),
  );
