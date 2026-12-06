const fs = require('fs');
const { spawnSync } = require('child_process');

// ---- 底层能力：macOS（接口预留，待 Mac 环境联调）----
// 壁纸：AppleScript 可直接设置。
// 文件夹图标：需通过 NSWorkspace.setIcon 写入文件夹资源叉，
// 实现方式为调用一段 Swift/ObjC 辅助程序；当前版本先返回未实现，
// 拿到 macOS 环境后补齐。

function runAppleScript(script) {
  const res = spawnSync('osascript', ['-e', script], { encoding: 'utf8' });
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
  const script = `tell application "System Events" to set picture of every desktop to POSIX file "${absImagePath}"`;
  const r = runAppleScript(script);
  return r.ok
    ? { ok: true, message: '壁纸已设置' }
    : { ok: false, message: `壁纸设置失败：${r.stderr || r.stdout}` };
}

function setFolderIcon(/* folderAbsPath, iconAbsPath */) {
  return {
    ok: false,
    message: 'macOS 文件夹图标替换尚未实现（需 NSWorkspace 写入资源叉，待 Mac 环境联调）',
  };
}

function clearFolderIcon(/* folderAbsPath */) {
  return {
    ok: false,
    message: 'macOS 文件夹图标还原尚未实现（待 Mac 环境联调）',
  };
}

module.exports = {
  setWallpaper,
  setFolderIcon,
  clearFolderIcon,
};
