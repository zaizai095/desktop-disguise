const fs = require('fs');
const path = require('path');
const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const platform = require('./platform');
const scheme = require('./scheme');
const apply = require('./apply');
const {
  wallpapersDir,
  iconsDir,
  resolveAsset,
  ensureDir,
  userDataDir,
} = require('./paths');

let mainWindow = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1180,
    height: 820,
    minWidth: 960,
    minHeight: 640,
    backgroundColor: '#1e1f24',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  mainWindow.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));

  // 调试：把渲染层控制台与加载异常透传到主进程日志
  mainWindow.webContents.on('console-message', (_evt, level, message) => {
    console.log(`[renderer:${level}] ${message}`);
  });
  mainWindow.webContents.on('did-fail-load', (_evt, code, desc, url) => {
    console.error(`[renderer:load-fail] ${code} ${desc} ${url}`);
  });
  mainWindow.webContents.on('render-process-gone', (_evt, details) => {
    console.error('[renderer:gone]', JSON.stringify(details));
  });

  if (process.argv.includes('--dev')) {
    mainWindow.webContents.openDevTools();
  }
  mainWindow.on('closed', () => { mainWindow = null; });
}

app.whenReady().then(() => {
  registerIpc();
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

function listImagesIn(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .filter((f) => /\.(png|jpe?g|webp|ico|gif)$/i.test(f))
    .map((f) => ({ name: f, ref: path.join('assets', path.basename(dir), f) }));
}

function registerIpc() {
  ipcMain.handle('platform:info', () => ({
    name: platform.platformName,
    supportsIcon: platform.platformName !== 'darwin', // macOS 图标待实现
  }));

  // ---- 方案读写 ----
  ipcMain.handle('scheme:builtin', () => scheme.listBuiltin());

  ipcMain.handle('scheme:load', (_evt, file) => scheme.load(file));

  ipcMain.handle('scheme:save', (_evt, file, data) => {
    scheme.save(file, data);
    return { ok: true, file };
  });

  ipcMain.handle('scheme:new', () => scheme.blankScheme());

  ipcMain.handle('scheme:export', async (_evt, data) => {
    const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
      defaultPath: `${data.name || 'scheme'}.json`,
      filters: [{ name: 'JSON', extensions: ['json'] }],
    });
    if (canceled || !filePath) return { ok: false, canceled: true };
    scheme.save(filePath, data);
    return { ok: true, file: filePath };
  });

  ipcMain.handle('scheme:import', async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow, {
      filters: [{ name: 'JSON', extensions: ['json'] }],
      properties: ['openFile'],
    });
    if (canceled || !filePaths?.length) return { ok: false, canceled: true };
    return { ok: true, data: scheme.load(filePaths[0]) };
  });

  // ---- 素材 ----
  ipcMain.handle('assets:wallpapers', () => listImagesIn(wallpapersDir()));
  ipcMain.handle('assets:icons', () => listImagesIn(iconsDir()));

  ipcMain.handle('assets:upload', async (_evt, kind) => {
    const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow, {
      properties: ['openFile'],
      filters: [{ name: '图片', extensions: ['png', 'jpg', 'jpeg', 'webp', 'ico'] }],
    });
    if (canceled || !filePaths?.length) return { ok: false, canceled: true };
    const src = filePaths[0];
    const destDir = ensureDir(path.join(userDataDir(), kind === 'wallpaper' ? 'wallpapers' : 'icons'));
    const dest = path.join(destDir, path.basename(src));
    fs.copyFileSync(src, dest);
    return { ok: true, ref: dest, name: path.basename(src) };
  });

  // ---- 应用 / 恢复 ----
  ipcMain.handle('apply:run', (_evt, data) => apply.applyScheme(data));
  ipcMain.handle('apply:restore', (_evt, removeFolders) => apply.restoreScheme(removeFolders));
  ipcMain.handle('apply:state', () => apply.loadState());

  // 解析素材为可显示的绝对路径（渲染进程用 <img> 加载本地文件）
  ipcMain.handle('asset:resolve', (_evt, ref) => resolveAsset(ref));
}
