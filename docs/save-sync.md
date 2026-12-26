# 小窝跨设备同步接口

`shared/saveSync.js` 目前是一个默认关闭的接口，测试使用内存存储。它没有账号、服务器、网络请求、后台任务或自动写盘。即使适配器离线，单机存档也可以照常使用。

## 哪些内容能跟着小窝走

| 一起携带 | 留在原设备 |
| --- | --- |
| 永久卡槽、已领养的所有伙伴、当前伙伴、等级经验和每日积分记录 | 模型密钥、服务地址、定位与天气配置、授权状态 |
| 每只宠物的名字、初遇时间、生日、成长、亲密度、健康、照顾记录和装备 | 聊天记录、私人记忆、主人生日、原始事件文本及预约 |
| 家具摆放、装修、家具偏好、花圃生长时间、浇水、库存、制作物与花冠换装记录 | 音量、画质、语言、提醒、悬浮窗、小世界开关等设备偏好 |

传输内容使用 `QPetArchive.snapshot(document, false)` 和 `QPetLocal.decodeBackup` 检查，再按字段白名单提取。只有脱敏后的内容会交给存储适配器。宠物昵称仍然可读。私密加密备份继续使用原有的手动导出流程。

## 宿主接入

Node 使用 `require('./shared/saveSync')`。浏览器按顺序加载本地会话、备份模块和本模块后，使用 `globalThis.QPetSaveSync`。

```js
const client = QPetSaveSync.create({ enabled: true, store });

// 设备 A 在用户首次明确启用时生成一次，先在本机持久保存。
let cursorA = QPetSaveSync.begin();
cursorA = await client.push(homeA, cursorA);

// 设备 B 在空白小窝中关联同一份存档。
const incoming = await client.pull(null, QPetSaveSync.begin(cursorA.lineage));
let { document: homeB, cursor: cursorB } = incoming;

// B 保存新的完整快照，A 在本地没有未同步变化时接收。
cursorB = await client.push(editedHomeB, cursorB);
const nextA = await client.pull(homeA, cursorA);
```

- 每个小窝的 `lineage` 是随机的 32 位十六进制标识。换设备时通过受信任的关联流程获得它。已领养的另一份小窝不能直接作为空白设备加入。
- 游标包含 `lineage`、`revision`、`digest`。须与对应的存档版本一同保存。禁止把远端的新游标单独写进尚未更新的本地存档。
- `push` 只返回已确认的游标，`pull` 只返回候选的完整文档和游标。宿主应在本地存档事务中再次核对读取时的本地版本，确认期间没有新的互动或领养，再原子写入。不能用旧快照覆盖等待期间的新进度。调用应串行安排在存档检查点。
- 每份输入都是形如 `{ version: 1, state, companions, keeper, config }` 的独立快照。旧存档先由当前客户端正常迁移、校验并在本机保存。缺少卡槽、房间或花圃的旧格式不能直接参与同步。

## 存储适配器

| 方法 | 约定 |
| --- | --- |
| `await store.pull(lineage)` | 返回独立的记录副本。确知不存在才返回 `null`。超时、断网和无权限应抛出错误。 |
| `await store.push(lineage, expectedRevision, record)` | 在同一事务内比较当前版本并写入。首次只能在不存在时按版本 0 创建。后续新版本必须恰好加 1。提交成功返回 `true`，冲突返回 `false`。 |

记录结构为 `{ format: 'qpet.sync.1', lineage, revision, digest, document }`。摘要基于格式、存档标识、版本和文档的排序 JSON，使用 Web Crypto SHA-256 检查传输损坏。生产服务还需要认证、按账号授权、传输和存储保护，并在服务端重新验证版本、字段及永久领养约束。存档标识和摘要不能用作凭据。

## 出现冲突时

| 错误 | 处理 |
| --- | --- |
| `DISABLED`、`UNAVAILABLE` 或适配器离线 | 继续本地保存，保留原游标。 |
| `CURSOR`、`UNBOUND`、`LINEAGE`、`MISSING` | 保留本机小窝，核对关联。远端丢失时不能自动新建一个空存档覆盖。 |
| `CONFLICT`、`LOCAL_CHANGES` | 保留双方数据，等待受控合并。禁止重新取最新版本号后强推，也不要按系统时间挑选胜者。 |
| `MISSING_PET`、`BINDING`、`ROLLBACK` | 拒绝丢失已领养伙伴、改变绑定或回退成长与永久制作物。 |
| `INCOMPATIBLE`、`CORRUPT` | 保留原件，先升级客户端或核对备份。 |

运行 `node test/saveSync.cjs` 可复核两个宿主、同一版本并发提交、掉线、永久卡槽、换宠后的私密数据归属和损坏保护。
