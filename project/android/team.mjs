import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  mkdtempSync,
  cpSync,
  rmSync,
  copyFileSync,
} from "node:fs";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { tmpdir } from "node:os";

// Only the existing public client configuration belongs in the Android bundle.
const read = (file) => readFileSync(file, "utf8");
const { url, key, room, bot } = JSON.parse(read(process.env.DUTY_CONFIG));
if (
  !/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url) ||
  !/^https:\/\/t\.me\/[A-Za-z0-9_]+bot$/i.test(bot) ||
  !/^[\w-]{1,64}$/.test(room) ||
  !/^sb_publishable_[\w-]{20,}$/.test(key)
)
  throw Error("Invalid Android client configuration");
const manifest = read("android/team/AndroidManifest.xml");
const version = manifest.match(/android:versionName="(\d+\.\d+\.\d+)"/)[1];
const dir = mkdtempSync(resolve(tmpdir(), "duty-team-"));
try {
  for (const name of ["TOOLS", "PLATFORM", "STORE", "PASSFILE", "ECJ"]) {
    if (process.env[name]) process.env[name] = resolve(process.env[name]);
    else if (name !== "ECJ") throw Error("Required parameter: " + name);
  }
  mkdirSync(dir + "/assets");
  mkdirSync(dir + "/src");
  cpSync("android/res", dir + "/res", { recursive: true });
  copyFileSync("android/build.sh", dir + "/build.sh");
  writeFileSync(dir + "/AndroidManifest.xml", manifest);
  for (const file of [
    "src/MainActivity",
    "src/DayWidget",
    "team/Channel",
    "team/ReleasePolicy",
    "team/ApkProvider",
  ]) {
    const java = read("android/" + file + ".java")
      .replace("dutymotion.preview;", "dutymotion.team;")
      .replace("https://example.invalid/functions/", url + "/functions/")
      .replace("https://example.invalid", bot);
    writeFileSync(dir + "/" + file.replace("team/", "src/") + ".java", java);
  }
  const client = JSON.stringify({ url, key, room, bot, version });
  execFileSync(
    process.execPath,
    ["build.mjs", "--team", dir + "/assets/index.html"],
    { stdio: "inherit", env: { ...process.env, DUTY_CLIENT: client } },
  );
  const html = read(dir + "/assets/index.html");
  if (
    html.includes("example.invalid") ||
    !html.includes(key) ||
    !html.includes("connect-src " + url + ";") ||
    html.includes("telegram-web-app.js")
  )
    throw Error("Unexpected Android network policy");
  execFileSync("bash", ["build.sh"], {
    cwd: dir,
    stdio: "inherit",
    env: { ...process.env, APK_NAME: "Duty-Team.apk" },
  });
  // Public certificate of Duty Team 3.0.2. Never export the private key.
  const certificate =
    "ed312baf275a33efcca314aca62b83daf176420292e089fb74d9ab5e3517b944";
  const report = execFileSync(
    resolve(process.env.TOOLS, "apksigner"),
    ["verify", "--print-certs", dir + "/out/Duty-Team.apk"],
    { encoding: "utf8" },
  );
  const signers = [
    ...report.matchAll(
      /^Signer #\d+ certificate SHA-256 digest: ([a-f0-9]+)$/gim,
    ),
  ];
  if (signers.length !== 1 || signers[0][1].toLowerCase() !== certificate)
    throw Error("Team certificate does not match the installed 3.0.2 release");
  mkdirSync("android/out", { recursive: true });
  copyFileSync(
    dir + "/out/Duty-Team.apk",
    "android/out/Duty-Team-" + version + ".apk",
  );
} finally {
  rmSync(dir, { recursive: true, force: true });
}
