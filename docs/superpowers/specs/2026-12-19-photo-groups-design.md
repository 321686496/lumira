# 照片图组功能设计

- 日期：2026-12-19
- 范围：`lumira_app_flutter/`（纯 Flutter 端，仅本地存储，不涉及后端改动）
- 状态：待用户审阅

## 1. 背景与目标

用户希望把 APP 内拍摄/相册中的照片组织成「照片图组」，为每组照片配文案、调整顺序、按原图做二次编辑，并以抖音图文、微信朋友圈九宫格、小红书笔记三种形式预览，最后导出并分享到抖音、小红书等社交平台。

### 已确认的需求边界

| 项 | 结论 |
|---|---|
| 发布方式 | 导出 + 系统分享（保存到系统相册 / 复制文案 / 唤起系统分享面板），不对接平台开放 API |
| 图片来源 | ① APP 内「我的相册」（`gallery_items`）② 应用内直接拍照（现有拍摄页） |
| 图片模板 | **不做**图组级模板选择；单图可复用现有编辑页中的裁剪/调色/滤镜/套模板能力 |
| 文案结构 | 整组一份：标题 + 正文 + 话题标签 |
| 存储 | 仅本地 sqflite，离线优先，无后端改动 |
| 组内编辑 | 支持，复用现有单图编辑页 |
| 每组上限 | 最多 18 张 |
| 技术方案 | 方案 A：新建独立 `photo_groups` 模块 + 两张本地表，照片引用 `gallery_items` |

## 2. 入口与页面流程

### 2.1 入口（我的内容）

`features/profile/pages/profile_page.dart` 的 `_ContentCard` 从 4 项扩展为 5 项，新增 **照片图组**（图标 `Icons.grid_view_rounded`，避免与「我的相册」图标重复），跳转到图组列表页。5 项在现有 `Row` 中等宽排布，标签 `maxLines: 1`，字号沿用现有 `_ContentEntryItem` 样式，必要时收紧横向间距保证不换行。

### 2.2 图组列表页（`/photo-groups`）

- AppBar 标题「照片图组」。
- 图组卡片列表，按 `updated_at` 倒序：
  - 封面：排序第 1 张照片缩略图；空组显示占位图形。
  - 标题：为空时显示「未命名图组」。
  - 照片数：如「3/18」。
  - 更新时间：复用项目现有时间格式化习惯。
  - 文案摘要：单行省略显示正文前段（正文为空不显示）。
- 右上/底部「新建图组」按钮：创建空图组后直接进入编辑页。
- 无图组时展示空态引导（文案 + 新建按钮）。
- 卡片菜单支持删除，弹出确认对话框；删除仅删除图组及关联项，不删除相册照片。
- 样式全部来自 `appThemeProvider` / `uiStyleProvider` tokens（`NeuCard`、`tokens.*`）。

### 2.3 图组编辑页（`/photo-groups/edit?id=xxx`）

- AppBar：返回、「编辑图组」、右侧「预览」按钮（组内无有效照片时禁用，点击提示先添加照片）。
- **文案区**：
  - 标题：单行输入，上限 20 字。
  - 正文：多行输入。
  - 话题标签：单行输入，空格分隔原文（如 `日常 碎片`），展示与导出时规范为 `#日常 #碎片`。
- **照片区**：3 列网格，每张照片带序号角标（1~18）：
  - 点按照片 → 进入现有单图编辑页（`/gallery/edit`），保存返回后图组直接读取相册最新状态同步显示。
  - 长按拖拽调整顺序（自定义 `LongPressDraggable` + `DragTarget` 实现，不引入新依赖）。
  - 每张照片提供「移除」操作（从图组移除，不删相册照片）。
  - 末尾固定「+ 添加图片」格；达到 18 张时隐藏该格并提示已达上限。
  - 空组时显示引导：提示点击「+ 添加图片」。
