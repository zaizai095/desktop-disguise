const { app } = require('electron');
const path = require('path');
const fs = require('fs');

// 工程根目录：开发模式为本仓根，打包后为 resources/app.asar
function appRoot() {
  if (app && app.isPackaged) return path.join(process.resourcesPath, 'app.asar');
  return path.join(__dirname, '..');
}

function assetsDir() {
  return path.join(appRoot(), 'assets');
}

function wallpapersDir() {
  return path.join(assetsDir(), 'wallpapers');
}

function iconsDir() {
  return path.join(assetsDir(), 'icons');
}

function builtinSchemesDir() {
  return path.join(appRoot(), 'schemes');
}

// 用户自定义素材与方案存放目录（不随仓库发布）
function userDataDir() {
  return app.getPath('userData');
}

function ensureDir(p) {
  fs.mkdirSync(p, { recursive: true });
  return p;
}

// 把方案里引用的路径解析成绝对路径：
// - 以 assets/ 开头的相对路径 -> 内置资源
// - 其余视为绝对路径
function resolveAsset(ref) {
  if (!ref) return null;
  if (path.isAbsolute(ref)) return ref;
  return path.join(appRoot(), ref);
}

// 打包后内置资源位于 app.asar 虚拟包内：Node fs 能读，但 SystemParametersInfo
// 这类外部 Win32 API 打不开 asar 路径（会导致壁纸黑屏）。这里把素材落到用户目录
// 的真实磁盘文件再返回；开发模式下直接返回原路径。
function materializeAsset(ref) {
  const abs = resolveAsset(ref);
  if (!abs) return null;
  const inAsar = app && app.isPackaged && abs.includes('app.asar');
  if (!inAsar) return abs;

  try {
    const sub = path.join('materialized', path.basename(path.dirname(abs)));
    const dir = ensureDir(path.join(userDataDir(), sub));
    const dest = path.join(dir, path.basename(abs));
    let fresh = false;
    try {
      fresh = fs.existsSync(dest) && fs.statSync(dest).size === fs.statSync(abs).size;
    } catch (_) { fresh = false; }
    if (!fresh) fs.copyFileSync(abs, dest);
    return dest;
  } catch (_) {
    return abs;
  }
}

module.exports = {
  appRoot,
  assetsDir,
  wallpapersDir,
  iconsDir,
  builtinSchemesDir,
  userDataDir,
  ensureDir,
  resolveAsset,
  materializeAsset,
};
