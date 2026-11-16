# 智能鱼缸 App 完整架构设计方案

## 1. 总体架构概述 (System Architecture Overview)
基于前期的 WebGL/Three.js 高保真渲染 Demo，本 App 将采用 **混合架构 (Hybrid Architecture)**：使用跨平台框架（如 Flutter）构建原生级别的 2D UI，并嵌入/桥接 3D 渲染引擎来实现极致的鱼缸渲染效果。服务端提供用户、商城、资产等业务支持。

整体分为三层：
- **表现层 (Presentation Layer)**：Flutter UI + WebGL (Three.js) 渲染层。
- **业务逻辑层 (Business Logic Layer)**：App 端状态管理 + 后端微服务集群。
- **数据层 (Data Layer)**：本地缓存 + 云端数据库。

---

## 2. 客户端架构设计 (Client Architecture)

### 2.1 技术选型
- **UI 框架**：**Flutter** (提供流畅的跨平台 2D 交互界面，如商城、设置、背包)。
- **3D 渲染引擎**：**Three.js** (通过 `webview_flutter` 嵌入，或使用原生 WebGL 桥接如 `flutter_gl`)。完美继承前期编写的高级 Shader（自发光、鳞片反光、骨骼动画）。
- **状态管理**：**Riverpod** 或 **Bloc** (负责 UI 状态、商城购物车、金币余额的响应式更新)。
- **本地存储**：**SQLite / Hive** (缓存用户已购买的鱼类数据、鱼缸造景配置，支持弱网环境下的离线观赏)。

### 2.2 核心模块划分
1. **3D 视窗模块 (3D Viewport)**：
   - **渲染通信桥 (Render Bridge)**：Flutter 与 Three.js 之间的双向通信（通过 JSChannel）。
     - *向下发送*：添加鱼、投喂饲料位置、切换背景、昼夜光照切换。
     - *向上接收*：鱼的点击事件、相机视角反馈、性能监控数据 (FPS)。
2. **交互层 (Interaction Overlay)**：
   - 悬浮在 3D 视窗上的透明 UI，包括：投喂按钮、拍照分享按钮、环境调节滑块。
3. **商城与资产模块 (Market & Inventory)**：
   - **鱼类商城**：展示不同品种（神仙鱼、霓虹灯鱼、锦鲤等）的模型预览、价格、属性。
   - **我的鱼缸**：管理当前放入鱼缸的鱼、水草、底砂、背景音乐。
4. **用户模块 (User System)**：
   - 登录注册、成就系统、好友互动（拜访好友的鱼缸）。

---

## 3. 服务端架构设计 (Server Architecture)

### 3.1 技术选型
- **开发语言与框架**：Node.js (NestJS) 或 Go (Gin) —— 保证高并发和良好的开发体验。
- **数据库**：**PostgreSQL** (存储用户核心数据、订单、商品表) + **Redis** (高频访问数据缓存、好友鱼缸点赞排行)。
- **存储服务**：**OSS/S3** (存储 3D 模型资产 `.gltf`/`.glb`、贴图素材、背景音乐、用户分享的截图)。

### 3.2 核心微服务 (Microservices)
1. **账户服务 (Account Service)**：
   - 鉴权 (JWT/OAuth)、基础信息管理、虚拟货币（金币/钻石）管理。
2. **商城服务 (Store Service)**：
   - 鱼类商品列表、造景道具列表、定价策略。
   - 交易引擎：购买扣除货币、发放虚拟资产、订单流水记录。
3. **鱼缸/资产服务 (Aquarium Service)**：
   - **资产背包**：记录用户拥有的所有鱼只及道具。
   - **鱼缸配置**：保存用户当前的鱼缸快照（包含每条鱼的唯一 ID、种类、大小、健康度、饱食度；以及造景 ID、光照参数）。
4. **社交/事件服务 (Social Service)**：
   - 每日签到奖励、好友串门、排行榜。

---

## 4. 核心业务数据流 (Core Data Flow)

### 4.1 购买并放入鱼缸流程
1. **用户发起购买**：Flutter UI 调用商城服务 API `/api/store/buy`。
2. **后端处理**：校验余额 -> 扣除货币 -> 在资产表生成一条新的“鱼实例记录” (Fish Instance) -> 返回成功。
3. **客户端状态更新**：Flutter 更新本地金币余额和背包数据。
4. **放入鱼缸**：
   - 用户在“背包”点击【放入鱼缸】。
   - Flutter 将鱼的参数（如 `species: 'neon', scale: 0.8`）通过 JSChannel 发送给 Three.js。
   - Three.js 引擎在 3D 场景中实例化该鱼（复用共享材质和几何体），开始计算游动动画。
   - Flutter 异步请求后端 `/api/aquarium/update`，保存最新的鱼缸阵列状态。

### 4.2 真实模拟系统设计 (Simulation System)
为了让应用具备极高的真实感，设计以下后台与前端协同机制：
- **物理与生态模拟 (Eco-Simulation)**：
  - 每条鱼拥有独立的属性：`饱食度`、`活跃度`。
  - 客户端定时（或后端离线计算）消耗饱食度。当饱食度低时，3D 引擎中的鱼游动变慢，寻找食物的 AI 权重增加。
- **动态光照 (Dynamic Lighting)**：
  - 结合手机的本地时间，通过桥接实时调整 Three.js 的 `dayAmount` 或 HDR 环境图，实现“晨光-正午-黄昏-月夜”的无缝过渡。

---

## 5. 性能与体验优化策略 (Performance & UX)
1. **按需渲染 (Render on Demand)**：
   - 当 UI 覆盖全屏（如浏览商城）时，暂停或降低 3D 视窗的渲染帧率，节省手机电量。
2. **资产动态加载 (Dynamic Asset Loading)**：
   - App 包体内只内置基础的 1-2 种鱼和场景。其余高级鱼类、复杂造景在购买后从 OSS 动态下载至本地缓存，减小 App 初始包体积。
3. **LOD (Level of Detail) 与合批渲染 (Instancing)**：
   - 当鱼缸内鱼群数量超过 20 条时，自动切换至低精度模型，并使用 `InstancedMesh` 渲染同种类的鱼，确保在中低端手机上依然保持 60 FPS。
