# 后续优化清单（Future Optimizations）

> 本文档独立存放，与 `docs/specs/` 下的功能设计文档分开，专门记录**当前实现已完成、但计划后续再优化的内容**。
>
> **维护规则**：开发过程中若出现“先实现、后续再优化”的点，一律登记到本文件末尾，标注状态；已实现后请更新状态为 ✅已实现。不要混入仍在进行中的功能设计。

## 格式说明

每条记录包含：优先级、模块、优化点、背景/动机、目标状态。

- 优先级：P0 高 / P1 中 / P2 低
- 状态：⏳ 待优化 / 🔄 进行中 / ✅ 已实现

---

## 通知中心（通知中心优化功能）

### P1 · 通知读状态由「本机存储」迁移到「后端数据库」持久化

- **模块**：通知中心（Flutter + NestJS 后端）
- **优化点**：当前（方案 C）后端只下发公告内容并在本机 SQLite 保存已读/清除状态及未读红点。后续改为在数据库中持久化每设备的读状态。
- **背景/动机**：当前产品为设备中心制、离线优先，本机存读状态足够；但后续若同一账号跨设备，读状态无法共享，未读红点与“标记全部已读”将不一致。改为后端持久化可多端同步。
- **目标状态**：
  - 后端新增 `notification_reads`（或并入设备维度）表，记录 `device_id / notification_id / read_at / cleared_at`。
  - 手机端进入通知中心时调用已读/清除接口，红点以服务端计数为准。
  - 保留离线回退：网络不可达时仍可基于本机缓存展示，恢复网络后同步。
- **状态**：⏳ 待优化

### P2 · 通知中心「全部已读/清空」改为统一 Provider 调用

- **模块**：通知中心（Flutter）
- **优化点**：当前通知中心页对「全部已读/清空」通过 `notificationDaoProvider` 直接调用 DAO（`markAllRead`/`clearAll`）再手动 invalidate，而单条已读/清除走 `markAsReadProvider`/`clearNotificationProvider`，风格不一致。
- **背景/动机**：保持状态操作入口统一、便于后续把读状态迁移到后端时统一收口。
- **目标状态**：新增 `markAllReadProvider` / `clearAllProvider`（写操作 + invalidate），页面统一走 provider。
- **状态**：⏳ 待优化

---

## 拍摄页传感器级白平衡（2026-08-22）

### P1 · param_panel.dart 整体迁移到 appThemeProvider/uiStyleProvider（存量 dark/gold 硬编码未主题化）

- **模块**：拍摄页 param_panel（Flutter）
- **优化点**：`param_panel.dart` 相机 Tab 的浮层抽屉整体仍是存量硬编码 dark/gold（`Color(0xFFC9A96E)` / `Colors.white.withOpacity` / 写死 `BorderRadius`/`BoxShadow`），未接入全局「UI 风格 + 主题」系统。本次白平衡 UI（`_WbPresetRow` 等）为保持面板内一致性而沿用既有视觉，未作为全局迁移范围。
- **背景/动机**：AGENTS.md 强制「样式永远跟随设置里的 UI 风格 + 主题」，禁止硬编码色值/阴影表达皮肤观感；存量 panel 未遵守。用户切换 4 套 UI 风格 × 8+1 主题色时该面板不同步。
- **目标状态**：将 param_panel 整体改造为从 `appThemeProvider.tokens/.style/.cardRadius/.cardShadow/.cardBorder/.surfaceAlpha` + `uiStyleProvider` 派生颜色/圆角/阴影/透明度；叠照片浮层按当前风格取向（neumorphic 实心 surface+细边、flat 半透明+细边、glass 半透明玻璃、female 渐变/柔和阴影）。所有新增/存量组件在 4 风格 × 主题下验证。
- **状态**：⏳ 待优化

### P1 · Android 手动色温做真机灰度/灰卡方向复核并按设备归一增益

- **模块**：拍摄页白平衡 · Android（camerawesome CameraX via Camera2Interop）
- **优化点**：`gainsFromKelvin` 按补偿式换算（`kelvinToRgb(5500)/kelvinToRgb(k)`），但 ① 未按设备 `COLOR_CORRECTION_GAINS_RANGE` 归一，暖端 B<1 增益在部分下界=1.0 的机型可能被 HAL 钳掉/拒绝；② `kelvinToRgb` 红通道在 t 略>66 处被 clamp 到 255，导致 3000K 附近 R 增益恒为 1.0 而非 <1；③ 手动色温依赖厂商 ISP 对 `CONTROL_AWB_MODE_OFF`+gains 的适配。
- **背景/动机**：上轮评审（Task 3 re-review）确认补偿方向正确（3000K B>1、8000K R>1/B<1、5500K 全 1），但真机上增益方向是否与物理传感器响应最终一致、低增益是否被钳，需真机灰卡验证。
- **目标状态**：真机在 3000/5500/8000K 下对照灰卡核实 W/B 方向；按 `COLOR_CORRECTION_GAINS_RANGE` 把增益归一到设备允许范围（或将最小通道归一到 ≥1）；必要时解红 clamp 使 3000K R 真正 <1。
- **状态**：⏳ 待优化

### P2 · Android setCaptureRequestOptions 异步失败打日志

- **模块**：拍摄页白平衡 · Android
- **优化点**：`setCaptureRequestOptions` 返回的 `ListenableFuture` 当前被丢弃，`OperationCanceledException`（被更新请求取代）之外的真实失败（如增益被 HAL 拒绝）无任何日志。
- **背景/动机**：便于真机排查白平衡未生效的根因。
- **目标状态**：对 future 挂 `addListener`，对非 `OperationCanceledException` 分支 `Log.w("CameraAwesome", ...)`。
- **状态**：⏳ 待优化

### P2 · OHOS 白平衡需 DevEco 真机构建验证（API 20+）

- **模块**：拍摄页白平衡 · OHOS（camerawesome_ohos CameraKit）
- **优化点**：`session.setWhiteBalance(number)` / `getWhiteBalanceRange()` 为 API 20+ 接口；本机无 DevEco/ohos 工具链，ETS 仅按官方文档编写、未实际编译/打包/真机取景验证。
- **背景/动机**：上轮评审（Task 4）确认通道与枚举映射均与官方 API 证一致，但缺少真机构建这一「documented known-unknown」。
- **目标状态**：在目标 OHOS 设备（系统版本满足 API 20+）经 DevEco 真机构建并验证预设与连续色温取景实时变色、直出即带。
- **状态**：⏳ 待优化

---
<!-- 后续新增的“待优化”条目请追加到本文件末尾，遵循上方格式说明 -->

## 首页场景推荐真实数据化（2026-08-22）

### P1 · 首页场景网格 error 态改为可重试提示而非无限 loading

- **模块**：首页场景推荐（Flutter）
- **优化点**：`_SceneRecoGrid` 对 `homeSceneRecosProvider` 的 `error` 分支直接复用 `_buildSkeleton()`（转圈加载态），DB 异常时首页会永久停在 spinner，用户得不到「加载失败/重试」提示。
- **背景/动机**：计划阶段按「error 与 loading 同构」简化实现；但用户视角下错误被无限转圈掩盖，影响可用性。
- **目标状态**：`error` 分支改为一个带「重试」按钮的空态/错误卡片，点击后 `ref.invalidate(homeSceneRecosProvider)` 重新加载。
- **状态**：⏳ 待优化

### P2 · 场景详情页新增强大圆角改走 tokens.cardRadius

- **模块**：场景详情页（Flutter）
- **优化点**：`capture_scene_detail_page.dart` 新增的 `BorderRadius.circular(10)` / `circular(8)` 为硬编码圆角，未接入 `tokens.cardRadius`。
- **背景/动机**：AGENTS.md 规定圆角一律从主题派生；当前为与计划原文一致而暂用字面量。
- **目标状态**：改用 `tokens.cardRadius`（或对应五级 token），随主题切换。
- **状态**：⏳ 待优化

### P3 · 无源照片缩略图禁用点击

- **模块**：场景详情页「此场景拍摄」（Flutter）
- **优化点**：仅有占位但三条源（filePath/dataUrl/originalPath）全为空的照片，其 `GestureDetector` 仍触发 `_openViewer(i)`，因 `urls` 过滤后变短、`clamp` 会跳到邻近有效索引，点击行为略违背直觉（不崩溃）。
- **背景/动机**：评审时确认 `clamp` 已保证不越界；保持现状符合 brief，故不扩大改动面，仅登记。
- **目标状态**：无有效源的照片 item 置空 `onTap` 或置灰。
- **状态**：⏳ 待优化

---

## 相册/拍摄日记滑动多选（2026-08-24）

### P1 · 滑动多选滑动超出可滚动区域时不自动滚动
- **模块**：相册页 / 拍摄日记选照片 popup · `SweepSelectGrid`（Flutter）
- **优化点**：互操作仿 iPhone/微信选图的长按滑动多选已落地，但当手指滑到可滚动 popup / 网格的可见区边缘之外时，`SweepSelectGrid` 不会像微信那样在边缘自动滚动以继续加选下方照片，只能先松开重滑。
- **背景/动机**：`SweepSelectGrid` 外层用裸 `Listener` 接收移动事件，滚动由 `GridView` 自带 `ScrollController` 承接；边缘自动滚动（edge scrolling）需在移动到接近视口上/下边界时主动 `jumpTo`/`animateTo` 补充滚动量，并补偿 `scrollOffset` 命中的几何，当前未实现。
- **目标状态**：在 `_handleMove` 中检测指针接近视口边界（阈值如 48~64px）时按增量推进 `_scrollController`，并让 `GridGeometry.cellAt` 用更新后的 `scrollOffset` 命中后续格子，实现手指在边缘持续滑动即自动滚屏加选。
- **状态**：⏳ 待优化

### P2 · 时间分区跨分区滑动选中仍按“仅分区内连续”
- **模块**：相册页（Flutter）
- **优化点**：当前每分区独立渲染 `SweepSelectGrid`，一次滑动只能在单个分区内连续选中；如手指跨过“今天/昨天”分区间隔，第二个分区的选中需重新长按起始。分区头部已提供「全选/取消全选」兜底。
- **背景/动机**：计划评审时按“仅分区内连续”确认；首版跨分区自动续选复杂度较高，交付方与微信行为略有差异。
- **目标状态**：若后续希望一次长按即可跨分区连续滑动选中，需将分区网格升级为单一可滚网格（保留分区头）或在 `_endSweep`/滑到分区边界时接力到下一分区。
- **状态**：⏳ 待优化

---

## 后端 Redis 缓存 + 集群就绪（2026-08-24）

### P1 · 新增 S3/OSS 对象存储适配器
- **模块**：后端存储层（`common/storage`）
- **优化点**：当前 `StorageModule` 仅提供 `LocalStorageAdapter`（本地磁盘）。抽象接口 `StorageAdapter`/`storageAdapterProvider` 已就绪，但 S3/MinIO/阿里 OSS 的实现尚未编写，`storageAdapterProvider` 也未按 `env` 切换实现类。
- **背景/动机**：本地磁盘在集群多副本下不共享，且 `UPLOAD_DIR` 为单机挂载；切对象存储可解耦实例、提升高可用并可接 CDN。本次为「单机到集群」做存储抽象预留，不急于落地。
- **目标状态**：新增 `S3StorageAdapter`/`OssStorageAdapter` 实现 `StorageAdapter`，`storageAdapterProvider` 依据 `STORAGE_DRIVER`（local/s3/oss）选择实现；存量相对路径 `/uploads/...` 经 `buildAssetUrl` 拼接域名，切换驱动不改前端 URL 约定。
- **状态**：⏳ 待优化

### P2 · Redis 演进为 Cluster / Sentinel 部署
- **模块**：后端 Redis 缓存（`common/redis`）
- **优化点**：`RedisService` 当前为单实例 `redis://` 连接；`REDIS_URL` 仅支持单一地址。用户量上来做后端集群时，Redis 单点会成为瓶颈/故障点。
- **背景/动机**：设计时按单机起步、单例 Redis 足够；集群阶段再演进，避免前期过度设计。
- **目标状态**：`RedisService` 支持 `REDIS_URL` 为逗号分隔的节点列表，自动选择 `Cluster`/`Sentinel` 客户端；`delByPattern` 的 `SCAN` 在 Cluster 下需按槽位执行。
- **状态**：⏳ 待优化

### P2 · 后端上传图片引入压缩 / 缩略图
- **模块**：后端上传链路（admin-templates / admin-categories）
- **优化点**：当前 `storage.write` 原样落盘用户上传的原图，无压缩或缩略图；App 端列表缩略图仍拉取原图。
- **背景/动机**：图片量大后原图直出带宽/存储成本高、首屏慢；前端已用 `/uploads` 路径，改缩略图 URL 需后端产出。
- **目标状态**：写入时基于尺寸生成多规格（原始图 + 缩略图），客户端列表用缩略图、详情用原图；后续接入对象存储时一并支持。
- **状态**：⏳ 待优化

---

## 拍摄页点按对焦 + AE/AF 锁定（2026-08-24）

### P1 · iOS 对焦锁定时机：fire-and-forget 自动对焦后立即锁 lensPosition
- **模块**：拍摄页点按对焦 + AE/AF 锁定 · iOS（camerawesome `CameraPreview.m`）
- **优化点**：iOS 端锁定采用「先触发自动对焦（fire-and-forget）后立即 `setFocusModeLocked(lensPosition:)`」的方式，锁定的镜头位置可能不是最终合焦位置，真机场景画面可能轻微失焦。
- **背景/动机**：任务评审确认该实现为首版可行方案，但「锁定位置是否等于最终合焦位置」未在真机核验。
- **目标状态**：真机核验锁定后画面清晰度；若失焦，改为等待对焦收敛（观察 `AVCaptureDevice.isAdjustingFocus`）后再读取 `lensPosition` 并锁定，或采用连续对焦收敛后锁定的策略。
- **状态**：⏳ 待优化

### P1 · OHOS 设备旋转一次后 AF 锁定静默回退为 CONTINUOUS_AUTO（AF/AE 不一致）
- **模块**：拍摄页点按对焦 + AE/AF 锁定 · OHOS（camerawesome_ohos `CameraAwesomeX.ets`）
- **优化点**：锁定调用 `setFocusPoint` 会注册一次性方向传感器监听（既有行为）；设备旋转一次后，AF 锁定会静默回退为 `CONTINUOUS_AUTO`，而 AE 仍保持 `LOCKED`，造成 AF/AE 状态不一致。
- **背景/动机**：任务评审确认该回退为既有方向监听机制的副作用，非本功能引入，但破坏锁定语义。
- **目标状态**：绕过方向传感器监听（锁定期间不响应旋转），或在 `setFocusAndExposureLockFn` 中加锁定状态守卫：处于 AE/AF 锁定态时忽略方向回调、保持锁定模式；解锁后再恢复旋转响应。
- **状态**：⏳ 待优化

---

## 模板推荐（个性化引擎）

### P1 · user_interests 半衰期/权重参数用真实数据 A/B 校准

- **模块**：模板推荐（个性化引擎·Flutter）
- **优化点**：`user_interests` 默认 14 天半衰期、0.50/0.30/0.20 三维权重为经验初始值。
- **背景/动机**：半衰期与三维权重当前为经验初始值，未经真实行为数据验证，需结合实际效果校准以提升推荐准确度。
- **目标状态**：基于曝光/完成率埋点回灌调参，用真实数据 A/B 校准参数。
- **状态**：⏳ 待优化

### P1 · 模板详情页底部新增「为你推荐」同类板块（同 category/majorStyle 用 TemplateRanking 排序）

- **模块**：模板推荐（个性化引擎·Flutter）
- **优化点**：详情页当前无推荐，浏览后缺乏二次推荐入口。
- **背景/动机**：用户浏览单个模板详情后缺少同类/相关模板的引导，浏览到使用之间断层，影响连续使用。
- **目标状态**：详情页底部展示个性化同类模板（同 category/majorStyle 用 TemplateRanking 排序）。
- **状态**：⏳ 待优化

### P2 · 「不感兴趣」显式负反馈 + 「分享模板」信号接入

- **模块**：模板推荐（个性化引擎·Flutter）
- **优化点**：当前仅正反馈（拍摄/详情/收藏），无负反馈剥离；分享未挂接。
- **背景/动机**：缺负反馈导致不受欢迎模板持续被推荐；分享为强正反馈信号却未进入画像。
- **目标状态**：短期屏蔽同类 + 分享加权。
- **状态**：⏳ 待优化

---

## 模板收藏（2026-08-26）

### P2 · 收藏变化触发「全部模板」页整页 `_loadData` 重跑
- **模块**：模板收藏 · 全部模板页（Flutter）
- **优化点**：`templates_all_page.dart` 在 `build` 顶部 `ref.watch(favoriteTemplateIdsProvider)` 以响应收藏变化；每次收藏 toggle 都会重建页面并令 `FutureBuilder` 生成新 future，重新执行完整查询（builtin/remote/custom、gallery 计数、分类子树键）。这与本页既有「任意 setState 即全量重载」模式一致，非回归，但收藏变更属高频轻量事件，重跑全量较重。
- **背景/动机**：收藏过滤需要待 `favoriteTemplateIdsProvider` 就绪的收藏集合，且要在收藏后自动刷新列表；简单方案即整页重载。后续收藏体量大时可只重筛、不重拉全量数据。
- **目标状态**：将收藏过滤从 `_loadData` 拆出，收藏变化仅对已渲染的列表做增量 `where` 收缩/恢复，避开全量 DAO 查询；或在 provider 内缓存收藏集合以避免整页重建。
- **状态**：⏳ 待优化

---

## OHOS 拍照质量与速度优化（2026-08-27）

### P1 · OHOS 拍照改用分段式拍照（photoAssetAvailable 两阶段出图）
- **模块**：拍摄 · OHOS（camerawesome_ohos `CameraState.ets` + Flutter `capture_page.dart`）
- **优化点**：当前为单段式拍照（photoAvailable 单回调，实测全程 ~1900ms）。HarmonyOS 官方分段式拍照先回调低质量快图（FAQ 实测 ~672ms 可用）再回调高质量图，拍摄体验显著更优。
- **背景/动机**：本次已落地「拍照分辨率上限 3M→8.2M + 画质优先策略（API 21+ HIGH_QUALITY，系统侧）」两项优化；分段式拍照需切换到 photoAssetAvailable 回调 + photoAccessHelper 媒体库链路，媒体库「增强图」存在偏黄复发风险（与 iOS 偏黄问题同源），且 capture_page.dart 正被 iOS 偏黄会话并行修改，为避免冲突与风险叠加延后。
- **目标状态**：iOS 会话收敛后，改用 photoAssetAvailable 两阶段回调：第一阶段快图先上屏预览，第二阶段高质量图替换落库；同步验证媒体库增强图色彩与 photoAvailable 直出图一致。
- **状态**：⏳ 待优化

---

## 后期裁剪 WYSIWYG 修复（2026-08-27）

### P1 · TransformParams 烘焙后显示双重应用（跨轮编辑显示层）

- **模块**：后期编辑 · 裁剪/旋转（Flutter `gallery_edit_page.dart` / `capture_preview_page.dart`）
- **优化点**：保存时 `processFile(transform: _localTransform)` 已把旋转/翻转/拉直烘焙进 JPEG 像素，DB 记录也存了同一 `transform`；下一轮编辑加载时 `_localTransform = photo.transform` 又在显示层（`_CanvasArea` / `CropOverlay._applyTransform`）叠加同一变换，显示双重旋转，且裁剪框坐标基于双重变换视图、与单次变换的导出管线不一致。
- **背景/动机**：本次裁剪修复聚焦无变换场景的坐标基准（比例基准区域 ⊕ 嵌套裁剪），transform+裁剪跨轮组合的显示层双重应用牵涉「DB transform 语义改为增量/显示层改读烘焙态」的模型调整，超出本轮修复范围，先行登记。
- **目标状态**：明确 `transform` 存储语义（建议：存「从原图累计的变换」，显示层不再叠加——因为照片已烘焙；或改为存增量、导出时与历史变换合成），`_applyPhotoFromHistory`/`_loadPhoto` 加载烘焙态照片时显示层用恒等变换，裁剪 UI 与导出管线共用同一变换语义。
- **状态**：⏳ 待优化

### P2 · 拍摄 facing（前/后摄）未持久化到 DB 记录

