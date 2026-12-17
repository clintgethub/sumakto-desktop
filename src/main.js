"use strict";

const { app, BrowserWindow, screen, shell, globalShortcut, dialog } = require("electron");
const { pickCustomerDisplay, isSameSite } = require("./screens");

// Live Sumakto site. SUMAKTO_URL can point at a test site (for example the
// Replit development preview) without rebuilding.
const BASE_URL = (process.env.SUMAKTO_URL || "https://cssk-me.com").replace(/\/+$/, "");
const CUSTOMER_URL = `${BASE_URL}/customer-display?desktop=1`;
// Lets the Sumakto web app know it runs inside the desktop app, so it skips
// the browser pop-up / permission steps for the customer display.
const UA_SUFFIX = ` SumaktoDesktop/${app.getVersion()}`;

let tillWindow = null;
let customerWindow = null;
let quitting = false;

const secureWebPreferences = {
  contextIsolation: true,
  nodeIntegration: false,
  sandbox: true,
  spellcheck: false,
};

// Only one copy of the app may run; a second launch just focuses the till.
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (tillWindow) {
      if (tillWindow.isMinimized()) tillWindow.restore();
      tillWindow.focus();
    }
  });
  app.whenReady().then(start);
}

function applyUserAgent(win) {
  const ua = win.webContents.getUserAgent();
  if (!ua.includes("SumaktoDesktop/")) win.webContents.setUserAgent(ua + UA_SUFFIX);
}

// Keep each window on the Sumakto site. Other links (for example Accounting
// or help pages) open in the normal browser, except Sumakto's own pop-ups.
function lockToSite(win) {
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("https://") && !isSameSite(url, BASE_URL)) {
      // Accounting sign-in and similar flows: open in the default browser.
      shell.openExternal(url);
      return { action: "deny" };
    }
    if (isSameSite(url, BASE_URL) && url.includes("/customer-display")) {
      // The desktop app manages the customer screen itself.
      return { action: "deny" };
    }
    if (isSameSite(url, BASE_URL)) {
      return {
        action: "allow",
        overrideBrowserWindowOptions: { autoHideMenuBar: true, webPreferences: secureWebPreferences },
      };
    }
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", (event, url) => {
    if (!isSameSite(url, BASE_URL)) {
      event.preventDefault();
      if (url.startsWith("https://")) shell.openExternal(url);
    }
  });
}

function showOfflinePage(win, target) {
  win.webContents.on("did-fail-load", (_e, code, desc, url, isMainFrame) => {
    if (!isMainFrame || code === -3) return; // -3 = aborted by a redirect
    const html = `<!doctype html><meta charset="utf-8"><title>Sumakto POS</title>
      <body style="font-family:Segoe UI,Arial,sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;background:#fff7ed;color:#1c1917">
      <div style="text-align:center"><h1 style="margin:0 0 8px">No connection</h1>
      <p>Sumakto could not be reached. Check the internet connection.</p>
      <p style="color:#78716c">Retrying automatically…</p></div></body>`;
    win.loadURL("data:text/html;charset=utf-8," + encodeURIComponent(html));
    setTimeout(() => {
      if (!win.isDestroyed()) win.loadURL(target);
    }, 10000);
  });
}

function createTillWindow() {
  const primary = screen.getPrimaryDisplay();
  tillWindow = new BrowserWindow({
    x: primary.bounds.x,
    y: primary.bounds.y,
    width: primary.workAreaSize.width,
    height: primary.workAreaSize.height,
    title: "Sumakto POS",
    autoHideMenuBar: true,
    show: false,
    backgroundColor: "#ffffff",
    webPreferences: secureWebPreferences,
  });
  applyUserAgent(tillWindow);
  lockToSite(tillWindow);
  showOfflinePage(tillWindow, BASE_URL);
  tillWindow.once("ready-to-show", () => {
    tillWindow.setFullScreen(true);
    tillWindow.show();
  });
  tillWindow.on("closed", () => {
    tillWindow = null;
    quitting = true;
    app.quit();
  });
  tillWindow.loadURL(BASE_URL);
}

