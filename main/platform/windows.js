const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { pngToIco } = require('../ico');

// ---- 底层能力：Windows ----
// 说明：Windows 文件夹自定义图标依赖同目录的 .ico + desktop.ini；
// 传入 .png 时会在本地封装为 PNG-in-ICO，无需额外转换工具。

function runPowerShell(script) {
  const res = spawnSync(
    'powershell.exe',
    ['-NoProfile', '-NonInteractive', '-Command', script],
    { encoding: 'utf8' }
  );
  return {
    ok: res.status === 0,
    stdout: (res.stdout || '').toString().trim(),
    stderr: (res.stderr || '').toString().trim(),
  };
}

function setWallpaper(absImagePath) {
  if (!fs.existsSync(absImagePath)) {
    return { ok: false, message: `壁纸文件不存在：${absImagePath}` };
  }
  const safePath = absImagePath.replace(/'/g, "''");
  const script = `
    Set-ItemProperty 'HKCU:\\Control Panel\\Desktop' -Name WallpaperStyle -Value 1
    Set-ItemProperty 'HKCU:\\Control Panel\\Desktop' -Name TileWallpaper -Value 0
    $sig = '[DllImport("user32.dll", CharSet=CharSet.Auto)] public static extern bool SystemParametersInfo(int uAction, int uParam, string lpvParam, int fuWinIni);'
    $u = Add-Type -MemberDefinition $sig -Name U32Wallpaper -Namespace W -PassThru
    $ok = $u::SystemParametersInfo(20, 0, '${safePath}', 3)
    if (-not $ok) { throw 'SystemParametersInfo 返回失败' }
  `;
  const r = runPowerShell(script);
  return r.ok
    ? { ok: true, message: '壁纸已设置' }
    : { ok: false, message: `壁纸设置失败：${r.stderr || r.stdout}` };
}

function refreshIconCache() {
  // 刷新桌面图标缓存；失败不阻断流程
  spawnSync('ie4uinit.exe', ['-show'], { stdio: 'ignore' });
}

// 清除文件的只读/隐藏/系统属性，避免覆盖旧的 desktop.ini / icon.ico 时 EPERM
function clearAttributes(absPath) {
  if (!fs.existsSync(absPath)) return;
  runPowerShell(`attrib -S -H -R "${absPath}"`);
}

// 为指定文件夹写入自定义图标
function setFolderIcon(folderAbsPath, iconAbsPath) {
  if (!fs.existsSync(folderAbsPath)) {
    return { ok: false, message: `文件夹不存在：${folderAbsPath}` };
  }
  if (!iconAbsPath || !fs.existsSync(iconAbsPath)) {
    return { ok: false, message: `图标文件不存在：${iconAbsPath}` };
  }
  const ext = path.extname(iconAbsPath).toLowerCase();
  let icoBuffer;
  if (ext === '.ico') {
    icoBuffer = fs.readFileSync(iconAbsPath);
  } else if (ext === '.png') {
    try {
      icoBuffer = pngToIco(fs.readFileSync(iconAbsPath));
    } catch (err) {
      return { ok: false, message: `PNG 转 ICO 失败：${err.message}` };
    }
  } else {
    return { ok: false, message: `图标仅支持 .ico 或 .png，当前为 ${ext || '无后缀'}` };
  }

  const iconTarget = path.join(folderAbsPath, 'icon.ico');
  const iniTarget = path.join(folderAbsPath, 'desktop.ini');

  // 旧文件可能带只读/隐藏/系统属性，先清掉再覆盖，否则 Windows 直接 EPERM
  clearAttributes(iconTarget);
  clearAttributes(iniTarget);

  try {
    fs.writeFileSync(iconTarget, icoBuffer);
    const ini = [
      '[.ShellClassInfo]',
      `IconResource=icon.ico,0`,
      '',
    ].join('\r\n');
    fs.writeFileSync(iniTarget, ini, 'utf8');
  } catch (err) {
    return { ok: false, message: `写入图标配置失败：${err.message}（${iniTarget}）` };
  }

  // desktop.ini 需隐藏+系统属性，文件夹需只读属性才会读取图标配置
  runPowerShell(`attrib +S +H "${iniTarget}"`);
  runPowerShell(`attrib +R "${folderAbsPath}"`);
  refreshIconCache();
  return { ok: true, message: '文件夹图标已替换' };
}

// 清除自定义图标，还原系统默认文件夹图标
function clearFolderIcon(folderAbsPath) {
  if (!fs.existsSync(folderAbsPath)) return { ok: true, message: '文件夹已不存在' };
  const ini = path.join(folderAbsPath, 'desktop.ini');
  const ico = path.join(folderAbsPath, 'icon.ico');
  [ini, ico].forEach((f) => {
    if (fs.existsSync(f)) {
      try { fs.unlinkSync(f); } catch (_) { /* 忽略占用 */ }
    }
  });
  runPowerShell(`attrib -R "${folderAbsPath}"`);
  refreshIconCache();
  return { ok: true, message: '文件夹图标已还原' };
}

module.exports = {
  setWallpaper,
  setFolderIcon,
  clearFolderIcon,
  refreshIconCache,
};
