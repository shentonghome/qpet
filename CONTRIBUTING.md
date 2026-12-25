# 一起照顾 QPet

先按 [README](README.md) 安装依赖。可以单独贡献一个小动作、一件饰品或一段测试。请说明你想表现的性格、触发方式、预期的收尾动作和实际验证过的平台。给造型或动画提改动时，附正面、侧面和运动中的截图很有帮助。

## 增加伙伴

1. 在 [目录](shared/catalog.js) 里选择永久的品种 ID，填写名字、性格、习惯、默认饰品、毯子和招牌动作。用 `family` 选择兼容的基础动作库。已存在的 ID 会写进存档，请一直保留。
2. 参考 [九位新伙伴](renderer/models/friends.js) 定义头部轮廓、口鼻、耳眼、身体比例、毛流和色块。检查 [共用模型](renderer/models/companion.js) 和 [宠物入口](renderer/petModel.js)。脸部按物种区分鼻梁、口吻和胡须，留意侧面张嘴和闭眼。
3. 完善 [行为](shared/petCore.js)、[招呼](renderer/welcome.js)、[场景](renderer/scenery.js)、[偶遇](renderer/keepsakes.js) 和 [声音](renderer/sound.js)。在 [叫声配置](renderer/voices.js) 中设置招牌短叫、找吃的、撒娇、开心和委屈的声音。每种情绪至少准备四段不同的录音，单独试听并检查音量。用 `npm run portraits` 从模型生成头像、入场图、托盘和应用图标。应用图标固定使用图图。
4. 核对手机和桌面布局，再测双方互换主客。资源需有明确的使用和再分发许可，请更新 [致谢](assets/NOTICES.txt)。请勿提交个人照片、私密存档、API 密钥或签名材料。

## 动作、表情和物品

- [动作片段](renderer/moves/littleThings.js) 里的 `pawPhrase` 展示了移重心、伸爪、等待、接触和收爪。用归一化时间设置目标，左右侧、幅度等参数先限幅。由 [关节求解](renderer/kinematics.js) 保持着地和弯曲方向。把表情叠在动作上时参考 [眼、耳、口和视线](renderer/expressions/fragments.js)，为进食、睡眠、叫声保留相应部位。
- 在 [行为层](shared/petCore.js) 注册时长、适用品种和触发条件。检查 `getBreedPlanActions`、`planAllowed` 与 `normalizePlanSteps`。本地和模型都要遵守用户专属动作、休息、勿扰和冷却条件。给模型提供有范围的意图参数，实际骨骼由本地驱动。
- [饰品目录](shared/catalog.js) 记录 `id`、`title`、`author`、`version`、`license`、`rig`、`slot` 和 `sound`。可用 `species`、`coats` 限定适用范围。每个位置只戴一件，`fits` 负责兼容判断，`outfit` 负责默认搭配。参考 [头饰](renderer/models/trimmings.js) 和 [试戴](renderer/fitting.js)。当前支持头饰和项圈挂件，衣服还需额外解决形变与遮挡。
- 变更存档时，同时检查 [桌面](main/disk.js)、[Android](android/app/src/main/java/com/qpet/mobile/RoomVault.java) 和 [跨设备备份](shared/archive.js)。补旧档样例，验证读入、再次保存、恢复、损坏和新版字段保护。测试只用虚构资料。
- [卡槽与等级](shared/keeper.js) 由同一小窝的全部伙伴共享。预览、自动行为和失败操作不能获得经验。仅在确认领养并保存成功后切换伙伴。增加品种时，检查旧版满级家庭、卡槽顺序和新等级的解锁条件。

## 看效果与验证

在设置里连点版本号五次，打开「调试」选择动作和表情。桌面按住 `Shift` 转动视角。特别留意关节反折、穿模、脚掌离地、头饰穿地、尾巴出框和中断后的状态。

「调试」中的管理员测试档会准备好所有品种，拥有独立进度，不能导出。退出测试档或重启就会回到普通小窝。维护者可以在创建凭据的 Windows 账户下运行 `npm run admin:password` 查看密码。请勿分享凭据或提交私有文件。普通调试和自动化测试无需管理员密码。

| 命令 | 检查内容 |
| --- | --- |
| `npm test` | 动作、陪伴逻辑、叫声变化、互动、等级、卡槽、存档、双宠和更新 |
| `node test/angles.mjs ragdoll` | 按指定品种检查七个镜头，省略品种检查全部，加 `--full` 逐顶点检查桌面毛发 |
| `node test/studio.cjs --auto --portrait` | 在 `dist/motion/` 生成动作画面 |
| `npm run test:welcome`、`npm run test:desktop` | 领养、换宠、试听、解锁动画、管理员隔离、桌面交互和单实例 |
| `npm run test:mobile`、`npm run test:android` | 手机与平板界面、Android 构建与测试 |
| `npm run pack` 后运行 `npm run test:packed` | 打开打包后的桌面应用做冒烟测试 |

## 维护者发布更新

1. 同步 `package.json`、锁文件和 Android 版本。在对应平台构建、核对测试与签名。保留 Android 的原应用 ID 和签名证书，递增版本号。
2. 从同一提交制作六个发行包。文件名、顺序和大小限制见 [更新协议](main/release.js)。在只含六个包的目录里运行 `LC_ALL=C bash -c 'sha256sum QPet-* > SHA256SUMS.txt'`，保留 LF 换行。把包和清单上传到 GitHub 草稿，逐项复核来源、大小和摘要。
3. 在原 Windows 签名账户运行 `node scripts/release-key.cjs check`，再运行 `node scripts/release-key.cjs sign 0.6.0 路径/SHA256SUMS.txt`，把示例版本换成待发版本。保管好原账户和系统备份，私钥受当前 Windows 用户保护。更换签名密钥需提前规划信任迁移。
4. 将生成的 `SHA256SUMS.txt.sig` 加入草稿。签名覆盖仓库、版本号和完整清单。核对八个附件和标签对应的提交后发布。用旧版本号试验检查更新和下载验证，测试不应启动安装程序。