- **模块**：拍摄落库 · 后期重新处理（Flutter `capture_page.dart` / `photo_post_processor.dart`）
- **优化点**：落库的 `GalleryItemRecord` 未存拍摄时 facing；编辑保存从原图重新处理时 `processFile` 的 `facing` 入参取默认 `'back'`，前置拍摄的照片在重新处理时方向对齐（`_alignOrientation` 的镜像判定）可能与拍摄时不一致。
- **背景/动机**：本次裁剪修复把 `cropRatio` 落库自愈（`resolveCropSavePlan` + `resolveBaseRatio`），facing 的持久化同样属于「编辑重建参数不完整」家族问题，但影响面较窄（仅前置摄照片重处理的镜像），先行登记。
- **目标状态**：`GalleryItemRecord` 增加 facing 字段（或并入 postProcess JSON），拍摄落库时写入；编辑保存 `resolveCropSavePlan` 读取并传给 `processFile(facing:)`。
- **状态**：⏳ 待优化

---

## 首页扫一扫（2026-08-31）

### P2 · 邀请海报二维码由占位图改为真实可扫码二维码

- **模块**：邀请海报（Flutter `invite_poster_card.dart` `_MockupQr`）+ 首页扫一扫
- **优化点**：`invite_poster_card.dart` 的邀请海报二维码当前为确定性伪随机网格占位图（`_MockupQr`），不可真实扫码。首页「扫一扫」本次仅支持识别真实二维码文本，海报上的占位码无法被相机/相册识别，导致「扫一扫 → 邀请码预填」流程无法从海报端闭环验证。
- **背景/动机**：设计文档（`docs/specs/2026-08-31-home-scan-qr-design.md`）明确本次不改造邀请海报二维码，仅让扫一扫能识别邀请码文本并跳转预填；将占位图改为真实二维码后，海报可直接被扫一扫识别并跳转邀请页预填，形成完整闭环。
- **目标状态**：邀请海报渲染真实可扫码二维码（编码邀请码文本或邀请链接），与模板分享海报的二维码实现一致；验证可被首页扫一扫识别并跳转邀请页预填。
- **状态**：⏳ 待优化

---

## iOS 取景器-成片一致性 WYSIWYG 直出（2026-09-02）

### P1 · 取景器原生实时效果管线（磨皮/锐化/清晰度/颗粒/暗角逐帧实时预览）

- **模块**：拍摄 · iOS（camerawesome `CameraPreview.m` 视频帧管线 → 原生 CoreImage/Metal）
- **优化点**：本轮成片改为「取景器 video 帧直出（WYSIWYG）+ Dart 只叠加与取景器相同的用户色彩矩阵」，从根因上消除了「预览≠成片」的色差（不再依赖 photo 管线 + 内容自适应白平衡启发式）。但磨皮/锐化/清晰度/颗粒/暗角仍由 Dart 在拍后 worker isolate 处理，**取景器无法实时预览**这些内容类效果（色彩矩阵本身已可实时预览）。
- **背景/动机**：完整的「取景器全效果实时」需要把整套效果链下沉原生逐帧渲染（CoreImage/Metal GPU 逐帧磨皮掩膜 + 锐化 + 暗角 + 颗粒 + sRGB 统一），工作量与真机调参成本高、全在 iOS 原生层、风险较大。为优先解决用户「实时预览与成片严重不一致」的核心诉求，先落地低风险、可保证一致性的 WYSIWYG 直出，实时效果透传作为后续单独推进。
- **目标状态**：在原生视频帧管线接入逐帧效果 Pipeline（参数经 MethodChannel 透传），取景器实时显示磨皮/锐化/清晰度/暗角/颗粒，且与 WYSIWYG 成片严格一致。
- **状态**：⏳ 待优化

### P2 · WYSIWYG video 帧最大分辨率可能低于 photoOutput 全尺寸

- **模块**：拍摄 · iOS（`CameraPreview.m` 的 `captureVideoFrameToJpegAtPath`）
- **优化点**：非闪光成片改走 `AVCaptureVideoDataOutput` 取景器帧直出，其输出分辨率受 session preset / 视频输出规格限制，极端情况下可能低于 `AVCapturePhotoOutput` 的全尺寸快照。当前 App「高清」档输出封顶 1280px（`CaptureResolutions`），不受影响；仅当用户切换到更高分辨率档位（接近全尺寸）时可能强度不足。
- **背景/动机**：苹果不允许 video 与 photo 输出同时满规格，二者是折中选择；颜色一致性（用户核心诉求）优先于极限分辨率。
- **目标状态**：若未来开放「全尺寸」分辨率档位，权衡在固定 video 输出规格下取到 App 所需最高分辨率，或按分辨率档位决定 photoOutput（牺牲一致性）与 video 直出（保一致性）的取舍开关。
- **状态**：⏳ 待优化

---

## 拍摄页延迟拍照（2026-09-04）

### P2 · resetAll 可选复位延迟拍照时长

- **模块**：拍摄（capture_state.dart 的 CaptureState.resetAll）
- **优化点**：resetAll 重置了 zoomProvider/aspectRatioProvider 等相机 UI 状态，但未重置新加的 delayTimerProvider（保留上次用户所选时长）。
- **背景/动机**：当前设计未要求；保留已选时长属合理 UX（跨会话持续）。若希望跟随返回拍摄页复位，只需在 resetAll 补 delayTimerProvider = 0，成本极低。
- **目标状态**：按产品语义决定是否在 resetAll 一并复位延迟档位。
- **状态**：⏳ 待优化

### P2 · 倒计时节拍跟随快门声开关

- **模块**：拍摄（capture_page.dart _startDelayCountdown）
- **优化点**：延时倒计时每 tick 无条件 SystemSound.click，不尊重 CaptureState.shutterSoundProvider；用户关闭快门声后节拍仍响。
- **背景/动机**：设计未明确节拍是否跟随该开关。
- **目标状态**：节拍是否播放跟随 shutterSoundProvider，或提供独立开关。
- **状态**：⏳ 待优化

### P2 · 比例/模板切换时取消倒计时（spec 边界语义补齐）

- **模块**：拍摄（capture_page.dart）
- **优化点**：设计「边界」第 4 条声明「切换前后摄像头/比例/模板 → 取消倒计时」，当前仅实现了前后摄像头（_switchCamera）取消，比例切换与模板切换未接；倒计时浮层用 IgnorePointer 全屏穿透，顶部 AspectRatioSelector 仍可触达，倒计时归零读取新 ratio 成片。
- **背景/动机**：非破坏性偏差，评审定为 Minor。
- **目标状态**：按设计在各比例/模板切换入口补 _cancelDelayCountdown()，或明确改为「倒计时仅由摄像头切换/dispose 取消」。
- **状态**：⏳ 待优化

### P2 · 延迟拍照菜单 4 风格自适应

- **模块**：拍摄（widgets/delay_timer_button.dart）
- **优化点**：DelayTimerButton 的菜单/胶囊为 iOS 风格硬编码（暗底 0xFF141416、菜单 0xFF26262A、白字、强调色 0xFFC9A96E），当前不随 4 套 UI 风格/主题变化（符合设计 brief 的「叠相机浮层的 iOS 风格」规定，且 iOS 浮层本就主题无感）。
- **背景/动机**：后续若希望延迟按钮在多风格下表现一致，需要接入 token。
- **目标状态**：按需从 appThemeProvider 派生菜单/胶囊配色，或在 4 风格下均采用 iOS 统一浮层观感并弱化当前无用的 theme_controller 依赖残留情况。
- **状态**：⏳ 待优化


---

## OHOS 取景器实时美颜（2026-09-05）

### P0 · 取景器实时美颜原生化（B3 正式方案；Dart 过渡方案已停用）

- **模块**：拍摄（camera_preview.dart / preview_beauty_shader.dart → 目标：ImageProcessorPlugin/XComponent 原生）
- **优化点**：曾用「Ticker 逐帧 RepaintBoundary.toImage → FragmentShader 单 pass → 叠加显示」的 Dart 层方案实现取景器实时锐化/磨皮/颗粒/暗角。**2026-09-05 已整体停用并删除 **_LiveBeautyLayer**：OHOS GPU 读回单帧需数百 ms（快门冻结帧实测 455ms@1.0x，叠加层按 DPR 级采样更慢），取景器在开启磨皮/锐化/颗粒/暗角任一项后沦为幻灯片；且 radius-1 的 5-tap 磨皮核在预览分辨率下视觉不可感知。当前取景器回退纯 ColorFiltered（色彩/亮度等矩阵类效果仍实时预览），磨皮/锐化/颗粒/暗角仅作用于成片。
- **背景/动机**：设计文档（2026-09-04-ohos-camera-capture-performance-design.md）B3 定义的正式方案是 XComponent 原生渲染取景器实时美颜，Dart 层逐帧读回在 OHOS 上架构性不成立（GPU→CPU readback 延迟不可接受）。
- **目标状态**：按 B3 在 ImageProcessorPlugin/XComponent 原生侧用 OpenGL ES 片元着色器直接渲染预览效果（对齐 iOS PreviewEffectProcessor 的统一内核：锐化/颗粒/磨皮/暗角一遍合成），Dart 层仅透传参数；实现后「成片效果 = 取景器效果」闭环。
- **状态**：⏳ 待优化

### P2 · 成片锐化/磨皮强度补偿（HDR 区间与预览感知度对齐）

- **模块**：拍摄 · 成片链（OHOS C++ photo_processor.cpp / Dart dart_photo_pipeline.dart / iOS PreviewEffectProcessor.m）
- **优化点**：锐化响应曲线最终定档 a=v/100×6.0（上限 6.0，四端统一，2026-09-06 第三次修正后定档）。历程：×6.0 原始值（真机可感知）→ 误回调 1.2（四端同步，拉满无感：硬边缘增益仅 ~2.7/255）→ iOS 单独 2.5（仍无感）→ 恢复 6.0。1.2/2.5 均低于人眼可感知阈值；当时「×6.0 效果过重」的反馈实为 iOS kernel 坐标 bug（黑屏/压暗）叠加所致，kernel 修复后纯 6.0 即正常观感。磨皮因 5-tap 内核分辨率语义限制，成片与预览的感知强度仍存在差异。
- **背景/动机**：真机反馈「锐化拉满无感」两轮；每轮根因不同（第一轮 OHOS 死区阈值 4.0→1.0；第二轮 iOS kernel 非 ASCII 编译失败 + 全端强度过低）。iOS 取景器锐化/颗粒/磨皮/暗角整体静默失效的根因：CIKernel 源码字符串内含非 ASCII 字符（中文注释）导致编译失败、kernelWithString: 返回 nil——已清理为纯 ASCII 并补编译失败日志。iOS 颗粒取景器「几条黑线」根因（2026-09-07 终版，修正 2026-09-06 的相位误诊）：噪声采样用裸 tile 局部坐标（全 kernel 唯一不经过 samplerTransform 的采样点），CI 的 sampler 坐标空间/GPU 路径对非常规采样模式处理异常；−0.5 相位/clamp [0,127]/[0.5,127.5] 三轮相位修复均不改变症状，证明根因是裸坐标采样本身。已改为「tiledNoiseImageForWidth 烘焙同尺寸平铺噪声图 + 1:1 samplerTransform 采样」彻底修复（与 image/blur 采样完全同构）。
- **目标状态**：真机验证 6.0 响应曲线四端观感（明显但不过度、无 halo 破坏）；按需微调磨皮强度/核半径与颗粒幅度。
- **状态**：🔄 进行中

### P2 · iOS 预览工作分辨率跟随成片分辨率档位

- **模块**：拍摄（packages/camerawesome/ios PreviewEffectProcessor.m）
- **优化点**：取景器效果处理的工作分辨率固定为长边 1280（对齐成片默认档「高清 maxDim=1280」），不随设置里的成片分辨率档位（standard 1080 / smooth 720）切换。
- **背景/动机**：2026-09-06 修复「锐化拉满无效果 / 颗粒与成片不一致」时确立预览工作分辨率机制（sensor-native 12MP 帧 → 1280 长边 cap，效果与成片同尺度执行）。档位切到 standard/smooth 时成片效果尺度随之变化，预览颗粒密度与成片会有 ±20%~78% 的视觉差异（档位语义本身允许）。
- **目标状态**：通过 updatePreviewEffects 把当前档位 maxDim 传到 iOS 原生侧，renderSync 用其作为 kPreviewWorkLongSide 动态 cap。
- **状态**：⏳ 待优化

---

## 磨皮 σ 跨端统一（2026-09-07）

### P1 · OHOS 原生磨皮 σ 对齐到「(9+15s)×longSide/1280」视觉尺度体系

- **模块**：拍摄 · 成片链（OHOS C++ photo_processor.cpp smoothSkin / preview_fx.cpp）
- **优化点**：2026-09-07 修复 iOS/Flutter 成片磨皮质量时，将 Dart CPU（skin_smoother.dart）、成片 GPU（skin_smooth.frag）、编辑页预览（edit_detail_effects.frag）统一为 σ=(9+15s)×longSide/1280 的「随分辨率缩放」尺度体系（与 iOS 取景器 CIGaussianBlur σ=9+15s @1280 长边一致）。但 OHOS 原生 smoothSkin/preview 仍是旧体系：1/3 分辨率下 σ=3+5s（折算全分辨率 ≈9+15s 固定像素，不随成片分辨率缩放）。两体系在 1280 长边成片上恰好重合，但在其他分辨率档位（1080/720/全尺寸）下 OHOS 与 iOS 的磨皮视觉尺度会有偏差。
- **背景/动机**：OHOS 真机当前观感已验收（成片与 OHOS 取景器自洽），暂不动；跨端一致性留给后续统一。
- **目标状态**：OHOS C++ 侧 σ 改为 (9+15s)×longSide/1280（在降采样图上按比例折算），与 iOS/Dart/三 shader 全端一个公式；改后需 OHOS 真机回归验证磨皮观感与 800ms 性能预算。
- **状态**：⏳ 待优化
---

## 拍摄预览页编辑改版遗留（2026-09-08）

### P2 · 改版终审 Minor 三项 + 死代码清理

- **模块**：拍摄 · 预览页（capture_preview_page.dart；preview_edit_panel.dart 内 FilterThumbnail）
- **优化点**：
  1. FilterThumbnail 无 errorBuilder——滤镜缩略图源文件失效时渲染异常（与修图页共用组件的既有模式，非本次引入）；
  2. FilterThumbnail 仅识别 http 前缀走网络，data: URL 会走 File() 解码失败（自定义模板图已改存绝对路径，实际触发概率极低）；
  3. 拍摄预览页裁剪模式下对比按钮未隐藏（修图页裁剪时隐藏；规格要求「编辑全程随手可看」故不算缺陷，仅交互一致性差异）；
  4. capture_preview_page.dart 的 _computeDeltaPostProcess 死代码（改版前 HEAD 即未使用，analyze info 预存）。
- **背景/动机**：2026-09-07 拍摄预览页编辑改版（commits d16c4191..b90f076c）终审 3 项 Minor + 1 项死代码 info，均不阻塞合入，登记后续处理。
- **目标状态**：FilterThumbnail 补 errorBuilder 与 data: 分支；裁剪模式对比按钮显隐对齐修图页（或明确保持并注明）；删除死方法。
- **状态**：⏳ 待优化

---

## 首页 Banner 运营化（2026-09-08）

### P1 · 后端运营 Banner 下发系统 + 后台运营位管理页

- **模块**：首页 Banner 运营位（`docs/specs/2026-09-08-home-banner-operations-design.md`）
- **优化点**：当前运营位走 App 端静态运营条目配置（`operation_banners.dart`），运营改文案/上下线需发版。后续建后端下发通道 + 后台运营位管理页，可在不改 App 的情况下投放/下线运营 Banner。
- **背景/动机**：设计时确认后端无运营下发能力，新建后端+后台运营模块属大工程，先以 App 端配置落地；条目模型与 `BannerType` 已对齐渲染层与埋点层，未来仅需把配置源从本地静态 swap 成远端拉取。
- **目标状态**：后端新增 `banners`(运营条目)表与下发接口，后台运营位管理页可增删改/上下线/设展示条件与时间窗；App 端 `operation_banners.dart` 改为从远端拉取、离线回退本地缓存；字段与 `OperationBanner`/`OperationCondition` 对齐。
- **状态**：⏳ 待优化

### P2 · 运营位 A/B 实验与人群定向投放

- **模块**：首页 Banner 运营位（Flutter + 可选后端）
- **优化点**：当前运营条目仅按 `OperationCondition` 做单一条件判定，无 A/B 分流与人群定向（时段 / 常拍分类 / 活跃度等）。
- **背景/动机**：首版聚焦「能投放、可埋点观测点击率」，暂不做复杂投放引擎。
- **目标状态**：基于 `banner_id` 埋点做 A/B（同目标多套素材对比点击率）；运营位按用户画像字段做人群定向。
- **状态**：⏳ 待优化

---

## iOS 白平衡极值色斑修复（2026-09-08）

### P2 · 极端色温「K 边界 + LSC 限幅」真机标定

- **模块**：拍摄 · iOS 白平衡（CameraPreview.m：IsExtremeWbTemperature / ClampExtremeWbGains / SetWbGlobalToneMapping）
- **优化点**：极端色温中央色斑第三轮修复（第一轮 49779953 增益软封顶+残差补足；第二轮 全局色调映射增益阈值>2.0——两轮均因触发条件从未命中而失效：maxGain×0.70≈5.6 远高于 3000K 目标增益 2~3.5，封顶不咬合；部分机型 3000K 目标增益 ~1.8 低于 2.0 阈值）。第三轮改为按 K 值判定（≤3400K / ≥7600K 为极端，覆盖滑杆 3000/8000，不含模板 3600-7200），极端时硬件增益限幅 2.0x（LSC 安全区）+ 残差软件补足 + 全局色调映射 + 状态回读日志。待标定项：(1) 3400/7600 边界是否与真机色斑实际出现的区间一致（若 3500K 仍现色斑需放宽）；(2) 2.0x 限幅是否足以让 LSC 保持在校准范围（若仍现色斑降至 1.5x 或 1.0x 全软件）；(3) 论坛 130735 报告的「全局映射 true→false→true 后不再生效」在当前 iOS 版本是否复现（回读日志 `toneMapping=local` 且 extreme=1 即命中，需改设顺序绕过）。
- **背景/动机**：三处参数均为工程估值，需真机 `[WB] k=... extreme=... toneMapping=...` 日志与观感反馈校准。
- **目标状态**：真机多机型验证 3000-8000K 全滑杆无中央色斑；若 LSC 限幅仍不足，评估极端档全软件白平衡（硬件增益锁 1.0x，全部色温偏移由矩阵承担，代价是高光通道软件裁切）。
- **状态**：⏳ 待优化

---

## 搜索页比例筛选 + 抖音式标签搜索（2026-09-09）

### P2 · 远端模板比例筛选依赖本地已缓存详情

- **模块**：搜索页 · 模板比例筛选（`docs/specs/2026-09-08-search-page-ratio-and-tag-filter-design.md`）
- **优化点**：比例筛选（`SearchFilters.ratio`）为纯本地过滤（`TemplateSearchService._templateRatio` 读 `composition['aspectRatio']`，回退 `postProcess['cropRatio']`）。远端（后台运营）模板仅当本地已同步过详情（RDB 中 composition 有 aspectRatio）时才参与比例命中；未拉取详情的远端模板不进入比例筛选结果。且 `ratio` 非空时 `isBackendCapable` 返回 false，整页回退本地全量检索，放弃后端实时结果。
- **背景/动机**：后端搜索接口（GET /templates/search）不支持比例参数，设计时明确「暂不改后端/不引入新增字段」先以本地过滤落地（已知限制）。
- **目标状态**：后端搜索接口支持 `ratio` 参数（或模板列表/搜索响应附带 `aspectRatio` 字段），App 端远端模板无需本地详情缓存即可参与比例筛选，并恢复后端实时检索路径。
- **状态**：⏳ 待优化

---

## 拍摄页参数面板工具条化重构终审遗留（2026-09-08）

### P2 · 面板空白区点击穿透

- **模块**：拍摄页参数面板（param_panel.dart）
- **优化点**：ParamPanel 把手行 Spacer、工具项间隙、控件区 padding 均不吸收命中，点击面板自身空白处会落到全屏 translucent overlay（点面板外关闭整栏）从而误关整栏，且 translucent 会把事件透传到 Stack 底层控件。建议在 shell 内加命中吸收层。
- **背景/动机**：2026-09-08 ParamPanel 工具条化重构终审遗留（plan-mandated 结构）。
- **目标状态**：面板空白区点击不关闭整栏、不透传底层。
- **状态**：⏳ 待优化

