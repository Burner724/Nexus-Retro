// Verifies the expected Node.js and npm runtime before installs begin.
// This keeps the Nexus Retro toolchain predictable on Windows dev machines.
import process from "node:process";

const requiredNode = {
  major: 24,
  minor: 14,
  patchMinimum: 1
};

const requiredNpm = {
  major: 11,
  minorMinimum: 11
};

function parseVersion(value) {
  const match = /^v?(\d+)\.(\d+)\.(\d+)/.exec(value ?? "");
  if (!match) {
    return null;
  }

  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3])
  };
}

function isNodeCompatible(version) {
  return (
    version &&
    version.major === requiredNode.major &&
    version.minor === requiredNode.minor &&
    version.patch >= requiredNode.patchMinimum
  );
}

function isNpmCompatible(version) {
  return (
    version &&
    version.major === requiredNpm.major &&
    version.minor >= requiredNpm.minorMinimum
  );
}

function readNpmVersion() {
  const userAgent = process.env.npm_config_user_agent ?? "";
  const match = /npm\/(\d+\.\d+\.\d+)/.exec(userAgent);
  return parseVersion(match?.[1] ?? "");
}

const nodeVersion = parseVersion(process.versions.node);
const npmVersion = readNpmVersion();
const problems = [];

if (!isNodeCompatible(nodeVersion)) {
  problems.push(
    `Node ${process.versions.node} is installed, but Nexus Retro expects Node 24.14.x with a minimum of 24.14.1.`
  );
}

if (npmVersion && !isNpmCompatible(npmVersion)) {
  problems.push(
    `npm ${npmVersion.major}.${npmVersion.minor}.${npmVersion.patch} is installed, but Nexus Retro expects npm 11.11.x or newer within major 11.`
  );
}

if (problems.length > 0) {
  console.error("Nexus Retro runtime check failed.");
  for (const problem of problems) {
    console.error(`- ${problem}`);
  }
  console.error("- Run `nvm use` if you have nvm, or install Node.js 24.14.1 LTS and npm 11.11.0.");
  process.exit(1);
}

console.log(`Runtime OK: Node ${process.versions.node}${npmVersion ? `, npm ${npmVersion.major}.${npmVersion.minor}.${npmVersion.patch}` : ""}`);
