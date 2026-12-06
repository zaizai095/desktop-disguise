// 轻量 PNG -> ICO 转换（PNG-in-ICO，Vista 及以上系统可识别）
// 不引入原生依赖，直接把 PNG 字节封装进 ICO 容器。

const PNG_SIGNATURE = 0x89504e47;

function readPngSize(buf) {
  if (buf.length < 24 || buf.readUInt32BE(0) !== PNG_SIGNATURE) {
    throw new Error('输入不是有效的 PNG 文件');
  }
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  };
}

// 将一张 PNG Buffer 封装为单分辨率 ICO Buffer
function pngToIco(pngBuf) {
  const { width, height } = readPngSize(pngBuf);
  const count = 1;

  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2);  // type: icon
  header.writeUInt16LE(count, 4);

  const entry = Buffer.alloc(16);
  // 256 在字节字段里用 0 表示
  entry.writeUInt8(width >= 256 ? 0 : width, 0);
  entry.writeUInt8(height >= 256 ? 0 : height, 1);
  entry.writeUInt8(0, 2);      // 调色板颜色数
  entry.writeUInt8(0, 3);      // reserved
  entry.writeUInt16LE(1, 4);   // 颜色平面数
  entry.writeUInt16LE(32, 6);   // 位深
  entry.writeUInt32LE(pngBuf.length, 8);
  entry.writeUInt32LE(6 + 16 * count, 12); // 图像数据偏移

  return Buffer.concat([header, entry, pngBuf]);
}

module.exports = { pngToIco, readPngSize };
