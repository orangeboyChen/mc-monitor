# mc-monitor

[English](./README.md) · [中文](./README.zh-CN.md)

> ⚠️ **仅供内部使用。** 本项目是为我们自己的 Minecraft 服务器搭建的内部监控面板，不面向外部用户分发。

一个基于 Next.js 的小型仪表盘，从 Minecraft 服务器拉取实时数据并以单页方式展示。浅色和深色主题跟随系统，语言可在导航栏选择中文、English 或日本語。

## 展示的内容

| 面板 | 数据来源 |
|---|---|
| **服务器状态** — 当前在线人数和名单 | Mod 的 `/players` 端点，地址由 `MOD_METRICS_URL` 推导 |
| **安装** — Minecraft 版本、NeoForge 安装器和客户端整合包 | 最新 GitHub Release 和它的 `modpack-manifest.json` |
| **服务器指标（mc-exporter）** — TPS、内存、维度等 | `MC_EXPORTER_URL` |
| **Mod 指标** — `mc-server-enhanced-mod` 暴露的指标 | `MOD_METRICS_URL` |
| **物流网络库存** — 网络筛选、库存排行和可搜索物品表 | `MOD_METRICS_URL` |
| **单品库存趋势** — 选择物品查看库存变化和 24 小时净变化 | `PROM_URL`（可选） |
| **玩家在线时段** — 近七天甘特图，默认显示 15 分钟，高亮多人在线的重叠区间 | `PROM_URL`（可选） |

## 架构

```
浏览器 ──► fetchExporterMetrics() ──► MC_EXPORTER_URL（Prometheus 文本）
       ──► fetchModMetrics()      ──► MOD_METRICS_URL（Prometheus 文本）
       ──► 历史查询 Server Actions ──► PROM_URL/api/v1/query_range（JSON）
       ──► getMinecraftInfo()    ──► 读取最新 GitHub Release 和元数据
                                 └─► 调用同级的 /players 端点 (JSON)
```

mc-monitor 在内存中缓存最新指标，历史数据由 Prometheus 保存。未设置
`PROM_URL` 时仍可查看实时库存。库存曲线断开表示缺少采样，在线时段按一分钟的粒度采样。
甘特图支持滚轮缩放、拖动平移和点击色条查看起止时间。底部概览标出有玩家在线的区间，手机上可以拖动时间轴并使用缩放按钮。

## 快速开始

监控服务从最新 Release 的 `modpack-manifest.json` 读取 Minecraft 和 NeoForge
版本，以及客户端和服务端的 Mod 清单。安装链接指向同一 Release 的客户端 ZIP
和对应版本的 NeoForge 安装器。较旧的 Release 仍可从对应标签的 `packspec.json`
读取版本。

### 1. 使用 Docker 运行

```bash
docker run -d \
  --name mc-monitor \
  -p 3000:3000 \
  -e MC_EXPORTER_URL=http://minecraft-exporter:9150/metrics \
  -e MOD_METRICS_URL=http://minecraft:25585/metrics \
  -e PROM_URL=http://prometheus:9090 \
  ghcr.io/<your-org>/mc-monitor:latest
```

`docker-compose` 示例：

```yaml
services:
  mc-monitor:
    image: ghcr.io/<your-org>/mc-monitor:latest
    ports: ['3000:3000']
    environment:
      MC_EXPORTER_URL: http://minecraft-exporter:9150/metrics
      MOD_METRICS_URL: http://minecraft:25585/metrics
      PROM_URL: http://prometheus:9090
```

### 2. 本地开发

```bash
bun install --frozen-lockfile
cp .env.example .env.local      # 然后按需修改
bun run dev                    # http://localhost:3000
```

## 环境变量

| 名称 | 必填 | 默认值 | 说明 |
|---|---|---|---|
| `MC_MODPACK_REPOSITORY` | 否 | `orangeboyChen/homelab-minecraft-modpack` | 提供整合包元数据和客户端 ZIP 的公开 GitHub 仓库。 |
| `MC_EXPORTER_URL` | 是 | — | `heathcliff26/minecraft-exporter` 的 `/metrics` 端点完整 URL。 |
| `MOD_METRICS_URL` | 是 | — | Mod 自身暴露的 `/metrics` 端点完整 URL。在线玩家卡片读取同级的 `/players`，需要安装提供该端点的 Mod 版本。 |
| `PROM_URL` | 否 | — | 提供单品历史和玩家在线时段的 Prometheus 实例地址。 |

## 技术栈

- 使用 Bun 安装依赖、构建并运行生产服务
- Next.js 16（`output: 'standalone'`）
- HeroUI v3 + Tailwind CSS（响应式布局，支持浅色和深色）
- 仓库内置轻量 i18n（zh / en / ja，零运行时依赖）
- 自实现的 Prometheus 文本格式解析器及 Apache ECharts 库存图表
- ESLint 配置见 [`eslint.config.ts`](./eslint.config.ts)

## 项目结构

```
app/
  actions/metrics.ts                         # 指标及历史查询 Server Actions
  i18n/                                       # 文案表 + Provider
  lib/                                        # prom-parser + hooks
  action.tsx                                  # 服务端数据聚合
  main-client-page.tsx                        # 仪表盘组合
components/
  charts/                                     # 指标柱状图和库存图表
  dashboard/                                  # status / info / metrics / storage / history
  navbar.tsx, language-switch.tsx
```

## 发布镜像

打开 **Actions → Release mc-monitor → Run workflow**，选择 `main`。
可以填写 `v0.0.4` 这样的明确版本，也可以留空，选择 `patch`（默认）、
`minor` 或 `major`，按现有最高稳定标签递增。填写明确版本时，它优先，
且必须高于现有最高稳定标签。

流程先构建并验证 GHCR 上带版本号和 `latest` 标签的多架构镜像，再为构建所用
提交创建 Git 标签和 GitHub Release。
