import { spawn } from "node:child_process";

const isWindows = process.platform === "win32";
const npmCmd = isWindows ? "npm.cmd" : "npm";

function startProcess(name, args) {
  const child = spawn(npmCmd, args, {
    stdio: "inherit",
    shell: isWindows,
  });

  child.on("exit", (code, signal) => {
    if (signal) return;
    if (code && code !== 0) {
      console.error(`[${name}] exited with code ${code}`);
    }
  });

  return child;
}

console.log("Starting DocLens backend (port 5000) and frontend (port 3000)...");
console.log("Ensure backend/.env is configured with MONGODB_URI and JWT_SECRET.\n");

const backend = startProcess("backend", ["--prefix", "backend", "start"]);
const frontend = startProcess("frontend", ["--prefix", "frontend", "run", "dev"]);

function shutdown() {
  backend.kill("SIGTERM");
  frontend.kill("SIGTERM");
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
