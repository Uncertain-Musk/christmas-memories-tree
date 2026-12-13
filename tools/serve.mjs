import { spawn } from "node:child_process";
const port = process.argv[2] || "4173";
console.log("http://127.0.0.1:" + port + "/");
spawn(
  process.platform === "win32" ? "py" : "python3",
  ["-m", "http.server", port, "--directory", "dist", "--bind", "127.0.0.1"],
  { stdio: "inherit" },
).on("exit", (code) => process.exit(code ?? 1));