### P3 · 构图建议文案失去展示面

- **模块**：拍摄页参数面板（param_panel.dart）
- **优化点**：旧 _CompositionTab 的 comp.description 提示卡在重构后无对应物，构图工具仅剩类型 pill + 透明度滑块，只读信息净减少。
- **背景/动机**：2026-09-08 ParamPanel 工具条化重构（plan verbatim 如此）。
- **目标状态**：构图控件区以紧凑形式恢复 description 展示（如 pill 行下方一行小字或可展开提示）。
- **状态**：⏳ 待优化

### P3 · 展开态总高 ≤220 无永久回归守卫

- **模块**：拍摄页参数面板（param_panel.dart）
- **优化点**：展开态总高 ≤220dp 验收线目前仅靠布局常量算术（38+52+124≈214dp）与一次性临时测试实测（215.2dp）保证；高度完全由常量构成（_controlH、把手行 padding、工具条尺寸、关闭按钮 size/padding），后续调整任一常量时无测试报警。终审修复时守卫测试已取证后回退（提交文件清单约束）。
- **背景/动机**：2026-09-08 ParamPanel 工具条化重构终审修复（a6953c89）遗留。
- **目标状态**：param_panel_test.dart 增加展开态面板高度断言（固定测试视口 + viewPadding 0，`tester.getSize` ≤220），作为常量调整的回归守卫。
- **状态**：⏳ 待优化

---

## 首页 Banner 运营化（2026-09-09）

### P1 · 后端运营 Banner 下发系统 + 后台运营位管理页

- **模块**：首页 Banner（Flutter + NestJS 后端 + Next.js 后台）
- **优化点**：运营位当前为 App 端静态配置（`lumira_app_flutter/lib/features/home/data/operation_banners.dart`），条目/文案/条件改版需发版。后续建后端运营位下发系统与后台管理页。
- **背景/动机**：设计文档《首页 Banner 运营化重构》将此列为非目标、留待单独立项；当前静态配置已与 `BannerType` / 运营条目模型（`OperationBanner`/`OperationCondition`）对齐，未来接入远端下发仅需把配置源从本地静态 swap 成远端拉取，渲染层与埋点层无需改动。
- **目标状态**：后端提供运营位配置 CRUD + 下发接口；App 启动/进首页拉取运营条目（离线缓存兜底静态配置）；后台管理页可视化编辑条目/条件/文案。
- **状态**：✅ 已实现（2026-09-09）
- **实现说明**：后端 `operation_banners` 表 + `GET /api/v1/banners`（App 下发，60s Redis 缓存）+ `/api/v1/admin/banners` CRUD（route/condition 白名单校验）；后台「Banner 运营」管理页（`/dashboard/banners`）可视化编辑条目/条件/文案/启停/排序；App 端三级兜底（远端拉取成功写 `user_settings.operation_banners_cache` 离线缓存 → 断网读缓存 → 首装断网回退静态 `kOperationBanners`），空列表为合法下发状态（后台全部停用），非法 route/condition 整条丢弃（fail-safe）。

### P2 · 运营位 A/B 实验 / 时段定向 / 人群定向投放引擎

- **模块**：首页 Banner（后端）
- **优化点**：当前运营位仅按单一用户状态条件取目录中第一条满足的条目，无实验分流与定向投放能力。
- **背景/动机**：设计文档非目标项；依赖运营位下发系统先落地（P1 已实现）。曝光/点击埋点（`item_type='banner'`，`event_type='expose'/'click'`）已可按 `item_id` 聚合出单槽位点击率，为后续实验提供数据基础。
- **目标状态**：支持按设备分桶做 A/B 文案实验、按时段/人群定向投放，基于埋点闭环迭代。
- **状态**：⏳ 待优化

### P2 · Banner 配图上传孤儿文件清理

- **模块**：首页 Banner（NestJS 后端 `src/modules/banners/`）
- **优化点**：配图上传（`POST /api/v1/admin/banners/upload`）与 Banner 保存解耦（选中即传、保存时 URL 落库），用户上传后放弃保存、或反复更换配图时，`{UPLOAD_DIR}/banners/bnr-*` 会残留未被任何条目引用的孤儿文件。
- **背景/动机**：当前先保证上传体验（选中即刻预览），未做引用追踪；文件落本地磁盘，长期累积占空间。
- **目标状态**：定时任务扫描 `banners/` 目录，删除未被 `operation_banners.image_url` 引用且超过保留期（如 24h）的文件；或改为「保存时才搬运文件」的事务性方案。
- **状态**：⏳ 待优化

---

## AI 一键模板录入（2026-09-09）

### P1 · AI 识别/生图切换 Dify / Coze 工作流

- **模块**：AI 模板录入（NestJS 后端 `src/modules/ai/` + Next.js 后台）
- **优化点**：本次（2026-09-09 设计）采用代码直连各厂商 OpenAI 兼容接口（qwen/doubao/zhipu/openai），提示词随代码维护（`analyze.prompt.ts`）。后续可将 `ai-analyze` / `ai-generate-image` 切换为工作流 API（私有化部署的 Dify Workflow 或 Coze），把模型选型与提示词移入工作流侧可视化维护，换模型零代码。
- **背景/动机**：用户明确要求先代码实现、工作流方案保留；`ai_provider_config.provider` 字段已为 `dify` / `coze` 类型预留扩展位，届时新增对应 client 实现即可，接口契约（`{draft, warnings}`）不变，admin 端零改动。
- **目标状态**：`provider` 支持 `dify`/`coze`，配置页相应扩展（Workflow API Key / 基址 / 工作流 ID）；识别与生图经工作流编排，归一化层保持后端不变。
- **状态**：⏳ 待优化

### P2 · 全自动模式支持多姿势

- **模块**：AI 模板录入（后端 + admin 向导页）
- **优化点**：全自动一键生成当前只产出 1 个姿势（1 张剪影）；后续可让识别阶段同时产出图中多个可复现姿势的描述与主体框，剪影管线逐姿势生成分割线稿，批量挂入 poses。
- **背景/动机**：多姿势模板是既定数据结构（`poses` 数组），全自动当前为保成功率只做单姿势；运营需多姿势时仍走编辑页手动补充。
- **目标状态**：全自动产出 N 个姿势（每个含文字描述 + 剪影 + 位置参数），失败姿势跳过并 warning，不阻断整体。
- **状态**：⏳ 待优化

---

## AI 一键建模增强（2026-09-10）

### P2 · 仅文/图文模式 e2e 补全（mock 上游）

- **模块**：AI 模板录入（NestJS 后端 `test/ai-analyze.e2e-spec.ts`）
- **优化点**：本次多输入增强的 e2e 仅新增两个 400 用例（无输入/纯空白 text），仅文与图文混合的成功路径由单测覆盖（`ai-analyze.service.spec.ts` 五输入组合用例）；与该 e2e 文件既有约定一致（成功识别依赖真实厂商 API，走手动验收）。
- **背景/动机**：设计文档 §6 曾设想「mock 上游的仅文模式 e2e」，实施计划刻意收窄；终审（2026-09-10）确认无正确性风险，登记为后续补强项。
- **目标状态**：e2e 中以 supertest + fetch mock（或 Nest DI 替换 LLM client）覆盖仅文/图文成功路径，与单测分支对齐。
- **状态**：⏳ 待优化

### P2 · AI 配置连通测试并行化 / 降超时

- **模块**：AI 模板录入（后端 `ai-config.service.ts` `test()`）
- **优化点**：连通测试 vision(30s) 与 text(30s) 串行执行，最坏 60s；admin「测试连接」经 Vercel server action 转发，可能顶到函数超时上限。
- **背景/动机**：本次新增独立文本模型连通测试后超时暴露翻倍；既有 vision-only 30s 已有此风险。
- **目标状态**：两项测试 `Promise.all` 并行（结果聚合不变），或将单项超时降至 10-15s。
- **状态**：⏳ 待优化

### P3 · 生图 prompt 润色结果按草稿哈希缓存

- **模块**：AI 模板录入（后端 `ai-generate-image.service.ts` + `prompt-polisher.ts`）
- **优化点**：同一草稿多次重 roll 生图时，每次都重新调用润色（每次最多多付 30s 延迟与一次 LLM 调用）。
- **背景/动机**：润色输入仅依赖草稿 JSON（+ 配置），结果确定性高；重 roll 是 Step3 的常规操作。
- **目标状态**：以「草稿 JSON 哈希 + textModel」为键缓存润色结果（进程内 LRU 即可），未命中才调 LLM。
- **状态**：⏳ 待优化

---

## 发现页「今日为你推荐」推荐优化（2026-09-14）

> 见 `docs/superpowers/plans/2026-09-14-today-recommend-optimization.md`。整支特性已实现（四级画像精准、每日轮换+固定上限、mixExplore 顺序修复、热度时效软化、画像命中展示理由/角标）。

### P2 · 每日洗牌当前为均匀全序，「排序由 total 主导」实际只决定入选集合、不决定条内顺序

- **模块**：发现页「今日为你推荐」（Flutter `daily_recommendator.dart` + `templates_providers.dart`）
- **优化点**：`DailyRecommendator.build` 对 `mixExplore` 已排序结果做全序 Fisher–Yates，因此 10 条内各卡的先后顺序与 interest/total 完全无关，仅由日期种子决定。「total 主导排序」的约束实际上只作用于入选集合（cap 内取哪些），而不作用于条内排序。
- **背景/动机**：每日轮换是产品目标（不同天看到不同批次），但洗牌是均匀全序，导致"最贴合用户"的画像/热度命中项也可能被随机排到第 10 位，可能弱化"个性化靠前"的观感。
- **目标状态**：评估折中——仅对后半段（如第 5-10 位）做日期洗牌，前 4 位保留 interest/total 高位置顶；或对首卡/前 N 位按命中强度优先。需权衡"每日新鲜感"与"个性化靠前"。
- **状态**：⏳ 待优化

### P2 · 移除 mixExplore 全量重排后，热度是否需置顶补偿

- **模块**：发现页「今日为你推荐」（Flutter `template_ranking.dart` `mixExplore`）
- **优化点**：修改后探索/兴趣交错顺序不被 `total` 二次重排压制，但全站热门模板也因此不再必然靠前。
- **背景/动机**：修复目标是让高探索信号真正体现在榜首；副产品是"热门模板会被随机/探索信号顶开"。热搜运营诉求与个性化多样性存在张力。
- **目标状态**：若运营需要热门模板打底（如前 1-2 位长期保留全站 Top），可加一个"热度保底置顶"策略，与探索优先做可配置的平衡。
- **状态**：⏳ 待优化

### P2 · 四级分类中文名的映射未国际化

- **模块**：发现页「今日为你推荐」（Flutter `templates_providers.dart` `nameOf`/`TemplatesBrowseMockData.categoryLabel`）
- **优化点**：展示层"匹配你常拍的【…】"的四级分类名依赖硬编码中文 label map，无本地化入口。
- **背景/动机**：目前仅中文产品，硬编码可用；若后续做多语言，分类名与"匹配你常拍的"句式均需按语言切换。
- **目标状态**：将分类名映射与展示句式抽为可本地化的资源（如 l10n / 按 locale 的 label map）。
- **状态**：⏳ 待优化

---

## 首页运营视角重构（2026-09-15）

### P2 · 搜索胶囊占位文案由静态改为运营热词配置

- **模块**：首页搜索胶囊（`search_capsule.dart`，`docs/specs/2026-09-15-homepage-ops-redesign-design.md`）
- **优化点**：搜索胶囊占位文案「搜索模板 / 场景 / 拍摄教程」为硬编码静态字符串；后续运营想用热词（如当前主推模板/活动词）引导搜索时需发版。
- **背景/动机**：本次重构仅落地搜索入口（解决首页无搜索入口问题）；文案动态化依赖运营配置通道（如后端下发），超出本次范围。
- **目标状态**：占位文案由远端运营配置下发（离线回退静态默认文案），点击后的搜索页 scope 保持不变。
- **状态**：⏳ 待优化

---

## 扫一扫优化（2026-09-16）

### P1 · OHOS ScanKit 识别流分辨率降档提速（本次仅降防抖，未降分辨率）

- **模块**：扫一扫 · OHOS（`packages/qr_code_scanner/ohos/src/main/ets/components/plugin/libs/CameraService.ets`）
- **优化点**：首页扫一扫本次优化只把 `decodeImageBuffer` 的识别防抖窗口 800→200ms（约 4× 识别频率）。每帧识别仍是全 1920x1080 JPEG 解码 + ScanKit `decodeImage` 全图解码，单帧耗时仍偏高；进一步提速需把预览流2（imageReceiver 扫码流）降档到 ~720p，并按新尺寸匹配 `previewProfiles` / imageReceiver 尺寸，减少每帧解码量。
- **背景/动机**：降档会牵动 preview profile 匹配与 `imageReceiver` 创建尺寸联动，风险较高且需真机验证，本次刻意不展开，仅作后续优化登记。
- **目标状态**：预览流2 用镜头支持的较低档 profile（如 1280x720 或更小）创建 `imageReceiver`，`previewOutput2` 用同尺寸 profile，`decodeImageBuffer` 按实际宽高传参；真机验证识别速度提升与远距/小码识别不 loss。同时核对 `ByteImage.format` 与接收 buffer 实际编码（当前标 NV21）是否匹配，避免解码耗时或失败。
- **状态**：⏳ 待优化

---

## 拍摄速度优化（2026-09-16）

> 见 `docs/specs/` 无专项文档；官方依据：华为最佳实践《相机分段式拍照性能优化》（bpta-camera-shot2see，分段式 672ms vs 单段式 1900ms）。本次已落地：早帧→原生 processJpeg 出「初版成片」可见 interim（~800ms 上屏）、单帧评分移出成片关键路径、偏黄诊断/尺寸诊断 debug 化、增强兜底 directDone 防护（防晚到增强图覆盖原始直出 JPEG）、早帧临时文件轮转清理。成片链路（photoAvailable 原始 JPEG → C++ 管线）未动，成片质量与优化前一致。

### P1 · 水印合成折叠进 C++ processJpeg 单 pass

- **模块**：拍摄页后处理（`capture_page.dart` + `ohos/entry/src/main/cpp/photo_processor.cpp`）
- **优化点**：开水印时 OHOS 走「原生出底片 → 原生解码 → Flutter 渲染水印 → 原生编码」多一次 decode+encode 往返；可把预渲染的水印 overlay 位图传入 C++，在 processJpeg 内一次合成。
- **背景/动机**：水印路径节省一次解码+编码（数百 ms 级），但当前感知速度主要被 2s 水印定格动画掩盖（动画期间后台完成合成），直接收益被动画时长吞掉；且 C++ 混合绘制引入缩放/混合语义风险，需真机逐像素比对。
- **目标状态**：水印 overlay 预合成为带 alpha 的位图传入原生，尺寸不匹配（旋转/镜像 guard）时回退现有 Dart 合成路径；真机验证水印位置/清晰度与现路径一致。
- **状态**：⏳ 待优化

### P2 · 横屏/拉腿/自定义裁剪场景下沉 C++ 快速路径

- **模块**：拍摄页后处理（`capture_page.dart` fastNative 条件 + `photo_processor.cpp`）
- **优化点**：横屏（需真 90° 旋转）、拉腿（legStretch>0）、自定义裁剪（customCropRect）目前回退 GPU+isolate 慢管线；原生 processJpeg 仅支持 center-cover 近似裁窗。
- **背景/动机**：横屏拍摄成片延迟显著高于竖屏（慢管线逐像素 CPU）；C++ 补齐旋转/拉腿后三场景可全部走快速路径。
- **目标状态**：processJpeg 支持按 isPortrait 的 90° 旋转与拉腿变换；fastNative 条件放宽；真机验证横屏成片方向与现管线一致。
- **状态**：⏳ 待优化

### P2 · 早帧「初版成片」与成片的色彩一致性校准

- **模块**：拍摄页先快后真链路（`capture_page.dart` 早帧处理 + 相机 fork `CameraState.ets`）
- **优化点**：早帧走相册增强管线（FAST_MODE），叠加用户色彩矩阵后的 interim 与最终成片（photoAvailable 原始 JPEG + 同矩阵）存在不可控色差，本次以「约 1s 后原位替换」接受该差异。
- **背景/动机**：根治需拿到未经增强的一阶段原始帧（官方未开放三方通道）或自建 ISP（YUV 拍照，API 23+），改动大。
- **目标状态**：评估 YUV 拍照直出（绕过 JPEG 编解码 + 自建色彩链路）的可行性与画质收益；或调研分段式一阶段图是否可配置关闭增强。
- **状态**：⏳ 待优化

---

## 编辑保存与实时预览修复（2026-09-16）

> 背景：后期修图页 / 照片预览页「拖动磨皮/锐化滑块无实时效果、保存后只有锐化有效果、保存后前置照片水平翻转」三问题修复。已落地：facing 随 PostProcess JSON 持久化（PostProcess + gallery_dao 扁平序列化补全 facing/fillLight/wbResidual）并在 processFile 驱动前置镜像；OHOS 编辑保存接原生 processJpeg 快速路径（无自定义裁剪/变换/拉腿时）；Dart 管线磨皮 GPU 输出加像素级校验、无效即回退 CPU，CPU 回退改 RGBA 直建（去 PNG 编解码往返）；DetailEffectsLayer 修复 core/full shader 程序错配（磨皮值写进暗角槽位）并支持 prewarm 预热（编辑页进入即解码+加载 shader，首拖滑块即实时生效）。

### P2 · 旧照片记录（无 facing）前置照片再编辑保存仍会水平翻转

- **模块**：编辑保存（`photo_post_processor.dart` / `photo_template.dart`）
- **优化点**：facing 于 2026-09-16 起随拍摄落库写入 PostProcess JSON；此前的存量照片记录无该字段，其前置照片在编辑页「从原图重新处理」时无法区分朝向，默认按后置处理，再保存仍会水平翻转（后置照片不受影响）。
- **背景/动机**：如做一次性数据迁移，需要对存量 JPEG 做人脸方向/对称性推断（不可靠）或全量回扫重写 post_process 列（改动大、有写坏数据风险），本次选择只对新拍摄照片生效。
- **目标状态**：评估按「originalPath 与 filePath 像素级镜像比对」（抽样行/列相关性）自动推断存量记录朝向并回填，或接受旧照片一次性翻转缺陷自然淘汰。
- **状态**：⏳ 待优化

### P3 · 编辑保存 OHOS 原生快速路径覆盖自定义裁剪/用户变换/拉腿场景

- **模块**：编辑保存（`photo_post_processor.dart` + `photo_processor.cpp`）
- **优化点**：OHOS 原生编辑保存快速路径当前仅覆盖「无自定义裁剪嵌套、无用户变换、无拉腿」的场景；带裁剪框/旋转翻转/拉腿的编辑保存仍走 Dart 慢管线（含 dart:ui 慢解码与 GPU 读回）。
- **背景/动机**：原生 processJpeg 的几何变换是 center-cover 近似裁窗，不支持嵌套自定义裁剪与任意用户变换；与「拍摄速度优化」P2（横屏/拉腿/自定义裁剪下沉 C++）为同一能力项，补齐后两侧同时受益。
- **目标状态**：processJpeg 支持精确自定义裁剪窗口与用户变换入参，编辑保存全场景走原生；真机验证框选内容与导出一致（WYSIWYG）。
- **状态**：⏳ 待优化

---

## 编辑页细节效果实时预览改走 OHOS 原生管线（2026-09-17）

> 背景：保存链路修复后真机验证发现「拖动磨皮/锐化滑块照片仍无实时变化」。根因确认为 flutter_ohos 引擎上 Dart FragmentShader（skin_smooth.frag / edit_detail_effects.frag / edit_smooth_sharpen.frag）在该真机静默渲染为原图（无异常、无日志）——与此前「保存后 GPU 磨皮无效、CPU 锐化有效」同根因；取景器可用是因为走原生 libpreview_fx，保存可用是因为走原生 processJpeg。已落地：编辑页实时预览在 OHOS 上改走与拍摄成片同一套 C++ processRgba —— ImageProcessorPlugin 新增 cacheDetailSource（原生解码一次入缓存，LRU 上限 4）/ renderDetailPreview（恒等矩阵 + 细果参数渲染，swapRgba 还原展示序）/ releaseDetailSource；DetailEffectsLayer 获取缓存后按参数指纹增量渲染 RawImage（渲染中合并最新参数，LRU 淘汰自动重建重试），prewarm 同步预热原生缓存；非 OHOS 平台与拉腿增量场景仍走 shader 路径。

