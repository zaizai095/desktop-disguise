const fs = require('fs');
const path = require('path');
const { app } = require('electron');
const platform = require('./platform');
const { resolveAsset, ensureDir, userDataDir, materializeAsset } = require('./paths');

function stateFile() {
  return path.join(userDataDir(), 'applied.json');
}

// 与内部保留文件/系统位重名的名字不能作为文件夹名，避免把图标文件名泄露成桌面名称
const RESERVED_FOLDER_NAMES = new Set([
  'icon.ico', 'icon', 'desktop.ini', 'desktop', 'thumbs.db',
]);

// 防止文件夹名包含路径分隔符造成目录逃逸
function safeName(name, fallback) {
  let n = String(name == null ? '' : name)
    .replace(/[\\/:*?"<>|]/g, '_')
    .trim();
  const bad = !n
    || RESERVED_FOLDER_NAMES.has(n.toLowerCase())
    || n === '.' || n === '..'
    || path.isAbsolute(n);
  if (bad) n = fallback || 'folder';
  return n;
}

function currentWallpaper() {
  // 尽力读取当前壁纸，便于恢复；读不到则返回 null
  try {
    if (process.platform === 'win32') {
      const reg = require('child_process').spawnSync(
        'reg', ['query', 'HKCU\\Control Panel\\Desktop', '/v', 'WallPaper'],
        { encoding: 'utf8' }
      );
      const m = (reg.stdout || '').match(/WallPaper\s+REG_SZ\s+(.+)/);
      return m ? m[1].trim() : null;
    }
  } catch (_) { /* 忽略 */ }
  return null;
}

function loadState() {
  const f = stateFile();
  if (!fs.existsSync(f)) return null;
  try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (_) { return null; }
}

function applyScheme(scheme, targetRoot) {
  const root = targetRoot || app.getPath('desktop');
  ensureDir(root);
  const results = [];
  const appliedItems = [];

  // 1. 壁纸（asar 内置图先落到真实磁盘，否则外部 API 读取失败会黑屏）
  const wallpaperAbs = scheme.wallpaper ? materializeAsset(scheme.wallpaper) : null;
  let wallpaperResult = { ok: true, message: '未设置壁纸' };
  if (wallpaperAbs) {
    wallpaperResult = platform.setWallpaper(wallpaperAbs);
  }

  // 2. 逐个生成伪装文件夹
  scheme.items.forEach((item, index) => {
    // 桌面文件夹名跟随预览显示名称；显示名缺失时才回退到文件夹名字段。
    // 若两者都缺失或命中保留名，回退到 folder-N。
    const fallback = `folder-${index + 1}`;
    let folderName = safeName(item.label || item.folderName, fallback);
    let folderPath = path.join(root, folderName);
    // 兜底：若解析后仍落到目标根目录本身或逃逸到根之外，用回退名重建，避免误写桌面根的 desktop.ini
    const normRoot = path.normalize(root);
    if (path.normalize(folderPath) === normRoot || !path.normalize(folderPath).startsWith(normRoot)) {
      folderName = fallback;
      folderPath = path.join(root, folderName);
    }
    ensureDir(folderPath);

    if (item.clue) {
      fs.writeFileSync(
        path.join(folderPath, 'clue.txt'),
        `【${item.label}】\n${item.clue}\n`,
        'utf8'
      );
    }

    const iconAbs = item.icon ? resolveAsset(item.icon) : null;
    const iconResult = iconAbs
      ? platform.setFolderIcon(folderPath, iconAbs)
      : { ok: true, message: '未指定图标' };

    results.push({ label: item.label, folderPath, iconResult });
    appliedItems.push({
      label: item.label,
      folderName,
      folderPath,
      icon: item.icon || null,
    });
  });

  // 3. 记录状态用于恢复
  const state = {
    appliedAt: new Date().toISOString(),
    schemeName: scheme.name,
    targetRoot: root,
    previousWallpaper: currentWallpaper(),
    items: appliedItems,
  };
  ensureDir(path.dirname(stateFile()));
  fs.writeFileSync(stateFile(), JSON.stringify(state, null, 2), 'utf8');

  return {
    ok: results.every((r) => r.iconResult.ok) && wallpaperResult.ok,
    wallpaper: wallpaperResult,
    items: results,
  };
}

function restoreScheme(removeFolders = false) {
  const state = loadState();
  if (!state) return { ok: true, message: '当前没有已应用的方案' };

  const restored = [];
  for (const item of state.items) {
    const r = platform.clearFolderIcon(item.folderPath);
    const clueFile = path.join(item.folderPath, 'clue.txt');
    if (fs.existsSync(clueFile)) {
      try { fs.unlinkSync(clueFile); } catch (_) { /* 忽略 */ }
    }
    if (removeFolders && fs.existsSync(item.folderPath)) {
      try { fs.rmSync(item.folderPath, { recursive: true, force: true }); } catch (_) { /* 忽略占用 */ }
    }
    restored.push({ label: item.label, result: r });
  }

  // 还原壁纸
  let wallpaperResult = { ok: true, message: '无原壁纸记录' };
  if (state.previousWallpaper && fs.existsSync(state.previousWallpaper)) {
    wallpaperResult = platform.setWallpaper(state.previousWallpaper);
  }

  try { fs.unlinkSync(stateFile()); } catch (_) { /* 忽略 */ }

  return { ok: true, wallpaper: wallpaperResult, items: restored };
}

module.exports = { applyScheme, restoreScheme, loadState, stateFile, safeName };
