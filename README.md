<div align="center">

# 🎓 腾讯云 FDE (TCCP) 认证开源刷题与模拟考试系统

**专为「腾讯云人工智能前沿部署工程师（FDE · TCCP 认证）」打造的开源备考平台**  
**615 道开源练习题 · 10 套模拟卷 · 15 题新版专项 · Docker 一键部署**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg?style=flat-square)](./LICENSE)
[![Questions: 615 Open](https://img.shields.io/badge/Open%20Question%20Bank-615%20题全开源-0052D9?style=flat-square)](#-公开题库结构全量开源)
[![Verified Pass](https://img.shields.io/badge/实战验证-作者一周刷题已通过-10B981?style=flat-square)](#-作者亲测一周刷题学习已通过考试)
[![Docker Ready](https://img.shields.io/badge/Docker-amd64%20%7C%20arm64-2496ED?style=flat-square&logo=docker&logoColor=white)](#-docker-一键部署推荐)
[![Node.js 22](https://img.shields.io/badge/Node.js-22%20Native%20SQLite-339933?style=flat-square&logo=node.js&logoColor=white)](#-技术栈与架构亮点)
[![Tencent Cloud FDE](https://img.shields.io/badge/认证方向-腾讯云%20FDE%20(TCCP)-00A4FF?style=flat-square)](#-官方考纲与-10-章配比)

</div>

> **v1.4.0 · 2026-12-26** 已按腾讯云[在线课程](https://cloud.tencent.com/edu/learning/course-4767-84813-84825)更新 WorkBuddy Code（原 CodeBuddy）、Echo / Delta 交接、ADP 应用模式和复用成本。首页点「练新版考点」可以直接刷 15 道新题。
>
> [课程与题型对照](./docs/course-update-2026-12.md) · [旧版升级方法](./docs/course-update-2026-12.md#老用户升级与验证) · [下载 v1.4.0](https://github.com/corpdock-ai/tencent-fde-tccp-prep/releases/tag/v1.4.0)

---

## 🏆 作者亲测：一周刷题学习已通过考试

> **备考说明**：本人借助这套刷题系统集中学习刷题 **1 周**，已经通过了腾讯云人工智能前沿部署工程师（FDE / TCCP）考试。
>
> **考后建议**：实际机考中，**前 5 章**基础概念与产品矩阵相对容易拿分，真正的重点与难点集中在 **后 5 章（第 06–10 章：进场挖真需求、交付与验收、组织资产沉淀、FDE 12 周养成计划、安全治理与护栏）**。因此我们在考完后针对后 5 章补充了 **200 道高阶实战强化题** 与 **后 5 章 60 题专项模拟考**，方便大家重点练习。

<table>
  <tr>
    <td width="50%"><img src="docs/cert/cert-zh.jpg" alt="腾讯云人工智能前沿部署工程师（FDE）中文认证证书" /></td>
    <td width="50%"><img src="docs/cert/cert-en.jpg" alt="Tencent Cloud Artificial Intelligence Forward Deployed Engineer Certificate" /></td>
  </tr>
  <tr>
    <td align="center"><b>官方中文认证证书</b> · 腾讯云 FDE (TCCP)</td>
    <td align="center"><b>官方英文认证证书</b> · Tencent Cloud Certified FDE</td>
  </tr>
</table>

---

## 💡 为什么做这个开源项目？

备考 **腾讯云人工智能前沿部署工程师（FDE / TCCP 级别认证）** 的同学应该深有体会：

- **市面上除腾讯云官方在线文字教程外，几乎找不到任何现成的刷题工具或模拟考试系统**；
- 官方课程内容涵盖 **10 大知识模块**（FDE 方法论、腾讯云 AI 产品矩阵、Prompt/Harness/MCP 工程、WorkBuddy & WMA 企业实战、进场挖需求、PEV 交付验收、组织资产沉淀、12 周养成与安全护栏），知识点细且多选题陷阱密集；
- 正式线下机考规格为 **60 题（40 单选 × 1.5 分 + 20 多选 × 2 分 = 100 分，70 分及格，限时 120 分钟，多选错选/漏选均不得分）**，只看文字教材很难自检真实掌握程度。

本项目开放全部题库 JSON、10 章复习笔记和刷题系统源码。可以先练 15 道新版考点，再按章节补弱，最后做一套 120 分钟的模拟卷。

## ✨ 怎么练

- **新版专项**包括 15 道自编题，覆盖职责交接、产品选型、成员授权、复用成本。首页逐题练习有解析，模拟考试中也可以限时 30 分钟完成。
- **章节练习**有 415 道常规题，涵盖考纲 61 个核心小节。另有 200 道第 6～10 章高阶题。题目支持乱序选项、解析同步、按知识点跳转和官方小节链接。
- **整卷模考**提供 10 套固定卷和随机标准卷，单套 40 单选、20 多选。固定卷合计覆盖 415 道常规题。后五章另有 60 题高阶专项。
- **错题复习**支持设置连续答对 1～10 次后自动移出，模考档案可按整卷或错题回看。支持自编题与 JSON 批量导入。
- **本地运行**使用 Node.js 22、React 和 SQLite，支持浅色、夜间模式与键盘答题。

## 📸 功能界面实拍

以下为历史版本截图，题量、产品名称和部分按钮以当前页面为准。

### 1. 学习总览（浅色 & 夜间双模式）
一目了然掌握官方考试规格、题库练习进度、综合正确率、待攻克错题数以及 10 大章节掌握分布。

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/01-dashboard-light.png" alt="学习总览-浅色模式" /></td>
    <td width="50%"><img src="docs/screenshots/02-dashboard-dark.png" alt="学习总览-夜间模式" /></td>
  </tr>
  <tr>
    <td align="center"><b>浅色模式</b> · 清爽高效</td>
    <td align="center"><b>夜间模式</b> · 深夜刷题护眼</td>
  </tr>
</table>

### 2. 章节知识点速记 & 考点联动
内置 10 章精炼高频考点笔记，支持全文检索、考点标签一键跳转刷题，并保留腾讯云官方课程直达入口。

<img src="docs/screenshots/03-knowledge.png" alt="章节知识点与高频速记" width="100%" />

### 3. 章节刷题（解析字母自动同步） & 后 5 章高阶实战强化（200 题）
全章核心刷题支持选项乱序与解析字母自动同步；独立的「后 5 章强化」专场直击真考拉分重灾区（CH06–CH10，每章 40 道 L3/L4 实战案例题）。

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/04-practice.png" alt="章节刷题与深度解析" /></td>
    <td width="50%"><img src="docs/screenshots/05-advanced-ch06-10.png" alt="后5章高阶实战强化" /></td>
  </tr>
  <tr>
    <td align="center"><b>章节刷题</b> · 选项乱序 + 解析同步 + 键盘速刷</td>
    <td align="center"><b>后 5 章高阶强化</b> · 专攻 CH06–CH10 拉分重灾区 200 题</td>
  </tr>
</table>

### 4. 普尔文风格模拟考与历次错题回顾
模拟考支持倒计时、标旗和题号跳转。交卷后成绩保存在本地，可按整卷或错题回顾。

<img src="docs/screenshots/07-mock-exam-live.png" alt="1:1 复刻普尔文 Prometric Surpass 真实考场界面" width="100%" />

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/06-mock-exam-lobby.png" alt="模考大厅与历次模拟考试档案" /></td>
    <td width="50%"><img src="docs/screenshots/10-mock-exam-review.png" alt="模拟考试分章诊断与逐题错题回顾" /></td>
  </tr>
  <tr>
    <td align="center"><b>模考大厅与历史档案</b> · 永久保留历次成绩，一键进入试题/错题回顾</td>
    <td align="center"><b>成绩诊断与错题回顾</b> · 10 章得分拆解 + 考场逐题/列表双复盘视图</td>
  </tr>
</table>

### 5. 智能记忆错题本 & 本地题库管理
按连对次数自动清错，且支持在 Web 端直接增删改查题目或批量导入 JSON 扩充自定义题库。

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/08-wrong-book.png" alt="智能记忆错题本" /></td>
    <td width="50%"><img src="docs/screenshots/09-bank-manager.png" alt="本地题库管理与批量导入" /></td>
  </tr>
  <tr>
    <td align="center"><b>智能错题本</b> · 自定义连对移出阈值 + 分章攻坚</td>
    <td align="center"><b>题库管理</b> · 按来源和考点检索 + 批量 JSON 导入</td>
  </tr>
</table>

---

## 🚀 Docker 一键部署（推荐）

> **首次启动**自动导入 615 道题、10 章笔记和 10 套模拟卷。进度、错题和模考记录存放在卷内的 `/app/data/fde_exam.db`。
>
> **老用户**请先备份原数据目录，使用原挂载升级，启动时自动更新。请勿使用 `seed:reset` 或删除卷。[查看升级与回滚说明](./docs/course-update-2026-12.md#老用户升级与验证)

### 方式一：单条命令极速启动（无需克隆源码）

支持 `linux/amd64` 与 `linux/arm64`（PC / Linux 服务器 / Apple Silicon / NAS / 树莓派均可直接运行）：

```bash
docker run -d \
  --name tencent-fde-tccp-prep \
  -p 3001:3001 \
  -v fde_exam_data:/app/data \
  --restart unless-stopped \
  ghcr.io/corpdock-ai/tencent-fde-tccp-prep:latest
```

启动后浏览器访问：**`http://localhost:3001`** 即可开始刷题！

### 方式二：Docker Compose 源码一键构建

```bash
git clone https://github.com/corpdock-ai/tencent-fde-tccp-prep.git
cd tencent-fde-tccp-prep
docker compose up -d --build
```

如需修改访问端口（例如映射到 `8080`）：

```bash
PORT=8080 docker compose up -d
```

### 方式三：本地 Node.js 直接运行（无需 Docker）

推荐使用 **Node.js 22.23.1**（使用原生内置 `node:sqlite`，零 C++ 编译依赖）：

```bash
git clone https://github.com/corpdock-ai/tencent-fde-tccp-prep.git
cd tencent-fde-tccp-prep

# 1. 安装前后端依赖
npm run install:all

# 2. 构建前端静态资源
npm run build:client

# 3. 启动服务（首次运行自动初始化 615 道题与 10 套模拟卷到 data/fde_exam.db）
npm start
```

访问 **`http://localhost:3001`** 即可使用。

> **小提示（老旧 ARM64 路由器/Linux 5.4 内核适配）**：如果在部分老旧 ARM64 内核设备运行 Node 22 遇到 V8 JIT 权限限制，可通过环境变量追加 `NODE_OPTIONS="--jitless --no-expose-wasm --no-memory-reducer --no-memory-reducer-for-small-heaps"` 稳定运行。

---

## 📂 公开题库结构（全量开源）

本项目将全部 **615 道题的 JSON 文件** 与 **整理版复习文档** 完整开源，你可以直接用于本系统刷题，也欢迎二次加工为 Anki 闪卡、小程序题库或提交 PR 一起共建！

| 文件路径 | 题量 / 内容 | 定位说明 |
| :--- | :--- | :--- |
| [`data/official_mock_15.json`](./data/official_mock_15.json) | 15 题 | 历史模拟样题整理 |
| [`data/revision_202612.json`](./data/revision_202612.json) | 15 题 | 2026 年 12 月自编专项 |
| [`question_bank_200.json`](./question_bank_200.json) | 200 题 | 覆盖第 1～10 章核心概念与高频考点的基础题库 |
| [`data/expanded_ch01_02.json`](./data/expanded_ch01_02.json) ~ [`expanded_ch09_10.json`](./data/expanded_ch09_10.json) | 185 题 | 5 份分章扩充题库，补齐多选清单与产品边界辨析 |
| [`data/advanced_ch06_10.json`](./data/advanced_ch06_10.json) | 200 题 | **后 5 章（CH06–CH10）高阶实战强化题库**（每章 40 题，直击真考拉分重点） |
| [`notes_01_02.md`](./notes_01_02.md) ~ [`notes_09_10.md`](./notes_09_10.md) | 10 章速记 | 内置在「章节知识点」模块的高频考点与多选速记 |
| [`腾讯云FDE_TCCP_核心知识点一本通.md`](./腾讯云FDE_TCCP_核心知识点一本通.md) | 附赠文档 | 考前 1 小时冲刺速览一本通 |
| [`FDE_TCCP_高频考点总纲.md`](./FDE_TCCP_高频考点总纲.md) | 附赠文档 | 全 10 章带数字清单型考点汇总总纲 |

<details>
<summary>📋 查看单道题目的标准 JSON 格式（支持 Web 端「题库管理 → 批量导入 JSON」直接导入）</summary>

```json
{
  "question_code": "CH01-901",
  "chapter": 1,
  "section": "1.1 FDE 的本质定义",
  "key_point": "FDE 本质定义：一线工程交付 + 一线实践反哺可复用能力",
  "type": "single",
  "difficulty": 2,
  "question": "关于 FDE（前沿部署工程师）的本质定义，以下表述最准确的是哪一项？",
  "options": {
    "A": "选项 A 内容",
    "B": "选项 B 内容",
    "C": "选项 C 内容",
    "D": "选项 D 内容"
  },
  "answer": "B",
  "explanation": "详细解析与考点定位说明"
}
```

</details>

---

## 🎯 官方考纲与 10 章配比

[认证详情](https://cloud.tencent.com/edu/training/cert/detail?type=CID)列出前 10 章的分值权重。10 套固定卷和随机标准卷按此分值编排。练习库对新版考点和后五章另做强化，因此题量占比与考试权重不同。第 11、12 章为案例和 FAQ。

| 章节 | 知识模块 | 官方考纲权重 | 本库题量（单选 / 多选） | 官方课程链接 |
| :--- | :--- | :---: | :---: | :--- |
| **CH01** | 概览与方法论 | 11.5% | 50 题（34 / 16） | [前往学习 ↗](https://cloud.tencent.com/edu/learning/course-4767-84813-84825) |
| **CH02** | 腾讯云 AI 体系矩阵 | 8.5% | 41 题（27 / 14） | [前往学习 ↗](https://cloud.tencent.com/edu/learning/course-4767-84814-84830) |
| **CH03** | 人工智能工程 | 10.0% | 40 题（27 / 13） | [前往学习 ↗](https://cloud.tencent.com/edu/learning/course-4767-84815-84836) |
| **CH04** | WorkBuddy 上手实操 | 10.0% | 40 题（27 / 13） | [前往学习 ↗](https://cloud.tencent.com/edu/learning/course-4767-84816-84841) |
| **CH05** | 企业后台与 WMA 配置实战 | 10.0% | 41 题（27 / 14） | [前往学习 ↗](https://cloud.tencent.com/edu/learning/course-4767-84817-84847) |
| **CH06** | 进场-挖真需求（★重点强化） | 10.0% | 80 题（53 / 27，含 40 高阶） | [前往学习 ↗](https://cloud.tencent.com/edu/learning/course-4767-84818-84854) |
| **CH07** | 交付-做成且验得动（★重点强化） | 10.0% | 80 题（53 / 27，含 40 高阶） | [前往学习 ↗](https://cloud.tencent.com/edu/learning/course-4767-84819-84860) |
| **CH08** | 沉淀-把经验变成组织资产（★重点强化） | 10.5% | 85 题（56 / 29，含 40 高阶） | [前往学习 ↗](https://cloud.tencent.com/edu/learning/course-4767-84820-84865) |
| **CH09** | FDE 养成计划（★重点强化） | 10.0% | 80 题（53 / 27，含 40 高阶） | [前往学习 ↗](https://cloud.tencent.com/edu/learning/course-4767-84821-84872) |
| **CH10** | 安全治理与护栏（★重点强化） | 9.5% | 78 题（51 / 27，含 40 高阶） | [前往学习 ↗](https://cloud.tencent.com/edu/learning/course-4767-84822-84877) |
| **合计** | **10 章 61 个核心小节** | **100%** | **615 题（408 单 / 207 多）** | — |

---

## 🛠️ 技术栈与架构亮点

- **前端**：React 18 + Vite 6 + Tailwind CSS v4 + Lucide Icons + `react-markdown`（GFM 表格/代码高亮渲染）
- **后端**：Node.js 22 + Express 4 + 原生内置 **`node:sqlite`**（WAL 模式，无需任何编译工具链或外部数据库）
- **容器化**：多阶段 `Dockerfile`（`node:22-alpine`），支持 GitHub Actions 自动构建 `linux/amd64` + `linux/arm64` 镜像

---

## 📝 更新日志（Changelog）

### v1.4.0（2026-12-26）— WorkBuddy Code 与新版考点专项

- **题库**增至 615 道。对上一版 76 道题做了修订，另加 15 道新版自编题。旧名称 CodeBuddy 也可以搜到 WorkBuddy Code。
- **知识点**更新 Echo / Delta 交接、WorkBuddy 项目协作、ADP 四种模式、Miora 和 Ardot、复用成本估算。每个核心小节均有单选与多选练习。
- **组卷**修正第 8、10 章分值，分别为 10.5、9.5 分。极速自测的多选改为每卷随机抽五章。短卷仍为 10 单、5 多、30 分钟，按本地规则换算至 100 分。
- **升级**自动识别原装题目，保留手改题、个人进度和模考历史。详见[课程和题库对照](./docs/course-update-2026-12.md)。


### v1.3.0（2026-12-16）— 实战通过证明 · 普尔文蓝旗/返回校准 · 后 5 章 200 题强化

- **🏆 实战通过说明**：README 新增作者借助本系统学习刷题 1 周通过考试的中英文证书（已脱敏打码）及后 5 章重点复习建议。
- **🚩 普尔文考场底部栏 1:1 校准**：按真实普尔文考场体验，将「上一题」按钮精准改为 **「返回」**，在其紧左侧新增标志性 **蓝色小旗子标记按钮**，点击即在左侧竖排题号条同步亮起标记小旗。
- **🔥 后 5 章（CH06–CH10）200 题高阶实战强化**：结合真考中后 5 章考查更深更细的实战规律，精准新增 [advanced_ch06_10.json](./data/advanced_ch06_10.json)（每章 40 题 = 26 单 + 14 多，总题库 600 题），上线专属 **「后5章强化」** 刷题模块与 **「后5章高阶专项考（60 题）」**。

### v1.2.0（2026-12-15）— 精简聚焦 400 题 · 10 套官方比例模拟卷 · 错题移除自由配

- **🧹 去除高阶章节，聚焦官方考纲**：移除冗余的「高阶章节刷题」入口与 400 道超纲高阶题，题库精简回归紧扣官方第 1～10 章考纲的 **400 道精品题库**，备考更聚焦高效。
- **📝 模拟考试扩充至 10 套（`PAPER-01` ~ `PAPER-10`）**：新增 5 套精品全真模拟卷，全部严格按官方 10 章考纲配比（40 单 × 1.5 分 + 20 多 × 2 分 = 100 分）从题库交叉抽取，实现 **400/400 全题库 100% 覆盖**。
- **⚙️ 错题自动移出次数全站可配（1～10 次）**：支持在首页总览、章节刷题栏与错题本三处随时自定义「连续答对 1～10 次自动移出错题本」，不再固定死 2 次；调低阈值时已达标错题即时自动移出。

### v1.1.0（2026-12-13）— 普尔文 1:1 考场 · 题库考场化 · 智能解析同步

- **🖥️ 1:1 复刻普尔文（Prometric / Surpass）真实考场界面**：模拟考试进入全屏沉浸模式，还原居中纯白考场窗体、深炭灰+普尔文蓝双层顶栏、`HH:MM:SS` 倒计时、蓝白胶囊进度条、砖红「完成考试」按钮、左侧带纸张折角（已答）与尖角箭头（当前题）的竖排题号条、`<单选题>/<多选题>` 淡灰题干栏，以及直角粗框与 3px 琥珀金选中高亮，自动隔离全站夜间模式。
- **🗂️ 历次模拟考成绩永久保留与双模式回顾**：历史模考记录查询上限扩展至 500 条；模考大厅新增个人战绩汇总与「试题回顾 / 错题回顾」双直达按钮；复盘页支持「列表总览 / 考场逐题回顾」双视图与知识点一键溯源，首页最近成绩也可点击直达复盘。
- **✍️ 800 题库真实考场化润色**：全库清理 168 道题干与 5 条选项中的「教材 X.X 节 / 第 X 章 / 原文 / 前八章」等出戏表述，保留答案解析中的完整章节溯源。
- **🧠 乱序解析选项字母自动同步**：新增语义级 `remapExplanationOptions`，开启「选项乱序」刷题时自动将解析内的 `A/B/C/D` 同步为当前屏幕字母并理顺并列顺序，同时保护 `B 端`、`路线 A/B`、`团队 C`、`场景 A/B`、`A/B 顺序`、`CI/CD` 等非选项专有名词零误伤。

### v1.0.0（2026-12-13）— 首次开源发布

- **🎉 正式开源**：以 **MIT License** 开源至 `corpdock-ai/tencent-fde-tccp-prep`，公开全部 **800 道题库 JSON**（15 官方模拟样题整理 + 200 基础高频 + 185 场景扩充 + 400 高阶实战）与 **10 章高频考点速记笔记**。
- **🐳 Docker 一键部署**：提供多阶段 `Dockerfile`、`docker-compose.yml` 与 GitHub Actions 自动构建 `linux/amd64` + `linux/arm64` 双架构镜像，挂载空卷首次启动自动完成 800 题与 5 套模拟卷初始化。
- **📚 七大备考模块**：上线学习总览（浅色/夜间双模）、章节知识点、章节刷题、高阶实战刷题、5 套官方蓝图全真模拟卷、智能连对清错错题本与本地题库管理（支持 JSON 批量导入）。

---

## 🤝 参与贡献

欢迎通过 Issue 或 Pull Request 一起完善题库与功能：

- 发现某道题解析有误、存在歧义或考纲有更新，欢迎直接提交 Issue / PR 修正对应 JSON；
- 考完试想回馈社区、补充新场景题或易错多选题，欢迎按上述 JSON 格式提 PR 扩充题库；
- 如果这个项目帮你顺利拿证，欢迎点一颗 **⭐ Star** 让更多正在备考腾讯云 FDE 的同学看到！

---

## corpdock-ai 开源生态

欢迎关注 **[corpdock-ai](https://github.com/corpdock-ai)** 开源组织的全部自托管 AI 基础设施项目：

- **[CorpDock（企坞）](https://github.com/corpdock-ai/corpdock)** — 开源企业级 AI Agent 办公工作台（`Go 1.26` · `React 19` · `pgvector` · 断网容器沙箱 · 飞书/钉钉/企业微信三端融合）
- **[DockBridge（坞桥）](https://github.com/corpdock-ai/dockbridge)** — 100% 开源零 Hook 企业微信自托管无障碍 IM 网关（原生 `Kotlin` · `Go` WebSocket Hub · 多模态 Agent 桥接）
- **[tencent-fde-tccp-prep](https://github.com/corpdock-ai/tencent-fde-tccp-prep)** — 腾讯云人工智能前沿部署工程师（FDE / TCCP）开源刷题与模拟考试系统（615 题全开源 · Docker 一键部署）

---

## 📜 开源协议与免责声明

- 本项目源码、公开题库与整理版笔记均采用 **[MIT License](./LICENSE)** 开源，欢迎自由使用、修改、二次开发与分享。
- **免责声明**：本项目为社区开发者发起的开源学习与刷题辅助工具，**与腾讯云官方无隶属或授权关系**；仓库内不包含腾讯云官方课程逐字原文与官方考场原图，完整课程内容与认证报名请以 [腾讯云培训与认证官网](https://cloud.tencent.com/edu) 为准。