function createCustomerWindow() {
  const primary = screen.getPrimaryDisplay();
  const target = pickCustomerDisplay(screen.getAllDisplays(), primary);
  if (!target) return; // only one screen connected
  if (customerWindow && !customerWindow.isDestroyed()) {
    customerWindow.setFullScreen(false);
    customerWindow.setBounds(target.bounds);
    customerWindow.setFullScreen(true);
    return;
  }
  customerWindow = new BrowserWindow({
    x: target.bounds.x,
    y: target.bounds.y,
    width: target.bounds.width,
    height: target.bounds.height,
    title: "Sumakto customer display",
    frame: false,
    fullscreen: true,
    autoHideMenuBar: true,
    focusable: false,
    skipTaskbar: true,
    show: false,
    backgroundColor: "#ffffff",
    webPreferences: secureWebPreferences,
  });
  applyUserAgent(customerWindow);
  lockToSite(customerWindow);
  showOfflinePage(customerWindow, CUSTOMER_URL);
  customerWindow.once("ready-to-show", () => {
    // Re-apply the position in case Windows moved the window while loading.
    customerWindow.setBounds(target.bounds);
    customerWindow.setFullScreen(true);
    customerWindow.showInactive();
  });
  customerWindow.on("closed", () => {
    customerWindow = null;
  });
  customerWindow.loadURL(CUSTOMER_URL);
}

function closeCustomerWindow() {
  if (customerWindow && !customerWindow.isDestroyed()) customerWindow.close();
  customerWindow = null;
}

function syncCustomerWindow() {
  const target = pickCustomerDisplay(screen.getAllDisplays(), screen.getPrimaryDisplay());
  if (target) createCustomerWindow();
  else closeCustomerWindow();
}

function registerShortcuts() {
  // Leave full screen on the till (for staff/admin): Ctrl+Shift+F
  globalShortcut.register("CommandOrControl+Shift+F", () => {
    if (tillWindow) tillWindow.setFullScreen(!tillWindow.isFullScreen());
  });
  // Quit the app: Ctrl+Shift+Q (asks first)
  globalShortcut.register("CommandOrControl+Shift+Q", async () => {
    if (!tillWindow) return app.quit();
    const { response } = await dialog.showMessageBox(tillWindow, {
      type: "question",
      buttons: ["Cancel", "Quit"],
      defaultId: 0,
      cancelId: 0,
      message: "Close Sumakto POS?",
    });
    if (response === 1) {
      quitting = true;
      app.quit();
    }
  });
}

function setupAutoStart() {
  // Start with Windows (only for the installed app, not during development).
  if (app.isPackaged && process.platform === "win32") {
    app.setLoginItemSettings({ openAtLogin: true });
  }
}

function setupAutoUpdate() {
  if (!app.isPackaged) return;
  try {
    const { autoUpdater } = require("electron-updater");
    autoUpdater.autoDownload = true;
    autoUpdater.autoInstallOnAppQuit = true; // installs on next restart
    autoUpdater.checkForUpdates().catch(() => {});
    setInterval(() => autoUpdater.checkForUpdates().catch(() => {}), 6 * 60 * 60 * 1000);
  } catch {
    // Updates are optional; the app keeps working without them.
  }
}

function start() {
  createTillWindow();
  createCustomerWindow();
  screen.on("display-added", syncCustomerWindow);
  screen.on("display-removed", syncCustomerWindow);
  screen.on("display-metrics-changed", syncCustomerWindow);
  registerShortcuts();
  setupAutoStart();
  setupAutoUpdate();
}

app.on("will-quit", () => globalShortcut.unregisterAll());
app.on("window-all-closed", () => {
  if (quitting || process.platform !== "darwin") app.quit();
});
