const $ = (id) => document.getElementById(id);

let scheme = { version: 1, name: '', wallpaper: null, items: [] };
let selectedId = null;
let wallpapers = [];
let icons = [];

const canvas = $('canvas');

// ---------- 工具 ----------
function toFileUrl(p) {
  if (!p) return '';
  if (/^file:\/\//.test(p)) return p;
  return 'file://' + p.replace(/\\/g, '/');
}

async function resolveRef(ref) {
  if (!ref) return '';
  const abs = await window.api.assets.resolve(ref);
  return toFileUrl(abs || ref);
}

function uid() {
  return 'item-' + Math.random().toString(36).slice(2, 8);
}

const RESERVED_FOLDER_NAMES = new Set(['icon.ico', 'icon', 'desktop.ini', 'desktop', 'thumbs.db']);

function safeFolder(name) {
  let n = String(name == null ? '' : name).replace(/[\\/:*?"<>|]/g, '_').trim();
  if (!n || RESERVED_FOLDER_NAMES.has(n.toLowerCase())) n = 'folder';
  return n;
}

function setStatus(msg) {
  $('status').textContent = msg;
}

// ---------- 素材加载 ----------
async function loadAssets() {
  wallpapers = await window.api.assets.wallpapers();
  icons = await window.api.assets.icons();
  renderWallpaperList();
  renderIconList();
}

function renderWallpaperList() {
  const box = $('wallpaper-list');
  box.innerHTML = '';
  wallpapers.forEach((w) => {
    const el = document.createElement('div');
    el.className = 'thumb' + (scheme.wallpaper === w.ref ? ' active' : '');
    el.title = w.name;
    const img = document.createElement('img');
    resolveRef(w.ref).then((u) => { img.src = u; });
    el.appendChild(img);
    el.onclick = () => {
      scheme.wallpaper = w.ref;
      renderWallpaperList();
      renderCanvas();
    };
    box.appendChild(el);
  });
}

function renderIconList() {
  const box = $('icon-list');
  box.innerHTML = '';
  icons.forEach((ic) => {
    const el = document.createElement('div');
    el.className = 'thumb';
    el.title = ic.name;
    const img = document.createElement('img');
    resolveRef(ic.ref).then((u) => { img.src = u; });
    el.appendChild(img);
    el.onclick = () => addItem(ic);
    box.appendChild(el);
  });
}

// ---------- 画布 ----------
async function renderCanvas() {
  // 背景壁纸
  if (scheme.wallpaper) {
    const u = await resolveRef(scheme.wallpaper);
    canvas.style.backgroundImage = u ? `url("${u}")` : '';
    $('canvas-empty').style.display = 'none';
  } else {
    canvas.style.backgroundImage = '';
    $('canvas-empty').style.display = 'flex';
  }

  // 清除旧 item
  canvas.querySelectorAll('.item').forEach((n) => n.remove());

  for (const item of scheme.items) {
    const el = document.createElement('div');
    el.className = 'item' + (item.id === selectedId ? ' selected' : '');
    el.dataset.id = item.id;
    el.style.left = (item.x * 100) + '%';
    el.style.top = (item.y * 100) + '%';
    el.style.transform =
      `translate(-50%,-50%) rotate(${item.rotation}deg) scale(${item.scale})`;

    const img = document.createElement('img');
    resolveRef(item.icon).then((u) => { img.src = u; });
    el.appendChild(img);

    const label = document.createElement('div');
    label.className = 'label';
    label.textContent = item.label;
    el.appendChild(label);

    el.onpointerdown = (e) => startDrag(e, item.id);
    el.onclick = (e) => { e.stopPropagation(); selectItem(item.id); };
    canvas.appendChild(el);
  }
}

function addItem(ic) {
  const base = (ic.name || 'icon').replace(/\.[^.]+$/, '');
  const item = {
    id: uid(),
    label: base,
    icon: ic.ref,
    x: 0.5,
    y: 0.5,
    scale: 1,
    rotation: 0,
    folderName: safeFolder(base || `folder-${scheme.items.length + 1}`),
    clue: '',
    hidden: true,
  };
  scheme.items.push(item);
  selectedId = item.id;
  renderCanvas();
  renderProp();
}

function selectItem(id) {
  selectedId = id;
  renderCanvas();
  renderProp();
}

function currentItem() {
  return scheme.items.find((i) => i.id === selectedId) || null;
}

// ---------- 拖拽 ----------
let drag = null;

function startDrag(e, id) {
  e.preventDefault();
  e.stopPropagation();
  selectItem(id);
  drag = { id, offsetX: 0, offsetY: 0 };
  const rect = canvas.getBoundingClientRect();
  const item = currentItem();
  if (item) {
    drag.offsetX = e.clientX - (rect.left + item.x * rect.width);
    drag.offsetY = e.clientY - (rect.top + item.y * rect.height);
  }
  window.addEventListener('pointermove', onDrag);
  window.addEventListener('pointerup', endDrag);
}

function onDrag(e) {
  if (!drag) return;
  const rect = canvas.getBoundingClientRect();
  const item = currentItem();
  if (!item) return;
  item.x = Math.min(1, Math.max(0, (e.clientX - rect.left - drag.offsetX) / rect.width));
  item.y = Math.min(1, Math.max(0, (e.clientY - rect.top - drag.offsetY) / rect.height));
  renderCanvas();
}

function endDrag() {
  drag = null;
  window.removeEventListener('pointermove', onDrag);
  window.removeEventListener('pointerup', endDrag);
}

// ---------- 属性面板 ----------
function renderProp() {
  const item = currentItem();
  $('prop-empty').style.display = item ? 'none' : 'block';
  $('prop-form').hidden = !item;
  if (!item) return;
  $('p-label').value = item.label;
  $('p-folder').value = item.folderName;
  $('p-scale').value = item.scale;
  $('p-rotation').value = item.rotation;
  $('p-clue').value = item.clue;
  $('p-hidden').checked = item.hidden;
}

function bindProp() {
  $('p-label').oninput = (e) => {
    const it = currentItem();
    if (!it) return;
    it.label = e.target.value;
    // 文件夹名默认跟随显示名称，自动同步为合法目录名
    it.folderName = safeFolder(e.target.value);
    $('p-folder').value = it.folderName;
    renderCanvas();
  };
  $('p-folder').oninput = (e) => { const it = currentItem(); if (it) it.folderName = safeFolder(e.target.value); };
  $('p-scale').oninput = (e) => { const it = currentItem(); if (it) { it.scale = Number(e.target.value); renderCanvas(); } };
  $('p-rotation').oninput = (e) => { const it = currentItem(); if (it) { it.rotation = Number(e.target.value); renderCanvas(); } };
  $('p-clue').oninput = (e) => { const it = currentItem(); if (it) it.clue = e.target.value; };
  $('p-hidden').onchange = (e) => { const it = currentItem(); if (it) it.hidden = e.target.checked; };
  $('btn-delete').onclick = () => {
    scheme.items = scheme.items.filter((i) => i.id !== selectedId);
    selectedId = null;
    renderCanvas();
    renderProp();
  };
}

// ---------- 方案操作 ----------
function bindToolbar() {
  $('scheme-name').oninput = (e) => { scheme.name = e.target.value; };

  $('btn-new').onclick = async () => {
    scheme = await window.api.scheme.create();
    selectedId = null;
    $('scheme-name').value = scheme.name;
    renderCanvas();
    renderProp();
    setStatus('已新建空白方案');
  };

  $('btn-import').onclick = async () => {
    const res = await window.api.scheme.import();
    if (!res.ok) return;
    scheme = res.data;
    selectedId = null;
    $('scheme-name').value = scheme.name;
    renderWallpaperList();
    renderCanvas();
    renderProp();
    setStatus('方案已导入');
  };

  $('btn-export').onclick = async () => {
    scheme.name = $('scheme-name').value;
    const res = await window.api.scheme.export(scheme);
    if (res.ok) setStatus('方案已导出：' + res.file);
  };

  $('btn-clear').onclick = () => {
    scheme.items = [];
    selectedId = null;
    renderCanvas();
    renderProp();
    setStatus('画布已清空，可重新从左侧选择素材');
  };

  $('btn-apply').onclick = async () => {
    scheme.name = $('scheme-name').value;
    setStatus('正在应用到桌面…');
    try {
      const res = await window.api.apply.run(scheme);
      if (res && res.ok) {
        setStatus('应用完成：' + res.items.length + ' 个伪装文件夹已生成；桌面位置可按预览手动拖动对齐');
      } else {
        const errs = (res && res.items || [])
          .filter((r) => !r.iconResult.ok)
          .map((r) => r.iconResult.message);
        setStatus('部分未成功：' + (errs.join('；') || (res && res.wallpaper.message) || '未知错误'));
      }
    } catch (err) {
      setStatus('应用失败：' + (err && err.message ? err.message : String(err)));
    }
  };

  $('btn-restore').onclick = async () => {
    setStatus('正在恢复默认…');
    try {
      const res = await window.api.apply.restore(false);
      setStatus((res && res.message) || '已恢复');
    } catch (err) {
      setStatus('恢复失败：' + (err && err.message ? err.message : String(err)));
    }
  };

  $('btn-upload-wallpaper').onclick = async () => {
    const res = await window.api.assets.upload('wallpaper');
    if (res.ok) { wallpapers.push({ name: res.name, ref: res.ref }); renderWallpaperList(); }
  };

  $('btn-upload-icon').onclick = async () => {
    const res = await window.api.assets.upload('icon');
    if (res.ok) { icons.push({ name: res.name, ref: res.ref }); renderIconList(); }
  };

  canvas.onclick = () => { selectedId = null; renderCanvas(); renderProp(); };
}

// ---------- 初始化 ----------
(async function init() {
  bindToolbar();
  bindProp();
  await loadAssets();

  // 启动时自动加载第一个内置示例方案，没有则用空白方案
  const builtins = await window.api.scheme.builtin();
  if (builtins.length) {
    scheme = await window.api.scheme.load(builtins[0]);
  } else {
    scheme = await window.api.scheme.create();
  }
  selectedId = null;
  $('scheme-name').value = scheme.name;

  const info = await window.api.platform();
  setStatus(`当前系统：${info.name}${info.supportsIcon ? '' : '（图标替换待实现）'}`);
  renderWallpaperList();
  renderCanvas();
  renderProp();
})();
