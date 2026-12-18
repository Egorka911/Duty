const { buildSync } = require("esbuild");
new Function(
  "require",
  buildSync({
    entryPoints: ["tests/queue.js"],
    bundle: true,
    platform: "node",
    write: false,
  }).outputFiles[0].text,
)(require);
for (const name of ["regression", "sync", "server", "android", "endpoints"])
  require("node:child_process").execFileSync(
    process.execPath,
    ["tests/" + name + ".cjs"],
    { stdio: "inherit" },
  );
