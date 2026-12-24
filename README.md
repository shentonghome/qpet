# QPet · 今天想和谁一起？

QPet 0.3.0 有四只猫和两只狗。暹罗会带着铃铛伸爪等你击掌，橘猫裹着橘子花纹的小毯子睡觉，金毛会趴下来把下巴枕在前爪上。每只伙伴都有自己的名字、成长日记、熟悉的动作和喜欢被摸的地方。

[下载安装包和 SHA-256 校验文件](https://github.com/shentonghome/qpet/releases/tag/v0.3.0) · [听听金色庭院](assets/music/court.mp3) · [听听猫咪的呼噜](assets/sounds/purr.mp3)

![暹罗猫在泰国王宫的庭院里和你打招呼](preview/companions/adopt.png)

[英短的英伦宫苑](preview/companions/palace.png) · [橘猫的江南油菜花田](preview/companions/fields.png) · [美短的美国农场](preview/companions/farm.png) · [哈士奇的极光雪谷](preview/companions/snow.png) · [金毛的苏格兰高地](preview/companions/highland.png)

## 打开 QPet

| 平台 | 入口与功能 |
|---|---|
| Windows x64 | 安装版双击安装程序。免安装版先完整解压 ZIP，再运行 `QPet.exe`。源码打包后的入口是 `dist/win-unpacked/QPet.exe`。请保留旁边的资源目录。`build/native/QPetCaret.exe` 只负责定位输入光标。 |
| macOS 11 及以上 | 选择 Apple 芯片版 `arm64` 或 Intel 版 `x64`，打开 `QPet.app`。菜单栏里可以找到设置。外部输入光标跟随需要辅助功能权限，未授权时仍可正常养宠。DMG 内为本机临时签名，未经 Apple Developer ID 签名和公证，系统可能拦截首次打开。 |
| Android 8.0 及以上 | 安装正式签名的 APK，打开应用进入小窝。旧调试版用户请先读下面的搬家说明。设备需要支持现代 JS 模块和 WebGL 的 Android System WebView。手机在应用内互动，平板还可选择悬浮。 |
| Linux x64 体验版 | 为 AppImage 加上执行权限后运行。托盘、窗口透明和置顶效果依赖桌面环境。未启用输入光标定位和鼠标穿透。 |
| iPhone 和 iPad | 已预留触屏能力配置，尚未提供安装包。 |

更换桌面版本前先从托盘或菜单栏退出旧版。同一用户重复打开 QPet 会唤回已有伙伴。Android 应用内和悬浮窗共用一个伙伴、同一份状态。

Android 平板在最小宽度达到 600 dp 时显示「设置 → 小窝 → 保存并切换到悬浮小窗」。首次开启会请求系统的悬浮权限。拖顶部把手移动，点右上角返回应用。权限未开启时仍可使用小窝。手机端没有外部光标跟随和全局快捷键。Android 使用本地对话、存档和声音，没有联网权限。在线模型和天气仅在桌面版提供。

**Android 旧版搬家**　0.2 的调试签名与正式签名不同。请先保留旧应用，用原调试签名构建的 0.3 过渡包覆盖安装，在「设置 → 小窝 → 导出小窝备份」选取本机文档目录。看到已核对备份的提示后，确认文件保存在应用以外，再卸载调试版、安装正式 APK。在首次领养页点「从备份恢复」，核对伙伴名和数量。已领养的设备不会显示导入入口。明文 JSON 含所有伙伴和私人对话，请妥善保管。签名不匹配或导出失败时请保留旧应用。

## 和它相处

选择伙伴后会出现可跳过的四步指引。在「设置 → 我的伙伴 → 重看新手指引」可以再次打开。

| 想做什么 | Windows / macOS | Android |
|---|---|---|
| 拍拍、击掌、使用道具 | 左键点宠物，伸爪时点肉垫 | 单指轻点 |
| 顺毛 | 右键短按，或按下就滑动 | 单指滑动 |
| 选道具、喂饭、哄睡 | 长按右键约半秒，滑到目标后松开。普通滚轮切换道具 | 长按后滑选，也可松开再点菜单 |
| 聊天 | 双击伙伴或按 Enter | 双击伙伴或点聊天 |
| 换个角度 | 按 Shift 拖动、Shift 加滚轮，或按住中键拖动 | 双指一起拖动 |
| 回正镜头 | 按 Shift 单击、中键单击或 Esc | 双指轻点 |
| 挪位置、进入勿扰 | 左键拖动，靠近屏幕边缘后松开 | 平板悬浮时拖动顶部把手 |

- **一起听歌**　在「设置 → 陪伴偏好」试听、指定单曲，或让五首原创器乐曲跟随品种、性格、心情和动作切换。第一次点击或轻触后，背景音乐以 14% 音量起步。叫声和踩地声响起时会降低音乐音量。自动模式在停止互动约三分钟后淡出。音乐和动作音效可以分别关闭。
- **小动静**　跳起后着地、咀嚼、舔水和打哈欠时听到对应的声音。暹罗项圈上的铃铛会随摆幅响，聊天用短促的猫叫或狗叫回应。铃铛、聊天回应、自主出声和夜间安静都可以单独调整。
- **手机拨球**　在小窝点「毛线球」，轻轻倾斜设备，或用指尖把球拨向它。球滚到身边，它会看过去、伸爪回传。只有在应用内玩球时才监听传感器。进入后台、收起游戏或切换到悬浮窗会停止监听。
- **它也会主动**　它会记得你是否接住过它伸出的爪子。你在忙，它会收爪休息，逐渐拉长下次邀请的间隔。在桌面端，工作停顿、离开后回来、切换深浅色、切换供电和外接屏幕也可能让它抬头、伸腰或眨眼。可在陪伴偏好中关闭。
- **睡前**　对猫咪说「哄睡」，睡着后打开菜单或说「盖毯子」。每只伙伴都有专属花纹，加厚绒边会跟着肩背和尾巴起伏，盖好后能在状态里看到舒适度。每天首次盖毯会增加默契和好感，天气越冷，增加的心情越多。说「收毯子」可取下，醒来自动收起。轻轻顺毛可以让它继续睡，短时间连拍三次会唤醒它。
- **呼噜声**　对猫咪说「打个呼噜」，或轻轻摸下巴。它会放松眼皮，呼吸和呼噜声一起起伏。打开「设置 → 陪伴偏好」可试听叫声和呼噜声、调音量、单独关闭呼噜或关闭所有声音。默认音量 28%，自主出声至少间隔三分钟，22 点到次日 8 点默认只回应操作。
- **姿态与表情**　先说「猫面包」，再说「看着我」。它会收着爪子看你。趴着、坐着或躺着时也能对视。狗狗喜欢「下巴枕爪」和摇尾迎接。想看近景，可以说「贴贴」「碰鼻尖」或「蹭蹭」。
- **偶尔热闹一下**　试试「跳舞」，猫狗的步子不同。说「来只蝴蝶」「小鸟」「瓢虫」或「飞碟」能邀请小客人。它们也会偶尔自己来。爱心、星光、月亮和小场景会淡出，设置里可分别关闭装饰和随机来访。
- **安静陪伴**　拖到边缘后，桌面或平板小窗只留一小段耳朵、尾巴或爪子。轻点或拉出即可回来。勿扰时停止主动互动和声音。站立和喝水提醒仍可出现，和日常关心一样，都能在「陪伴偏好」里单独关闭。Android 只在小窝可见或悬浮时计时提醒。
- **慢慢熟起来**　多来几天，摸摸它喜欢的部位，回应它伸出的爪子。性格会影响叫声、回应和主动行为。熟悉后可能看到慢眨眼再贴近，或摇着尾巴再递爪。「成长日记」可以查看默契、相处时间和回忆。

<p>
  <img src="preview/companions/room.png" width="23%" alt="Android 小窝">
  <img src="preview/companions/touch.png" width="23%" alt="触屏菜单">
  <img src="preview/companions/yarn.png" width="23%" alt="毛线球回传">
  <img src="preview/companions/bedtime.png" width="23%" alt="橘猫盖上绒毯">
</p>

## 从源码运行

建议使用 Node.js 22.12 或更高版本。Electron 和 Three.js 的版本均由 npm 锁定。仓库不包含 `node_modules` 或 `dist` 下的安装包。

```sh
npm ci
npm start
```

Windows 也可在安装依赖后双击 `start-qpet.bat`。启动脚本会尝试用 .NET Framework 4.x 编译输入光标助手。macOS 使用 Xcode Command Line Tools 的 `xcrun clang`。开发模式下缺少助手时可以继续使用鼠标跟随。

| 命令 | 用途 |
|---|---|
| `npm run pack` | 在 Windows 构建免安装目录。`npm run dist` 使用 Windows 安装器配置 |
| `npm run pack:mac` / `npm run dist:mac` | 在 Mac 构建两个架构的应用目录或 DMG。发布签名和公证需另行配置 |
| `npm run pack:android` | 用仓库内的 Gradle Wrapper 构建 `dist/QPet-0.3.0-android-debug.apk` |
| `npm run dist:android` | 使用指定的签名密钥构建正式 APK，校验签名和对齐 |
| `npm test` | 检查六个品种的动作、表情、接地、互动、日记及离线会话 |
| `npm run inspect:motion -- siamese,golden wave,groom 0.2,0.5,0.8 --side` | 按品种、动作和进度生成侧面检查图。可选 `--scene`、`--bed` 或 `--cover` |

构建 Android 需 JDK 17、Android SDK Platform 35 和 Build Tools 34.0.0，配置 `JAVA_HOME` 和 `ANDROID_HOME`。Gradle 8.9 与 Android Gradle Plugin 8.7.3 已固定版本。构建会从 npm 依赖复制 Three.js 及其许可证，生成应用内使用的本地页面。调试签名适合开发和试用。

正式 APK 由本机签名，构建环境变量为 `QPET_ANDROID_KEYSTORE`、`QPET_ANDROID_ALIAS` 和 `QPET_ANDROID_PASSWORD`。Windows 下可用 `scripts/sign-android.ps1` 复用本机密钥。只有第一次创建新的签名身份时才传 `-Initialize`。密码由当前 Windows 用户的 DPAPI 保护，请在迁移系统前另行安全备份密钥及解密所需凭据。切勿将密钥、密码或存档加入仓库。

[0.2 版动作演示](preview/companions/companions-0.2.mp4) · [早期设计与验收记录](docs/生命感与双向陪伴.md) · [挥爪重心转移](preview/companions/wave-weight-shift.mp4) · [支撑前腿对照](preview/companions/wave-support-leg.mp4)

### 数据目录

Android 把 `session` 存在应用私有的 `companions` 偏好文件中。卸载或清除应用数据会删除这份存档。各设备独立保存，当前不做云同步。

Windows 和 macOS 的存档位于当前用户目录下的 `.qpet/`。

| 文件 | 内容 |
|---|---|
| `config.json` | 窗口位置与大小 `petSize`、LLM 配置（Base URL / 模型 / 启用 / 思考间隔）、当前道具 `tool`、天气配置、全局快捷键 `shortcuts`、调试选项、置顶/穿透、`hintGestureSeen`、声音和提醒 `experience`、停靠边缘 `dockSide` 等 |
| `state.json` | 当前伙伴的资料、睡眠与盖毯、身体状态、成长 `life`、照顾计时、上次照顾时间 `life.lastCare`、近期动作和记忆 `memory`，以及其余已出场伙伴的独立存档 `companions` |
| `secret.json` | API Key（Electron `safeStorage` 加密；不可用时 base64 降级），字段 `llm`、`weather` |
| `llm.log` | 大模型请求/响应/错误 JSONL；超过 4MB 轮转为 `llm.log.1`，不记录 API Key |

删除 `.qpet/` 即可完全重置；首次启动会自动迁移旧版 `%APPDATA%\QPet\` 数据到 `.qpet/`。

---

## 系统架构

### 共用行为与平台接口

| 目录 | 职责 |
|---|---|
| `shared/` | 品种和性格、身体状态、动作条件、局部互动、成长记忆、指令及提醒时钟。可在 Node.js 和浏览器中运行 |
| `renderer/` | Three.js 模型、关节、视角、表情、道具、装饰、声音与手势。通过 `window.qpet` 请求状态与平台功能 |
| `main/`、`preload/`、`native/` | Windows 和 macOS 的 Electron 窗口、托盘或菜单栏、系统光标、单实例、全局快捷键、数据和可选联网功能 |
| `mobile/`、`shared/localSession.js` | 触屏页面和离线调度。设置与当前宠物共用会话，切换窗口时不重复计时 |
| `android/` | Java Activity、平板悬浮服务、本地资源加载和存档。移动同一 WebView，应用回到前台时收起悬浮窗 |

`shared/platform.js` 描述各平台允许的功能。新增平台时，先接入视图、存档、暂停和恢复，再按平台开放可选能力。iOS 已有能力配置，尚需实现原生宿主。桌面版以下列方式调度。

### 进程与运行模型

- **主进程**：拥有 `state`、`config`、`secret`、`timeline`、`llmBusy/预算`、所有定时器与 IPC；渲染层不直接读写文件或网络。
- **渲染进程**：桌宠和设置各自使用独立窗口（`contextIsolation: true`, `nodeIntegration: false`, `sandbox: false`），通过 `preload` 暴露的 `window.qpet` 访问主进程能力。桌宠窗口关闭后台节流。
- **定时器分工**：
  - `fastTick`（500ms）：优先推进睡意和苏醒阶段，随后处理时间线、预取、关怀提醒和饥渴反应。熟睡时暂停常规思考。
  - `schedulerTick`（10s）：状态衰减、生病与康复、睡饱自然醒、天气和保存调度。
  - `presence/typing` 轮询（200ms）：鼠标、系统空闲时间、窗口位置和可用的插入光标 → `pet:typing` / `pet:presence`。
  - `trayHoverInterval`（60ms，仅 Windows）：用 `tray.getBounds()` 命中 QPet 自身托盘图标。
  - 天气刷新定时：按配置间隔（默认 30 分钟）。
- **烟雾测试模式**（`--smoke`）：使用独立的临时用户目录与单实例锁，启动本地 mock LLM/天气 HTTP 服务器（127.0.0.1 随机端口），执行渲染层/模型/动作/朝向/手势/设置/大脑流程测试，写出 `smoke-result.json` 后退出。

### 关键数据流

1. **启动**：`loadStore()` 读取配置/状态/密钥 → 迁移/校验（道具、品种性格、点击穿透平台限制）→ 没有可用存档时 `chooseFirstCompanion()`，确认后进入 `startCompanion()` → 创建窗口（`app://` 协议加载本地文件）与托盘、注册快捷键 → `setupIpc()` → `applyDecayOnBoot()` → 按 `hintGestureSeen` 显示初次见面的四步指引 → 渲染层 `bootstrap()` 获取 `state/config/breeds/tools/llmStatus/typing/presence` → 首帧模型构建与 `idle`。
2. **自主时间线**：`fastTick` → `tickTimeline` → 当前步骤结束/队列空 → `requestNextWindow` 在窗口结束前约 2.5s 预取（LLM 或本地计划）→ 响应 `deliverPlan`（若当前仍在窗口内先存 `pendingPlan`，到窗口结束生效）→ `beginTimeline` 逐步骤 `applyAction` + `emitAction` → 渲染层 `animator.play(action, dur, label, {mode,hold,loop})`。
3. **交互**：渲染层手势/互动菜单/聊天 → `qpet.interact(id, part)` / `qpet.chat(text)` → 主进程 `core.applyAction` 结算与记忆 → `playImmediate` 播放反应动作并重置时间线 → 反应结束后重新思考。
4. **聊天**：`dialogue.read` 理解拒绝、约定、日程和情绪，`core.parseCommand` 处理直接指令。自由聊天可由模型返回文字、动作和持续意图，仍须通过本地校验。
5. **渲染播放**：`PetAnimator.update(dt)` 更新朝向和注意力，取样当前品种的动作、表情和小动作，混合姿态并叠加呼吸与耳抖。`poseRig` 解算关节和尾巴，`framePet` 调整构图，再由 Three.js 渲染。

### IPC 通道

| 通道 | 方向 | 说明 |
|---|---|---|
| `qpet:bootstrap` | invoke | 启动快照：state/companions/config/breeds/tools/llmStatus/plan/typing/presence |
| `qpet:saveConfig` | invoke | 保存设置字段（声音、提醒、画面、模型、天气、窗口和调试） |
| `qpet:debug` | send | 仅桌宠窗口发送调试文本，主进程转给只读调试窗口 |
| `qpet:setTool` / `qpet:markHintSeen` | invoke | 切换当前道具 / 标记首次手势提示已显示 |
| `qpet:setApiKey` / `qpet:setWeatherApiKey` / `qpet:weatherRefresh` | invoke | 保存加密 Key / 立即刷新天气 |
| `qpet:updatePet` / `qpet:resetState` | invoke | 改名、切换并恢复对应存档 / 重置所选伙伴 |
| `qpet:interact` / `qpet:chat` / `qpet:state` | invoke | 互动动作和可选的触摸部位、聊天、取当前状态 |
| `qpet:setClickThrough` / `qpet:openSettings` / `qpet:closeSettings` | invoke | 窗口设置 |
| `qpet:chatOpen` | send | 通知聊天框是否打开，暂停或恢复外部打字检测；只传布尔值 |
| `qpet:hover` | send | 渲染层按鼠标是否在宠物/UI 上通知主进程切换穿透 |
| `qpet:dragStart` / `qpet:dragMove` / `qpet:dragEnd` | send | 拖动移动窗口（同时驱动拖动朝向） |
| `qpet:hide` / `qpet:quit` / `qpet:log` | invoke | 隐藏、退出、日志 |
| `pet:state` / `pet:action` / `pet:llm` / `pet:config` / `pet:reset` | main→renderer | 状态/动作/LLM 状态/配置/重置 |
| `qpet:adopt` | invoke | 仅首次选择窗口可调用，校验品种和昵称后进入桌面 |
| `qpet:expandWheel` / `qpet:restoreWheel` | invoke / send | 主窗口长按时临时扩展范围，释放或取消时还原 |
| `qpet:guide` / `qpet:undock` | invoke | 重看指引或从屏幕边缘恢复窗口 |
| `pet:preview` | main→renderer | 播放当前品种的指定动作；空值终止预览 |
| `pet:ui` | main→renderer | `guide` / `break`（含提醒文字） / `chat` / `hud` / `hud-hover` / `hud-hover-end` / `dismiss` / `debug-on` / `debug-off` |
| `pet:typing` | main→renderer | 打字好奇状态与归一化方向 `{active,tx,ty}` |
| `pet:presence` | main→renderer | 屏位基线 `rest{yaw,pitch}`、光标目标、速度、`notice` 轻瞥脉冲 |

---

## 项目结构

```
main/main.js            Electron 主进程：窗口/托盘/协议、存储/加密、天气调度、LLM 客户端与日志、
                        记忆压缩、plan_actions 时间线调度、本地规划器、反射、打字/presence/托盘悬停轮询、IPC、烟雾测试
main/caret.js / native/QPetCaret.cs / native/QPetCaret.c    Windows 与 macOS 输入光标坐标
main/edge.js            靠边吸附、收起和还原位置
main/typing.js          按同一行连续位移、输入间隔、鼠标移动和焦点判断打字
main/shortcuts.js       全局快捷键与调试动作分组
scripts/build-caret.cjs   启动或打包时按平台编译定位程序
scripts/unpacked.cjs     Windows 免安装预览版的本地运行时、图标和版本配置
main/ambient.js         主人回到桌前、工作间歇、供电、外接屏幕和外观变化
main/weather.js         手动天气、Open-Meteo、定制 API、时效与每日简报
main/context.js         上下文分层、估算、裁剪与供应商用量统计
shared/dialogue.js      否定、时间条件、复指、约定及宠物身份边界
shared/interaction.js   动作、照顾、触碰、指令与原姿势恢复
shared/platform.js      能力、声音与提醒设置
shared/reminders.js     主人站立与喝水计时
shared/localSession.js  移动端离线会话、存档、互动和日常调度
mobile/                 触屏手势、小窝界面和 Android 桥接
android/                应用与平板悬浮服务
scripts/stage-android.cjs    从项目及 npm 依赖生成 Android 本地页面
shared/companionship.js  生理感受、性格反应、习惯、持续意图、睡醒阶段
shared/petCore.js       UMD 纯函数内核：品种/性格/工具注册表、61 个动作与时间元数据、状态衰减、applyAction、
                        连续抚摸反应、饥饿口渴表达、拍醒计数、品种行为模块、唤醒度/本地规划、计划限额校验、感知描述
shared/memory.js        UMD 纯函数记忆：重要度分级裁剪、上下文渲染、压缩切分、本地确定性摘要回退、压缩提示词
preload/preload.js      contextBridge 安全 API（window.qpet）
renderer/welcome.* / preload/welcome.js   首次选择窗口、3D 打招呼与确认接口
renderer/index.html     透明主界面：canvas、气泡、状态卡、互动菜单、聊天条、道具光标
main/windowLayout.js    三档窗口尺寸与显示器工作区布局
renderer/debug.html     鼠标穿透的独立调试面板，由 preload/debug.js 接收纯文本
renderer/style.css / icons.js        桌宠窗口样式、菜单图标、道具光标
renderer/app.js         Three.js 场景/动态镜头/输入手势/道具系统/互动菜单/聊天/鼠标穿透/朝向/调试数据
renderer/petModel.js    模型入口：按品种分发 buildPet / disposePet
renderer/models/        6 个独立模型：siamese / british / orange / american / husky / golden
renderer/moves/         六个品种的动作编排、步态、微动作偏好，以及 gestures.js 中的运动函数
renderer/expressions/   六个品种的独立表情参数与动态细节、moods.js 的状态选择
renderer/animator.js    时间线、动作混合、表情和朝向
renderer/rhythm.js      昼夜瞳孔、冷热睡姿、触摸反应、咬食、舔水和短语口型
renderer/vitality.js    清醒度、性格节奏和姿态、狗狗的呼吸与嘴部控制
renderer/bedding.js     六款窝垫、受力形变和材质
renderer/blanket.js     六款睡眠专属毯子的形变、图案及动画
renderer/posture.js     在休息姿势上叠加抚摸、对视、追视、玩具与亲近动作
renderer/orbit.js       桌面环视、双指环视与回正
renderer/atmosphere.js / visitors.js    短暂场景与偶遇
renderer/guide.js / edgeTab.js          新手引导与屏幕边缘的勿扰入口
renderer/sound.js / motionAudio.js / assets/sounds/   叫声、铃铛和落地等动作声音
renderer/music.js / assets/music/   五首本地器乐曲、选曲、音量和交叉淡化
renderer/scenery.js / places/       六处风景和各自的前景小物件
renderer/blanket.js / quiltFit.js   根据身体表面和尾巴位置更新绒毯
mobile/yarn.js / rolling.js         重力、手指拨球和接球动作
renderer/handoff.js     交接时的双宠动作与镜头
renderer/accessories.js / contact.js  实体道具与触摸定位
renderer/portraits/     由正式模型渲染的 6 张伙伴头像
renderer/models/back.js 躯干截面、肩胯转动、腰背弯曲、尾根定位
renderer/screenShadow.js 由当帧轮廓生成投在屏幕上的柔和阴影
renderer/kinematics.js  四肢、耳朵、躯干、尾巴和项圈解算
renderer/habits.js      独立于时间线的小动作计时与选择
renderer/framing.js     透明窗口构图与点击区域判断
renderer/rigBounds.js   测试用的可见顶点接地检查
test/motion.mjs / life.mjs / interaction.mjs  离线动画、接触、行为和成长测试
test/caret.ps1          Windows 原生编辑框的插入光标测试
test/desktop.cjs        Electron 双启动、跨宠物数据隔离与迟到回复测试
preview/companions/     正式模型的多角度图、动作对照和动态演示（不打包）
renderer/settings.html / settings.js / settings.css  陪伴手册和设置
renderer/three.js       从 npm 依赖加载 Three.js r160，安装后可离线运行
assets/                 tray.png / icon.png
preview/                早期风格探索页面（不参与运行）
start-qpet.bat          Windows 启动脚本
```

---

## 状态内核与模拟规则

### 成长、重逢和记忆

- **相识天数**从第一次见面的本地日期算起。第 1–7 天是幼年，第 8–30 天是少年，第 31–365 天是成年，之后进入成熟期。头 30 天里体型逐渐从成体的 91% 长到 100%，小时候呼吸和步频略快。和你见过的天数另外记录，同日重复切换只算一天。
- **后天习惯**按本地日期和四小时时段记录，每项每天最多学习一次。至少有三天发生过才可能形成，长期不发生会淡忘。陪玩、击掌、睡前索摸、摸下巴、安静陪工作、饭后休息和早安习惯会影响后续行为。
- **默契**随成功的照顾、玩耍、抚摸、击掌、碰鼻尖和聊天增加。每天同类互动只计一次：陪玩和逗猫棒合并计 3 点，轻拍和抚摸合并计 2 点，其余每类 2 点。默契达到 12、35、70 点时分别成为好朋友、很信任你和默契搭档。离开不会扣默契。 默契点数与等级不封顶，0 点为 Lv.1，每 10 点升一级。进度条只显示当前这一级的进度。
- **成长日记**保留最近 12 条首次经历、关系变化和相识纪念。宠物会记住最常接受抚摸的地方，抵触的触碰不计入。默契提升后，本地规划会增加主动靠近、蹭你、递爪或招手的机会。
- **上次照顾**单独保存每只伙伴最近一次吃饭、喝水、洗澡、打扫、看病、玩耍、抚摸、击掌、聊天、碰鼻尖、入睡、醒来的实际时间。同一天重复成功仍更新时间。拒绝、调试预览、离场和重新登场不改写历史，没有可靠时间就显示「暂无记录」。
- **切换伙伴**时，当前伙伴的状态和记忆存入 `state.json` 的 `companions`。暂时离场的伙伴继续长大，饮食、清洁和睡眠计时暂停；退出应用时在场的伙伴沿用原有离线结算。旧单宠存档归给原来的品种，首次相识时间从可用的旧记录估算。重置前会请你确认，只清除所选伙伴的状态、成长和记忆。
- **大模型模式**只将当前伙伴的对话、记忆和生活状态送入提示词。模型请求期间换宠，迟到的结果会被丢弃。`llm.log` 是应用级调试日志，可能保留不同伙伴的历史输入与输出。

### 身体状态与行为
`shared/petCore.js` 创建状态：

- `pet: {name, breed, personality}`（性格由品种绑定）；8 项数值初始 `fullness 78 / hydration 76 / energy 72 / hygiene 84 / health 96 / boredom 20 / mood 76 / attachment 18`。
- `applyDecay(state, now)` 按小时结算（`dt` 上限 36h，睡眠时消耗降低）：
  - 饱食 `-3.0/h`（睡眠 ×0.55，支撑「白天约 6 小时一顿」）；水分 `-4.5/h`（睡眠 ×0.65）；精力醒着 `-5.2/h`、睡眠 `+16/h`；清洁 `-0.45/h`（睡眠 ×0.5，约一周洗一次澡）；无聊醒着 `+9.5/h`、睡眠 `+1.5/h`。
  - 健康：出现以下任一「照料欠账」或已生病时 `-4.0×mult/h`（每多一项欠账 ×+0.5，最多叠加），否则 `+2.2/h`：`便便未铲超过 24h`、`超过 72h（3 天）没吃饭`、`超过 7 天没洗澡`、饱食 <5、水分 <5（后两项为极端兜底）。
  - 心情向目标值（需求均值 55% + 不无聊 25% + 亲密度 20% − 生病 18）按 `1.2×dt` 趋近。
  - 生病：未病且 `health<32` 或（有欠账且 `health<55`）→ 生病；已病且 `health>72 && hygiene>45 && fullness>35 && hydration>35` → 康复。
- **动作表 `ACTIONS`（61 个）**：每个动作包含中文名、默认 `dur`、效果 `effects`、前置 `cond`、`failSay`、重要度 1/2/3、`autonomy`、`event`；并合并 `ACTION_PLAN` 时间元数据：`kind`、允许 `modes`、`range[min,typical,max]`（秒）、`perMin` 持续效果、`maxPerPlan`。
  - 持续效果 `perMin` 例如：`lie` 回精力 0.5/min、`sunbathe` 心情 +0.9 & 精力 +0.3/min、`groom` 清洁 +1.2 & 无聊 -1.0/min、`daze` 无聊 +0.6/min。
- **交互动作白名单 `INTERACTIVE_LIST`（35 个）**：包含喂养、道具、睡醒、物种叫声及招手、挠痒等互动。`scoop` 是特殊交互（不进入 3D 动作表，主进程清理便便并播放 `sniff` 反应）。`daze` 与 `giggle` 是纯自主行为，不在白名单、不在聊天工具枚举、无用户指令。
- **唤醒和睡眠**：睡着时，4 秒内轻拍或轻抚 3 下，或在环形菜单选「叫醒」。被叫醒后，英短会等 4 分钟，橘猫等 5 分钟，暹罗、美短和金毛等 6 分钟，哈士奇等 7 分钟。聊天、抚摸、喂饭等互动会重新计时。在此期间本地调度和模型都不能让它自行睡着；主人仍可主动哄睡。
- **睡回笼觉**：23:00 至次日 06:00 被叫醒，保护结束后仍在夜间且精力低于 93，就可能重新犯困。精力低于 12，或连续清醒 3.5 小时且精力低于 76，也会进入犯困期。睡足一分钟且精力达到 97 时自然醒。「先睡，等我叫你」保留叫醒和连续拍醒。
- **连续抚摸**：两次间隔超过 8 秒重新计数。暹罗和两只狗不设次数上限。暹罗会抬下巴蹭手，互动结束后安静陪伴 15 秒；从最后一次触摸起，24 秒内不会自主跑开、扑跳、哈气或拒绝。主人仍能直接叫它跑起来。狗狗越摸越开心，摇尾和歪头逐渐加强，兴奋后可能短暂喘气。英短偶尔主动蹭人，刚凑近时被摸会侧身躲开，再偷偷回头；自己伸爪邀请击掌时仍可点爪垫。美短会眨眼抓手，橘猫会抬下巴。
- **饿、渴和提醒**：饱食或水分低于 38 时，提醒间隔至少 230 秒；低于 20 时至少 95 秒。普通提醒等趴卧结束，特别饿或渴时会提前起身。按性格靠近、贴脸或抬爪敲两下镜头。时间规则也会影响状态描述与本地计划：2 小时没喝水或 6 小时没吃饭为一级，4 小时或 12 小时为二级。
- **命令解析 `parseCommand`**：聊天框关键词映射：吃饭/喝水/洗澡/睡觉/起床/吃药/摸摸/陪玩/逗猫棒/过来/坐下/趴下/猫面包/磨爪子/吐舌头/打滚/叫一声/伸爪子/击掌/伸懒腰/打哈欠/铲屎/猫面包/盖毯子/收毯子/下巴枕爪/摇尾迎接/贴贴/跳舞/追光点。`发呆`、`傻笑` 无指令。

### 品种、性格（绑定）与工具

| 品种 id | 伙伴 | 性格 | 常见趴卧时长 | 常见主动动作 |
|---|---|---|---|---|
| `siamese` | 暹罗猫 | 粘人 `clingy` | 84–146 秒 | 靠近、蹭手、喵叫、踩奶 |
| `british` | 英国短毛猫 | 傲娇 `tsundere` | 125–178 秒 | 慢眨眼、侧耳、理毛、偷偷看 |
| `orange` | 橘猫 | 贪吃慵懒 `glutton` | 118–172 秒 | 嗅闻、打滚、蹭人、追尾巴 |
| `american` | 美国短毛猫 | 调皮 `mischievous` | 69–115 秒 | 追尾巴、递爪、眨眼、扑跳 |
| `husky` | 哈士奇 | 憨憨戏精 `goofy` | 58–94 秒 | 嚎叫、邀请玩耍、蹦跳、抖毛 |
| `golden` | 金毛寻回犬 | 活泼 `lively` | 78–131 秒 | 靠近、递爪、邀请玩耍、轻蹭 |

- `RHYTHMS` 为本地计划和大模型提供相同的偏好、动作速度、活跃程度、趴卧和唤醒时长。`BREED_BEHAVIOR` 定义物种、候选姿态、叫声和专属动作。安静趴卧期间仍会呼吸、眨眼、偶尔侧耳，互动可以随时打断。
- **道具注册表 `TOOLS`**：`hand` 左键拍、右键摸，`wand` 为猫用逗猫棒，`frisbee` 为狗用飞盘。选择写入 `config.tool`。换物种后若当前道具不可用，自动切回手。

### 各品种自主动作清单

`getBreedPlanActions` 返回规划器可选的动作。六个品种都可以做以下 33 个动作，实际选择还会考虑性格、精力、健康、最近做过的动作和窗口时长。

- 安静姿态和观察：`stand` `sit` `lie` `sleep` `sunbathe` `look` `listen` `daze` `head_tilt` `slow_blink`
- 走动和玩耍有 `dance` `wander` `run` `hop` `come` `roll` `tailplay` `flex_paw` `wave` `invite`
- 清洁、反应和亲昵：`groom` `scratch` `shake` `stretch` `yawn` `wink` `rub` `giggle` `refuse`
- 回应主人有 `nuzzle` `gaze` `nose_touch` `peekaboo`

| 品种 | 自主动作数 | 除上面 33 个以外的自主动作 |
|---|---:|---|
| 暹罗猫 | 41 | `loaf` `sharpen_claws` `stalk` `meow` `knead` `pounce` `sniff` `curl` |
| 英国短毛猫 | 39 | `loaf` `sharpen_claws` `stalk` `meow` `knead` `curl` |
| 橘猫 | 40 | `loaf` `sharpen_claws` `stalk` `meow` `sniff` `knead` `curl` |
| 美国短毛猫 | 40 | `loaf` `sharpen_claws` `stalk` `meow` `sniff` `pounce` `curl` |
| 哈士奇 | 43 | `blep` `chin_rest` `welcome_wag` `bark` `howl` `dig` `play_bow` `pant` `pounce` `sniff` |
| 金毛寻回犬 | 41 | `blep` `chin_rest` `welcome_wag` `bark` `play_bow` `pant` `pounce` `sniff` |

`getBreedPlanToolActions` 另加猫的 `hiss` 或狗的 `growl`。聊天工具还可让橘猫扑跳、美短踩奶，排除 `daze`、`giggle`、睡醒指令和需要主人操作的照顾与玩具动作。


---

## 行为与调度系统（核心）

### 1. LLM 导演：`plan_actions` 时间线

- 每次自主思考（默认清醒窗口 45 秒，设置 15–600 秒，计划窗口上限 300 秒）请求一次模型，提供：
  - 品种、性格、固定身份和安静陪伴原则。默认 0–1 个安静动作，偶尔联动几个动作，本地按品种节奏限制。
  - 默认窗口、本次窗口、当前动作及剩余秒数、临时禁用项。窗口时长和动态状态都在请求后部。
  - 按预算读取成长、习惯、约定、近期记忆、主人是否忙碌、天气和身体感受。
- 工具 schema：`plan_actions({next_think_seconds?: 8~300, steps: [{action, seconds, mode: once|hold|loop, say?}]})`；兼容旧式多个 `do_action`（单步快捷）。不含 `repeat`（输入也会忽略）。
- `max_tokens`：自主计划 900；聊天 420；睡眠梦话 70；全量摘要 320。

模型可以用 `offer_paw`、`seek_touch`、`invite_play` 提议击掌、求抚摸和邀玩。身体状态、忙碌和夜间限制由本地判断。等到点击肉垫、抚摸或开始玩耍才会记作回应。每只伙伴只保留最近六次邀请结果。收到回应后约九分钟再考虑邀请，一次没有回应延至二十分钟，连续两次延至四十二分钟。切到勿扰等中断不会被当成拒绝。

桌面事件只传递类别和时间，不抓取输入文字、窗口名称或屏幕内容。短时间内的事件会合并，回应后安静四分钟。已启用大模型时，一句简短的近期事件描述可能进入下一次正常请求，不会为此单独发起请求。

### 2. 本地计划限额 `normalizePlanSteps`

| 规则 | 实现 |
|---|---|
| 非安静动作数量上限 | 实际计划按性格取 `ceil(窗口秒数 / gap)`，不超过 24 步。45 秒内英短最多 1 个，暹罗、橘猫、美短和金毛最多 2 个，哈士奇最多 3 个 |
| 活跃时长上限 | 根据性格活跃程度调整，通常约为窗口的 16%–36%；短窗口为完整动作至少留 6 秒，上限为窗口时长 |
| 安静保持 | `stand/lie/loaf/daze/sit/curl/sunbathe/sleep` 强制 `hold`；连续相同安静姿态合并时长（受 range.max 限制）；每个窗口最多 1 次 |
| 循环限制 | 共 7 个动作允许 `loop`，并按品种筛选；其他动作的 `loop` 自动降级为合法 mode；`rub` 仅 `once` |
| 重复限制 | 每动作 `maxPerPlan` 上限（多数关键动作 1 次，一般动作 2 次）；禁止相邻同动作；忽略 `repeat` |
| 越界/非法 | 时长按 `range` 夹取；未知/不支持品种动作丢弃并记 `tool` 记忆；被裁剪数量记「本地限额裁剪」 |
| 安静填充 | `finalizePlan` 以安静姿态补齐；`settlePlan` 在趴下、猫面包、蜷卧或晒太阳时结束后续动作，按性格延长本次休息，推迟下一次计划 |

### 3. 时间线调度器（`main/main.js`）

- 常量：`MAX_STEPS=24`、`MAX_PLAN_SEC=300`、`PREFETCH_MS=2500`、`FILLER_SEC=12`、`DEFAULT_WINDOW_SEC=45`。
- `timeline = { steps, i, active, windowStart, windowEnd, nextThinkAt, source: 'llm'|'local'|'filler'|'reaction'|'command'|'ui'|'system'|'ritual'|'intent', ... }`。
- **预取**：`nextThinkAt = windowEnd - min(2500, 25% window)`；到点调用 `requestNextWindow`（LLM 或本地计划）。早到的计划存 `pendingPlan`，窗口结束才 `beginTimeline`，不打断当前动作；窗口结束仍无计划则进入 `filler`（12 秒安静保持），LLM 响应到达立即替换。
- **步骤执行**：`startCurrentStep` 调 `core.applyAction(state, id, now, {autonomy:true, plan:true, planSec})`（跳过一次性 `effects`，持续效果由 `finishActiveStep` 的 `applySustainEffects` 按分钟结算；非法步骤记录失败并跳过）；payload 含 `{actionId, dur, mode, hold, loop, say, source, emote, touch, shot, planLeft, windowLeftMs}`。
- **持久化**：`state.behavior = {actionId, mode, startedAt, endsAt, source}`；重启由本地填槽恢复。
- **反应/打断**：`playImmediate` 把互动和命令变成单步时间线；聊天多动作经 `finalizePlan` 整理后播放。已结算的动作不会重复计算效果。等待模型回复时，如果换了伙伴或又发起互动，旧回复不会覆盖当前动作，也不会执行旧的喂养指令。
- **睡眠**：`lifeTick` 处理犯困和逐渐趴下，再交给 `beginSleepTimeline`。深睡暂停模型；入睡初期与后续翻身前后的浅睡期，会在设定的最短间隔到期时允许梦话。唤醒后先由本地组合哈欠、张望、伸展和抖毛，恢复清醒且空闲才考虑调用模型。
- **本地规划器**（LLM 未启用/预算耗尽/调用失败）：
  - `arousalScore`：由无聊、精力、心情、饥饿/口渴、刚醒、生病上限、主人最近互动，乘以品种活跃度与性格系数得到 0~1。
  - `localPlanSteps(state, now, windowSec, rng)`：多数时候保持一个安静姿态。活跃时选择 1 个动作，精力充沛、好奇或无聊时可能连做 2 个，再安静下来。
  - `finalizePlan` 统一补齐安静时间并生成计划对象。

### 4. 日常照顾、时间节律与提醒（`CARE` / `careReminders`）

`shared/petCore.js` 中的 `CARE` 常量定义宠物生活节奏；状态新增 `lastMealAt / lastDrinkAt / lastBatheAt / lastPoopAt / lastScoopAt / awakeSince / greetOnWake / poop{has,at} / reminders{...}`（`sanitizeState` 校验并补默认）：

| 项目 | 规则（`CARE`） | 实现 |
|---|---|---|
| 排便 | 一天一次，一般在早上 06:00–12:00；间隔 ≥20h 且当天未排便 | `maybePoop` 在 `schedulerTick` 调用，置 `poop.has=true` 并写事件/记忆；渲染层右下角出现 💩 图标 |
| 铲屎 | 点击 💩 图标 / 互动菜单 / 回复「铲屎」 | `cleanPoop` 清除便便，清洁 +2、心情 +3、亲密度 +1；播放 `sniff` 反应；超过 24h 未铲 → 健康下降 |
| 洗澡 | 约一周一次 | 清洁 `-0.45/h`；超过 7 天未洗 → 健康下降；`bathe` 成功刷新 `lastBatheAt` |
| 吃饭 | 白天约每 6 小时一顿；11:50 午饭、17:50 晚饭会主动想吃 | 超过 6h 没吃 → `mealGap`（7:00–22:00，冷却 60 分钟）；11:50/17:50 各自 30 分钟窗口内触发一次 `mealSlot`（2h 内已喂则跳过）；超过 3 天没吃 → 健康下降；`feed` 成功刷新 `lastMealAt` |
| 宠物饮水 | 约 2 小时会感到口渴 | `water` 成功刷新 `lastDrinkAt`，宠物讨水和主人喝水分别计时 |
| 犯困/休息 | 清醒 3~4 小时会困，同时提醒主人休息 | `awakeSince` 记录本次清醒起点（醒来刷新）；≥3.5h → `tired`（冷却 210 分钟） |
| 深夜提醒 | 23:00 后主人还在电脑前，隔一段时间提醒休息（不频繁） | 23:00–05:00 且主人活跃 → `night`（冷却 45 分钟） |
| 站立提醒 | 连续活跃 30 分钟，此后每小时一次 | `shared/reminders.js` 独立计时，锁屏、长时间无操作或挂起后重新计算连续时长 |
| 主人喝水 | 累计活跃 60 分钟 | 和站立提醒同时到期时合并，二者至少间隔 10 分钟。切换伙伴不会重置时钟 |
| 解锁问候 | 用户解锁屏幕/恢复后问候，冷却 90 秒；睡眠中则记 `greetOnWake`，醒来补问候 | `handleOwnerReturn`：LLM 可用时 `runAutonomy('awake', {trigger})`，否则本地按时间段台词 + `come/rub/stretch/look` 动作 |

- `careReminders(state, now, env)` 是纯同步、可测试函数：睡眠中或 `env.locked` 时直接返回空；更新 `reminders` 时间戳/当天餐次（`mealSlots`）后返回到期提醒列表 `[{type, say, emote, llm}]`（type：`mealSlot | mealGap | drink | tired | night | sedentary`）。
- 两个平台都向 `careReminders` 传入 `ownerBreaks: false`。站立和喝水由 `BreakClock` 单独处理，宠物睡觉或收起也保留这两种提醒。关闭日常关心会暂停其他照顾提示。
- `runCareReminders(now)` 在 `fastTickInner` 每 500ms 评估（`carePaused` 用于烟雾测试隔离）：
  - LLM 可用且有预算：`deliverCareReminder` 把 `rem.llm` 作为触发文本调用 `runAutonomy('awake', {trigger})`，由模型安排动作并说 `say`；失败/回退时再走本地提醒。
  - 非 LLM 或预算不足：`deliverLocalReminder` 选动作（困/深夜 `yawn`、久坐 `stretch`、渴 `come`、饭点按性格 `rub/look/come`）→ `applyAction` + `playImmediate` 气泡 + 记忆。
  - 主人忙碌、要求安静、锁屏或宠物睡着时暂缓提醒。同一批提醒合并，反复未回应会延长间隔。
- 退出/重启：`reminders`、各处时间戳与 `poop` 持久化在 `state.json`；启动时 `applyDecayOnBoot` 结算离线欠账并重置 `ownerActiveSince`。

### 5. 大模型调用与保护

- OpenAI 兼容 `POST {baseUrl}/chat/completions`，`tools` + `tool_choice:auto`；支持无 Key（不发送 `Authorization` 头）。
- 预算与保护：运行期间按最近一小时限制 120 次请求（含压缩），通常最小间隔 1.2 秒；聊天抢占在途请求时可以跳过间隔。常规超时 22 秒，睡眠 16 秒，摘要 20 秒。
- 日志：每次请求/响应/错误追加 `~/.qpet/llm.log`（JSONL：record/payload 或 content/tool_calls/耗时），4MB 轮转，不写 Key。
- `llmStatus` 通过 `pet:llm` 推送请求阶段、来源、错误、计划和当日统计。服务地址、模型名称和启用状态决定是否可用，Key 可选。

---

## 记忆系统

`shared/memory.js` UMD 模块，随 `state.json` 持久化：

- 条目结构 `{id, t, kind, text, importance 1..3, actionId, ok}`；`kind` 含 `chat_user/chat_pet/event/action/tool/dream/say/plan` 等。
- 保留策略（`DEFAULTS`）：低重要度 10 分钟 / 24 条；中重要度 24 小时 / 40 条；高重要度最多 80 条；`maxStoredItems=240` 时按低→高优先级丢弃旧条目。
- 上下文渲染 `renderTranscript`：按时间格式化，计划记录只写一条摘要（窗口秒数 + 步骤列表 + 被本地裁剪数量），避免细碎动作刷屏。
- **微压缩**：相邻 90 秒内，同一部位、相同动作和结果的低优先级重复事件合并，记录起止时间与次数。保留主人原话、拒绝和不同部位的反馈。
- **局部和全量压缩**：以 5,500 字符或 45 条中占比更高者计算。达到 62% 时在后台整理早期记录，留下最近 8 条；达到 82% 或积累 3 段摘要时全量整理，保留最近 15 分钟内最多 6 条普通记录及最近最多 6 条重要记录。摘要上限 500 字，离线、失败或额度不足时使用本地摘要。收到聊天会取消正在等待的压缩，保留尚未处理的记录。
- **上下文**：按任务和品种固定身份前缀与工具枚举。称呼、约定、习惯、日程和成长记录独立保存，模型按需读取摘要、关联记录和最近几轮，最后附当前状态、限制与本轮原话。输入估算含工具：普通自主至多 2,000、唤醒/解锁 3,000、自由聊天 5,000、重点情绪 6,000、浅睡 800 Token；再按设置中的服务上下文上限（默认 8,192）缩减并预留输出。当日用量和缓存读取以服务返回的 `usage` 为准。
- 旧版 `chatHistory/recentEvents` 首次启动自动迁移（`migrateFromState`）。

---

## 感知与环境

### 感知快照（`describeState` + `getEnv`）

`describeState` 生成时间、主人活动、环境、天气、身体感受、当前行为和照顾信息，`main/context.js` 按任务和预算选择发送内容；不读取外部编辑器文字。
- **照顾行**：便便是否未铲及已过小时（>24h 会损害健康）、距上次吃饭/喝水/洗澡/清醒的时长与对应规则提示；`feelingsOf` 同步把便便未铲、口渴、饥饿、脏、犯困写进身体感受；`needLevels` 合并时间规则后输出「需求：」。
- **时间提醒**：深夜、饭点和连续久坐等情境由本地判断，实际触发时附在本轮事件中。

### 天气（可选，默认关闭）

- 三模式：`manual`（天气下拉 + 温度）、`open-meteo`（城市地理编码 + 当前温度/湿度/WMO 天气码/is_day）、`custom`（自定义 GET JSON，可选 Bearer Key，字段兼容 `condition/weather/text/desc`、`tempC/temp/temperature`、`isDay/day`、`humidity`）。
- 主进程发起请求（8–9 秒超时），最小重试间隔 15 秒，刷新间隔 5–240 分钟，默认 30 分钟。失败或过期的数据仅可在设置中查看上次状态。Open-Meteo 另取当日预报、逐时降水概率和昨天的最高温。手动、定制接口只用实况。
- 本地 06:00–23:00 首次合适的空隙可播报，每天跨伙伴、重启合计一次。午后只用剩余时段的降水概率。支持单独关闭简报。室内冷热按模拟值处理，自动约 22–25℃，也可固定为 17 / 23 / 29℃ 或手动设定 10–36℃。

### 朝向系统（常驻）

优先级：`动作锁定/动作自身朝向 > 聊天时面向主人 > 拖动方向 > 打字好奇 > 轻微“瞥一眼” > 屏位基线`。

- **屏位基线**：`presenceWatcherTick` 每 200ms 用 `screen.getDisplayMatching(bounds).workArea` 计算窗口中心相对屏幕中心的偏移，平滑映射为朝屏幕内侧的偏航（最大 ±0.42 rad ≈24°）与俯仰（±0.14 rad），8% 死区、中心两侧连续过渡；通过 `pet:presence` 仅在变化超阈值时发送。
- **全局光标轻瞥**：单次采样位移 ≥48px、距上次 ≥8s、且未打字/拖动/锁屏/睡眠 → `notice` 脉冲约 0.9s，只动头/眼/耳，**身体不转**。
- **拖动朝向**：拖动增量平滑为方向，`dragW` 驱动朝向/侧倾，松手衰减回屏位基线。
- **聊天朝向**：聊天框打开时，伙伴会自然转回正面，暂停跟随光标。进食、抚摸、睡眠等动作保留各自朝向。按 Esc、点聊天框外或切换窗口都会结束聊天。
- **打字好奇**（主进程每 200 毫秒采样，渲染层平滑转身）：
  - 过滤自身输入：聊天框打开或任意 QPet 窗口获得焦点时，立即结束当前跟随，停止查询插入位置、清除累计输入并丢弃迟到的坐标。切回外部编辑器后，重新确认鼠标静止和连续输入。
  - 检测：系统空闲秒数为 0、鼠标停稳 600 毫秒后，要求文字插入光标在同一行沿同一方向连续移动 3 次。每次水平位移 2–96 个逻辑像素，垂直偏差不超过 2，间隔不超过 1.1 秒。静止、单次重定位、纵向滚动、鼠标移动、锁屏和睡眠不能单独触发。
  - 冷却/迟滞：一次状态**至少保持 6s**；光标换位置或短暂停顿不退出；停止键盘 4.5s 后结束并进入 **15s 冷却**；冷却内不重新触发。
  - Windows 上桌宠可见、清醒且用户最近有活动或已在跟随时，才向前台应用查询插入位置。`native/QPetCaret.cs` 先用 `GetGUIThreadInfo` 和 `ClientToScreen` 获取插入位置，再尝试辅助功能中的插入光标和窄选区边界。只返回屏幕坐标或无结果标记。`main/caret.js` 负责 DPI 换算、过期处理和超时退出。没有读取按键、输入文本或窗口标题，坐标不会写入日记或发给模型。
  - 能获取插入位置时，移动 2 个逻辑像素即可更新；仅在已启动的跟随中短时丢失坐标才使用鼠标，移动 12 个逻辑像素后更新。垂直跟随换行，水平方向按屏幕与宠物之间的距离计算。多屏不同缩放比例由 Electron 转换。
- **统一朝向控制器**（`renderer/animator.js`）：
  - 打字时把屏幕放在宠物背后。头先动，身体跟上，视线越靠近宠物正后方，转身越多。输入位置经过身体中线时沿背后短弧继续跟随。头和身体的偏航速度分别限制在 2.4 和 1.5 rad/s，头身夹角限制在约 47°。
  - 观察输入时，`#curiosity` 根据头部的屏幕坐标定位。暹罗、英短和橘猫显示问号和星光，美短、哈士奇和金毛显示问号和叹号。标记会避开对话气泡，拖动、抚摸和打开菜单时收起。
  - 抚摸、拍一拍或伸爪击掌时，伙伴会暂时转回来。转身途中喂饭、喂水，先让身体转到碗边，再低头进食。
  - 转向误差/角速度超过阈值时计算 `turnK`，调用品种独立 `turn(env, k, dir, phase)` 微动画；小角度只平滑转头。
  - 调试面板显示朝向来源、方向角度与转身强度；镜头水平角随朝向轻跟。

### 打字/光标相关交互对照

| 行为 | 触发 | 身体 | 仅头眼 |
|---|---|---|---|
| 屏位基线 | 常驻 | ✓（幅度小） | — |
| 光标轻瞥 | 光标单次位移 ≥48px，冷却 8s | ✗ | ✓ |
| 打字好奇 | 连续插入光标位移，至少 6s，冷却 15s | ✓（受动作锁限制） | — |

---

## 模型系统技术细节

`renderer/petModel.js` 按品种调用 `buildPet`。每个构建器返回 `{ group, rig, breed, species }`；在交接完成或提前结束时，`disposePet` 移除旧对象并释放几何体和材质。

| 品种 | 外形与饰品 | 动作和神态举例 |
|---|---|---|
| 暹罗猫 | 风铃草 × Tutu 版；奶油绒、深色重点色、蓝眼睛、绿色项圈、铃铛和雏菊 | 招手时会眨一只眼，舔爪时低头眯眼，长版蹦跳有三次起落 |
| 英国短毛猫 | 蓝灰短绒、宽圆脸、短耳、铜色眼睛、月亮吊坠 | 趴卧收爪，慢慢转头，伸爪和眨眼更从容 |
| 橘猫 | 胖橘体型、蓬松虎斑、环尾、白袜、绿眼睛、小鱼吊坠 | 嗅闻时追着气味转头，进食节奏快，扑跳前左右蓄力 |
| 美国短毛猫 | 银色经典虎斑、额头 M 纹、黄绿眼、红项圈和四叶草吊坠 | 追逐羽毛、左右歪头、快速侧耳、两段跳 |
| 哈士奇 | 灰白面罩、冰蓝眼睛、高立耳、白尾尖、星星吊坠 | 竖耳后大幅歪头，刨地和抖毛快，仰头长嚎 |
| 金毛寻回犬 | 蜂蜜色长毛、垂耳、棕色眼睛、蓝项圈和骨头吊坠 | 前趴邀请、交替递爪、吐舌喘气，跑动时垂耳随步幅摆动 |

`renderer/models/<breed>.js` 定义体型、头部曲面、口鼻深度、眼耳形状、毛长、配色和各部位花纹。`surface.js` 负责曲面采样和着色，用固定种子在表面布置方向不同的细绒毛，重建模型时花纹和毛流保持一致。`companion.js` 组装身体、项圈、吊坠、脚垫和阴影；`face.js` 控制眼耳、鼻梁和两侧口鼻垫，犬类使用短而圆的口鼻曲面，鼻梁和眼窝分开塑形，侧面眼睑贴合眼球。`mouth.js` 在皮肤和毛层上开口，生成内凹口腔、下唇、牙齿和可弯曲的舌头。叫声、哈欠、饮水和舔爪各有开合节奏；说话时按短语和标点做口型，迷糊时放慢。

### 关节与接地

- `rig.root` 控制整体位置和朝向，子节点 `kit` 负责翻滚。脚掌、身体和尾巴的接地阴影挂在 `root` 上，随接触高度淡出。头部和耳朵的毛尖采样决定滚过肩膀时需要抬起的高度，胡须和卷起的尾巴也参与接地处理。
- 身后的投影由 `screenShadow.js` 按当帧的透明度生成。光从左上方照来，耳尖和尾巴的影子向右下方错开，靠近脚底时逐渐与接地阴影衔接，特写时减淡。两次模糊在半分辨率下完成，随后合成到宠物后面。聊天框、气泡和菜单独立显示，投影不参与点击检测。
- `rig.legs` 依次为负 X 前腿、正 X 前腿、负 X 后腿、正 X 后腿。`kinematics.js` 根据掌心位置、脚掌转角和腿长，解出肩/髋 `base`、肘/膝 `joint`、腕/跗 `wrist` 到脚掌 `foot` 的弯曲轨迹。舔爪的目标跟随嘴部，挠痒的目标跟随脸颊。
- `models/back.js` 沿骨盆到颈部设置 33 个截面。站立时分出后胯、腰腹、胸腔和肩部；走跑时肩胯交替转动，背部随腾空和落地伸展、拱起。呼吸会带动胸廓起伏。着色器同步调整皮肤、绒毛和表面法线，贴地的腹部逐渐压平。尾根固定在变形后的胯部内侧。
- 猫面包时，前后脚向腹下折叠，收起的脚掌退出触摸检测，尾巴沿身体绕回。普通趴卧保留伸在胸前的爪子。两个姿势都可以直接起身去吃饭、喝水。
- 四肢和尾巴沿曲线建立 21 个局部坐标系，着色器同步变形表皮和毛发。`rigBounds.js` 用于检查接地，按与着色器相同的插值方式计算最低可见顶点，避免把静态包围盒当成实际落地位置。

## 动画系统技术细节

### 1. 动作和表情

`posture.js` 每帧继续采样原姿势，把触碰或对视带动的头、耳、眼睛和尾巴叠加上去。趴着的猫可以原地拨羽毛。行走、扑跳时先把支撑脚收稳。睡着时的顺毛、呼噜和盖毯保留入睡时间。声效使用 20 段本地 MP3，`sound.js` 按品种、性格、状态选择并控制音量、间隔与淡出。

`life.daysTogether` 达到 7 天且默契分数达到 12 后，会有机会出现专属回应。猫慢眨眼再贴近，狗摇尾迎接再递爪。日常主动动作受熟悉程度和健康状态影响。玩家明确发出的动作请求不受相处天数限制。

每个品种有 59 个动画入口，包含 `idle`。各品种在 `renderer/moves/<breed>.js` 编排步频、抬爪顺序、重心和动作节奏。共用 `gestures.js` 的基础运动函数。原有指令继续有效。

| 类别 | 动作编号 |
|---|---|
| 主动亲近 | `gaze` 含情对视、`nuzzle` 贴贴、`nose_touch` 碰鼻尖、`peekaboo` 躲猫猫 |
| 步态和小动作 | `dance` 小舞步、`stand` 站立、`run` 奔跑、`scratch` 挠痒、`shake` 抖毛、`wave` 招手、`wink` 单眼眨眼、`listen` 侧耳听 |
| 按物种区分 | 猫有 `loaf` 猫面包、`sharpen_claws` 磨爪、`stalk` 追光点。狗有 `blep` 吐舌、`chin_rest` 下巴枕爪、`welcome_wag` 摇尾迎接 |
| 休息与观察 | `idle` `look` `sit` `lie` `daze` `curl` `sunbathe` `sleep` `wake` `slow_blink` `head_tilt` |
| 清洁、玩耍与移动 | `groom` `stretch` `yawn` `hop` `wander` `tailplay` `pounce` `roll` `sniff` `rub` `knead` `giggle` `flex_paw` `sneeze` `invite` |
| 反应与物种习性 | `refuse` `hiss` `growl` `meow` `bark` `howl` `dig` `pant` `play_bow` |
| 照顾与互动 | `feed` `water` `play` `tease` `bathe` `heal` `pet` `pat` `come` |

`speciesCommand` 把对猫说的「吐舌头」转成眨眼，把对狗说的「猫面包」转成趴下。猫的舌头只跟随舔水和舔爪的动作进出，狗狗的舌尖短而圆，随喘气轻动。自主规划和大模型工具按品种筛选，例如猫会踩奶，哈士奇会刨地、长嚎。`daze` 和 `giggle` 可自主触发，也可在调试菜单预览。

每个 `renderer/expressions/<breed>.js` 都有独立的 19 种表情参数及动态细节：`neutral`、`happy`、`excited`、`sleepy`、`sleep`、`focused`、`sad`、`pleading`、`annoyed`、`angry`、`blank`、`bliss`、`laugh`、`impish`、`content`、`relief`、`curious`、`calling`、`startled`。`moods.js` 按当前动作、精力、健康、饥渴、注意力和心情选取表情。眼睑、两眼开合差、瞳孔、嘴角、舌头和眉毛可以同时变化。

### 2. 过渡和待机

- `PetAnimator.play()` 保留 `once`、`hold`、`loop`。一次性动作结束后回到待机；保持姿态等调度器发来下一个动作。连续续播同一个循环会延续上一次的进度。
- 切换时从当前帧混合到下个姿态，连切也从已经混合的结果开始。先混合抬爪、转体、趴卧等数值，再解关节和脚掌位置。步态相位在散步与奔跑间延续；刨地过渡使用脚掌位移，翻滚按最短角度衔接。
- 呼吸、耳朵、眨眼、鼻尖、胡须和尾尖有局部变化。`vitality.js` 叠加品种姿态、动作迟疑、清醒度和情绪；狗在舒适室内静坐时闭嘴，运动、兴奋或偏热后可以喘气。说话和叫声会收舌，随后逐渐恢复。
- 打字、光标、拖动和屏幕位置继续影响视线和身体朝向；专注进食、理毛、翻滚等动作期间减少外部干扰。

### 3. 睡眠、瞳孔、见面和道具

- `rhythm.js` 按本地时间平滑调整猫的瞳孔，白天变窄、傍晚逐渐放大，心情和注意力会进一步改变大小。狗保留圆瞳。
- 自然犯困约 30–120 秒，逐渐趴下。浅睡伏卧，冷时蜷缩绕尾；安全放松时可能侧睡、仰睡或做梦。轻拍时保留睡姿。迷糊时长基准：自然醒 20–60 秒、叫醒 45–100 秒、熟睡拍醒 90–180 秒，再按品种和时间调整。抖毛可以加速恢复。
- 长坐、趴卧或入睡时，智能窝垫会渐显。暹罗的玫瑰粉丝绒、英短的灰蓝滚边、胖橘的面包垫、美短的格毯、哈士奇的冰蓝垫和金毛的流苏毯都按臀部、脸颊及前爪位置调整。站起后智能窝垫原地淡出，可改为始终显示或关闭。
- `handoff.js` 用两套独立模型和动画器播放约 6.4 秒的交接。交接时收起文字、表情和状态提示。两只先靠近，可能碰鼻、绕圈、闻尾巴或弓背试探。镜头拉近对准两只伙伴相遇的位置，绕圈时稍微升高，最后跟随新伙伴。继续换宠或发出明确指令可以提前结束交接。 中途切换到单宠动作时，先清除入场位移，再衔接新姿势。
- `accessories.js` 按需创建食碗、粮粒、水碗、涟漪、逗猫棒、飞盘和带袖口的五指手。手指有弯曲和粗细变化，省去指甲。前爪落在碗外，喝水时舌尖靠近水面。趴卧时先抬下巴，再摆上碗。羽毛棒以杆尖为中心出现和收起，杆和绳留在脸前方；飞盘以外缘靠近嘴边，接盘时收起舌头。
- `contact.js` 依据实际姿态在头、耳、下巴、背、肚皮、爪子和尾巴上取最近的接触点。手跟随这个点移动。悬停时显示小道具光标，场景中的道具出现时收起光标图案。

### 4. 动态镜头与点击区域

趴下和猫面包时，镜头靠近正面、略微俯看；屏幕边缘的朝向偏移随姿势减小，能看清表情和前爪。挠痒时肩膀下沉，躯干弯向后腿，头和耳朵跟着爪子轻动。提醒时按动作切到贴脸或肉垫敲镜头的近景，部分耳尖和身体会超出窗口。`renderer/framing.js` 按窗口比例预留奔跑和跳跃空间，再根据头部、耳尖、爪子和尾巴的投影调整镜头。动作中保持稳定的参考距离，减少尾巴摆动导致的画面缩放。`hitsPet` 根据相同的镜头和姿态估计可点击区域，抬起的脚掌、两耳和尾巴均可触碰。渲染层继续显示气泡、表情符号、睡眠提示和调试信息。

---

## 交互与 UI

### 画面

- 主窗口透明无边框，默认置顶，不占任务栏。小、中、大三档基准为 `120×175`、`192×280`、`240×350`，单位是系统逻辑像素。首次使用和未选过大小的旧档默认中档。这是全局显示偏好，成长仍按每只伙伴的年龄独立计算。
- 改档时尽量保持脚下的位置不变。显示器工作区较小时三档等比例缩小，避开任务栏。跨屏拖动后松手、改变分辨率、拔掉显示器或重启时，都会校正窗口位置。画布按设备像素比重设分辨率，菜单独立适配工作区，点击仍按当前视口定位。
- 窗口失焦：`blur` → `pet:ui` `'dismiss'` 关闭菜单/聊天/状态面板/道具光标；`hide` 事件清空托盘悬停。
- 鼠标穿透：`computeInteractive(target,x,y)` 判断 `.hud/.chatbar/.ctx-menu/.radial-item/.poop-btn` 或 canvas 内 `overPetModel` → `hitsPet`；主进程 `setIgnoreMouseEvents(!interactive, {forward:true})`（Linux 关闭穿透）。
- **便便图标**：`state.poop.has` 时在宠物右下角显示圆形 💩 按钮（`#poopBtn`，`style.css` 弹跳动画）；超过 24 小时未铲切换 `overdue` 红色样式，悬停显示「便便还没铲（已 X 小时），点击铲屎」；点击调用 `qpet.interact('scoop')` 清理并消失（`updateHud → updatePoopUi` 随 `pet:state` 刷新）。鼠标移到图标上时恢复系统鼠标（不显示道具光标）。HUD 在便便超时未铲且无其他警告时显示「便便太久没铲了，快铲掉吧 💩」。

### 手势与道具

| 手势 | 行为 |
|---|---|
| 鼠标移到宠物上 | 用当前道具的小图标指示触摸位置 |
| 左键单击 | 用手时轻拍，用玩具时挥动逗猫棒或投飞盘。宠物主动伸爪时点爪垫可击掌 |
| 左键按住移动 | 拖动窗口（`qpet:dragStart/Move/End`，同时驱动拖动朝向） |
| 双击 | 打开聊天框（单次点击延时 250ms 以区分双击） |
| 右键短按 | 抚摸点击的部位，持玩具时也可以摸 |
| 按住右键立即滑动 | 顺毛。移动超过阈值就锁定，本次按住期间停下也不会弹出菜单 |
| 原地长按右键约 560 毫秒 | 等进度圈走完，滑向目标，看到高亮后松开右键执行并收起 |
| 菜单出现后原地、回到中心或滑出圆外松开 | 取消并收起，不执行动作 |
| 菜单出现后按 Esc 或切走窗口 | 取消并还原窗口 |
| 中键或 Shift 加左键 | 按住拖动可环视，单击回正。Esc 也可复位 |
| Shift 加滚轮 | 水平旋转视角，保留当前道具 |
| 滚轮（指针在宠物上） | 循环切换当前可用道具（手 ↔ 逗猫棒/飞盘），显示 `toolSwitch` 动画与 toast；写入 `config.tool` |

### 互动菜单和聊天

- 桌面端在宠物身上长按右键可以唤起圆形菜单。入睡后，玩具位置会换成盖毯或收毯。外圈的 11 个入口等角度排列，用右键滑选，左键无效。中心显示头像、昵称或当前目标。菜单默认直径 296 个逻辑像素，窗口临时向工作区内扩展，画布留在原位置；收起后恢复原来大小和位置。
- 日常操作包括喂饭、喝水、哄睡或叫醒、洗澡、看病和陪玩。有便便时「陪玩」暂时换成「打扫」，仍可用滚轮选择玩具。还可以点右下角的便便图标或输入「铲屎」。
- 托盘可直接选道具、显示或隐藏窗口、聊天、查看状态、打开设置、切换置顶与鼠标穿透、打开数据目录或退出。
- 双击宠物、选择「聊天」或在桌宠窗口按 Enter 打开输入框。Enter 发送，Esc 或点别处关闭。对话分别记在各自的存档中。

### 全局快捷键和隐藏调试菜单

下表使用 Windows 键位。macOS 将 `Ctrl+Alt` 换为 `Command+Option`。可在「设置 → 桌面与天气 → 快捷键」统一开启或关闭。默认开启。注册失败的组合会标为「不可用」，其余组合仍能用。锁屏期间暂停响应；聊天、拖动、滑选菜单或专注设置窗口时，前四个快捷键暂时停用。喂食和玩耍沿用正常的身体状态检查。

| 快捷键 | 功能 |
|---|---|
| `Ctrl+Alt+1` | 喂饭 |
| `Ctrl+Alt+2` | 喂水 |
| `Ctrl+Alt+3` | 陪玩 |
| `Ctrl+Alt+4` | 含情对视 |
| `Ctrl+Alt+D` | 开关宠物旁的独立调试面板 |
| `Ctrl+Alt+Shift+D` | 显示或隐藏托盘的「调试」子菜单 |

按最后一组快捷键，再右键单击 Windows 通知区域的 QPet 图标。进入「调试 → 动作列表」，按「亲近与回应」「姿态与休息」「玩耍与运动」「日常照顾」「表情与声音」选动作。列表随品种更新。动作会在桌宠上直接播放，结束后恢复原本的睡眠、保持姿态或待机。预览不会结算照顾、增加默契或记入日记。可选「结束动作预览」，也能用真实互动打断。下次启动时调试菜单重新隐藏，面板开关单独保留。

### 状态面板（HUD）

- 顶部显示头像、昵称、成长阶段和相识天数。下方展示心情、饱食和水分，异常时追加提醒。点击面板或 6.5 秒后自动隐藏。
- 触发：互动菜单或托盘的状态按钮、Windows 托盘 QPet 图标悬停（60ms 检查一次，离开时隐藏）；macOS 使用 Tray 原生悬停事件。
- `hudExternalMode` 区分托盘悬停和手动查看。

---

## 大模型接入与提示词

- 兼容任意 OpenAI 风格 `/chat/completions`（DeepSeek / 硅基流动 / Ollama / 本地模型等），Base URL 自动补 `/chat/completions`（见 `llmChatRaw`）。
- `main/context.js` 为 `awake / wake / sleep / chat` 构建请求。系统身份和工具参数保持稳定，记忆、状态与本轮事件依次放在后面。`compact` 单独整理早期记录，不进入实时聊天路径。
- `shared/dialogue.js` 先处理明确的拒绝、条件、约定、称呼、常见日程、复指和任务边界。「帮我写代码」会有符合品种的困惑反应，「写代码写得好累」会触发陪伴。复杂对话交给模型。离线语义主要覆盖常用中文说法。
- `plan_actions`（自主）和 `do_action`（聊天）都可带 `intent / emotion / attention / style / duration / initiative / silent`。意图包括安慰主人、安静、邀请玩耍、问候、休息、索摸、观察和庆祝。模型意图可持续 8–300 秒。主人明确的安静要求可延长到一小时。
- 例如 `{"action":"rub","intent":"comfort_owner","style":"gentle","duration":120,"silent":true}`：允许亲近时蹭蹭，随后安静陪伴。英国短毛猫会坐着，橘猫会把自己团成猫面包。邀请玩耍会经历关注、递玩具、等待和休息，中途可以接纳或拒绝。
- 主动照顾提醒由本地计时和去重。模型可在收到本地触发时组织动作和短句。浅睡时只可沉默或说 20 字以内梦话。普通模型发言上限 40 字；本地拦截明显的长篇专业回答、公式和代码。模型输出仍可能有误。
- 模型工具只接受当前品种的动作。兼容解析旧版多个 `do_action`，标准化和执行步骤时都检查临时限制。喂食、喂水、洗澡、用药和玩具操作由主人触发。切换、重置伙伴或新的互动会撤销在途结果。
- 安全：API Key 可选（无 Key 不发 Authorization）；`safeStorage` 加密；请求只包含宠物感知/记忆/最近对话与系统提示词，不上传其他文件；`llm.log` 不写 Key。

---

## 设置窗口与调试

- 「陪伴偏好」管理声音、呼噜、随机来客、小场景、边缘吸附与三组提醒。手机上隐藏吸附选项。
- 「我的伙伴」选择品种和昵称；「成长日记」查看习惯、默契、上次照顾、部位偏好和回忆；「对话与行为」管理模型、上下文上限、思考间隔和调试；「桌面与天气」管理宠物大小、快捷键、窝垫、室内环境、置顶、穿透与天气。
- 保存后把对话与桌面选项写入应用配置，把名字和品种选择写入伙伴存档。密钥独立保存在 `secret.json`。
- 调试面板（「对话与行为 → 调试」）只在打开调试时创建。它紧邻桌宠窗口，优先放在较宽的一侧，竖屏可使用上下空间。面板不接收点击和键盘焦点，随宠物显示、隐藏和移动。可查看：
  - `LLM:` 行（未启用+原因 / 待命 / 驱动中·kind / 上次来源/时间/错误）；
  - 生理阶段、清醒度、模拟室温、有效意图与剩余时间。当日模型请求次数、耗时、输入/输出和缓存 Token、压缩次数、模型参与比例及最近回退原因。未返回的用量或缓存显示为未知。
  - `计划:` 行（来源 local/llm/reaction/filler、窗口余秒、队列、下次思考倒计时、pending、唤起度）；
  - `动作:` 行（中文名+id、模式保持/循环/一次、进度、剩余）；
  - `表情:`；`朝向:`（来源、方向/角度、转身强度）；`镜头:`；`状态数值:`；帧率、动作过渡、窗口大小、实际视口尺寸和屏幕缩放。

---

## 测试与烟雾测试

### 命令

```powershell
npm test                  # 建议 Node.js 22.12+，直接测试行为和动画
npm run test:desktop      # 需要桌面环境，实际重启 Electron，使用隔离存档
npm run test:welcome      # 首次启动、取消、领养、重启、托盘快捷键和动作预览
npm run test:caret        # Windows 原生编辑框，检查横移、换行、回到行首
npm run test:smoke        # 源码版主进程、渲染窗口、IPC 与本地模拟服务
npm run test:packed       # 对当前架构的桌面打包版重复同样检查
npm run test:mobile       # Chromium 中加载 Android 页面并派发触摸手势，验证手机及平板界面
npm run test:android      # Robolectric 模拟 Android 26 和 35，执行 Lint、组装调试 APK 并核验资源
```

`npm test` 为六个品种分别构建模型，覆盖每个品种 59 个动画入口（含待机）、19 种表情、关节接地、腰背形变、尾根连接、猫面包收爪、猫的伸舌限制、狗狗的侧脸和舌尖位置、镜头、连续打断、休息和唤醒。另测旧记录迁移、离场暂停、成长、七个部位的定位、飞盘和口鼻、碗沿和前爪的连续帧间距，口腔深度、舔爪、提醒特写、打字跨中线转身、叫醒等待、摸狗和英短躲手，以及四种交接和资源释放。 `test/affection.mjs` 覆盖六种对视姿态、冷却、安静状态、Lv.131、时间迁移、冲突快捷键和打字误触。

Windows 的 `npm run test:caret` 启动原生输入框，检查插入位置横移、换行和回到行首。测试窗口能获得前台焦点时走独立程序；系统不允许抢占前台时，分别检查控件线程的坐标和助手的启动退出。可以用 `powershell -NoProfile -File test/caret.ps1 -Probe dist/win-unpacked/resources/native/QPetCaret.exe` 复查打包版。

`npm run test:desktop` 用临时用户目录运行两次应用，模拟旧存档迁移、暂时离场一周、重新激活和单独重置。测试使用真实的鼠标按下、滑动、松开事件，验证环形菜单高亮、滑选、顺毛停顿、原地和圆外取消、左键无效；还检查设置页面实际保存档位、重启恢复和独立调试面板的位置与焦点，验证三档下的 11 个按钮、打字提示、打开聊天后回正与关闭后恢复跟随、两种像素密度下的投影和透明边缘、暹罗蹭手后的停留、哄睡与叫醒、长趴卧、连续摸狗和大模型动作限制，再通过回环地址延迟返回模型响应，验证换宠后的记忆隔离，以及同一伙伴的新互动不会被旧回复覆盖。

`npm run test:welcome` 用独立存档分三次启动 Electron，检查取消不留存档、六只伙伴的 3D 实际画面、昵称草稿、确认与重启、隐藏调试菜单、动作预览后恢复睡眠、指尖回应、照顾时间和交接无文字。测试直接调用已注册的快捷键回调。

Electron 烟雾模式在临时目录创建独立的 `.qpet`，跳过旧配置迁移，测试完成后清理该目录。源码版将 `smoke-result.json` 写到项目根目录；免安装版写到启动命令所在目录。测试使用 `127.0.0.1` 的模拟大模型与天气服务，覆盖：

1. **渲染层基础**：`window.__qpetReady`、无 `#err`、UI 元素存在、HUD 3 行、无工具栏（`noToolbar`）、无残留 petbar/toolPicker；另有 `poopUi` 检查（注入过期便便后 💩 图标显示/`overdue` 样式/点击清理后隐藏且状态清除、播放 `sniff`）。
2. **模型/骨骼**：检查每个品种的网格数、四条腿的关节与脚掌、尾巴控制点、躯干、项圈和眉毛，完成后释放模型。
3. **每品种全部动作**：按物种筛选 `ACTIONS` 并加上 `idle`，对进入、中段和收尾分别取样。`animTest` 记录执行异常，`poseTest` 记录待机、站立、坐下、趴卧、睡眠的姿态与关节，`ground` 记录最低顶点。`gestures` 检查包括猫面包在内的 9 条中文指令。
4. **朝向系统**：`orientationSense`（左/右/上/下/中央屏位偏航俯仰）；`orientationTest`（屏位基线跟随、光标提醒只动头、动作锁定忽略、左右翻转限速与 `turnK` 峰值、最终收敛）。
5. **打字与手势**：打字方向、好奇与回正、托盘悬停、工具光标、右键短按抚摸、长按菜单、11 个菜单操作和滚轮换道具。
6. **行为和大模型（本地模拟）**：验证长计划会按品种限速，趴卧持续到计划结束，后续动作不会打断它。检查六套自主动作清单、安静时间占比、动作合并和裁剪、聊天中的眨眼指令、梦话、拍醒、英短躲手、饥渴提醒、记忆压缩和无密钥调用。只有自主规划可选发呆、傻笑。
7. **日常照顾（`careCore / careReminders / careLocal / careScoop / careGreeting / carePrompts`）**：早晨排便/当天不重复/晚上不排便/铲屎清除与重复铲失败；衰减速率（饱食 3/h、水分 4.5/h、清洁 0.45/h）与拒绝原因（便便 >24h、饥饿 >72h、未洗澡 >7 天各掉健康，48h 饥饿与 5 天未洗不触发）；feed/water/bathe 刷新时间戳；时间需求等级（6.5h 饿 / 2.2h 渴）；提醒到期与冷却（11:55 同时触发 mealSlot+drink+tired+sedentary、5 分钟后不重复、已喂跳过午饭、17:50 晚饭、8h 触发 mealGap、23:40 深夜且主人在场、主人离开/睡眠/锁屏不提醒）；本地提醒投递动作与台词；`scoop` 交互/聊天指令；解锁本地问候与 90s 冷却、睡眠时 `greetOnWake`、LLM 模式解锁触发请求及提示词/上下文/聊天规则包含照顾内容。
8. **伙伴和设置**：六个伙伴按钮、调试选项、改名、换宠后恢复上次进食时间、触摸反馈、击掌、日记与记忆隔离。
9. **双向陪伴**：`test/companionship.mjs` 模拟 3,000 轮记录，检查六只实体模型的翻身接地、迟缓反应、窝垫与道具；`brain.companionship` 覆盖持续意图、沉默、复指约定、天气跨宠去重、请求抢占和模型错误回退。
10. **桌面布局**：`test/windowLayout.cjs` 检查 840 个布局组合，覆盖低分辨率、高分屏、纵向屏、负坐标和超出工作区的存档。源码和打包版烟雾都切换三档，检查视口与调试窗口分离。

### 手动检查建议

- 真实 LLM 配置后观察调试面板 `计划:` 与 `LLM:`；无 Key 也测试本地规划。
- 交互：悬停宠物看道具光标与系统鼠标隐藏；左键/右键短按；长按弹出菜单后滑选、滑出取消、原地松开和 Esc 取消；滚轮换道具；拖动窗口朝向；托盘悬停状态面板；隐藏后悬停不响应。
- 日常照顾：在测试存档内调整照顾时间与 `restMs`，验证日常提醒和冷却；锁屏再解锁观察问候。
- `llm.log` 会记录模型输入与输出。分享日志前请检查并移除自己的对话和其他个人信息。

---

## 扩展指南

### 新增品种

1. 在 `shared/petCore.js` 的 `BREEDS`、`DEFAULT_PERSONALITY` 和 `BREED_BEHAVIOR` 中配置品种、性格和可用动作。
2. 在 `renderer/models/<breed>.js` 定义体型、毛流和花纹，并在 `renderer/petModel.js` 注册构建器。
3. 新建动作、表情和头像，注册到 `renderer/animator.js` 和品种列表，配置睡姿和进食节奏，补充默认昵称。
4. 运行 `npm test` 和 Electron 烟雾测试，核对设置卡片、透明窗口、各个角度、动作和点击范围。

### 新增动作

1. 在 `shared/petCore.js` 登记 `ACTIONS` 和 `ACTION_PLAN`。按需要加入 `COMMON_ACTIONS` 或 `BREED_BEHAVIOR.extra`，并将动作接入相应的本地规划分支。
2. 在六个品种的动作文件分别编排动作；若有循环，设置 `cycles` 或使用连续的 `elapsed`。在 `expressions/moods.js` 配置动作对应的表情，按需调整各品种的表情参数。
3. 需要用户触发时在 `COMMAND_RULES`、`INTERACTIVE_LIST`、`LOCAL_REPLY` 中配置指令、互动和回复。自主专用行为需要从聊天工具中排除。测试从 `ACTIONS` 读取完整动作表。

### 新增道具

1. `shared/petCore.js`：`TOOLS` 加 `{id,name,icon,desc,species,actionLeft,actionRight,anim}`。
2. 在 `renderer/app.js` 和 `renderer/icons.js` 配置光标与菜单图标，在 `renderer/accessories.js` 接入对应三维物件和动画。
3. 道具列表自动出现在互动菜单、滚轮切换、`bootstrap.tools` 与托盘「道具 ▸」子菜单；配置 `config.tool` 自动持久化与物种校验。

---

## 已知限制与排障

- **移动端**　正式 APK 可直接安装，未上架应用市场。Android 系统模拟检查和浏览器触控检查不能覆盖所有真机的 WebView、显卡驱动与悬浮权限策略。若设备的 WebView 过旧，可先更新系统 WebView。
- **透明窗口**：依赖系统合成器。Linux 不支持 Electron forward 鼠标穿透（自动关闭 clickThrough）。
- **听不到呼噜**　先在「陪伴偏好」检查音效、音量和呼噜开关，点「听呼噜」试听。初次启动需先触摸或点击。应用进入后台或宠物收在屏幕边缘时，声音会淡出。
- **打字检测**：连续移动插入光标的行为也可能来自方向键、程序自动编辑等操作。慢速输入、频繁换行或不提供坐标的编辑器可能不触发。没有坐标时不会开始新的跟随。macOS 的 `native/QPetCaret.c` 使用系统辅助功能读取插入位置，没有授权或遇到受保护的输入框时会放弃定位。普通鼠标轻瞥可独立触发。
- **托盘悬停**：Windows 使用 `screen.getCursorScreenPoint` + `tray.getBounds()` 的精确图标矩形；若 QPet 图标被 Win11 收进「^」隐藏弹出框，Bounds 可能不可用（建议拖到任务栏常驻）。
- **大模型**：若服务不支持 `tools`，自主动作会失败并回退本地规则；可关闭 LLM 仅用本地规划器；模型行为可能不完全遵守提示词，故有本地限额强制约束。
- **性能**：程序化曲面和细绒毛会占用 GPU。正式窗口使用降低后的毛发密度和透明接触阴影。低配设备可在调试面板查看帧率。
- **鼠标穿透**：仅 Windows/macOS 生效；`qpet:hover` 依赖渲染层 `computeInteractive` 判断；若无法点击宠物请检查托盘「鼠标穿透」开关。
- **LLM 预算**：每小时最多 120 次；通常间隔至少 1.2 秒。输入按中英文和 JSON 混合文本估算，和不同服务实际分词会有差异。超限或接口异常时回退本地。
- **日志位置**：`~/.qpet/llm.log`（JSONL）和 `smoke-result.json`（源码版在项目根目录）；如怀疑配置异常可先备份/检查 `.qpet`。

---

## License

MIT（见 `package.json`）。