### P2 · 原生实时预览补齐拉腿几何与色彩增量

- **模块**：编辑页实时预览（`ImageProcessorPlugin.ets` / `detail_effects_layer.dart`）
- **优化点**：原生预览帧只渲染细节增量（锐化/磨皮/暗角/颗粒），色彩增量仍由外层 ColorFiltered 叠加、拉腿增量非零时回落 Dart shader 路径（该真机上等价于无预览）。
- **背景/动机**：processRgba 无几何变换能力；拉腿是低频功能，本次以「拉腿预览降级」换取主路径稳定。
- **目标状态**：renderDetailPreview 支持 0.2 档纵向拉伸参数（或复用成片 legStretchRgba 逻辑），色彩矩阵参数透传（替代外层 ColorFiltered，消除双层合成色差）。
- **状态**：⏳ 待优化

### P3 · 查明 flutter_ohos FragmentShader 静默失效的引擎根因

- **模块**：跨模块（flutter_ohos 引擎 / Skia backend）
- **优化点**：本项目三处 FragmentShader 消费点（编辑页细节预览、保存磨皮、已停用的取景器美颜）在同一真机上全部表现为「shader 输出=输入」，单元测试（tester 环境）则正常。
- **背景/动机**：本次以「绕过」（原生管线）交付，但 shader 能力缺失影响后续任何 GPU 效果方案（曲线/LUT 实时预览等 v2 计划均依赖）。
- **目标状态**：在 flutter_ohos 真机上定位（impeller/skia 差异、驱动兼容、shader 编译产物缓存），或升级引擎版本验证；修复后编辑页可回退纯 shader 路径（保留原生路径作性能优选）。
- **状态**：⏳ 待优化

---

## 相机手动参数 ISO（2026-09-17 · v2）

> 背景：拍摄页顶部胶囊栏原含 ISO 展示（`ISO Auto` / 手动值），但参数面板无 ISO 编辑控件，ISO 仅作展示/推荐参考、不可真实编辑，属占位。2026-09-17 已按「未实现先从胶囊栏去掉」将其从胶囊栏移除（`capture_top_pill_bar.dart`）。数据侧 `CameraParams` 已含 `iso` / `isoMode` 字段，实现闭环所需的数据模型与既有思路均已具备，技术上可实现，规划于 v2 版本落地。

### P1 · 参数面板新增 ISO 编辑控件 + 手动模式联动，并恢复胶囊栏 ISO 入口

- **模块**：拍摄（`param_panel.dart` / `capture_top_pill_bar.dart` / `capture_state.dart`）
- **优化点**：实现 ISO 手动设置闭环：参数面板相机 Tab 增加 ISO 编辑控件（滑块/档位），切换 ISO 手动/自动模式，并与 EV、快门联动；胶囊栏恢复 ISO 入口，按当前模式显示 `Auto` 或手动值；`resetAll` 等重置逻辑覆盖 ISO。
- **背景/动机**：ISO 当前仅占位展示（不可编辑），已从胶囊栏移除等待实现；数据模型与既有计划（`docs/superpowers/plans/2026-08-15-camera-manual-params.md`）已就绪，属 v2 相机手动参数能力的组成部分。
- **目标状态**：手动设置 ISO 后拍摄建议/模板展示按所选 ISO 生效；胶囊栏与参数面板显示同步，并随 4 套 UI 风格 × 主题自适应。
- **状态**：⏳ v2 待实现

---

## AI 模板 Agentic 编排管线（2026-09-21）

> 背景：单次 LLM 调用升级为「文本大模型为中枢 + T1 趋势研究/T2 穷尽识别/T3 姿势面片/T4 生图择优/T5 参数校准/T6 评分闸门」的 Agentic 管线（`AiOrchestratorService`）。以下为本次已落地但「当前先这样、后续再优化」的项，按本文档格式登记。

### P1 · sharp 近似渲染管线：LUT / 磨皮为近似实现，非真实 3D LUT

- **模块**：后端 AI 渲染（`lumira-server/packages/backend/src/modules/ai/render-approx.service.ts`，App 模板录入全自动/后台校准）
- **优化点**：`RenderApproxService.apply` 用 sharp（色阶曲线 `linear` / 复合矩阵 `recomb` / 色罩 `tint` / 模糊 `blur` / 噪点近似）复刻 App 端 `PostProcess` 的 LUT 与磨皮，属**近似**，非服务端真实 3D LUT 变换，也不逐像素等价 App 的 filterRecipe/bakeCanvas。真实 LUT 需把 .cube 3D LUT 与应用语义逐通道映射到 sharp，当前仅做预设近似（如 cinematic/vintage 等按名字映射到线性组合）。
- **背景/动机**：sharp 能力边界内做「App 实拍 ≈ 期望」的粗略校准参考即可满足 P4 主目标；真实 3D LUT 工程量与对齐成本高，非本计划范围。
- **目标状态**：如需更高一致度，加载真实 3D LUT 并在 sharp 内按三线性插值实现（或下沉到后端原生/WebAssembly LUT 内核），使渲染结果与 App 成片逐像素对齐。
- **状态**：⏳ 待优化

### P1 · 真机抽检流程为手工后续项

- **模块**：后端 AI 渲染（RenderApproxService）+ 后台 AI 向导
- **优化点**：P4 实拍闭环的「App 实拍 ≈ 期望」**真机抽检**当前无自动化流程，仅能由运营在后台生成后真机拍摄人工对比，未纳入 CI / Golden Set 门禁。
- **背景/动机**：服务端 sharp 近似只做「粗校准参考」，最终一致性以 App 真机为准；完整自动抽检涉及真机设备接入与自动化拍照，超出本计划范围。
- **目标状态**：建立可复用的真机抽检流程（后台生成 → 下发 App → 真机拍摄 → 回传与原图对比），或接入 GoldenSetService 作为可选回归门禁。
- **状态**：⏳ 待优化

### P2 · 抖音 / 小红书直连适配器后续接入

- **模块**：后端 AI 趋势研究（`src/modules/ai/trend-research/`，`TrendResearchService` / `web-search.provider.ts`）
- **优化点**：P3 计划设想的「抖音 / 小红书直连」内容源目前没有独立实现：`web-search.provider.ts` 仅支持 `bing`（通用搜索 API）与 `vendor`（厂商联网模型检索）两条路径，`baidu` 适配器文件 `web-search-baidu.ts` 尚未编写（`createWebSearchProvider` 对 `baidu` 直接抛「尚未接入」）；抖音 / 小红书作为**热门内容直连趋势源**留存为后续项。
- **背景/动机**：直连内容平台需处理其公开接口 / 反爬 / 合规与限速，风险与合规成本高于通用搜索，本次先以 bing + 厂商检索覆盖热点来源（符合「可开关、可降级、单源失败不阻断」约束）。
- **目标状态**：新增 `web-search-baidu.ts` 与抖音/小红书直连适配器，注册进 `createWebSearchProvider` 工厂与 `search_sources` 可选列表；后台可切换启用，单源失败仍降级不影响主流程。
- **状态**：⏳ 待优化

---

## 后端部署 Ops（2026-09-22）

> 背景：生产服务器系统盘 `/` 100% 满（40G 全用光，剩 1.3M），导致 MySQL InnoDB 写盘失败反复崩溃（`No space left on device` + `#innodb_redo` 无法 resize + `ibtmp1` 无法创建），后台访问连带 502/后端容器停在 `created`。根因：CI（backend-deploy.yml）反复 `docker build` 但从不清理，`/var/lib/docker` 构建缓存累积至 **23.35GB**。已执行 `docker builder prune` + `image prune`（释放 23G）恢复。本条目记录已落地与后续项。

### P1 · 服务器 Nginx 上游改用动态解析（upstream 启动时 resolve 一次后缓存 IP，容器重建 IP 漂移导致 502）

- **模块**：生产部署 · Nginx（服务器独立 nginx 容器，非 compose 管理）
- **优化点**：nginx.conf 的 `upstream lumira_backend_upstream { server backend-lumira-backend-1:3000; keepalive ... }` 采用静态解析——nginx 启动时对主机名仅 resolve 一次并缓存 IP；后端容器每次 `--force-recreate` 重建后 Docker 重配新 IP，nginx 内存仍挂旧 IP 即 `connect() failed (111) Connection refused` → 502，直到手动 `nginx -s reload` 才恢复。
- **背景/动机**：2026-09-22 排查出 502 直接根因之一即此（后端容器重建后 IP 漂移，nginx 未 reload）；另一次是磁盘满导致后端容器未启动、nginx `host not found in upstream` 而 [emerg] 崩溃循环。二者本质同源：nginx 上游依赖「宿主名在启动时一次性解析」这一脆弱机制。
- **目标状态**：nginx.conf 上游改为动态解析——`resolver 127.0.0.11 valid=10s;`（Docker DNS）+ `server backend-lumira-backend-1:3000 resolve;`，或每次后端重建后自动 `nginx -s reload`（可并入 backend-deploy.yml 部署步骤）；同时把 nginx 纳入 compose 管理以利用 `depends_on`+restart 编排。
- **状态**：✅ 已实现（2026-09-22 服务器手动 `docker restart nginx` 恢复；CI 侧补 `docker builder prune -f` 防磁盘再次爆满）——动态解析改造为待后续优化

### P2 · 服务器磁盘使用率告警 / 自动清理兜底

- **模块**：生产部署 · CI/CD（`backend-deploy.yml`）
- **优化点**：本次已落地——部署前置检测 `df -h /` 使用率 >80% 时在 Actions 打 warning；部署末尾追加 `docker builder prune -f`（原只有 `image prune -f`），防构建缓存再累积撑爆系统盘。
- **背景/动机**：23.35GB 构建缓存一次性撑满 40G 小盘；单靠人为清理不可持续。
- **目标状态**：可进一步加「磁盘使用率 >90% 时强制 prune 后再 continue」或定时清理 Cron；并考虑给 CI 构建缓存（GITHUB_ACTIONS 自带）与服务器 builder cache 预设上限。当前已有的 >80% 告警 + 部署后 prune 为起点。
- **状态**：✅ 已实现（2026-09-22：部署后 `builder prune -f` + 磁盘告警已并入 backend-deploy.yml）

---

## OHOS 前置拍照镜像修复（2026-09-23，第三轮根因重查后定稿）

> 背景：用户真机反馈「前置拍出的照片仍是镜像」，且前两轮修复先后被用户实证推翻（「照片还是有镜像」→「现在一直都是水平翻转了，水印动画、早帧、成片，都是水平翻转了」）。经代码 + 真机日志全面重查，确立方向模型：
> - **OHOS 拍照模式（非录像）前置取景器 = 真实方向**：`CameraState.enableMirror` 仅录像模式执行（L356-363），`_mirrorFrontCamera` 默认 false 且 app 从未开启，拍照预览表面无任何镜像配置，Flutter 侧取景器也无 Transform。
> - **OHOS 前置相册 asset / HIGH_QUALITY 增强成片 = 镜像**：takePhoto 虽传 `mirror: false`，设备/相册管线仍对前置照片做镜像（用户实证：早帧 `isFront=false` 上屏即镜像画面）。
> - 结论：**asset 派生图（fd 早帧 / 增强成片 / 编辑保存的 raw 备份）需翻回真实（`isFront=true`）；取景器派生图（快门帧）不能再翻**。
>
> 第三轮已修复：早帧 `isFront: job.isFront`、fastNative 成片 `isFront: params.isFront`、编辑保存 OHOS 原生分支 `isFront: effectiveFacing == 'front'`；快门帧翻转改为 `facing == 'front' && !isOhos`（OHOS 取景器真实不翻，iOS/Android 预览镜像保留翻转）；恢复水印动画 `flipSource` 补翻管线（仅回退源=OHOS 前置 asset 时启用）；`_applyColorMatrixOnGpu` 与 `photo_post_processor._alignOrientation` 的 needMirror 平台收敛为 `facing == 'front' && (isOhos || jpegIsLandscape)`（OHOS asset 镜像，竖屏也补翻；iOS/Android 维持原规则）。
>
> 待真机验证：前置竖屏拍摄的早帧 / 快门帧 interim / 水印动画 / 成片 / 预览 / 编辑保存六处方向一致性（应全部真实、无镜像闪变）；另需覆盖前置横屏持机（快路径不走原生、走 Dart GPU 管线）与拉腿/自定义裁剪场景。

### P1 · OHOS 横屏持机前置拍照/编辑保存 needMirror 规则平台收敛

- **模块**：拍摄成片 / 编辑保存（Flutter：`capture_page.dart` `_applyColorMatrixOnGpu`、`photo_post_processor.dart` `_alignOrientation`）
- **优化点**：原规则 `needMirror = facing == 'front' && jpegIsLandscape` 源于 iOS（竖屏像素已镜像不补、横屏 sensor 帧未镜像才补），对 OHOS 不成立——OHOS 输入恒为相册 asset（设备/相册管线镜像），竖屏像素也需补翻。
- **背景/动机**：前两轮误判「OHOS raw=真实方向」曾把该偏差标为已知问题；第三轮根因重查后确认 OHOS asset 镜像，遂按平台收敛。
- **目标状态**：规则改为 `facing == 'front' && (isOhos || jpegIsLandscape)`，OHOS 恒补翻、iOS/Android 维持原规则；两处调用点已同步收敛，待真机回归。
- **状态**：✅ 已实现（2026-09-23 第三轮：`_applyColorMatrixOnGpu` 与 `_alignOrientation` 均已平台收敛；`dart_photo_pipeline.dart` 为死代码仅纠注释，未改规则）

---

## 场景管理封面加载优化（2026-09-24）

### P2 · 收藏场景数据源仍用 mock 预设（与 ScenePresetsData 重复定义）

- **模块**：场景管理页「我的收藏」（Flutter `scene_manage_providers.dart` + `capture_scene_mock_data.dart`）
- **优化点**：`favoriteScenesProvider` 用 `CaptureSceneMockData.presetScenes`（6 条 mock）建 `presetById` 来补齐内置场景的名称/氛围/描述，而全量 18 条真源在 `ScenePresetsData.allScenePresets`，两者同 id 记录当前字段一致，属重复定义。
- **背景/动机**：本轮只修封面取源（`sceneCoverUrl` 改为「自定义封面 → 本地打包封面 → 示例图首图」），已实测两侧同 id 数据完全一致，切换数据源是无功能收益的重构且带回归风险，故本轮不做；但双份定义后续改文案时易只改一处导致漂移。
- **目标状态**：`favoriteScenesProvider` 直接用 `ScenePresetsData.getScenePreset(id)` 取内置场景，删除 mock `presetScenes` 中与真源重复的记录。
- **状态**：⏳ 待优化

---

## 照片分享海报 · 9:16 重设计（2026-09-24）

三方向九款：净版 `n1`-`n3` / 画刊 `m1`-`m3` / 画卷 `j1`-`j3`（画布统一 300×533.33，文字全部落在暖白实底或白卡上）。已废弃旧 9:16 三款 `d1`/`dN`/`dL`。

### P2 · 二维码副文案「打开如画 · 保存原图」暂并入主提示两行

- **模块**：照片分享海报（Flutter：`poster_styles_shared.dart` 的 `posterQrMiniLinesOf` / `PosterQrMini`）
- **优化点**：9:16 画布高度由 ≈691 收紧到 300×16/9≈533.33 后，二维码迷你卡仅展示主提示拆分两行（「长按识别 / 查看高清原图」），副文案「打开如画 · 保存原图」未单独展示。
- **背景/动机**：画布高度收紧 + 信息带/浮卡垂直空间有限，副文案入卡会挤压标题/作者行或导致溢出；HTML 设计稿基准（`docs/preview/poster-9-16-preview-v10.html`）同样只保留两行。
- **目标状态**：后续若重新分配画布信息区空间（或将副文案与主提示合并为一句完整文案），在 QR 迷你卡中恢复「主提示 + 副提示」完整语义。
- **状态**：⏳ 待优化

### P2 · QR 迷你卡提示来源不统一（hint 取数据字段、sub 走派生函数）

- **模块**：照片分享海报（Flutter：`poster_styles_shared.dart` `posterQrMiniLinesOf`）
- **优化点**：回退路径中第一行取 `data.qrHint`（非空优先），第二行取 `posterQrSubOf(d)`——而后者只按 `authorName` 派生、忽略 `data.qrSub`。当两者与派生值不一致时（如 `authorName` 为空的模板海报），迷你卡与全尺寸 QR 卡（`poster_styles_shared.dart` / `photo_poster_styles.dart` / `template_poster_styles.dart` 共 11 处，均忽略数据字段）会显示不同文案。
- **背景/动机**：`posterQrHintOf`/`posterQrSubOf` 的派生语义被既有 11 处调用依赖，本轮统一会扩大影响面，故只在迷你卡内做了最小修正（`d.qrHint` 优先、否则回退派生）。
- **目标状态**：让 `posterQrHintOf`/`posterQrSubOf` 本身优先取 `data.qrHint`/`data.qrSub`，消去派生与数据的双轨来源。
- **状态**：⏳ 待优化

### P2 · 超长标题在固定高度区溢出（`PosterTitle` 无 maxLines）

- **模块**：照片分享海报（Flutter：`poster_common.dart` `PosterTitle` + `photo_poster_styles.dart` n1/n2/m3 布局）
- **优化点**：`PosterTitle` 未设 `maxLines`。九款中 n1 信息带高 160px（内容区 134px）、n2 画布内高 493.33px、m3 左轨 44px 竖排轨（约 9-10 字预算），标题达 3 行（约 20+ 字）时会溢出。
- **背景/动机**：九款尺寸均按 HTML 选型稿逐条对齐，正常标题（≤2 行）经渲染守护测试验证无溢出；病态超长标题属数据侧边界，本轮未加截断以保持设计稿效果。
- **目标状态**：给 `PosterTitle` 增加 `maxLines`（配合 `TextOverflow.ellipsis`）或按区高度自适应字号；m3 竖排轨可考虑 `FittedBox`。
- **状态**：⏳ 待优化

### P3 · `_FramedPhoto.borderRadius` 预留参数未被消费

- **模块**：照片分享海报（Flutter：`photo_poster_styles.dart` `_FramedPhoto`）
- **优化点**：`_FramedPhoto` 的 `borderRadius` 可选参数在九款（n2/m1/m2/m3/j1/j2/j3 共用）中无一传入，产生 1 条 `unused_element` info（`photo_poster_styles.dart:167`）。
- **背景/动机**：该参数为计划内跨任务复用预留；九款全部落地后确认无人消费，但仓库既有 483 条同类 info、且删除需回归九款渲染守护测试，故本轮保留待一并清理。
- **目标状态**：确认无后续消费场景后删除该参数与对应字段。
- **状态**：⏳ 待优化

### P3 · 九款缺少渲染级视觉回归测试

- **模块**：照片分享海报（Flutter：`test/shared/widgets/poster/`）
- **优化点**：现有 `photo_poster_styles_test.dart` 只做「九款均能渲染且无异常」的守护，未固化为 golden 图，字号/间距/金线位置等视觉细节无回归网。
- **背景/动机**：`test/goldens/` 当前仅有 probe/btn 类资产，既有 `poster_diag_render_test` 等 golden 用例在本机即因缺资产失败，本轮未新增 golden 依赖。
- **目标状态**：补齐 golden 资产后，为九款各生成一张 9:16 golden，纳入 CI 视觉回归。
- **状态**：⏳ 待优化

### P2 · 作者行横向预算紧张（300px 画布下仅约 5px 余量）

- **模块**：照片分享海报（Flutter：`photo_poster_styles.dart` `_AuthorQrRow` + `poster_common.dart` `PosterAuthorRow`）
- **优化点**：`_AuthorQrRow` 为 `Row(PosterAuthorRow + Spacer + PosterQrMini)`，300px 画布（信息带/浮卡内宽约 256-276px）下作者名 + `with` 文案 + QR 迷你卡合计后横向余量仅约 5px；作者名或分类文案再长一档即可能触发 `RenderFlex overflow`。
- **背景/动机**：最终评审（opus）判定为 Important，但 `PosterAuthorRow` 为模板海报等 8 处以上共用的共享组件，在其中加 `Flexible`/`ellipsis` 属跨模块收紧，需连带回归模板海报，故本轮只登记不改。
- **目标状态**：为 `PosterAuthorRow` 的姓名/落款加 `Flexible` + `TextOverflow.ellipsis`，或在 `_AuthorQrRow` 内用 `Expanded` 包裹并让内部文本可截断。
- **状态**：⏳ 待优化

