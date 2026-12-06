const os = require('os');

function loadPlatform() {
  const platform = process.platform;
  if (platform === 'win32') return require('./windows');
  if (platform === 'darwin') return require('./macos');
  throw new Error(`暂不支持的系统：${platform}（当前 ${os.type()}）`);
}

module.exports = {
  platformName: process.platform,
  ...loadPlatform(),
};
