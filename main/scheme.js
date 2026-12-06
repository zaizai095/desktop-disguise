const fs = require('fs');
const path = require('path');
const { builtinSchemesDir, ensureDir, userDataDir } = require('./paths');

const SCHEMA_VERSION = 1;

function blankScheme(name) {
  return {
    version: SCHEMA_VERSION,
    name: name || '未命名方案',
    wallpaper: null, // 壁纸引用：assets 相对路径或绝对路径
    items: [],
  };
}

// 轻量校验，缺字段补默认值
function normalize(raw) {
  const s = Object.assign(blankScheme(), raw || {});
  s.items = (s.items || []).map((it, i) => ({
    id: it.id || `item-${i + 1}`,
    label: it.label || `伪装文件夹 ${i + 1}`,
    icon: it.icon || null,
    x: typeof it.x === 'number' ? it.x : 0.5, // 0~1 归一化横坐标
    y: typeof it.y === 'number' ? it.y : 0.5,
    scale: typeof it.scale === 'number' ? it.scale : 1,
    rotation: typeof it.rotation === 'number' ? it.rotation : 0,
    folderName: it.folderName || `folder-${i + 1}`,
    clue: it.clue || '',
    hidden: it.hidden !== false,
  }));
  return s;
}

function load(file) {
  const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  return normalize(raw);
}

function save(file, scheme) {
  ensureDir(path.dirname(file));
  fs.writeFileSync(file, JSON.stringify(normalize(scheme), null, 2), 'utf8');
}

function listBuiltin() {
  const dir = builtinSchemesDir();
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .filter((f) => f.toLowerCase().endsWith('.json'))
    .map((f) => path.join(dir, f));
}

function userSchemesDir() {
  return ensureDir(path.join(userDataDir(), 'schemes'));
}

module.exports = {
  SCHEMA_VERSION,
  blankScheme,
  normalize,
  load,
  save,
  listBuiltin,
  userSchemesDir,
};
