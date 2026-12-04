# StepCast · Brand & Core Asset Spec

> 采集日期：2026-12-03
> 资产来源：SimpleIcons 官方 SVG 仓库（Apple / Google Chrome / Brave / Firefox）+ StepCast 自有真实产品界面渲染与交互回放器
> 资产完整度：完整（零编造客户墙、零 emoji 冒充图标）

## 🎯 核心资产（一等公民）

### 1. StepCast 自有标志（Geometric Logomark）
- 形态：双层聚焦取景框 + 中心脉冲圆点 SVG 几何徽标（代表「一次点击 = 自动取景框聚焦放大」的产品本体动作，禁用廉价闪电 emoji `⚡`）。

### 2. 具名兼容平台官方 SVG 图标（内联 Base64 / 原生 SVG Path 引用）
- Apple macOS：`assets/logos/apple.svg`（深色 `#111111`）/ `assets/logos/apple-light.svg`（浅色 `#F5F5F7`）
- Microsoft Windows：`assets/logos/windows.svg`（`#0078D4`）/ `assets/logos/windows-light.svg`（`#F5F5F7`）
- Google Chrome：`assets/logos/chrome.svg`
- Brave Browser：`assets/logos/brave.svg`
- Mozilla Firefox：`assets/logos/firefox.svg`

### 3. 产品核心界面资产（主角素材）
- StepCast 真实三步交互推镜播放器（支持真实点击切换 Step 1 / 2 / 3、平滑坐标原点 `transform-origin` 推镜放大、敏感邮箱/密钥本地遮罩开关、导出格式实时预览）+ macOS 原生窗口外壳与 SOP Playbook Vault 界面。

## 🎨 约束与红线
- **遵守用户极简交互偏好**：首屏主操作区严控**单一主下载按钮**（`Download for macOS`），浏览器插件与在线工作台退为克制的次级文字/图标入口，绝不并排堆砌三个花花绿绿的大按钮。
- **避开外观账本撞车**：避开近期已交付过的 `#F5F8F9` / `#EAF0F2` 浅蓝灰 + `-apple-system` 组合；三个候选方向在版式骨架、明暗温度与字体配对上彻底拉开。
- **零模板装饰**：严禁标题上方套路化全大写胶囊 badge、严禁按钮尾巴滥加 `→`、严禁编造虚假用户评价。
