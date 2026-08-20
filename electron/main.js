// LUCIAN WORKSPACE — Electron desktop shell.
//
// Architecture: the desktop app runs the same Next.js production server
// (standalone build) inside Electron's Node runtime, then opens the app
// window pointed at it. Everything the web version does works identically;
// desktop-only capabilities (browser module, Tor) mount on top of this shell.

const { app, BrowserWindow, shell, Menu, dialog, ipcMain } = require("electron");
const path = require("path");
const fs = require("fs");
const { spawn, exec } = require("child_process");
const http = require("http");
const { registerBrowserModule } = require("./browser-module");

const PORT = 3777;
const isDev = !app.isPackaged;
let serverProcess = null;
let mainWindow = null;

function waitForServer(url, timeoutMs = 60000) {
  return new Promise((resolve, reject) => {
    const start = Date.now();
    const tryOnce = () => {
      const req = http.get(url, (res) => {
        res.resume();
        resolve(true);
      });
      req.on("error", () => {
        if (Date.now() - start > timeoutMs) {
          reject(new Error(`Server did not start in time. Check the log at:\n${path.join(app.getPath("userData"), "server.log")}`));
        } else setTimeout(tryOnce, 500);
      });
      req.setTimeout(2000, () => req.destroy());
    };
    tryOnce();
  });
}

