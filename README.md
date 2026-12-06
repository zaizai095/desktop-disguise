# Desktop Disguise · 桌面伪装整活工具

把文件夹伪装进桌面壁纸的跨平台桌面应用：在画布上拖拽摆放伪装物，批量替换文件夹图标、铺上背景壁纸，并在文件夹内放入解谜线索，一键应用到真实桌面，也可一键恢复默认。

灵感来自一类「谁能逃出我的电脑 / 谁看到我的文件夹了」的桌面整活：碎石壁纸里藏着一堆伪装成石头的文件夹，点开后是各自的线索内容。

## 功能

- 🖼️ 壁纸选择 / 上传，画布实时预览
- 🪨 伪装图标素材库，支持上传自定义图片
- 🧩 拖拽排版：位置（归一化坐标）、缩放、旋转、显示名称、文件夹名、线索内容
- 📁 一键生成伪装文件夹并写入线索文件
- 🎨 批量替换文件夹自定义图标（PNG 自动转 ICO，无需额外工具）
- 💾 方案保存 / 导入 / 导出（JSON + 素材引用）
- ↩️ 一键恢复：还原图标、清除线索、还原原壁纸

## 系统支持现状

| 能力 | Windows | macOS |
| --- | --- | --- |
| 设置壁纸 | ✅ 已实现 | ✅ 已实现（AppleScript） |
| 替换文件夹图标 | ✅ 已实现（`.ico` + `desktop.ini`，`.png` 自动封装为 `.ico`） | 🚧 接口预留，待 Mac 环境联调（需 NSWorkspace 写入资源叉） |
| 生成线索文件夹 | ✅ | ✅ |
| 恢复默认 | ✅ | 🚧 跟随图标接口 |

> ⚠️ 两端系统都没有稳定的公开接口精确控制桌面图标的坐标位置，当前版本**不自动摆放文件夹坐标**：编辑器里的 `x / y` 仅用于排版预览，真实图标位置由系统桌面排列决定。应用后若想对齐预览，可在桌面右键 →「查看」→ 取消勾选「自动排列图标」，再手动把文件夹拖到对应位置。

## 快速开始

需要 Node.js 18+。

```bash
npm install
npm start        # 开发运行
```

打包：

```bash
npm run dist     # 生成安装包（electron-builder）
```

## 素材规范

- 壁纸：`.png / .jpg / .jpeg / .webp`
- Windows 文件夹图标：`.png / .ico`（`.png` 由内置纯 JS 模块自动封装为 PNG-in-ICO）
- macOS 图标：待实现，规划支持 `.icns / .png`

内置素材按主题分目录存放（`assets/icons/` 为扁平命名，前缀对应主题）：

```
assets/
├── wallpapers/
│   ├── rocks.jpg          # 碎石堆（石头主题）
│   ├── grass.jpg          # 青草地（草地主题）
│   ├── ocean.jpg          # 深蓝海底（海底主题）
│   └── snow.jpg           # 冬日雪林（雪山主题）
└── icons/                # 256×256 透明底 PNG
    # 石头 / 化石 / 宝箱
    ├── stone-gray.png / stone-brown.png / stone-white.png
    ├── crystal.png / fossil-skull.png / slate.png / agate.png
    ├── chest.png / dino-egg.png / footprint-fossil.png
    # 草地
    ├── grass-house.png / grass-flower.png / grass-butterfly.png / grass-mushroom.png
    # 海底
    ├── ocean-fish.png / ocean-shell.png / ocean-starfish.png / ocean-coral.png
    # 雪山
    ├── snow-snowman.png / snow-pine.png / snow-flake.png / snow-footprint.png
```

图标为 256×256 透明底 PNG，可直接用于画布预览；应用到 Windows 文件夹时会自动转成 `.ico`。
用户上传的素材存放在应用用户数据目录，不随仓库发布。

## 方案 JSON 结构

```json
{
  "version": 1,
  "name": "石头防盗系统",
  "wallpaper": "assets/wallpapers/rocks.jpg",
  "items": [
    {
      "id": "item-1",
      "label": "化石",
      "icon": "assets/icons/fossil-skull.png",
      "x": 0.32,
      "y": 0.46,
      "scale": 1,
      "rotation": -8,
      "folderName": "化石",
      "clue": "恐龙头骨，需要上交博物馆。",
      "hidden": true
    }
  ]
}
```

- `x / y`：0~1 归一化坐标，仅用于画布预览，不自动摆放到真实桌面
- `label`：画布上的显示名称，同时作为桌面文件夹名的来源（自动去掉 `\ / : * ? " < > |` 等非法字符）
- `folderName`：兼容旧方案的可选字段；缺省时跟随 `label`，不会把图标文件名或 `icon.ico` 等内部名泄露成文件夹名
- `icon / wallpaper`：`assets/` 相对路径，或本机绝对路径
- `clue`：写入文件夹内 `clue.txt` 的线索文字

## 目录结构

```
desktop-disguise/
├── main/                 # Electron 主进程
│   ├── main.js           # 窗口与 IPC 注册
│   ├── preload.js        # 安全桥接
│   ├── apply.js          # 应用 / 恢复编排
│   ├── scheme.js         # 方案读写与校验
│   ├── paths.js          # 路径与资源解析
│   ├── ico.js            # PNG → ICO 纯 JS 封装
│   └── platform/         # 双端底层能力
│       ├── index.js
│       ├── windows.js
│       └── macos.js
├── renderer/             # 编辑器界面
│   ├── index.html
│   ├── css/style.css
│   └── js/app.js
├── assets/               # 内置壁纸与图标
├── schemes/              # 内置示例方案
└── package.json
```

## 路线图

- [x] Windows PNG → ICO 自动转换（PNG-in-ICO，无原生依赖）
- [ ] macOS 文件夹图标替换（NSWorkspace / 资源叉）与 ICNS 转换
- [ ] 桌面图标坐标布局（尽力而为，分平台研究）
- [ ] 锁屏伪装关卡（对应系列第一集）
- [ ] 方案模板市场 / 分享链接
- [ ] 单元测试与端到端测试

## 许可证

[MIT](./LICENSE)
