// LUCIAN WORKSPACE — Electron preload.
// Exposes the desktop-only Browser API to the renderer via contextBridge.
// The web version never sees this — the Browser module detects its absence
// and shows an honest "desktop only" message.

const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("lucianDesktop", {
  version: "1.0.0",
  // Host tools — the Economic Agent's bridge to this computer and to
  // LUCIAN's own source code (self-update). Permission-gated in the UI;
  // hard safety rails (path confinement, blocked commands) in main.js.
  host: {
    info: () => ipcRenderer.invoke("host:info"),
    setSourceRoot: (dir) => ipcRenderer.invoke("host:setSourceRoot", { dir }),
    readFile: (relPath) => ipcRenderer.invoke("host:readFile", { relPath }),
    writeFile: (relPath, content) => ipcRenderer.invoke("host:writeFile", { relPath, content }),
    listDir: (relPath) => ipcRenderer.invoke("host:listDir", { relPath }),
    runCommand: (command, cwd) => ipcRenderer.invoke("host:runCommand", { command, cwd }),
    restartApp: () => ipcRenderer.invoke("host:restartApp"),
  },
  browser: {
    openTab: (url, isPrivate) => ipcRenderer.invoke("browser:open", { url, isPrivate }),
    closeTab: (id) => ipcRenderer.invoke("browser:close", { id }),
    navigate: (id, url) => ipcRenderer.invoke("browser:navigate", { id, url }),
    goBack: (id) => ipcRenderer.invoke("browser:back", { id }),
    goForward: (id) => ipcRenderer.invoke("browser:forward", { id }),
    listTabs: () => ipcRenderer.invoke("browser:list"),
    showTab: (id, bounds) => ipcRenderer.invoke("browser:show", { id, bounds }),
    hideAll: () => ipcRenderer.invoke("browser:hideAll"),
    onTabsChanged: (callback) => {
      const listener = (_e, tabs) => callback(tabs);
      ipcRenderer.on("browser:tabs-changed", listener);
      return () => ipcRenderer.removeListener("browser:tabs-changed", listener);
    },
  },
});