---

## AI 溯源面板（2026-09-24 · LLM 原始数据实时可见）

### P1 · `collapseTraceCalls` 并发同名调用会静默丢弃提示词事件

- **模块**：后台 AI 溯源（`lumira-server/packages/admin/src/components/ai-create/trace-call-card.tsx`）
- **优化点**：合并键为 `种类(llm|search)|title|model`。当同一步骤内**并发**发起多次 title+model 完全相同的调用时（现实存在：`web-search-qwen.ts` 用固定 title `千问联网搜索 · 大模型调用`，`trend-research.service.ts` 的 `splitQueries` 把多组短查询经 `Promise.allSettled` 并发发出），第 2..N 条 `running` 事件会被 `if (open.has(key)) continue` 丢弃，其 System/User 提示词在面板上不可见；对应的 `done` 事件随后因槽位已被占用而退化为无提示词的孤立卡。
- **背景/动机**：本轮按「一次调用合并成一张卡片」的设计（用户决策）实现，简报即预设了该单槽配对策略，作为最小改动落地无过错；但溯源面板的唯一目的正是提示词取证，静默丢失与信息重复同样不可接受。批次流（Task 7）按 `index` 分组后再调用，可规避跨图碰撞，同图内的并发搜索仍会命中。
- **目标状态**：把单槽 Map 改为 **per-key 队列（多槽栈）**——同键的多个 `running` 依次排队，`done` 按 FIFO 消费队列头；或让后端为每次调用附带唯一 `callId` 并以其为配对键（更彻底，需同步改 `llm-trace.ts` 事件结构与两端类型）。补 `collapseTraceCalls` 的 vitest 用例覆盖：并发同名、孤立 done、fail、pending 四类边界。
- **状态**：⏳ 待优化

---

### P2 · f1 满版照片的压暗渐变按照片亮度自适应

- **模块**：照片分享海报（Flutter：`lib/shared/widgets/poster/poster_styles_shared.dart` `PosterFullBleedScrim` + `photo_poster_styles.dart` `_F1FullBleed`）
- **优化点**：f1 的 `PosterFullBleedScrim` 为固定四段压暗，浅亮照片（雪景/天空）底部 0.74 透明度仍可能压不住白色标题。
- **背景/动机**：满版照片是用户点名的唯一压字款，当前逐值照抄 v12 静态设计稿，未做内容自适应。
- **目标状态**：对 `photoBuilder` 输出做粗采样亮度估计，暗图降低压暗强度、亮图提高（或标题区加局部色块），保持零裁切。
- **状态**：📝 登记待做（2026-09-24，随最终三款收敛落地）

---

## 拍摄页对焦 / 曝光交互（2026-09-25）

### P1 · OHOS「AE 锁定后拖动曝光」以「回 AUTO 再重新锁定」实现，待真机验证是否抖动

- **模块**：拍摄页对焦曝光（Flutter `lib/features/capture/widgets/camera_preview.dart` + OHOS `packages/camerawesome_ohos/.../CameraState.ets`）
- **优化点**：OHOS 在 `EXPOSURE_MODE_LOCKED` 下 `setExposureBias` 不生效（与 iOS 的 `exposureTargetBias` 一致），故锁定态拖动曝光按「`EXPOSURE_MODE_AUTO` → `setExposureBias(新 EV)` → `setMeteringPoint(锁定点)` → `EXPOSURE_MODE_LOCKED`」顺序处理，每次 EV 变化会翻转一次曝光模式。
- **背景/动机**：为对齐原相机「AE/AF 锁定后上下拖动拉曝光」的交互，OHOS 无「Locked 下直接改 bias」的可用 API，先以重新锁定实现（Dart 侧已按 0.05 EV 节流）。
- **目标状态**：OHOS 真机验证拖动过程有无曝光跳变/抖动；若抖动明显，改为拖动期间保持 `EXPOSURE_MODE_AUTO` + bias（不逐帧重新锁定），松手后再 `LOCKED` 定格。
- **状态**：⏳ 待优化（待 OHOS 真机验证）

### P1 · Android 前置取景器镜像情况无代码证据，触点水平翻转目前仅 iOS 生效

- **模块**：拍摄页点击对焦（Flutter `lib/features/capture/services/camerawesome_camera_service.dart`）
- **优化点**：iOS 前置预览层镜像（`packages/camerawesome/ios/Classes/CameraPreview/CameraPreview.m` 的 `setVideoMirrored:(Sensor == Front)`，AVCam 惯例为 `devicePoint.x = 1 - devicePoint.x`），已在 Dart 侧按平台翻转触点 x；Android fork 内未见 `MIRROR_MODE`/`scaleX` 镜像证据，故未翻转。
- **背景/动机**：`capture_page.dart` 既有注释称「iOS/Android 前置预览均为系统默认镜像画面」，但当前只找到 iOS 的代码证据；Android（CameraX TextureView 管线）无法在本机编译验证。
- **目标状态**：Android 真机在前置取景器点按左右两侧，确认对焦落点是否左右相反；若确为镜像，再补 Android 分支翻转。
- **状态**：⏳ 待优化（待 Android 真机验证）

### P2 · 取景器对焦曝光拖动量程沿用 ±3 档（iOS 原相机太阳滑块约 ±2 档）

- **模块**：拍摄页对焦曝光（Flutter `lib/features/capture/widgets/camera_preview.dart`）
- **优化点**：对焦框太阳滑块的偏移量程沿用 App 既有 EV 满量程 **±3 档**（`brightness = 0.5 + ev/6`，与顶部 EV 胶囊、参数面板滑块同一语义），iOS 原相机太阳滑块约为 ±2 档。
- **背景/动机**：量程若单独改为 ±2，会与紧邻的顶部 EV 胶囊 / 参数面板滑块的可调区间不一致，且实际下发亮度是按「参数 EV + 对焦偏移」合成后钳制 ±3 的，收窄偏移量程只影响滑动手感、不改变曝光语义，收益有限。
- **目标状态**：若后续产品确认应以 iOS 为准，可单独收敛太阳滑块的偏移量程到 ±2 档。
- **状态**：⏳ 待优化（待产品确认）

> 说明（2026-09-25 已落地）：**对焦曝光与参数曝光已拆分为两个独立功能**，此前本条记录的「轻点不复位」取舍已随拆分取消——
> - 参数 EV（`CameraParams.exposureCompensation`）：模板 / 会话曝光**基准**，落库、随模板复用，显示在顶部胶囊与参数面板；
> - 对焦偏移（`CaptureState.focusExposureOffsetProvider`）：锚定最近对焦触点的**临时微调**，不进模板、不落库、不出现在面板/胶囊；
> - 实际下发 = `CaptureState.effectiveExposureEvProvider`（参数 EV + 偏移，钳制 ±3），取景器亮度与成片同源；换点对焦 / 长按锁定 / 切换前后摄 / 进入拍摄页均将偏移归零。

---

## AI 研究管线 · 联网搜索（2026-09-25）

### P1 · 搜索来源「缺端点/Key」与「未配置」混为一谈，编排层会误写 skip-research

- **模块**：AI 一键生图研究管线（后端 `modules/ai/ai-config.service.ts` `getSearchConfig()` + `modules/ai/ai-orchestrator.service.ts` step 2 研究）
- **优化点**：`getSearchConfig()` 在 `searchProvider=qwen` / `qwen-official` 且**缺端点或 API Key** 时返回 `sources: []`；而 `ai-orchestrator.service.ts:99` 以 `enabled && sources.length && topic` 判定 `researchEnabled`，`sources` 为空即落进 `else if (!researchEnabled)` 分支写 trace `skip-research`。于是「研究已开启、只是凭据没填全」被记成「研究未开启」，与设计文档「绝不误写 skip-research」的表述冲突。
- **背景/动机**：2026-09-25 「Qwen 官方百炼 / Qwen 三方 MaaS 联网搜索拆分」实现时评审发现（I-1）。该行为在拆分前的 `qwen` 分支即已存在，非本次引入，故本次只登记不改，避免扩大改动面。
- **目标状态**：让编排层依 `searchCfg.enabled` 决定是否跳过，而非依 `sources.length`；并把「未配置搜索」（正常 skip）与「已配置但凭据缺失/异常」（应记失败原因，如 `skip-research: missing-credentials`）在 trace 上区分开。补 `ai-orchestrator` / `ai-config.service` 单测覆盖两种情形。
- **状态**：⏳ 待优化

---

## AI 研究管线 · 研究资料二次整理与时间线（2026-09-26）

### P1 · 研究整理结果仅进程内缓存，未落库共享

- **模块**：AI 一键生模板研究管线（后端 `modules/ai/trend-research/research-digest.service.ts`）
- **优化点**：新增的「资料整理」阶段把联网检索条目交给文本模型二次整理成结构化 `ResearchBrief`，结果只放在进程内 LRU（max 100，key = topic + 条目指纹）。多实例部署或进程重启后缓存不共享，同主题会重复调用 LLM。
- **背景/动机**：`schema.ts` 已有 `trend_index`（topic × source × trend_date 幂等 upsert + 7 天新鲜度衰减）表，天然适合承载整理结果；但本次为控制改动面只做进程内缓存，先把「整理后的资料真正进入模板生成提示词」跑通。
- **目标状态**：把 `ResearchBrief` 按 topic + 日期落 `trend_index`（或新增独立表），跨实例/重启复用；读取时按新鲜度衰减决定是否重新整理，避免重复 LLM 调用。
- **状态**：⏳ 待优化

### P2 · 生图阶段未复用同一份研究整理结果

- **模块**：AI 一键生图（后端 `modules/ai/image-prompt.composer.ts`）
- **优化点**：识别阶段已产出结构化 `ResearchBrief`，但生图链路的 `buildPromptMaterial()` 仍消费原始 `ResearchItem[]`（经 `buildResearchLines` 规则拼接），由组织器自身再整理一次。
- **背景/动机**：生图组织器的提示词已明确要求「忽略排版残留 / 只使用有效信息」，本质上已是一次 LLM 整理，因此不构成「联网做无用功」；但两处各整理一次，风格口径可能不完全一致，且多消耗一次上下文。
- **目标状态**：把识别阶段的 `ResearchBrief`（或其渲染文本）透传到 `ai-generate-image/batch` → `AiGenerateImageService.generate`，生图组织器直接复用同一份整理结论，去掉原始条目分节。
- **状态**：⏳ 待优化

---

## 连拍（OHOS）· 原生侧并发与卡顿（2026-09-26）

### P1 · 原生图像处理仍跑在 ArkTS 平台线程，是连拍卡顿的主因

- **模块**：Flutter OHOS 原生插件（`lumira_app_flutter/ohos/entry/src/main/ets/plugins/ImageProcessorPlugin.ets`）
- **优化点**：`processJpeg` / `decodeJpegToRgba` / `encodeJpegFromRgba` 虽为 `async`，但全部运行在 ArkTS 平台线程（即 Flutter UI 线程）。连拍时「快门冻结帧编码 + 每张成片原生调色 + 早帧初版成片」会串行挤在同一线程上执行，直接冻结 UI（本次已去掉 Dart 侧整文件读尺寸等主线程开销，但原生侧大头未动）。
- **背景/动机**：同一线程的模型意味着任何原生图像重活都会转成掉帧，这是连拍手感卡顿的结构性原因；本次为控制改动面（需重新构建 OHOS 原生 + 真机验证）未动。
- **taskpool 可行性（已核查）**：`processJpeg` 依赖 NAPI 原生模块 `libphoto_processor.so`（`nativeProcessor.processRgba`）完成色彩矩阵/磨皮/锐化，且 `nativeProcessor.processRgba` 是**同步调用**（阻塞在调用线程=ArkTS 平台线程上执行）。taskpool 的 `@Concurrent` 函数对 NAPI 模块加载有额外限制，故不能简单整体搬进 taskpool；更可行的方向是：①「系统解码 + 像素裁剪 + native processRgba + 编码写盘」整段仍留平台线程，但把 `processRgba` 改为**投递到 C++ 侧工作线程**执行（NAPI async work / 独立线程），仅回调回到平台线程；②或把纯 ArkTS 的行拷贝裁剪与 R/B 交换等搬入 taskpool，重活仍由 C++ 承担。
- **目标状态**：把图像处理搬进 `taskpool`（或原生 C++ 工作线程）执行，只把结果回传平台线程；同时评估「快门冻结帧可否改为降采样尺寸编码」进一步压低耗时。
- **状态**：⏳ 待优化

### P1 · 原生早帧请求单槽节流，连拍只有首张能拿到早帧

- **模块**：Flutter OHOS 原生插件（`packages/camerawesome_ohos/ohos/src/main/ets/components/cameraX/CameraState.ets` `requestEarlyFrameForAnimation`）
- **优化点**：`_earlyFrameRequestId` 是单槽守卫，`photoAssetAvailable` 里第二张起会因槽位已被占用而直接 `skip`。Dart 侧已按「发起顺序 = 到达顺序」FIFO 配对 photoId（本次落地），所以不会错配；但连拍第 2..n 张实际拿不到早帧，「先快后真」在连拍里只有首张生效。
- **背景/动机**：本次连拍错帧修复依赖原生 `_photoDirectQueue`/`_photoAssetQueue` 的 per-capture 配对把拍照放开成并发，早帧通道本身没有 per-capture 化，为控制原生改动面未动。
- **目标状态**：把早帧请求改为按 ctx 入队（与 `_photoDirectQueue` 同构），或让早帧事件带上 photoId，使连拍每张都能独立拿到早帧；Dart 侧 FIFO 配对逻辑可直接退化为按 id 精确配对。
- **状态**：⏳ 待优化

### P0 · OHOS 拍照通路无法并发：连拍的后续帧既会失败、又必然晚于按下时刻

- **模块**：Flutter OHOS 原生插件（`packages/camerawesome_ohos/ohos/src/main/ets/components/cameraX/CameraState.ets` `takePhoto` / `photoOutput` 回调 / `saveCameraPhoto` + `MediaDataHandler` 模块级全局）
- **优化点**：`takePhoto()` 的 native `result` 要等相册直出写盘（`photoAvailable`）才回调，Dart 侧只能串行排队。**实测放开并发后连拍直接失败**（2026-09-26 真机）：并发发起时只有首个请求被交付，后续请求的 `result` 永不回调 → Dart 侧 10s 超时提示「拍照失败」。因此目前只能保持串行，代价是第 2..n 张的 native capture 被推迟到前一张写完之后（~1.9s/张）→ 成片帧比按快门时刻晚约 1.9s×(n-1)，这正是用户报告的「成片变成看着照片那段时间的画面」。另：增强兜底路径把 `savePhotoPath`/`savePhotoCtx`/`takePhotoResult`/`photoRequestId` 存成模块级全局，`photoRequestId` 单槽早退时不给 result 回调，同样会触发超时。
- **背景/动机**：原生已把 ctx 分别压入 `_photoDirectQueue`/`_photoAssetQueue` 并在回调里出队配对（注释也写了「连拍安全」），但 `photoOutput` 对快速连续 `capture()` 的交付能力仍是单发的；Dart 层无论怎样调度都无法绕开。本次已回退并发、保留串行，先保证可用。
- **诊断探针（已落地，真机已跑，见下方探针实测）**：为定位「并发时后续请求为何不回调」，已加最小、可丢弃的探针：
  - 原生（`CameraAwesomeX.takePhoto` / `CameraState.takePhoto`、`photoPathResult`、`photoOutput` 各回调）新增 `[probe]` 日志（经既有 `bridgeNativeLog` → Flutter console 的 `[native]`），记录拍照序号、入队与出队时的两队列深度、`capture()` 是否抛错、以及 `captureStart`/`frameShutter`/`captureEnd`/`photoOutput error` 事件。关键判据：并发发起两次若 `frameShutter`/`captureEnd` 也只出现一行，则属 (a) 框架层丢弃了第 2 次曝光；若出现两行，则属 (b) 抓了帧但交付回调被吞。
  - 顺带修复了 `CameraAwesomeX.takePhoto` 未接 `catch` 的隐患（`takePhoto()` 的 Promise 拒绝此前被静默吞掉，是 (c) 场景不可见的根因），现以 `[probe] takePhoto#N REJECTED` 显式暴露。
  - Dart 侧新增编译期开关 `--dart-define=OHOS_CAPTURE_CONCURRENCY_PROBE=true`（默认 false 保持串行，关闭时分支被编译期消除）：开启后 OHOS 跳过 `_captureChain` 直接并发发起，以复现问题并采集上述日志。
- **串行基线实测（已跑，2026-09-26 真机日志，错帧实锤并量化）**：用户 1 秒内连按 3 次快门（13.491/13.856/14.495），`frameShutter`（传感器实际曝光时刻）仅第 1 张及时（快门后 +62ms），第 2/3 张分别在按快门后 **+3.57s / +6.08s** 才曝光。关键数据：`capture()` 调用本身只要 30-51ms（曝光很快，慢的是等交付）；`photoAssetAvailable` 兜底交付只要 400-535ms（此前 ~1.9s 估算偏保守，1.9s 实为含 HIGH_QUALITY 取数+result 回调的整段）；`photoAvailable` 直出在本机始终不触发（全走兜底，且 `captureEnd frameCount=0`）；单张串行全链 3.4-9.1s（`cameraService.capture` 实测 3434/6622/9080ms）。铁证：第 2/3 张的路径文件名时间戳（capture_…56937/…60481）与第 1/2 张 `cameraService.capture` 完成的毫秒数完全相等——闸门放行瞬间才生成文件名、才发起曝光。含义：错帧不是「曝光慢」，而是「曝光被串行链推迟」；解耦「受理/交付」方向不变。
- **探针实测（已跑，2026-09-26 真机日志，判定定案：(c) + 两个连环放大器）**：`--dart-define=OHOS_CAPTURE_CONCURRENCY_PROBE=true` 下 4 次快门间隔 150-300ms 并发发起：
  - **判定 (c) 成立**：#1 `capture()` OK +30ms（captureStart id=6009 + frameShutter）；#2/+149ms、#3/+376ms 的 `capture()` 分别 **3ms/6ms 即同步抛 `code=7400102 Operation not allowed`**——框架是主动拒绝，第 2/3 次曝光根本没发起（既非静默吞回调，也非「抓帧后吞交付」）。
  - **忙窗口实测 ≈ 0.4-0.7s**：#4 在 #1 `capture()` 后 678ms 重试成功（captureStart id=6010），且**早于** #1 的 `captureEnd`（49.070，本机该事件 `frameCount=0` 无意义）→ 忙窗口不是等 captureEnd 释放，原生内部按 ~0.3-0.7s 节奏串行重试 `capture()` 可行（连拍曝光节奏可达 ~1.5-3 张/秒）。
  - **放大器一（队列错配）**：`capture()` 抛错后 ctx 仍留在 `_photoDirectQueue`/`_photoAssetQueue`（takePhoto 的 catch 只打日志，不出队、不回 result）。物理照片只有 2 张，`photoAssetAvailable` 也只回调 2 次，但 FIFO shift 出的是 #1 与 **#2 的 ctx**——#4 的照片被配对到 #2 的请求，#3/#4 的 ctx 永远滞留队列。
  - **放大器二（单槽守卫）**：错配的 #2 ctx 走到 `saveCameraPhoto` 时命中模块级 `photoRequestId` 单槽守卫**直接 return（不回 result）** → #2/#3/#4 的 Dart future 全部悬挂，10s 超时（58.343/58.567/58.789，与各自 takePhoto enter 精确相差 10.00s）；唯一完成的 #1 耗时 3419ms。即便没有守卫，错配也会把 #4 的照片写进 #2 的路径（内容错帧的另一诱因）。
  - **修复方向（据此定案）**：① 入队时机后移——`capture()` 成功后才 push ctx（队列成员=真实曝光，FIFO 配对天然正确，消灭错配与滞留）；② `capture()` 抛 7400102 时原生内部按 ~250-300ms 重试排队（忙窗口实测可接受），不再上抛导致该帧丢失；③ `saveCameraPhoto` 的 `photoRequestId`/`savePhotoPath`/`takePhotoResult`/`savePhotoCtx` 全局单槽改为按 ctx 传递，允许并发增强交付且守卫命中也必须回 result；④ 可选：takePhoto 受理即回 result、交付走事件流，进一步消除 Dart 10s 超时约束。
