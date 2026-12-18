import { resolve } from "node:path";
import { unlinkSync } from "node:fs";
import { build } from "esbuild";
import {
  readFileSync as read,
  writeFileSync as write,
  mkdirSync,
  copyFileSync,
} from "node:fs";
import { execFileSync } from "node:child_process";
const team =
  process.argv[2] === "--team" ? JSON.parse(process.env.DUTY_CLIENT) : null;
if (!team) {
  mkdirSync("dist", { recursive: true });
  mkdirSync("android/assets", { recursive: true });
  for (const name of [
    "manifest.webmanifest",
    "sw.js",
    "icon-192.png",
    "icon-512.png",
  ])
    copyFileSync("public/" + name, "dist/" + name);
}
execFileSync(process.execPath, [
  "node_modules/tailwindcss/lib/cli.js",
  "-i",
  "src/theme.css",
  "-o",
  "theme.min.css",
  "--minify",
]);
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
          JSON.stringify(team?.[k] ?? null),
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
    "<style>" +
    read("theme.min.css", "utf8") +
    '</style></head><body><div id="root"></div><script>' +
    bundle.outputFiles[0].text.replaceAll("</script", "<\\/script") +
    "</script></body></html>";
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
function forAndroid(html, url) {
  return html
    .replace(
      /<link rel="manifest"[^]*?<title>/,
      '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; connect-src ' +
        url +
        "; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; frame-src 'none'; base-uri 'none'; form-action 'none'\"><title>",
    )
    .replace(/<script src=.*?<\/script>/, "");
}
if (!team)
  write(
    "android/assets/index.html",
    forAndroid(read("dist/index.html", "utf8"), "https://example.invalid"),
  );
