// LUCIAN WORKSPACE — Browser module (desktop only, blueprint §94-95).
//
// Real browser tabs via WebContentsView:
//  - Normal tabs share a persistent session (cookies survive restarts).
//  - Private tabs use an isolated in-memory session wiped when closed.
//  - Tor tabs are a planned later phase (requires bundling the Tor client);
//    the UI reports this honestly instead of faking it.

const { WebContentsView, session, ipcMain } = require("electron");

let mainWindow = null;
let nextId = 1;
const tabs = new Map(); // id -> { view, url, title, isPrivate, visible }

function tabList() {
  return [...tabs.entries()].map(([id, t]) => ({
    id,
    url: t.view.webContents.getURL() || t.url,
    title: t.view.webContents.getTitle() || t.url,
    isPrivate: t.isPrivate,
    canGoBack: t.view.webContents.navigationHistory?.canGoBack?.() ?? false,
    canGoForward: t.view.webContents.navigationHistory?.canGoForward?.() ?? false,
  }));
}

function broadcast() {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send("browser:tabs-changed", tabList());
  }
}

function normalizeUrl(input) {
  const raw = String(input || "").trim();
  if (!raw) return "about:blank";
  if (/^https?:\/\//i.test(raw)) return raw;
  if (/^[\w-]+(\.[\w-]+)+([/?#].*)?$/.test(raw)) return `https://${raw}`;
  return `https://duckduckgo.com/?q=${encodeURIComponent(raw)}`;
}

function hideAllViews() {
  for (const t of tabs.values()) {
    if (t.visible) {
      mainWindow.contentView.removeChildView(t.view);
      t.visible = false;
    }
  }
}

function registerBrowserModule(win) {
  mainWindow = win;

  ipcMain.handle("browser:open", (_e, { url, isPrivate }) => {
    const ses = isPrivate
      ? session.fromPartition(`private-${Date.now()}-${nextId}`) // in-memory, isolated
      : session.fromPartition("persist:lucian-browser");
    const view = new WebContentsView({
      webPreferences: {
        session: ses,
        nodeIntegration: false,
        contextIsolation: true,
        sandbox: true,
      },
    });
    const id = nextId++;
    tabs.set(id, { view, url: normalizeUrl(url), isPrivate: !!isPrivate, visible: false });
    view.webContents.on("page-title-updated", broadcast);
    view.webContents.on("did-navigate", broadcast);
    view.webContents.on("did-navigate-in-page", broadcast);
    view.webContents.loadURL(normalizeUrl(url));
    broadcast();
    return { id };
  });

  ipcMain.handle("browser:close", (_e, { id }) => {
    const t = tabs.get(id);
    if (!t) return { ok: false };
    if (t.visible) mainWindow.contentView.removeChildView(t.view);
    t.view.webContents.close();
    tabs.delete(id);
    broadcast();
    return { ok: true };
  });

  ipcMain.handle("browser:navigate", (_e, { id, url }) => {
    tabs.get(id)?.view.webContents.loadURL(normalizeUrl(url));
    return { ok: true };
  });

  ipcMain.handle("browser:back", (_e, { id }) => {
    const wc = tabs.get(id)?.view.webContents;
    if (wc?.navigationHistory?.canGoBack?.()) wc.navigationHistory.goBack();
    return { ok: true };
  });

  ipcMain.handle("browser:forward", (_e, { id }) => {
    const wc = tabs.get(id)?.view.webContents;
    if (wc?.navigationHistory?.canGoForward?.()) wc.navigationHistory.goForward();
    return { ok: true };
  });

  ipcMain.handle("browser:list", () => tabList());

  ipcMain.handle("browser:show", (_e, { id, bounds }) => {
    const t = tabs.get(id);
    if (!t) return { ok: false };
    hideAllViews();
    mainWindow.contentView.addChildView(t.view);
    t.view.setBounds({
      x: Math.round(bounds.x),
      y: Math.round(bounds.y),
      width: Math.round(bounds.width),
      height: Math.round(bounds.height),
    });
    t.visible = true;
    return { ok: true };
  });

  ipcMain.handle("browser:hideAll", () => {
    hideAllViews();
    return { ok: true };
  });
}

module.exports = { registerBrowserModule };
