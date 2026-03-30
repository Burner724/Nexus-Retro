// Builds the Nexus Retro native bridge with the locally installed Windows toolchain.
// This keeps native setup predictable for local development and packaging.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import process from "node:process";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

function findPythonPath() {
  const localAppData = process.env.LOCALAPPDATA ?? path.join(os.homedir(), "AppData", "Local");
  const candidates = [
    process.env.NODE_GYP_FORCE_PYTHON,
    process.env.PYTHON,
    path.join(localAppData, "Programs", "Python", "Python312", "python.exe"),
    path.join(localAppData, "Programs", "Python", "Python311", "python.exe"),
    path.join(localAppData, "Programs", "Python", "Python310", "python.exe")
  ].filter(Boolean);

  return candidates.find((candidate) => fs.existsSync(candidate)) ?? null;
}

function findVcVarsPath() {
  const candidates = [
    path.join(
      process.env["ProgramFiles(x86)"] ?? "C:\\Program Files (x86)",
      "Microsoft Visual Studio",
      "2022",
      "BuildTools",
      "VC",
      "Auxiliary",
      "Build",
      "vcvars64.bat"
    ),
    path.join(
      process.env["ProgramFiles"] ?? "C:\\Program Files",
      "Microsoft Visual Studio",
      "18",
      "Community",
      "VC",
      "Auxiliary",
      "Build",
      "vcvars64.bat"
    )
  ];

  return candidates.find((candidate) => fs.existsSync(candidate)) ?? null;
}

function buildEnvironment(pythonPath) {
  const environment = { ...process.env };

  if (pythonPath) {
    const pythonDir = path.dirname(pythonPath);
    const pythonScriptsDir = path.join(pythonDir, "Scripts");
    environment.PYTHON = pythonPath;
    environment.NODE_GYP_FORCE_PYTHON = pythonPath;
    environment.npm_config_python = pythonPath;
    environment.PATH = [pythonDir, pythonScriptsDir, environment.PATH].filter(Boolean).join(path.delimiter);
  }

  return environment;
}

function spawnAndWait(command, args, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      stdio: "inherit",
      shell: false,
      windowsHide: false,
      ...options
    });

    child.on("error", reject);
    child.on("exit", (code) => {
      if (code === 0) {
        resolve();
        return;
      }

      reject(new Error(`Command failed with exit code ${code ?? "unknown"}.`));
    });
  });
}

async function main() {
  const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const pythonPath = findPythonPath();
  if (!pythonPath) {
    throw new Error("Python 3 was not found. Install Python 3.12 and try again.");
  }

  const env = buildEnvironment(pythonPath);
  const vcvarsPath = process.platform === "win32" ? findVcVarsPath() : null;
  const nodeGypScript = path.join(projectRoot, "node_modules", "node-gyp", "bin", "node-gyp.js");

  if (process.platform === "win32" && vcvarsPath) {
    const helperDirectory = path.join(projectRoot, "cache", "tools");
    const helperScriptPath = path.join(helperDirectory, "build-native.cmd");
    fs.mkdirSync(helperDirectory, { recursive: true });
    fs.writeFileSync(
      helperScriptPath,
      [
        "@echo off",
        `call "${vcvarsPath}"`,
        "if errorlevel 1 exit /b %errorlevel%",
        `cd /d "${projectRoot}"`,
        `set "PYTHON=${pythonPath}"`,
        `set "NODE_GYP_FORCE_PYTHON=${pythonPath}"`,
        `set "npm_config_python=${pythonPath}"`,
        `node "${nodeGypScript}" rebuild --directory native --python="${pythonPath}"`
      ].join("\r\n"),
      "utf8"
    );

    await spawnAndWait("cmd.exe", ["/d", "/s", "/c", "build-native.cmd"], {
      cwd: helperDirectory,
      env
    });
    return;
  }

  await spawnAndWait(process.execPath, [nodeGypScript, "rebuild", "--directory", "native", `--python=${pythonPath}`], {
    cwd: projectRoot,
    env
  });
}

main().catch((error) => {
  console.error("Nexus Retro could not build the native bridge.");
  console.error(error?.message ?? error);
  process.exit(1);
});
