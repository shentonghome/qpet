# QPet · 3D 陪伴宠物

QPet 是一款免费开源的 3D 宠物应用。你可以从四只猫和两只狗中选一只伙伴，摸摸它、陪它玩，或让它趴在桌面一角陪你工作。

## 安装与启动

从 [GitHub Releases 下载安装包](https://github.com/shentonghome/qpet/releases/latest)。使用安装包无需安装 Node.js。

| 平台 | 打开方式 |
| --- | --- |
| Windows x64 | 运行安装程序，或完整解压免安装版 ZIP 后双击 `QPet.exe`。保留同目录下的资源文件。 |
| macOS 11 及以上 | Apple 芯片选 `arm64`，Intel 选 `x64`。打开 DMG，将 `QPet.app` 拖入「应用程序」后启动。当前版本未经 Apple 公证，首次打开可能受限。 |
| Android 8.0 及以上 | 安装正式版 APK，打开应用进入小窝。在设置中授权后可开启悬浮小窗，手机默认超迷你，平板稍大。 |
| Linux x64 体验版 | 给 AppImage 添加执行权限后运行。透明和置顶效果取决于桌面环境。 |

**Android 旧版用户**　从 0.2 调试版升级时，请先按[存档迁移说明](https://github.com/shentonghome/qpet/blob/v0.3.0/README.md#打开-qpet)导出并核对备份，再卸载旧版。

首次打开时选择伙伴，跟随新手指引即可。要打开互动菜单，在电脑上用右键长按宠物，在触屏上用手指长按。双击宠物即可聊天。想看它转过身来，电脑上按住 `Shift` 拖动，手机上双指拖动。

## 用 npm 从源码启动

建议使用 Node.js 22.12 或更高版本。在项目根目录执行以下命令。

```sh
npm ci
npm start
```

首次安装依赖后，日常启动只需 `npm start`。Windows 也可以双击根目录下的 `start-qpet.bat`。

## 编译与打包

安装依赖后，在项目根目录执行对应命令。桌面版在目标系统上构建，打包结果保存在 `dist/`。

| 平台 | 命令 | 产物 |
| --- | --- | --- |
| Windows | `npm run pack` / `npm run dist` | 免安装目录 / 安装程序 |
| macOS | `npm run pack:mac` / `npm run dist:mac` | 应用目录 / DMG |
| Linux | `npm run dist` | AppImage |
| Android | `npm run pack:android` / `npm run dist:android` | 调试版 APK / 正式签名 APK |

Windows 构建需要 .NET Framework 4.x，macOS 需要 Xcode 命令行工具。Android 需要 JDK 17、Android SDK Platform 35 和 Build Tools 34.0.0，并设置 `JAVA_HOME` 和 `ANDROID_HOME`。正式 APK 另需配置[签名参数](scripts/android.cjs)。

## 基本原理

Three.js 负责绘制宠物、毛发和场景，并驱动关节与表情。桌面版使用 Electron，Android 版使用 WebView。各平台共用一套行为逻辑，宠物会根据性格、身体状态和互动经历选择动作。桌面版还可以接入大模型参与对话和行为规划。

## 常见问题

**Windows 打包后该打开哪个文件？**

运行 `dist/win-unpacked/QPet.exe`。`build/native/QPetCaret.exe` 是输入感知和按需定位用的辅助程序。

**必须配置大模型吗？**

不用。日常陪伴、互动和成长都可以在本地运行。桌面版接入模型后可在高级配置里查看用量。

**怎么听音乐或安静工作？**

在「陪伴偏好」里调整背景音乐、音效和免打扰时间。音乐随场景切换。把宠物拖到屏幕左边或右边，再向外推一段即可收起，拉出来就能回来。

**天气需要一直开定位吗？**

不需要。可以手动填写天气或城市，也可按需获取一次大致位置。在线天气会将城市或大致坐标发送给所选服务。

**重复启动为什么没有第二只宠物？**

桌面版同一时间只运行一个实例，再次启动会唤回已有的伙伴。

**存档在哪里？**

桌面版保存在用户主目录的 `.qpet/`。Android 保存在应用内，卸载或清除应用数据前请先导出备份。

---

QPet 采用 MIT 许可，免费使用。喜欢这个项目的话，欢迎请作者喝杯咖啡 ☕