- **目标状态**：原生把「受理拍照」与「交付结果」解耦——`takePhoto` 的 result 在 `photoOutput.capture()` 受理后（或拿到 buffer 的瞬间）立即回调，写盘/编码放后台异步；同时确认 OHOS 是否允许连续 `capture()` 排队触发多次曝光。若硬件通路本身不支持快节奏连拍，则需改用系统的连拍/视频流取帧通路（较大改造，需产品确认连拍定位）。顺带把兜底路径的模块级全局改为 `MediaDataHandler` 构造函数按请求传入，去掉 `photoRequestId` 单槽守卫。
- **修复落地记录（2026-09-26，按上述修复方向①②③实施，④未实施）**：
  - ① 入队后移（`CameraState.takePhoto`）：ctx 仅在 `photoOutput.capture()` 受理成功后才 push 进 `_photoDirectQueue`/`_photoAssetQueue`，入队顺序 = 受理顺序 = 帧交付顺序，FIFO 配对天然成立；capture 抛错/重试耗尽/`photoOutput` 已释放时均 `result.success(false)` 必达，不再产生队列滞留。
  - ② 忙窗口重试：`capture()` 抛 7400102 时原生内部按 300ms 间隔重试（≤20 次 ≈6s < Dart 10s 超时），不再上抛丢帧；每轮重试前自查 `photoOutput` 是否已释放（releaseCamera 竞态安全）。
  - ③ per-ctx 交付：删除模块级全局 `savePhotoPath`/`takePhotoResult`/`photoRequestId`/`savePhotoCtx` 及单槽守卫；`saveCameraPhoto` 的 path/result/ctx 全部经构造参数注入 `MediaDataHandler`，`onDataPrepared` 中 `ctx.directDone` 为 true（photoAvailable 已回过 result）时静默跳过增强覆盖——result 必达且恰好一次。
  - Dart 侧配套：`camerawesome_camera_service.dart` 对 OHOS 跳过 `_captureChain` 串行闸门直接并发受理（Android/iOS 维持串行）；诊断编译期开关 `OHOS_CAPTURE_CONCURRENCY_PROBE` 已删除。
  - 验证状态：`flutter build hap --debug` 编译通过（ArkTS 零错误）、`flutter analyze` 无新增告警；**待真机验证**（预期：连拍无 10s 超时、成片帧时刻贴近按快门瞬间、无内容错位），验证通过后清理 `[probe]` 诊断日志。
- **真机验证结果（2026-09-26 真机日志，修复①②③验证失败，暴露两个新根因）**：
  - 对照：旧构建（14:57，PID 1720）4 次快门中只有 #1 成功（`[perf] cameraService.capture: 3419ms`），#2/#3 `capture()` 抛 7400102 被拒、#2/#3/#4 全部 10s 超时；新构建（16:07/16:08，PID 29246）**从「1 张成功」退化为「全部超时」**（#1/#3/#5/#6/#7 无一完成）。
  - **根因 A（修复②重试从未生效）**：真机该错误的 `code` 可能是 `undefined`，错误号只出现在 message 文本里（旧构建日志 `code=undefined msg=capture() failed code=7400102 msg=Operation not allowed.`）→ `be?.code === 7400102` 恒为 false → `retry=false`，300ms 重试逻辑一次都没跑，受理失败帧直接 `result.success(false)`，Dart 侧表现为 `Bad state: Camera capture failed: <path>`。
  - **根因 B（修复③把「单发可用」改成「并发饿死」）**：本机 `MediaAssetManager.requestImageData(HIGH_QUALITY_MODE)` **仅在「单请求在飞」时才回调 `onDataPrepared`**——旧构建单请求在飞时 2.1s 正常交付（#1 的 3419ms 即由它驱动）；新构建 5 个请求并发在飞时**无一条回调**（日志里 `[perf-cam] fallback: fd early frame + HIGH_QUALITY deliver` 出现了 5 次，却全程无任何交付日志），于各相差 10.00s 超时。即：被删掉的单槽 `photoRequestId` 守卫虽会吞 result，但它顺带保证了「单发」这一可用性前提。
  - 次要缺陷（一并修复）：`photoAssetAvailable` 的 `err` 分支直接 `return`（不出队、不回 result）→ 该帧必然悬挂 10s；`onDataPrepared` 的 `data === undefined` 分支在 `photoAvailable` 已回过 result 时存在二次回调风险。
- **修复④落地记录（2026-09-26，按真机结果定案，仅改原生 ArkTS）**：
  - A. 忙窗口判定改为双路：`Number(be?.code) === 7400102 || String(be?.message).indexOf('7400102') >= 0`，兼容「code=undefined、错误号在 message 文本」的真机形态，重试得以真正生效。
  - B. 显式 FIFO 串行闸门（`_enhancedQueue` + `_enhancedInFlightItem` + `drainEnhancedQueue`）：恢复「一次仅一个 `requestImageData` 在飞」这一本机可用前提；不再依赖单槽守卫，故也保留了「多帧各自 result 必达」。
  - C. 每帧看门狗（`_enhancedWatchdogMs = 7000`，自**入队**起算，覆盖排队等待中的帧）：超时或 `requestImageData` reject 时，用同帧早帧 fd 直拷已落盘的原始 JPEG（新增 `ctx.earlyFramePath`，由 `tryEarlyFrameFd` 写成功时记录）覆盖目标路径交付——它与增强图同为该帧全尺寸原始 JPEG，仅未经相册增强，换取「不超时、不丢帧」；早帧不可用时现取一次只读 fd 直拷；均失败才 `success(false)`（立即报错而非悬挂）。因看门狗自入队起算，任意连拍长度下单帧最迟约入队+7s（≈按快门+7.4s）回 result，恒小于 Dart 侧 10s 超时。
  - D. result 恰好一次收口：`settleEnhancedItem` 统一结算并释放闸门；`ctx.directDone === true` 视为「result 已由 photoAvailable 回调」，所有结算路径据此只静默结算不二次 success；`photoAssetAvailable` 的 err 分支改为**先出队再回 result**；`releaseCamera` 同时 drain 增强队列（避免切镜头/退出时白等看门狗）。
  - 未采纳项：④「受理即回 result、交付走事件流」仍未实施（本次以看门狗兜底达到同等「不超时」效果，改动面更小）。
  - 已知取舍：连拍 ≥4 张时后面的帧可能因看门狗降级为「原始 JPEG 成片」（未经相册增强）；另外若 `capture()` 被受理但框架始终不发 `photoAvailable`/`photoAssetAvailable`（如媒体库落盘失败），仍只有 Dart 10s 超时兜底，未加第二层原生交付看门狗。
  - 验证状态：`flutter build hap --debug` 编译通过（ArkTS 零错误）；**待真机验证**（预期：连拍不再出现 10s 超时；单张走增强图、密集连拍后段自动降级原始 JPEG），验证通过后清理 `[probe]` 诊断日志。
- **真机验证结果（2026-09-26 20:59 真机日志，修复④「不再超时」成立，但暴露成品降级）**：
  - 超时问题已解决：7 帧全部在入队 +7s 看门狗回 result（`cameraService.capture` 7577/7464/7583/8043/9241/9304/9731ms，均 < Dart 10s）；`capture()` 受理成功、无 `7400102` 抛错。
  - **新缺陷（用户报告「成品照片跟早帧没什么区别」）实锤**：7 帧全部 `WATCHDOG fired` → `fallback raw JPEG bytes=<N>`，且 N 与同帧 `earlyFrameFd: copied bytes=<N>` **逐字节相同**（如 2573382、2620082）→ 成品就是早帧文件原样拷贝；全程 **0 次 `enhanced: saved`**（增强图从未交付）。
  - 同时推翻修复④的两条推断：① 本机 `requestImageData(HIGH_QUALITY_MODE)` 并非「单请求在飞即可交付」——20:59:01.501 第 1 帧 `qLeft=0` 严格单发、`requestId` 正常返回，7s 内仍零回调；② `enhanced: saved` 在修复④构建里从未出现，说明回调丢失与「并发」无关。
- **修复⑤落地记录（2026-09-26，根因：handler 回调 this 绑定）**：
  - **根因**：`MediaDataHandler`（及 `EarlyFrameHandler`）把 `onDataPrepared` 写成**类方法**，方法体内访问 `this.onDataPreparedInternal` / `this.path` 等成员。框架回调不保证以 `handler.onDataPrepared(...)` 形式绑定调用；一旦 unbound 调用，`this` 为 `undefined`，回调在取成员时抛错并被框架静默吞掉 → `onDataPrepared` 永不生效（`requestId` 照常返回、result 只能等看门狗）。对照旧构建：旧 `MediaDataHandler.onDataPrepared` 只读写**模块级全局**，完全不依赖 `this`，故反而能正常交付（14:57 旧构建 #1 的 3419ms 即由它驱动）——这正是「修复③/④ 后成品质量退化」的直接根因。官方示例同样注明「使用箭头函数确保 this 引用不会丢失」。
  - A. `MediaDataHandler` 改为持有 `owner`（CameraState）+ `item` 两个字段，`onDataPrepared` 改为**箭头函数属性**（`onDataPrepared = async (data, map?) => {...}`），this 在构造时即绑定，不可能丢失；新增 `map?.get('quality')` 与 `bytes` 首行日志（`[perf-cam] enhanced: onDataPrepared enter`），用于判定回调是否到达及交付图质量档位。
  - B. `EarlyFrameHandler` 同样缺陷、同样改为箭头函数属性（该路径仅在 `photoAvailable` 直出的机型触发，本机不触发，一并修正）。
  - C. handler 引用随 `item.handler` 持有到交付结束，排除对象被回收导致回调丢失的可能。
  - D. **成品不再取自早帧文件**：`settleEnhancedFromFallback` 改为「现取一次 asset 只读 fd 直拷」（媒体库当前真实落盘版本，可能已被升级为二阶段全清图），并打印 `fallback asset copy bytes=<N> earlyFrameBytes=<M>` 供判定是否升级；早帧副本降级为**最后手段**（仅当 asset 原文件也读不到，改打 `LAST-RESORT early frame copy` 日志，避免丢照片），全都失败才 `success(false)`。
  - 编译期返工：首次构建报 `HarCompileArkTS` / `10505001 ArkTS Compiler Error`——`onEnhancedDataPrepared` 原声明为 `private`，但需由独立类 `MediaDataHandler` 跨类转交调用，ArkTS 拒绝（`Property 'onEnhancedDataPrepared' is private and only accessible within class 'CameraState'`）。已去掉 `private` 并加注释说明；再次构建通过。
  - 验证状态：`flutter build hap --debug` 编译通过（ArkTS 零错误，`√ Built ohos\entry\build\default\outputs\default\entry-default-signed.hap.`）；**待真机验证**（预期：日志出现 `enhanced: onDataPrepared enter ... quality=...` 与 `enhanced: saved bytes=...`，成品不再等于早帧）。