- **即时保存**：文案修改（onChanged 防抖 500ms 写入，失焦立即写入，页面销毁前落盘）、排序、移除、加图均立即写库并刷新 `updated_at`，无单独保存按钮。
- 样式：遵循项目 UI 设计规范（4 套 UI 风格 × 主题 tokens，不硬编码颜色），复用 `NeuCard`、`LumiraButton`、`LumiraTextField` 等共享组件。

### 2.4 添加图片页（`/photo-groups/add?id=xxx`）

- 来源入口：
  - **拍照**：跳转现有拍摄页；拍摄保存后自动将新照片加入当前图组并返回编辑页。
  - **从我的相册选择**：展示 `gallery_items` 网格，支持多选；已在本组内的照片置灰且不可选；确认后按选择顺序追加到组末。
- 达到 18 张上限时：剩余可选数为 0，确认按钮禁用并提示已达上限；拍照返回时若组已满则提示不入组。
- 取消/返回不修改图组。

## 3. 数据模型

### 3.1 数据库迁移

- `core/db/database_provider.dart` 版本 `60 → 61`，`_onUpgrade` 增加 `if (oldVersion < 61)` 建表分支；`_onCreate` 同步建表。
- 表名常量加入 `core/db/tables.dart`。

### 3.2 表结构

`photo_groups`

| 字段 | 类型 | 说明 |
|---|---|---|
| id | TEXT PK | uuid |
| title | TEXT NOT NULL DEFAULT '' | 标题 |
| content | TEXT NOT NULL DEFAULT '' | 正文 |
| tags | TEXT NOT NULL DEFAULT '' | 话题原文（空格分隔） |
| created_at | INTEGER | 毫秒时间戳 |
| updated_at | INTEGER | 毫秒时间戳 |

`photo_group_items`

| 字段 | 类型 | 说明 |
|---|---|---|
| id | TEXT PK | uuid |
| group_id | TEXT NOT NULL | 所属图组 |
| gallery_item_id | TEXT NOT NULL | 引用 `gallery_items.id` |
| sort_order | INTEGER NOT NULL | 组内排序，0 起 |
| created_at | INTEGER | 毫秒时间戳 |

索引：`UNIQUE(group_id, gallery_item_id)` 防重复入组；普通索引 `(group_id, sort_order)`。

### 3.3 读取与一致性规则

- 图组照片通过 `INNER JOIN gallery_items ON gallery_items.id = photo_group_items.gallery_item_id ORDER BY sort_order` 读取：相册照片被删除后自动从组内消失，不维护额外级联。
- 封面 = 当前排序第 1 张有效照片。
- 移除照片：删除 `photo_group_items` 对应行，并重写剩余 `sort_order` 为 `0..n-1`。
- 重排：按新顺序重写 `sort_order` 为 `0..n-1`，刷新 `updated_at`。
- 加图：校验组内当前有效照片数 + 待加数量 ≤ 18；忽略已在组内的 `gallery_item_id`。
- 删组：事务内删除 `photo_groups` 行与 `photo_group_items` 关联行。

### 3.4 DAO 与 Provider

- 新增 `core/db/dao/photo_groups_dao.dart`，提供列表（含封面图与数量聚合）、按 id 查询、创建空组、更新文案、加图、移除、重排、删组方法。
- DAO 通过 `Provider` 暴露（与 `galleryDaoProvider` 一致的用法）；页面写入后通过 `ref.invalidate` 刷新列表/详情。

## 4. 三种预览（`/photo-groups/preview?id=xxx`）

- 同一页面承载，顶部提供三段切换：**抖音 / 九宫格 / 小红书**，默认抖音。
- 预览外壳（背景、顶栏、切换器、按钮）使用当前主题 tokens 与 UI 风格；照片之上的黑/白半透明遮罩按项目规则允许作为跨风格叠加，不代表其他主题色。
- 空组或无有效照片不可进入预览。

### 4.1 抖音图文（左右切换）

