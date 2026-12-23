# mc-monitor

[English](./README.md) · [中文](./README.zh-CN.md)

> ⚠️ **Internal use only.** This project is built for our private Minecraft
> server and is not intended to be installed by external users.

A small Next.js dashboard that pulls live data from a Minecraft server and
renders it as a single-page status board. It follows the system color scheme
and supports three languages (中文 / English / 日本語) from the navbar.

## What it shows

| Panel | Source |
|---|---|
| **Server status** — current player count and names | The Mod's `/players` endpoint, derived from `MOD_METRICS_URL` |
| **Installation** — Minecraft version, NeoForge installer, and client pack | Latest GitHub release and its `modpack-manifest.json` |
| **Server metrics (mc-exporter)** — TPS, memory, dimensions, etc. | `MC_EXPORTER_URL` |
| **Mod metrics** — metrics exposed by `mc-server-enhanced-mod` | `MOD_METRICS_URL` |
| **Logistics network storage** — network filter, inventory ranking, and searchable item table | `MOD_METRICS_URL` |
| **Item stock history** — select an item to see its trend and 24-hour net change | `PROM_URL` (optional) |
| **Player activity** — seven-day timeline with a 15-minute initial view and overlapping sessions highlighted | `PROM_URL` (optional) |

## Architecture

```
Browser ──► fetchExporterMetrics()  ──► MC_EXPORTER_URL (Prometheus text)
        ──► fetchModMetrics()       ──► MOD_METRICS_URL (Prometheus text)
        ──► history server actions ──► PROM_URL/api/v1/query_range (JSON)
        ──► getMinecraftInfo()    ──► reads the latest GitHub release and manifest
                                  └─► fetches the sibling /players endpoint (JSON)
```

mc-monitor caches recent metrics in memory. Prometheus stores the history.
Without `PROM_URL`, the live inventory remains available. Stock history gaps
indicate missing samples. Player activity shows observed one-minute intervals.
Scroll to zoom, drag to move along the timeline, or select a bar to see its date and time.
The overview shows when players were online. On a phone, drag to move and use the zoom buttons.

## Quick start

The monitor reads `modpack-manifest.json` from the latest GitHub release for
Minecraft and NeoForge versions and the client and server mod lists. The
download links point to that release's client ZIP and the matching NeoForge
installer. For older releases, the tagged `packspec.json` supplies version
information.

### 1. Run with Docker

```bash
docker run -d \
  --name mc-monitor \
  -p 3000:3000 \
  -e MC_EXPORTER_URL=http://minecraft-exporter:9150/metrics \
  -e MOD_METRICS_URL=http://minecraft:25585/metrics \
  -e PROM_URL=http://prometheus:9090 \
  ghcr.io/<your-org>/mc-monitor:latest
```

`docker-compose` example:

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

### 2. Local development

```bash
bun install --frozen-lockfile
cp .env.example .env.local      # then edit
bun run dev                    # http://localhost:3000
```

## Environment variables

| Name | Required | Default | Description |
|---|---|---|---|
| `MC_MODPACK_REPOSITORY` | no | `orangeboyChen/homelab-minecraft-modpack` | Public GitHub repository containing the release manifest and client ZIP. |
| `MC_EXPORTER_URL` | yes | — | Full URL to `heathcliff26/minecraft-exporter`'s `/metrics` endpoint. |
| `MOD_METRICS_URL` | yes | — | Full URL to the mod's `/metrics` endpoint. The player card reads the sibling `/players` endpoint and requires a Mod version that provides it. |
| `PROM_URL` | no | — | Base URL of a Prometheus instance for item history and player activity. |

## Tech stack

- Bun for package management, builds, and the production server
- Next.js 16 (`output: 'standalone'`)
- HeroUI v3 + Tailwind CSS (responsive layouts and light/dark themes)
- Lightweight in-repo i18n (zh / en / ja, no extra runtime dependencies)
- Custom Prometheus text-format parser and Apache ECharts inventory charts
- ESLint configuration in [`eslint.config.ts`](./eslint.config.ts)

## Project layout

```
app/
  actions/metrics.ts                         # metrics and history server actions
  i18n/                                       # message catalog + provider
  lib/                                        # prom-parser + hooks
  action.tsx                                  # server-side data aggregation
  main-client-page.tsx                        # dashboard composition
components/
  charts/                                     # metric bars and inventory charts
  dashboard/                                  # status / info / metrics / storage / history
  navbar.tsx, language-switch.tsx
```

## Publish an image

Open **Actions → Release mc-monitor → Run workflow** and select `main`.
Enter an exact version such as `v0.0.4`, or leave the version blank and
select `patch` (default), `minor`, or `major` to increment the latest stable
tag. The exact version takes priority and must be newer than the latest stable
tag.

The workflow builds and verifies the multi-architecture GHCR image under the
version and `latest` tags, then creates the Git tag and GitHub Release for the
commit used to build the image.
