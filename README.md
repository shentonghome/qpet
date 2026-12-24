# QPet · 3D 陪伴宠物

QPet 是一款免费开源的 3D 宠物应用。八只猫、七只狗，各有脾气和拿手动作。你可以给图图换一枚小铃铛，邀端端来玩毛球，或者听猫咪伴着窗外的雨声打呼噜。

![图图和伙伴们在游戏里的模样](docs/companions.webp)

## 安装与启动

从 [GitHub Releases 下载安装包](https://github.com/shentonghome/qpet/releases/latest)。使用安装包无需安装 Node.js。

| 平台 | 打开方式 |
| --- | --- |
| Windows x64 | 运行 `setup.exe` 结尾的安装包，可修改安装目录。免安装版请完整解压 ZIP 再双击 `QPet.exe`。 |
| macOS 11 及以上 | Apple 芯片选 `arm64`，Intel 选 `x64`。打开 DMG，将 `QPet.app` 拖入「应用程序」后启动。当前版本未经 Apple 公证，首次打开可能受限。 |
| Android 8.0 及以上 | 安装正式版 APK，打开应用进入小窝。在设置中授权后可开启悬浮小窗，手机默认超迷你，平板稍大。 |
| Linux x64 体验版 | 给 AppImage 添加执行权限后运行。透明和置顶效果取决于桌面环境。 |

**Android 旧版用户**　从 0.2 调试版升级时，请先按[存档迁移说明](https://github.com/shentonghome/qpet/blob/v0.3.0/README.md#打开-qpet)导出并核对备份，再卸载旧版。

首次打开时会播放音乐，点选宠画面右上角的音符即可静音。在设置里打开「关于 QPet」可以检查更新。0.4 及更早版本请先从发布页更新一次。

## 和它玩

| 想做什么 | 电脑 | 触屏 |
| --- | --- | --- |
| 拍拍、聊天 | 左键单击、双击 | 轻点、双击 |
| 顺毛 | 按下右键就开始滑动 | 单指滑动 |
| 道具与小窝 | 右键按住不动 | 单指长按 |
| 换角度、回正 | 按住 `Shift` 拖动、单击 | 双指拖动、双指轻点 |

左键拖动可以抱起桌宠。试试在「小窝」里握手、拜年、看雪或邀请一位朋友来玩。手机超小悬浮窗里只留一只，回到应用就能邀请。打开设置的「我的伙伴」可以试戴饰品、填写生日。

## 用 npm 从源码启动

建议使用 Node.js 22.12 或更高版本。在项目根目录执行以下命令。

```sh
npm ci
npm start
```

首次安装依赖后，日常启动只需 `npm start`。Windows 也可以双击根目录下的 `start-qpet.bat`。

## 编译与打包

安装依赖后，在项目根目录执行对应命令。桌面版在目标系统上构建，打包结果保存在 `dist/`。想参与开发，可以从[添加角色、表情和饰品](CONTRIBUTING.md)开始。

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

运行 `dist/win-unpacked/QPet.exe`。安装版的初始目录通常是 `%LOCALAPPDATA%\Programs\QPet`。`build/native/QPetCaret.exe` 是输入感知和按需定位用的辅助程序。

**必须配置大模型吗？**

不用。日常陪伴、互动和成长都可以在本地运行。桌面版接入模型后可在高级配置里查看用量。

**怎么听音乐或安静工作？**

在「陪伴偏好」里调整背景音乐、音效和免打扰时间。20 首音乐随场景切换。把宠物拖到屏幕左边或右边，再向外推一段即可收起，拉出来就能回来。

**天气需要一直开定位吗？**

不需要。可以手动填写天气或城市，也可按需获取一次大致位置。在线天气会将城市或大致坐标发送给所选服务。

**重复启动为什么没有第二只宠物？**

桌面版同一时间只运行一个实例，再次启动会唤回已有的伙伴。

**怎么带它换设备？**

桌面版存档在用户主目录的 `.qpet/`，Android 保存在应用内。卸载或换机前，到设置的「给小窝搬家」导出备份。新设备首次领养前点「从备份恢复」。普通备份不含对话、私人记忆、定位和密钥。要带走聊天记录请勾选加密并记住密码。

---

QPet 采用 MIT 许可，免费使用。喜欢这个项目的话，欢迎请作者喝杯咖啡 ☕