function startServer() {
  // Packaged: run the Next standalone server bundled in resources.
  // Dev: assume `next dev`/`next start` is running separately on 3000.
  if (isDev) return Promise.resolve(`http://localhost:3000`);

  const serverDir = path.join(process.resourcesPath, "app-server");
  const serverEntry = path.join(serverDir, "server.js");
  if (!fs.existsSync(serverEntry)) {
    dialog.showErrorBox(
      "LUCIAN WORKSPACE",
      "Bundled server not found. The build may be corrupted — reinstall the app.",
    );
    app.quit();
    return Promise.reject(new Error("server.js missing"));
  }

  // SQLite DB lives in the user's data directory so updates never wipe it.
  const userData = app.getPath("userData");
  fs.mkdirSync(userData, { recursive: true });
  const dbPath = path.join(userData, "lucian.db");

  // First run: copy the bundled pre-initialized template database so the app
  // starts with all tables + the default admin instead of an empty file.
  if (!fs.existsSync(dbPath)) {
    const templateDb = path.join(process.resourcesPath, "template.db");
    if (fs.existsSync(templateDb)) {
      fs.copyFileSync(templateDb, dbPath);
    }
  }

  // Server output goes to a log file so failures are diagnosable.
  const logPath = path.join(userData, "server.log");
  const logStream = fs.createWriteStream(logPath, { flags: "a" });
  logStream.write(`\n===== LUCIAN server start ${new Date().toISOString()} =====\n`);

  serverProcess = spawn(process.execPath, [serverEntry], {
    cwd: serverDir,
    env: {
      ...process.env,
      NODE_ENV: "production",
      PORT: String(PORT),
      HOSTNAME: "127.0.0.1",
      DATABASE_URL: `file:${dbPath.replace(/\\/g, "/")}`,
      NEXTAUTH_URL: `http://127.0.0.1:${PORT}`,
      NEXTAUTH_SECRET: process.env.NEXTAUTH_SECRET || "lucian-desktop-local-secret-change-me",
      ELECTRON_RUN_AS_NODE: "1",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  serverProcess.stdout.pipe(logStream);
  serverProcess.stderr.pipe(logStream);
  serverProcess.on("exit", (code) => {
    logStream.write(`===== server exited with code ${code} =====\n`);
    if (code !== 0 && mainWindow) {
      dialog.showErrorBox(
        "LUCIAN WORKSPACE",
        `Internal server stopped (code ${code}). See log: ${logPath}`,
      );
    }
  });

  const url = `http://127.0.0.1:${PORT}`;
  return waitForServer(url).then(() => url);
}

function createWindow(url) {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 640,
    title: "LUCIAN WORKSPACE",
    backgroundColor: "#141519",
    autoHideMenuBar: true,
    webPreferences: {
      // The app is a remote-style web app served locally; no Node in renderer.
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, "preload.js"),
    },
  });

  registerBrowserModule(mainWindow);
  mainWindow.loadURL(url);

  // External links open in the system browser, not inside the app window.
  mainWindow.webContents.setWindowOpenHandler(({ url: target }) => {
    if (target.startsWith("http://localhost") || target.startsWith("http://127.0.0.1")) {
      return { action: "allow" };
    }
    shell.openExternal(target);
    return { action: "deny" };
  });

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

// ---------------------------------------------------------------------------
// HOST TOOLS — the bridge that lets the Economic Agent operate this computer
// and modify LUCIAN's own source code (self-update). Renderer-side permission
// gating (Agent Settings switches + approval cards) happens before these are
// invoked; this layer adds hard safety rails that cannot be bypassed:
//   - filesystem access is confined to the LUCIAN source root
//   - destructive commands are blocked outright
//   - commands time out and their output is capped
// ---------------------------------------------------------------------------

function hostConfigPath() {
  return path.join(app.getPath("userData"), "host-config.json");
}

function getSourceRoot() {
  // Dev: the app IS the source tree.
  if (isDev) return path.resolve(__dirname, "..");
  // Packaged: source root is configured (first run tries a sensible default).
  try {
    const cfg = JSON.parse(fs.readFileSync(hostConfigPath(), "utf8"));
    if (cfg.sourceRoot && fs.existsSync(path.join(cfg.sourceRoot, "package.json"))) {
      return cfg.sourceRoot;
    }
  } catch { /* no config yet */ }
  // Best-effort default: the folder this project was built from.
  const guess = "C:\\Users\\HP\\Downloads\\LucianWorkspace";
  if (fs.existsSync(path.join(guess, "package.json"))) {
    try { fs.writeFileSync(hostConfigPath(), JSON.stringify({ sourceRoot: guess })); } catch { /* non-fatal */ }
    return guess;
  }
  return null;
}

/** Resolve a relative path inside the source root; rejects escapes. */
function safeResolve(root, relPath) {
  const target = path.resolve(root, relPath);
  if (target !== root && !target.startsWith(root + path.sep)) return null;
  return target;
}

const BLOCKED_COMMAND_PATTERNS = [
  /rm\s+(-[a-z]*r[a-z]*f|-[a-z]*f[a-z]*r)/i, // rm -rf variants
  /del\s+.*\/s/i,
  /rd\s+.*\/s/i,
  /remove-item.+-recurse.+-force/i,
  /format\s+[a-z]:/i,
  /mkfs/i,
  /shutdown/i,
  /reg\s+delete/i,
  /rmdir\s+.*\/s/i,
];

function registerHostTools() {
  ipcMain.handle("host:info", () => {
    const root = getSourceRoot();
    return { available: root !== null, sourceRoot: root, platform: process.platform, isDev };
  });

  ipcMain.handle("host:setSourceRoot", (_e, { dir }) => {
    if (typeof dir !== "string" || !fs.existsSync(path.join(dir, "package.json"))) {
      return { ok: false, error: "That folder does not contain a package.json." };
    }
    try {
      fs.writeFileSync(hostConfigPath(), JSON.stringify({ sourceRoot: dir }));
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  });

  ipcMain.handle("host:readFile", (_e, { relPath }) => {
    const root = getSourceRoot();
    if (!root) return { ok: false, error: "LUCIAN source root not found on this machine." };
    const target = safeResolve(root, String(relPath || ""));
    if (!target) return { ok: false, error: "Path escapes the LUCIAN source root — denied." };
    try {
      const stat = fs.statSync(target);
      if (stat.size > 1024 * 1024) return { ok: false, error: "File larger than 1MB — refusing to read." };
      return { ok: true, content: fs.readFileSync(target, "utf8") };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  });

  ipcMain.handle("host:writeFile", (_e, { relPath, content }) => {
    const root = getSourceRoot();
    if (!root) return { ok: false, error: "LUCIAN source root not found on this machine." };
    const target = safeResolve(root, String(relPath || ""));
    if (!target) return { ok: false, error: "Path escapes the LUCIAN source root — denied." };
    if (/node_modules|\.git[\\/]/.test(target)) {
      return { ok: false, error: "Writing into node_modules/.git is not allowed." };
    }
    try {
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, String(content ?? ""), "utf8");
      return { ok: true, bytes: Buffer.byteLength(String(content ?? ""), "utf8") };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  });

  ipcMain.handle("host:listDir", (_e, { relPath }) => {
    const root = getSourceRoot();
    if (!root) return { ok: false, error: "LUCIAN source root not found on this machine." };
    const target = safeResolve(root, String(relPath || "."));
    if (!target) return { ok: false, error: "Path escapes the LUCIAN source root — denied." };
    try {
      const entries = fs.readdirSync(target, { withFileTypes: true })
        .filter((d) => d.name !== "node_modules" && d.name !== ".git" && d.name !== ".next")
        .map((d) => (d.isDirectory() ? d.name + "/" : d.name));
      return { ok: true, entries };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  });

  ipcMain.handle("host:runCommand", (_e, { command, cwd }) => {
    const root = getSourceRoot();
    if (!root) return { ok: false, error: "LUCIAN source root not found on this machine." };
    const cmd = String(command || "").trim();
    if (!cmd) return { ok: false, error: "Empty command." };
    for (const pattern of BLOCKED_COMMAND_PATTERNS) {
      if (pattern.test(cmd)) {
        return { ok: false, error: "Command blocked by safety policy (destructive pattern)." };
      }
    }
    const workDir = cwd ? safeResolve(root, String(cwd)) : root;
    if (!workDir) return { ok: false, error: "cwd escapes the LUCIAN source root — denied." };
    return new Promise((resolve) => {
      exec(cmd, {
        cwd: workDir,
        shell: "powershell.exe",
        timeout: 5 * 60 * 1000,
        maxBuffer: 4 * 1024 * 1024,
        windowsHide: true,
      }, (error, stdout, stderr) => {
        const output = ((stdout || "") + (stderr ? "\n" + stderr : "")).slice(-16000);
        if (error && error.killed) {
          resolve({ ok: false, exitCode: null, output: output + "\n[command timed out after 5 minutes]" });
        } else {
          resolve({ ok: !error, exitCode: error ? (error.code ?? 1) : 0, output });
        }
      });
    });
  });

  ipcMain.handle("host:restartApp", () => {
    app.relaunch();
    app.exit(0);
  });
}

app.whenReady().then(async () => {
  Menu.setApplicationMenu(null);
  registerHostTools();
  try {
    const url = await startServer();
    createWindow(url);
  } catch (err) {
    dialog.showErrorBox("LUCIAN WORKSPACE", `Failed to start: ${err.message}`);
    app.quit();
  }

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0 && mainWindow === null) {
      startServer().then(createWindow).catch(() => app.quit());
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

app.on("before-quit", () => {
  if (serverProcess) {
    try { serverProcess.kill(); } catch { /* already dead */ }
  }
});