- **真机验证结果（2026-09-26 21:32 真机日志，PID 20737，5 次快门）**：
  - **修复⑤ 根因确认成立（回调绑定确为根因）**：`enhanced: onDataPrepared enter bytes=... quality=high` 出现 4 次、`enhanced: saved` 出现 3 次（20:59 构建该两项均为 0 次）。帧 #1/#3/#5 成品被真实增强图替换（bytes=2851702 / 1846706 / 1944308，与各自早帧字节不同）。超时问题保持解决：5 帧 `cameraService.capture` = 4685/6963/9428/9082/3332ms，均 < Dart 10s。
  - **残留缺陷：看门狗自「入队」起算，排队等待吃掉预算 → 连拍后段帧被误杀**。4 帧在 1s 内连拍，串行 FIFO 队列 = [#1 在飞, #3, #2, #4]；逐帧对照（源码见 `CameraState.ets` 入队处注释「自入队起算」）：
    | 帧 | 入队 | 看门狗(入队+7s) | 请求实际开始 | 被杀时已跑 | 结果 |
    |---|---|---|---|---|---|
    | #1 `529144` | ~09.2s | ~16.2s | ~09.3s | — | ✅ saved 13.652s |
    | #3 `529729` | ~09.77s | ~16.77s | 13.656s | 2.82s | ✅ saved 16.475s（余量仅 0.3s）|
    | #2 `529485` | 11.623s | 18.871s | 16.490s | 2.38s | ❌ WATCHDOG |
    | #4 `530009` | 11.957s | 18.964s | 18.900s | **0.064s** | ❌ WATCHDOG |
  - #2/#4 兜底成品与早帧**逐字节相同**（2582990/2582990、2534361/2534361）→ 这 2 帧成品仍等于早帧（媒体库磁盘文件未被升级，因为 `requestImageData` 未返回）。
  - #4 的 `onDataPrepared enter bytes=1772887` 在 22.249s 到达（= 请求开始后 3.35s，本在 7s 窗口内），但因看门狗已在请求开始后 **64ms** 就开火而被 `late data skipped (settled)` 丢弃 → 计时起点错误是**唯一**原因。
  - 注意：#4 从入队到回调共 10.29s，已超 Dart 10s 上限 → 单纯延长看门狗不足，**串行单发的吞吐**才是瓶颈（4 连拍累计排队 4.87s + 6.94s）。
  - **深层发现（直接解释用户「成品跟早帧没区别」的观感）**：本机早帧并非「低清」——早帧副本 2582990/2534361/2586904 字节，`[OhosImageProcessor] processJpeg src=1440x1920 out=1440x1920`，成品 `[capture] 照片文件实际尺寸: 1440x1920`。即**早帧与成品同为 1440x1920 全分辨率同一张图**，差异仅 JPEG 重编码；且成品字节数反而更小（1846706/1944308 < 早帧 2534361/2586904）→ 「先快后真」的分辨率升级在本机不存在，`requestImageData(HIGH_QUALITY_MODE)` 可能返回比媒体库原文件更小的重编码版本（待目视比对确认，勿仅凭字节数定论）。
  - 相机档位：成片仅 1440x1920（2.76MP），远低于 `MAX_PHOTO_PIXELS=5038848`（2592x1944 恰为 5038848）；属独立于本 bug 的画质上限问题。
- **修复⑥落地记录（2026-09-26，针对上表「看门狗计时起点错误」，原生 + Dart 双侧）**：
  - A. 原生看门狗改为「双约束」，不再自入队起算固定 7s（`CameraState.ets`）：
    - `EnhancedDeliveryItem` 新增 `enqueuedAtMs`；新增常量 `_enhancedQueueDeadlineMs = 9000`（入队绝对截止）。
    - 新增 `armEnhancedWatchdog(item, budgetMs)`：`effective = max(1, min(budgetMs, enqueuedAtMs + 9000 - now))`，即「调用方预算」与「入队绝对截止剩余」取小；重挂前先 `clearTimeout` 旧 id。
    - 入队时（`saveCameraPhoto`）传 `_enhancedQueueDeadlineMs`——排队等待中的帧同样受绝对截止保护；请求真正进入在飞时（`drainEnhancedQueue`）改传 `_enhancedWatchdogMs = 7000`，把此前排队时间还给本帧。`_enhancedWatchdogMs` 注释同步改为「自请求真正开始起算」。
  - B. Dart 快门节流闸门（`capture_page.dart`）：按下快门即关闸门，**本帧早帧送达**（`_onEarlyFrameArrived` 配对成功后立刻开）才重新放行；关闭期间再点快门直接 `return` 无反应。安全超时 `_kOhosShutterGateTimeoutMs = 5000` 兜底放行（覆盖早帧偶发不送达）；成片仍在后台处理，不占用闸门。`dispose()` 清理 timer。
    - 之所以必须从源头限速：上表 #4 入队→回调共 10.29s 已超 Dart 10s 上限，**任何看门狗参数都不可能救回**（修复⑥ 给 #4 的预算被绝对截止压到约 2.06s）；唯一出路是降低队列深度，让每帧都退化为「单发」语境。
  - C. 新增档位诊断：`photoConfig` 打印 `[perf-cam] photoProfile chosen=WxH preview=WxH maxPixels=N ladder=[...]`，用于判定「成片分辨率上限」是否还有提高空间（真机现状 1440x1920，是独立于本 bug 的画质问题）。
  - 编译期返工（记忆点）：`ohpm` 依赖安装在 Flutter 下会**间歇性失败**——`ohpm.bat` 用 PATH 里的 `node.exe`，本机系统 PATH 首位是 **node v24.11.1**（`C:\node.js\node24`），它到 `ohpm.openharmony.cn` 建连约 **10.5s**（DevEco 自带 node v18.20.1 仅约 **0.6s**），偶发超过 `fetch_timeout=60000` → `00617101 Fetch Pkg Info Failed` / `NOTFOUND package '@ohos/hypium@1.0.6'`，Flutter 工具随即崩溃退出（与代码无关）。**构建前把 `D:\devecostudio6\DevEco Studio\tools\node` 置于 PATH 首位即可稳定通过**（该项目 `ohos/.ohpmrc` 已指向 `https://ohpm.openharmony.cn/ohpm/`，registry 本身正常可达、包也存在 1.0.6）。
  - 验证状态：`flutter build hap --debug` **编译通过**（ArkTS 零错误，`√ Built ohos\entry\build\default\outputs\default\entry-default-signed.hap.`，192.2s）；`flutter analyze lib/features/capture/pages/capture_page.dart` 0 error（仅 4 条既有 info）。**待真机验证**（预期：快门被早帧节奏限速、`enhanced: enqueue` 间隔 ≥ 早帧耗时；#2/#4 类帧不再被看门狗误杀；出现 `enhanced: saved bytes=...`；`photoProfile ladder` 给出真机档位）。
- **修复⑦落地记录（2026-09-26，用户报告三缺陷：早帧比水印动画糊很多 / 连拍后预览只能看到第一张 / 连拍处理期 UI 卡顿）**：
  - **缺陷 1「早帧特别模糊」根因实锤**：水印动画源 = 快门冻结帧（取景器 GPU 渲染流，含实时色彩矩阵+锐化，锐利）；预览页「早帧」= 相册资产 JPEG 经 processJpeg 的「初版成片」——静态拍照管线（多帧降噪）天然比取景器实时流软，它在 ~1.2s 时顶替了更清晰的快门帧 = 观感降级。放大器：`_kShutterFrameMaxDim=720` 把快门帧限幅低清（限幅的历史前提是 toImage+PNG 软编码 3s+；现已改 rawRgba 读回 + 原生硬件 JPEG 编码 ~150ms/2.7MP，前提已消失）。
  - A. 快门帧限幅 720→1920（`capture_page.dart`）：= 预览流裁切后的原生内容分辨率（fullscreen 886x1920），与成片对齐，interim→final 升级不再是分辨率降级；快门帧即「按下快门瞬间的取景框内容」（WYSIWYG，用户预期）。
  - B. 跳过「早帧初版成片」顶替（`capture_page.dart` 新增 `_shutterFrameVisiblePid`）：快门帧作为可见 interim 发布时记录 photoId；`_onEarlyFrameArrived` 命中该 pid 直接 return——快门帧保持 interim 直到成片就绪原位升级，软图不再顶替锐利快门帧。顺带省掉连拍时每张 ~500ms 的原生 processJpeg（含 ArkTS 平台线程同步段），属缺陷 3 减负之一。
  - **缺陷 2「连拍后预览只能看到第一张」根因（三个叠加）**：(a) 首张未就绪时 stub 分支复用旧列表；(b) 历史列表只在预览页打开时加载一次，连拍 2..n 张在预览页打开后才陆续处理完成落库 → 永远不可见；(c) 新照片插入头部后 PageController 数字索引漂移导致滑动错位。
  - C. 预览页历史动态刷新（`capture_preview_page.dart`）：新增 `ref.listenManual(captureThumbnailProvider)` 监听**任何**照片进入 final_（不限当前照片），防抖 300ms 合并重载（`_loadHistoryPhotos(applyCurrent: false)`，不重放 `_applyPhotoFromHistory`，避免重置用户未保存的编辑调整）；`_loadHistoryPhotos` 重写支持按 `_currentPhotoId` 重定位索引 + `jumpToPage`，消灭索引漂移；stub 分支恒 `[stub, ...allPhotos]`。
  - D. 缺陷 3「连拍处理期卡顿」再减负：连拍（`_batchShutterCount > 1`）时跳过 `_writeColorDiagnostics` 与成片尺寸诊断读文件（每张 ~3.5MB×2 磁盘拷贝 + 整文件读入，debug 专用）。
  - 验证状态：`flutter analyze` 两文件 0 error（仅存量 info lint，均不在改动行）；`flutter build hap --debug` **编译通过**（ArkTS 零错误，`√ Built ohos\entry\build\default\outputs\default\entry-default-signed.hap.`，230.2s）。**待真机验证**（预期：早帧/快门帧 1920px 清晰度对齐水印动画观感；连拍后预览页可滑动查看全部照片；连拍处理期卡顿改善；关注 `[perf] shutterFrame toImage:` 日志确认 1920px 读回耗时不拖慢快门响应）。
- **状态**：⏳ 修复⑤根因已确证并生效（回调恢复、超时不再出现）；修复⑥已落地并编译通过（看门狗改双约束 + Dart 快门节流），**待真机验证**；修复⑦已落地并编译通过（早帧模糊/连拍预览缺张/连拍卡顿三缺陷），**待真机验证**；早帧/成品的分辨率级差异在本机不存在（`MAX_PHOTO_PIXELS` 是否提高待 `photoProfile ladder` 真机数据决策）

---

## AI 生模板 · 提示词质量（2026-09-26）

### P2 · 提示词质量只有关键词单测，没有生成质量的回归集

- **模块**：后端 AI 模块（`analyze.prompt.ts` / `image-prompt.composer.ts` / `image-prompt.builder.ts`）
- **优化点**：本次把「构图 / 机位 / 景别 / 姿势细节 / 相机参数」写进了三处提示词，并用单测锁住关键措辞（断言必须出现「构图与机位」「相机参数」等分节与字段，禁止再出现「水平线轻微倾斜」这类写法）。但措辞是否真的让模型产出更美的画面，仍只能靠人工看图判断，没有可自动回归的样本集。
- **背景/动机**：提示词改动的影响是概率性的（同一份提示词多次生成质量有波动），关键词单测只能防止「字段被静默丢弃」这类回归，挡不住「措辞变差导致画面变丑」；维护 `golden-set.service.ts` 的成本当前也偏高。
- **目标状态**：为若干代表性题材（人像逆光 / 夜景 / 街拍 / 静物）各固化一组「草稿 + 生成图」基准样本，人工打分形成基线；后续改提示词时抽样重跑并对比基线，把「构图合理、主体落位正确、参数互洽」纳入可复现的评估口径。
- **状态**：⏳ 待优化

---

## iOS 前置水印动画镜像修复（2026-09-27）

> 背景：用户真机反馈「拍摄页水印动画的内容，在 iOS 前置摄像头下是镜像的」。经根因重查，本文档「OHOS 前置拍照镜像修复（2026-09-23）」中的陈述「快门帧翻转改为 `facing == 'front' && !isOhos`（iOS/Android 预览镜像保留翻转）」对 **iOS 部分失真**，本次予以更正。

### P1 · iOS 前置快门冻结帧不应再水平翻转

- **模块**：拍摄页快门冻结帧（Flutter `capture_page.dart` `_captureShutterViewfinderFrame` / `_doCapture`）
- **根因**：`_captureShutterViewfinderFrame` 产出的是「屏幕空间取景器截图」，恒与相机预览同向（WYSIWYG）。原判定 `facing == 'front' && !isOhos` 让 iOS 前置额外水平翻转一次；而 iOS **非闪光成片 = 取景器 video 帧直出**（`CameraPreview.m` `captureVideoFrameToJpegAtPath` 直出 `_latestPixelBuffer`，FlutterTexture 预览与成片读的是同一帧 buffer，同为镜像，`CaptureResult.isWysiwyg = true`），方向管线亦确认「iOS 竖屏前置像素已镜像、不再补翻」（`_applyColorMatrixOnGpu` / `photo_post_processor._alignOrientation` 的 `needMirror` 规则）。故 iOS 多翻一次 → 水印动画（及作为缩略图 interim 发布的同一文件）与取景器、成片左右相反，即用户所报镜像。
- **优化点/目标状态**：翻转条件收敛为 `facing == 'front' && Platform.isAndroid`——iOS/OHOS 不翻（两者取景器与成片同向）、Android 保持原有已验证行为（CameraX 取景器镜像、成片未镜像，需补翻一次对齐）。
- **状态**：✅ 已实现（2026-09-27，`capture_page.dart` 翻转条件 + 两处注释更正；`flutter analyze` 0 error）。**待 iOS 真机验证**（前置 + 闪光关 + 水印动画开启：水印动画、缩略图 interim 应与取景器、成片同向，无镜像闪变）。

---

## AI 生模板 · 审美与风格档案（2026-09-28）

### P1 · AI 生成图视觉评审 + 不达标重生成闭环

- **模块**：后端 AI 一键生成模板（`lumira-server/packages/backend/src/modules/ai/`）
- **根因/优化点**：当前美学评审只评「提示词草稿」（生图前），不评「生成出来的图」，因此提示词达标但成图仍可能不好看，且无法自动重生成。
- **目标状态**：对每张生成图用视觉模型打分（构图/姿势/穿搭/表情/光线/真实底线），不达标时限次重生成（带失败原因改写提示词），并在后台时间线展示每张图的分项与重生成次数。
- **状态**：⏳ 待实现（成本与耗时较高，本次未做）

### P2 · 风格档案改由后台维护（DB 配置 + 管理界面）

- **模块**：后端 AI 配置（`lumira-server/packages/backend/src/modules/ai/`）+ 后台（`lumira-server/packages/admin/`）
- **根因/优化点**：当前 7 套风格档案 `STYLE_ARCHETYPE_PRESETS` 为代码内置固定档案，运营无法自定义取向与禁忌。
- **目标状态**：档案迁移到 DB（`ai_style_profiles` 表），后台提供增删改与启用开关，支持导入导出，链路运行时按启用档案渲染。
- **状态**：⏳ 待实现（本次为代码内置固定档案）

### P2 · 清理已下线链路的 `prompt-polisher.ts`

- **模块**：后端 AI（`lumira-server/packages/backend/src/modules/ai/prompt-polisher.ts`）
- **根因/优化点**：`prompt-polisher.ts` 已不在生图链路上被调用（`ai-generate-image.service` 走 `composeImagePrompt`），仅残留死代码与单测。
- **目标状态**：确认无引用后删除文件与 `prompt-polisher.spec.ts`。
- **状态**：⏳ 待实现（本次为降低风险未删除）

---

## AI 一键生成模板 · 多人物 / 去噪写实 / 搜索落地姿势图（期1，2026-09-28）

> 计划：`docs/superpowers/plans/2026-09-28-ai-template-multi-subject-photoreal-search.md`（已落地 `83619d1..feb2199`）

### P1 · 手动指定人物数量只到「3 人」，5 人以上只能靠 AI 推断

- **模块**：后台 AI 一键生成（`lumira-server/packages/admin/src/components/ai-create/wizard.tsx`）+ 后端 `meta.subjectCount`
- **优化点**：Step1「人物数量」控件只给 自动 / 1 / 2 / 3 三个固定档（`'auto'` 时不提交字段），而契约本身是 1~8；其中「3 人（合影 / 全家福）」归一到**正好 3 人**，所以手选「5 人全家福」这一类场景拿不到真实人数。
- **背景/动机**：本期先覆盖最高频的情侣 / 双人 / 三人合影场景，UI 保持极简；超出 3 人的场景由用户留「AI 自动判断」，识别侧会按画面实际人数给出 `subjectCount`（1~8）。
- **目标状态**：控件扩展为 自动 + 1~8 精确选择（或在选「3 人以上」后再选具体人数）；后端已支持 1~8，无需改动，仅前端与文案。

### P1 · 去噪写实为全局取向，胶片 / 复古风格档案的颗粒观感被一并去掉

- **模块**：后端 AI 生图提示词（`image-prompt.builder.ts` / `image-prompt.composer.ts` / `image-client.ts` / `ai-generate-image.service.ts`）
- **优化点**：本期把「颗粒 / 噪点 / sensor noise / 瑕疵」类要求从全部链路删除（含英文写实锚点与 `hardenPhotoRealism`），统一改为「高清干净写实」口径；这同时抹掉了胶片、复古等风格档案本应有的颗粒质感。
- **背景/动机**：用户反馈「生成图人物质感与光影不够真实、噪点严重」，需要先在全局去噪，避免个别风格档案又把颗粒写回提示词；按风格档案分档需要把「颗粒」重新设计为风格可选项，超出本期范围。
- **目标状态**：把「颗粒 / 质感」交由风格档案（`STYLE_ARCHETYPE_PRESETS`，或后续迁到 DB 的档案配置）按风格分档控制——写实人像保持干净，胶片 / 复古风格可选性引入颗粒；负面清单中的「禁止颗粒与噪点」按档案差异化。

### P2 · 提示词组织器回退日志只记「已回退」事实，不区分原因

- **模块**：后端 AI（`lumira-server/packages/backend/src/modules/ai/ai-generate-image.service.ts`）
- **优化点**：本次在 `composed === false` 时补了一行 `warn`（此前是静默回退），但无法区分「文本模型超时 / 空白输出 / 调用抛错」三类原因。
- **背景/动机**：为排查「趋势要点与风格素材未注入」时缺少可分辨的线索；本期按最小改动只留痕不分类。
- **目标状态**：让 `composeImagePrompt` 回传失败原因（超时 / 空白 / 异常），日志按原因分类输出，并在后台时间线可见。

### P2 · 非人像大类也输出「画面主体人数」

- **模块**：后端 AI（`lumira-server/packages/backend/src/modules/ai/image-prompt.composer.ts` 的 `buildPromptMaterial`）
- **优化点**：风景 / 静物 / 美食等非人像模板同样会渲染「- 画面主体人数：1」，语义上略怪（该字段由 `subjectCountOfDraft` 缺省为 1 派生）。
- **目标状态**：仅在主体含人（`subjectKey === 'portrait'` 或同义判定）时输出该行，非人像大类不输出。

### P2 · ResearchBrief 透传链路的两个分支缺测试

- **模块**：后端（`ai-analyze.service.ts` 的 orchestrator 返回路径）/ 后台（`src/lib/ai-task.ts` 的 researchBrief-only 序列化）
- **优化点**：识别 orchestrator 分支返回的 `brief`、以及 admin 只拿到 `researchBrief` 而无 `research` 时的表单序列化（`JSON.stringify({ items: [], brief })`），当前均无单测覆盖。
- **背景/动机**：终审已人工核实两条链路正确（orchestrator 的 `research` 与 `brief` 同源、admin 两路径共用同一序列化），仅缺回归网。
- **目标状态**：各补一条聚焦用例，锁住「brief 只在单次路径存在」与「researchBrief-only 也能正确序列化」两个行为。

---

## AI 识别链路 JSON 容错与重试稳定性（2026-09-28）

> 计划：`docs/superpowers/plans/2026-09-28-ai-llm-json-resilience.md`

### P1 · 单步骤最坏耗时（300s × 3 次）可顶满前端识别预算，无全局时间预算

- **模块**：后端 AI（`lumira-server/packages/backend/src/modules/ai/llm-json.ts`）+ 后台轮询（`lumira-server/packages/admin/src/lib/ai-task.ts`）
- **优化点**：单次超时 300s、重试 2 次时，单个识别步骤最坏 900s，已顶满前端 900s 轮询预算；若上游持续慢响应，前端会先超时，任务在后台继续跑但用户看不到结果。
- **背景/动机**：本轮目标是「减少静默跳过、消除频繁超时」，先给出可配的重试与超时；引入「全局时间预算」需跨步骤记账与提前失败策略，超出本轮范围。
- **目标状态**：为一次识别任务引入全局时间预算（如各步骤共享 N 分钟），接近上限时停止重试并按既有语义降级，前端与后端对「超时」的判定口径一致。
- **状态**：⏳ 待优化

### P2 · 可重试判定依赖上游错误文案正则

- **模块**：后端 AI（`llm-json.ts` 的 `isRetryableMessage`）
- **优化点**：是否重试靠对 `llm-client` 抛出的中文错误文案做正则匹配（「超时」「无法连接」「返回内容为空」「HTTP 5xx」）；文案一旦改写，重试判定会静默失效（表现为不再重试或错误重试）。
- **背景/动机**：本轮为最小改动，用文案匹配换取不改动 `llm-client` 的错误类型体系。
- **目标状态**：让 `llm-client` 抛出带错误码/类型的错误（如超时、网络、上游状态码），`llm-json` 按类型判定，不再匹配文案。
- **状态**：⏳ 待优化（终审列为 Important，用户拍板本轮不改、下轮跟进）

### P2 · `image-score` 失败一律回退，原不可重试的硬错误不再上抛

- **模块**：后端 AI（`lumira-server/packages/backend/src/modules/ai/image-score.service.ts`）
- **优化点**：接入 `textChatJson` 后，`catch` 覆盖面比改造前更宽——此前鉴权/参数类硬错误会上抛，现在一律回退为 `{ score: 0, verdict: 'retry' }`，可能掩盖「apiKey 失效」这类需要人工介入的问题。
- **背景/动机**：计划 Step 4 原文即按「评分失败仍降级、不中断」的既有语义落地。
- **目标状态**：区分「可降级的解析/超时失败」与「需上报的鉴权/配置错误」，后者按其他步骤一致的方式抛出（见同计划 `ai-analyze.service` 的 `LlmJsonError` 处理）。
- **状态**：✅ 已实现（2026-09-28，commit `fe934c3`：`catch` 收窄为仅 `LlmJsonError` 走回退、其余原样上抛，与 `style-profile.service.ts` 对齐，并补「非 LlmJsonError 上抛」用例）

### P2 · 后台「识别稳定性」分区落在「研究管线」配置盒内，标题语义层级错位

- **模块**：后台 AI 设置（`lumira-server/packages/admin/src/components/ai-config-form.tsx`）
- **优化点**：三项稳定性配置（重试 / 超时 / 输出上限）实际作用于**全部**识别步骤，却按计划锚点被放在标题为「研究管线（Agentic 趋势研究）」的卡片盒内部，语义上是「局部配置」，易被误读。
- **背景/动机**：本轮严格按计划指定锚点落位，避免额外改动既有布局。
- **目标状态**：移出该盒子、与「研究管线」同级作为独立 `rounded-lg border` 块呈现（同时去掉内部的 `border-t` 分隔线），或在 AI 设置卡片内单独成一节。
- **状态**：⏳ 待优化

### P3 · 两个数字输入清空后回落为 0，下界仅靠 HTML `min`

- **模块**：后台 AI 设置（`ai-config-form.tsx` 的「识别稳定性」三个 Input）
- **优化点**：`Number(e.target.value)` 在用户清空输入时得 `0`，而超时（10~600 秒）与输出上限（1024~16384）的下界只写在 HTML `min` 上，提交仍可带出 `0`（由后端 DTO 校验拦下）；同文件既有 `maxIterations` 用了 `|| 1` 兜底，口径不一致。
- **目标状态**：三个输入统一加非数字/空值兜底（回落默认值或上次有效值），并在失焦时把越界值夹到合法区间。
- **状态**：✅ 已实现（2026-09-28，commit `fe934c3` + 收尾修正：超时/输出上限空值回落 300 / 8192；重试次数空值回落 2 且保留合法的 0。失焦夹取区间未做，如需要再开条目）

### P3 · `draft-refine` 单测缺 `runtime` 断言

- **模块**：后端 AI 测试（`lumira-server/packages/backend/src/modules/ai/draft-refine.service.spec.ts`）
- **优化点**：本轮接线后其余 5 个识别 spec 均新增了「`cfg.runtime` 被传入」断言，`draft-refine.spec` 未加，若后续误删该参数不会被测试发现。
- **目标状态**：补齐与其余 5 个 spec 同口径的 `runtime` 透传断言。
- **状态**：⏳ 待优化

---

## AI 文本模型通用工具循环 + 网页爬取（2026-09-28）

> 计划：`docs/superpowers/plans/2026-09-28-ai-text-tool-web-crawl.md`

### P1 · 网页爬取仅支持静态 HTML，不渲染 JS 站点（小红书 / 抖音正文取不到）

- **模块**：后端 AI 爬取工具（`lumira-server/packages/backend/src/modules/ai/tools/crawl-url.ts`）
- **优化点**：`crawl_website` 只 `fetch` 静态 HTML 后正则清洗，不做浏览器渲染；而趋势研究命中的核心来源（小红书 / 抖音等）正文由前端 JS 渲染，抓取到的往往只有导航壳与脚本，`chars` 极低，工具价值在这些站点上大打折扣。
- **背景/动机**：设计明确把「不引入 headless browser」列为非目标，先以静态页 + 通用搜索覆盖；无渲染器时对 JS 站点的正文抽取无法成立。
- **目标状态**：为小红书 / 抖音等 JS 站点另建专用适配器（或接入可渲染的抓取服务），与既有登记项《P2 · 抖音 / 小红书直连适配器后续接入》（见 `AI 模板 Agentic 编排管线` 节）区分：那条针对「趋势内容源直连」，本条针对「正文爬取渲染」。
- **状态**：⏳ 待优化

### P2 · 爬取正文抽取为启发式，未做可读性算法

- **模块**：后端 AI 爬取工具（`lumira-server/packages/backend/src/modules/ai/tools/crawl-url.ts`）
- **优化点**：正文抽取为启发式——优先 `<article>` / `<main>`、缺省回退 `<body>`，再块级标签转换行、去标签、解实体、压缩空白；复杂版式（多栏、评论区、推荐位混排）仍会夹带噪声，未做可读性判定。
- **背景/动机**：本轮约束「不引入新 npm 依赖」，用正则与原生字符串处理实现，与既有 web-search 适配器风格一致。
- **目标状态**：评估引入 `@mozilla/readability` 类方案（或自研基于文本密度 / 链接密度的正文评分），提升复杂页面的正文纯度。
- **状态**：⏳ 待优化

### P3 · 抓取缓存为进程内 LRU，无跨进程共享

- **模块**：后端 AI 爬取工具（`lumira-server/packages/backend/src/modules/ai/tools/crawl-url.ts`，复用 `trend-research/lru-cache.ts`）
- **优化点**：同一 URL 的抓取结果仅缓存在当前 Node 进程内存（容量 100），多实例 / 重启后不共享，重复抓取同类链接会重复出流量。
- **背景/动机**：当前后端为单容器部署，进程内 LRU 已足够；跨进程缓存需引入 Redis 等外部存储，超出本轮范围。
- **目标状态**：接入后端 Redis（见《后端 Redis 缓存 + 集群就绪》登记项）后，把爬取结果改为 key=url 的共享缓存，并补 TTL 与容量上限。
- **状态**：⏳ 待优化

### P4 · 生图 prompt 润色 / 提示词润色链路的工具接线休眠（无调用方传 `ctx`）

- **模块**：后端 AI 文本链路（`lumira-server/packages/backend/src/modules/ai/image-prompt.composer.ts` 的 `composeImagePrompt`、`prompt-polisher.ts` 的 `polishPrompt`）
- **优化点**：两者已改为经 `chatWithTools` 调用并新增可选 `ctx?: TextToolContext`，但当前没有任何调用方传参，`crawl_website` 在这条链路上始终不会下发，工具能力处于休眠（缺省即回落 `textChat`，行为与旧版逐字节一致）。
- **背景/动机**：这两个是纯函数，作用域内没有 `ActiveAiConfig`；其中 `composeImagePrompt` 的唯一生产调用方 `ai-generate-image.service.ts` 属本次计划的禁改文件（并行「生图参考图」WIP），`polishPrompt` 当前无生产调用方，故本次无法在调用点传 `resolveTextTools(cfg)`，只能先把能力留在线程内。
- **目标状态**：待 `ai-generate-image.service.ts` 解禁后，于其调用处传入 `resolveTextTools(cfg)`，使生图 prompt 润色 / 提示词润色链路可按需调用 `crawl_website`；同时评估 `web-search-vendor.ts`（`createVendorSearchProvider` 作用域内同样取不到带 `crawl` 的配置，本次未接线）是否一并接线。（本条与《P2 · 抖音 / 小红书直连适配器后续接入》无重叠：那条针对搜索内容源适配器，本条针对文本链路工具接线。）
- **状态**：⏳ 待优化

### P5 · 工具循环与 `llm-client` 的默认参数常量重复定义（可漂移）

- **模块**：后端 AI（`lumira-server/packages/backend/src/modules/ai/tools/text-tool-loop.ts`、`lumira-server/packages/backend/src/modules/ai/llm-client.ts`）
- **优化点**：`DEFAULT_TEMPERATURE` / `DEFAULT_TIMEOUT_MS` 在 `llm-client.ts` 为文件内私有，`text-tool-loop.ts` 又各自重复定义一份（当前取值一致）；将来只改一处不会同步，可能导致「工具轮」与普通文本调用的默认温度/超时静默漂移。
- **背景/动机**：本轮实现时 `llm-client.ts` 未导出这两个常量，为不改动已定稿的 client 而在循环层复制一份，属最小改动的取舍。
- **目标状态**：在 `llm-client.ts` 导出这两个常量、`text-tool-loop.ts` 改为引用，消除双份定义；若届时该漂移风险已由其它手段覆盖，可关闭本条。
- **状态**：⏳ 待优化

### P6 · 网页爬取开关的边界断言缺口（显式 `false` 与下界越界）

- **模块**：后端 AI 配置测试（`lumira-server/packages/backend/src/modules/ai/ai-config.crawl.spec.ts`）
- **优化点**：用例未锁定两条边界——①管理员**显式**传 `crawlEnabled: false` 时必须写入 0（而不是沿用存量值）；②`crawlMaxPerSession < 1` 必须被拒。实现当前行为正确，但缺断言防护，后续改动可能静默破坏该语义。
- **背景/动机**：本轮按 TDD 写了 7 条用例，已覆盖「未传 crawl 沿用存量」「缺列回退 false/3」「首次保存 insert 默认 0/3」，上述两条边界未纳入用例表。
- **目标状态**：补 2 条用例，分别锁定「显式 false → 写 0」与「下界 < 1 被拒（400）」。
- **状态**：⏳ 待优化

### P7 · 工具注册表单测覆盖缺口（rethrow / clamp 合法值 / trace 落库）

- **模块**：后端 AI 工具测试（`lumira-server/packages/backend/src/modules/ai/tools/text-tools.spec.ts`）
- **优化点**：①`createToolExecutor` 中 `crawlUrl` 抛错后的 rethrow 分支未被断言（设计分工要求异常原样抛出、交由循环层回填 error）；②`maxToolCalls` 的 clamp 仅测了越界值（`<1` / `>6`），未测**合法值原样透传**；③`traceCrawlCall` 的 `done` / `fail` 真实落库路径被 mock 掉，未验证真实事件字段。
- **背景/动机**：本轮 T4 用例表（亦为实施计划所定）未列这三项；功能正确性已由循环层 spec 间接覆盖，但回归防护不足。
- **目标状态**：至少补「rethrow 分支」与「合法值原样透传」两条用例；trace 落库路径可结合既有 trace 测试基建补验。
- **状态**：⏳ 待优化

### P8 · 渲染次数上限为常量，未做成后台可配

- **模块**：后端 AI 爬取工具（`lumira-server/packages/backend/src/modules/ai/tools/crawl-url.ts` 的 `CRAWL_RENDER_MAX_PER_SESSION = 2`）
- **优化点**：单会话渲染次数固定为 2，未开放为配置列，运营无法按站点调整。
- **背景/动机**：`maxPerSession`（默认 3）配合 20s 渲染超时，最坏会把单次会话拖到 60s+；本轮先固定常量以避免新增配置面。
- **目标状态**：与渲染超时一起并入「网页爬取」配置卡片，并在后端做「次数 × 超时 ≤ 会话总预算」的联合夹紧。
- **状态**：⏳ 待优化

### P9 · 渲染容器以 `--no-sandbox` 运行

- **模块**：部署（`deploy/renderer/Dockerfile`）
- **优化点**：容器内 Chromium 以 `--no-sandbox` 启动（否则需要 `SYS_ADMIN`），削弱了浏览器自身的进程隔离。
- **背景/动机**：渲染容器只入 `renderer-net`，且渲染目标由后端在 CDP 请求拦截层做 DNS 私网拦截，因此本轮接受该取舍。
- **目标状态**：评估改用自带用户命名空间的 seccomp/AppArmor profile，或在宿主机层面为渲染容器单独收紧权限。
- **状态**：⏳ 待优化

### P10 · renderer 与 backend 同处 renderer-net（renderer 可反向访问 backend）

- **模块**：部署（`deploy/docker-compose.prod.yml` 的 `renderer-net`）
- **优化点**：backend 需接入 `renderer-net` 才能连 CDP，因此 renderer 容器理论上可访问 `lumira-backend:3000`。
- **背景/动机**：缓解手段是渲染期的 CDP 请求拦截——`lumira-backend` 解析到 Docker 私网地址会被私网判定拦下；但这是「拦截」而非「网络不可达」。
- **目标状态**：评估用 Docker 网络 + iptables 规则（或 egress 策略）在 renderer 出方向上显式阻断到 `lumira-*` 网段的流量，做到网络层不可达。
- **状态**：⏳ 待优化

### P11 · 后台 cookie 只能新增/覆盖，无法单独清空

- **模块**：后台（`lumira-server/packages/admin/src/components/ai-config-form.tsx`）
- **优化点**：表单只在「至少一行填了值」时才提交 `crawlCookies`，因此「删掉所有行并保存」不会清空已保存的域名 cookie；后端 API 传 `{}` 才能清空。
- **背景/动机**：值不回传（只回显域名）导致「留空 = 沿用」与「留空 = 清空」语义冲突，本轮先保证「不会误清空」这一安全侧。
- **目标状态**：为每个域名行提供显式的「清除」动作，提交一个包含域名但值为空的对象（后端按 `{}` 语义处理），或在表单侧维护「已删除域名」集合并拼出最终对象。
- **状态**：⏳ 待优化

### P12 · 渲染 cookie 注入为尽力而为，无回读校验

- **模块**：后端渲染驱动（`lumira-server/packages/backend/src/modules/ai/tools/render-fetch.ts`）
- **优化点**：`page.setCookie` 仅按 `{name, value, domain, path:'/'}` 设置，未回读校验是否被浏览器接受，也未处理 `HttpOnly`/`Secure`/`SameSite` 等属性的差异；部分站点可能因属性缺失而不认会话。
- **背景/动机**：cookie 原始串不携带属性（后台只保存字符串），无法还原属性；本轮以求链路可跑通为先。
- **目标状态**：支持按域名保存结构化 cookie（含属性），渲染后回读 `page.cookies()` 做校验，并在失败时给出「cookie 未被接受」的可读提示。
- **状态**：⏳ 待优化

### P13 · 渲染降级无 trace 级成功率观测

- **模块**：后端 AI（`lumira-server/packages/backend/src/modules/ai/llm-trace.ts` 与 `tools/crawl-url.ts`）
- **优化点**：渲染命中仅在既有 `traceCrawlCall` 的 `resultBrief` 里追加「（渲染）」后缀，没有独立的成功/失败计数，无法在后台面板回答「渲染到底救回了多少页面」。
- **背景/动机**：本轮明确不新增 trace 事件类型（避免改动后台流程面板渲染层）。
- **目标状态**：在后台流程面板增加「网页爬取」聚合统计（静态命中 / 渲染命中 / 渲染失败 / 403 未取到），用于评估 renderer 的投入产出。
- **状态**：⏳ 待优化

### P14 · 用户指定参考网页超过 2 万字符时仍会截断

- **模块**：后端 AI（`lumira-server/packages/backend/src/modules/ai/trend-research/research-image.service.ts` 与 `research-digest.ts`）
- **优化点**：用户显式 URL 的网页正文提取/注入上限为 20000 字符（`USER_REFERENCE_SNIPPET_CAP`），超长网页（长文教程/连载）后半部分仍会丢失。
- **背景/动机**：受 LLM 上下文窗口与单次调用 token 预算约束，本轮先把上限从 4000 提到 20000 并全量注入草稿提示词；真·无限全文不可行。
- **目标状态**：对超长网页按段切块（如每 1.5 万字符一段）多次喂给文本模型分段摘要后合并注入，或走多轮对话式「读完全文再创作」，保证模型完整读到网页内容。
- **状态**：⏳ 待优化

---

## AI 一键生成模板 · 断点续跑 + 中断原因详情（2026-09-29）

### P1 · analyze 阶段「示例图全部识别失败」未接线为中断详情（静默降级为占位草稿）

- **模块**：后端 AI（`ai-orchestrator.service.ts` 的 `wrapStep` / `image-describe.service.ts` 的 `describeMany`）
- **优化点**：`describeMany` 已改为「逐张 try/catch，全部失败才抛 `AiUpstreamError(..., {failedIndexes})`」，但该 throw 会被编排器 `wrapStep` 的 `catch { return undefined }` 吞掉 → 走「最简占位草稿」继续，analyze 阶段仍报 `done`，只留一条 `示例图识别跳过 #N` trace note；设计 §9.3.D 承诺的「全失败 → 中断 + `failedIndexes`」在 analyze 阶段实际不可达。
- **背景/动机**：本轮为不破坏既有 `ai-analyze` 端点「降级继续」行为（AGENTS.md 全局约束），未把 describe 步骤改为不可降级；单张失败已改为部分合并（用户所报症状已修），全失败静默降级属遗留数据质量问题。
- **目标状态**：为 `describe` 步骤引入「不可降级」语义（或由 job 层依据 trace `fail:` / `failedIndexes` 合成 `InterruptionInfo`），使示例图全部识别失败时 job 进入 `error` 并给出分层详情，同时不改变既有 `ai-analyze` 端点的对外行为。
- **状态**：⏳ 待优化

### P2 · 刷新恢复时「提交上架」阶段的进度指示会丢失

- **模块**：后台 AI 建模向导（`wizard.tsx` 挂载恢复 `useEffect`）
- **优化点**：恢复 effect 的 `finally` 无条件 `setAutoState(prev => ({ ...prev, running: false }))`，会覆盖 `finishAuto` 设的 `{running:true, stage:'submitting'}` → 刷新恢复路径（含「运行中刷新 → done」）提交阶段进度块不渲染、`progressStatusText` 回落、`busy` 变 false。
- **背景/动机**：该 `finally` 由实现计划正文逐字要求（plan-mandated），本轮按计划保留；仅观感缺陷，不影响上架链路（上架由 `inject({autoSubmit:true})` 触发）。
- **目标状态**：把复位收窄为「仅当仍处 running 时复位」，保留 `submitting` 阶段的进度展示。
- **状态**：⏳ 待优化

### P2 · job sweeper 按 `createdAt` 清理，可能清掉仍在运行的 job

- **模块**：后端 AI（`ai-pipeline-job.service.ts` 的 `sweep()`）
- **优化点**：sweeper 按 `createdAt` 判定超过 `RESULT_TTL_MS`（60min）即删除，不区分状态；真正运行超过 60min 的 job 会被删除，而 `runPipeline` 仍持有对象引用继续跑 → 孤儿任务 + 客户端 404。
- **背景/动机**：本轮沿用既有 task service 的 TTL 模式（内存 job，不落库）。
- **目标状态**：改用 `updatedAt` 判定，或跳过 `status === 'running'` 的 job。
- **状态**：⏳ 待优化

### P2 · pipeline job 无并发 / 内存上限

- **模块**：后端 AI（`ai-pipeline-job.service.ts`）
- **优化点**：认证管理员可无限创建 job，每个含 base64 产物，仅靠 60min TTL 回收，内存无硬上限。
- **背景/动机**：本轮以内存 job 承载产物、不落库，未做配额。
- **目标状态**：增加单实例 job 数量/内存上限与并发限制，超限拒绝或驱逐最旧 job。
- **状态**：⏳ 待优化

### P2 · 4 个 pipeline job 端点缺集成测试

- **模块**：后端 AI（`ai-templates.controller.ts` 的 `POST/GET/POST resume/DELETE ai-job*`）
- **优化点**：仅 `AiPipelineJobService` 有单测，controller 接线层（404 契约、DELETE 幂等、`since`/`verbose` 解析）无自动化测试，端到端依赖手动/集成检查。
- **背景/动机**：本轮任务切分未含 controller 集成测试。
- **目标状态**：为 4 个新端点补薄集成测试（含 job 不存在 → 404、DELETE 幂等、增量事件 `since`）。
- **状态**：⏳ 待优化

---

## AI 生成任务队列（2026-09-30）

### P1 · 任务详情产物文件鉴权读取（服务端代理，屏蔽存储桶直链）

- **模块**：后端 AI（`ai-job.store.ts` 的 `writeArtifact` / `AiJobDetailFile.artifacts` + `common/storage/uploads.route.ts`）
- **优化点**：任务详情页的产物图 URL 目前由存储适配器直接给出——`StoredArtifact.url` 即 `storageKey`（本地为 `/uploads/ai-jobs/{id}/{kind}-{index}.{ext}`，远端为存储桶公开直链），`GET /uploads/*` 读取路由无鉴权，任何拿到 URL 的人都能直接读取任务产物与输入图。
- **背景/动机**：本轮任务队列以「详情页可直接查看产物」为先，方案是复用既有 `/uploads/*` 读取路由（跟随当前激活存储、强缓存），未引入按任务归属的访问控制；仅「列表 / 详情 / 操作」端点受 `AdminAuthGuard` 保护，产物文件本身是裸直链。
- **目标状态**：新增受鉴权的「任务文件读取」端点（如 `GET /api/v1/admin/ai-jobs/:id/artifact/:index`，经 `AdminAuthGuard` + 任务归属校验后由服务端流式代理），详情返回的产物 URL 指向该代理端点；对远端存储生成带签名的短时效 URL，使产物无法绕过鉴权直接访问。
- **状态**：⏳ 待优化

### P2 · 运行中事件流周期性快照（降低后端重启的信息损失）

- **模块**：后端 AI（`ai-pipeline-job.service.ts` 的 `persistTerminal` / `ai-job.store.ts` 的 `writeEvents`）
- **优化点**：事件流平时只存在进程内 `job.events`，仅在终态收尾 `persistTerminal` 时才 `writeEvents` 落 `events.jsonl`；后端在任务运行中重启时，运行增量事件（含已完成阶段的进展轨迹）全部丢失，该任务被标记 `interrupted`，详情页只能看到阶段/进度快照而看不到中断前的事件轨迹。
- **背景/动机**：本轮以「终态落盘 + 内存事件流」换取写入量最小、实现简单；重启恢复（`onModuleInit` → `markInterrupted`）只保证状态与进度不撒谎，事件正文不追求无损。
- **目标状态**：运行中按时间 / 事件数阈值（如每 N 秒或每 M 条）周期性把事件快照写 `events.jsonl`（追加或覆盖均可，保持 `lastSeq` 单调），使重启后仍能读到中断前的部分事件轨迹，并与 `readEvents` 的 `since` 增量读取配合使用。
- **状态**：⏳ 待优化

### P2 · 任务优先级 / 任务改名 / 终态任务自动过期清理

- **模块**：后端 AI（`ai-job-queue.service.ts` 的 `waiting` FIFO + `ai-job.store.ts`）与后台任务列表页
- **优化点**：① 队列为纯 FIFO（`waiting` 按 `created_at` 升序），无优先级，后提交的紧急任务也只能排在队尾等待；② 任务名 `title` 只在 `insertJob` 时写入，无改名入口，只能沿用向导提交时的默认标题；③ 终态任务（`done` / `error` / `stopped` / `interrupted`）只能手动批量清理（`deleteSettled()`），无自动过期回收，DB 行与产物文件会长期堆积。
- **背景/动机**：本轮先把 FIFO + 并发闸门 + 重启恢复跑通，优先级 / 改名 / 自动回收属增强项，未纳入本期范围；终态清理当前依赖人工触发。
- **目标状态**：① 支持创建时或入队后调整优先级（如按优先级 + `created_at` 排序出队，或为 `waiting` 维护优先级队列并刷新 `queue_pos`）；② 提供任务改名端点并同步列表 / 详情；③ 为终态任务引入自动过期（如超过 N 天由定时 sweeper 调 `deleteJob` 清理 DB 行 + 存储文件），TTL 可配置。
- **状态**：⏳ 待优化

---

## 后台概览页数据统计（2026-10-08）

### P2 · 概览聚合统计加短 TTL 缓存 / 定时物化

- **模块**：后台概览页（`backend admin.service.ts` 的 `getStats` / `getTrend` + admin dashboard）
- **优化点**：`getStats` 现每次请求约 20+ 个聚合 COUNT/SUM 查询、`getTrend` 按天拉取全量时间戳做逐日分桶；概览页为低频运营页面，数据实时性要求不高，但查询量偏大。
- **背景/动机**：当前以「实现功能为先」，未做缓存以控制复杂度；后续流量增长或需要秒开概览时需收敛查询成本。
- **目标状态**：对 `getStats` / `getTrend` 结果加短 TTL 缓存（如 Redis 或内存 + 60s），或接入定时聚合表（daily_agg），概览页读取物化结果，降低拉取延迟与 DB 压力。
- **状态**：⏳ 待优化

### P2 · pollPipelineJob / resumePipelineJob / cancelPipelineJob 生产无消费方

- **模块**：后台（`lumira-server/packages/admin/src/lib/pipeline-task.ts`）
- **优化点**：向导改造（Task 10）改为按任务 id 轮询详情后，这三个阻塞式封装函数在 `src/` 下已无调用方，仅被 `src/lib/__tests__/pipeline-task.test.ts` 引用；继续保留会增加死代码与维护成本，也使测试覆盖的是「无人使用的路径」。
- **背景/动机**：本轮向导改造把「客户端长轮询整个管线」改为「提交任务 → 列表 / 详情按 id 增量拉取」，`pollPipelineJob` 等随之失去生产消费方；因属既有代码且移除会连带删除对应单测，本轮先登记不改。
- **目标状态**：二选一——① 若详情页需要「续跑 / 放弃」的统一封装，则改由详情页复用这三个函数（保留并补生产用例）；② 若确认无用，则连同其单测一并移除，避免死代码。
- **状态**：⏳ 待优化

---

## 后台 UI 主题化与导航性能（2026-12-11）

### P1 · 模板列表（卡片网格 / 表格）引入虚拟滚动与图片懒加载

- **模块**：后台（`lumira-server/packages/admin/src/components/template-card-grid.tsx`）
- **优化点**：模板列表一次性渲染全部卡片（含封面 `<img>`），模板数量继续增长时首屏渲染与滚动帧率会下降；当前通过关闭 Link 预取 + hover 时才 `router.prefetch` 缓解，但 DOM 节点数量本身未收敛。
- **背景/动机**：本轮先解决「清缓存头导致的整站资源重下载」与「请求串行」两个主要卡顿源，虚拟化涉及布局与交互改造，暂未纳入。
- **目标状态**：卡片网格改为虚拟滚动（或分页 + 无限滚动），封面图使用懒加载与固定宽高比占位，保证数百张模板下滚动仍流畅。
- **状态**：⏳ 待优化

### P2 · 后台外观偏好仅存本机，未随账号同步

- **模块**：后台（`src/components/theme/theme-provider.tsx`，localStorage key `lumira-admin-appearance`）
- **优化点**：配色 / UI 风格选择写在浏览器 localStorage，换设备或换浏览器需重选；也未与 App 端设置共享。
- **背景/动机**：当前后台仅有 Token 登录、无完整账号体系，持久化到服务端缺少归属主体，故先做本机持久化。
- **目标状态**：接入后台账号体系后，把 `{theme, uiStyle}` 落到用户偏好表，登录后由服务端下发默认外观；同一运营人员的多设备体验保持一致。
- **状态**：⏳ 待优化

### P3 · 管理器类组件（分类 / 场景 / 横幅 / 通知 / 反馈 / 模板表单）交互细节未完全统一

- **模块**：后台 `src/components/` 下的 manager 与表单类组件
- **优化点**：这些组件本轮仅统一了容器与基础控件（`ui-card` / `ui-inset` / Button / Input / Table / Badge），其内部自定义胶囊、行内操作、空状态与加载态仍是旧写法，与新外壳的视觉语言存在细节差异。
- **背景/动机**：本轮优先保证全局令牌、外壳（侧栏 / 顶栏 / 路由过渡）、主题切换与高频页面（概览、模板管理、各列表页）的一致性，管理器类组件逐个重做成本较高。
- **目标状态**：逐个把内部自定义控件收敛到共享类（`ui-card` / `ui-inset` / `btn-brand` / `ui-divider`），并为列表补骨架屏与空状态插图，做到切换任意主题与 UI 风格下观感一致。
- **状态**：⏳ 待优化