- 全屏黑色半透明遮罩背景（允许的叠图例外），`PageView` 左右横滑切换照片，`BoxFit.contain` 完整展示。
- 底部左侧：话题、标题、正文（超长可滚动/限制行数）。
- 右侧竖排互动栏：头像占位、点赞、评论、收藏、分享图标及静态占位数字（仅预览演示，无交互）。
- 顶部：返回按钮 + 页码指示（如 `1/6`）。

### 4.2 九宫格（朋友圈动态）

- 单条动态卡片：头像 + 昵称（取本地用户资料，缺失时用「我」）+ 文案（标题、正文、`#话题`）。
- 图片网格按有效照片数自适应：
  - 1 张：单张大图；
  - 2 张：2 列；
  - 3 张：3 列单行；
  - 4 张：2×2；
  - 5~9 张：3 列多行；
  - 超过 9 张（10~18）：显示前 9 张，第 9 格叠加「+N」角标。
- 点击任意照片进入全屏左右滑动查看（轻量全屏查看器）。

### 4.3 小红书笔记

- 顶部图集轮播：`PageView` 横滑 + 右下角页码指示（如 `1/6`）。
- 下方内容区：标题（加粗）、正文、`#话题`。
- 底部固定互动栏：「说点什么…」输入占位 + 点赞、收藏、评论图标（静态预览）。
- 页面整体可垂直滚动。

## 5. 发布 / 导出

预览页右上「发布」按钮 → 底部面板，包含三个动作：

1. **保存到系统相册**：逐张保存组内照片实际文件（优先已编辑烘焙的 `filePath`，缺失则按相册记录回退），复用现有原生存图能力（`lumira/photo_saver` 的 `saveToAlbum` / `saver_gallery`）。完成后提示「已保存 N 张到系统相册」，部分失败时汇总成功/失败数量。
2. **复制文案**：将标题、正文、`#话题` 拼成整段写入剪贴板，Toast 提示已复制。
3. **分享到社交平台**：通过 `share_plus`（已依赖 `^7.2.2`）分享图片文件（`XFile` 列表）+ 文案文本，唤起系统分享面板，用户自行选择抖音/小红书完成发布。

## 6. 边界与异常

| 场景 | 处理 |
|---|---|
| 组内照片在相册被删除 | INNER JOIN 自动过滤；组为空时显示空态，禁用预览/导出 |
| 图片文件丢失 | 缩略图显示占位；导出跳过该张并计入失败数汇总提示 |
| 达到 18 张上限 | 添加页禁用继续选择并提示；编辑页隐藏「+ 添加图片」格；拍照返回超限不入组并提示 |
| 拍照取消返回 | 不修改图组 |
| 删除图组 | 二次确认；仅删除图组及关联项，不删相册照片 |
| 话题输入 | 空格分隔，展示/导出时统一补 `#` 前缀（避免重复 `#`） |
| 文案为空 | 允许；预览/导出不显示文案块 |
| 标题超 20 字 | 输入框 `maxLength: 20` 限制 |

## 7. 涉及文件（预估）

- 新增 `lib/core/db/dao/photo_groups_dao.dart`（与 `gallery_dao.dart` 同目录同风格）及 `lib/features/photo_groups/providers.dart`。
- 新增 `lib/features/photo_groups/pages/`：图组列表页、编辑页、添加图片页、预览页（含三种预览子组件）。
- 修改 `lib/core/db/tables.dart`、`lib/core/db/database_provider.dart`（v61 迁移）。
- 修改 `lib/core/router/route_names.dart`、`lib/app/router.dart`（注册新路由）。
- 修改 `lib/features/profile/pages/profile_page.dart`（「我的内容」新增入口）。
- 如拍摄页需支持「拍完返回指定图组」，在 `capture_page.dart` / `capture_preview_page.dart` 增加可选参数回调或 query 参数，不影响原有拍摄流程。
- 其余编辑/导出/图标能力复用现有实现，不修改 `lumira-app/` 与后端。
