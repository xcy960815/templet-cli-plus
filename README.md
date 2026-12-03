# templet-cli-plus

现代 Node.js ESM CLI 工具（命令别名 `temp`），内置 Vue 3 组合式项目脚手架（对标 `create-vue`：支持交互式或参数化勾选 TypeScript、Vue Router、Pinia、ESLint + Prettier、Vitest），并集成 Git 仓库代理克隆、批量替换远程地址、端口进程管理与自身更新检查。

[![npm version](https://img.shields.io/npm/v/templet-cli-plus.svg)](https://www.npmjs.com/package/templet-cli-plus)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Node Version](https://img.shields.io/badge/node-%3E%3D20.0.0-brightgreen.svg)](https://nodejs.org/)

## 环境要求

- Node.js `>= 20.0.0`
- pnpm `>= 8.0.0`

## 安装

```bash
pnpm install -g templet-cli-plus
```

或使用 npm：

```bash
npm install -g templet-cli-plus
```

## 命令说明

全局选项（适用于主程序）：

| 选项              | 说明            |
| ----------------- | --------------- |
| `-v`, `--version` | 查看 CLI 版本号 |

### `temp init [projectName]`

交互式创建 Vue 3 项目：可选择项目名称，勾选 TypeScript、Vue Router、Pinia、ESLint + Prettier、Vitest，选择包管理器（`pnpm` / `npm` / `yarn` / `bun`），以及是否初始化 Git 与安装依赖。也可通过下方共用参数预设默认值，或使用 `-y` / `--yes` 跳过交互。

### `temp create [projectName]`

创建 Vue 3 项目：支持通过命令行参数直接生成项目；未传参数或未使用非交互模式时，同样会进入交互配置流程。选项与 `init` 共用（见下表）。

#### `init` 与 `create` 共用参数

| 选项 / 参数           | 说明                                                                      |
| --------------------- | ------------------------------------------------------------------------- |
| `--ts`                | 启用 TypeScript（`vue-tsc` + `tsconfig.json`）                            |
| `--router`            | 启用 Vue Router                                                           |
| `--pinia` / `--store` | 启用 Pinia 状态管理                                                       |
| `--lint`              | 启用 ESLint 9 + Prettier                                                  |
| `--vitest`            | 启用 Vitest + `@vue/test-utils` 单元测试                                  |
| `--all`               | 启用以上全部 5 项特性                                                     |
| `--pm <manager>`      | 指定包管理器（`pnpm` / `npm` / `yarn` / `bun`，默认自动检测当前包管理器） |
| `--no-install`        | 跳过依赖安装                                                              |
| `--git`               | 初始化 Git 仓库                                                           |
| `-y`, `--yes`         | 跳过交互确认，直接使用命令行参数与默认值创建                              |
| `projectName`         | 项目名称（可选；省略时进入交互填写）                                      |

**示例：**

```bash
temp init
temp create my-vue-app --all --pm pnpm -y
temp create my-app --ts --router --store --no-install -y
```

### `temp clone <url> [-p, --proxy <url>]`

克隆 Git 仓库。可通过 `--proxy` 或环境变量 `TEMP_GIT_PROXY` 设置代理前缀；对 GitLab、Gitee 地址会自动跳过代理。

| 参数 / 选项           | 说明                                          |
| --------------------- | --------------------------------------------- |
| `url`                 | Git 仓库地址                                  |
| `-p`, `--proxy <url>` | Git 代理地址（可选，优先于 `TEMP_GIT_PROXY`） |

```bash
temp clone https://github.com/username/repository.git
temp clone https://github.com/username/repository.git --proxy https://mirror.example.com
```

### `temp replace <url>`

批量替换当前目录下所有子 Git 仓库的 `origin` 远程地址。

| 参数  | 说明             |
| ----- | ---------------- |
| `url` | 新的远程仓库地址 |

```bash
temp replace https://github.com/your-username
```

### `temp kill <port>`

查杀占用指定端口（`1`–`65535`）的进程，支持 macOS、Linux 与 Windows。

| 参数   | 说明   |
| ------ | ------ |
| `port` | 端口号 |

```bash
temp kill 8080
```

### `temp update`

检查并将 CLI 更新到 npm 上的最新版本。更新检查仅在执行该命令时进行，不会在其他命令执行前阻塞。

```bash
temp update
```

### `temp help`

查看命令列表与说明。

```bash
temp help
```

## 环境变量

| 变量             | 说明                                                                                |
| ---------------- | ----------------------------------------------------------------------------------- |
| `TEMP_GIT_PROXY` | 可选。未传入 `--proxy` 时使用的默认 Git 代理前缀，例如 `https://mirror.example.com` |

## 本地开发

克隆本仓库并安装依赖后，可使用以下脚本：

| 脚本                 | 说明                                             |
| -------------------- | ------------------------------------------------ |
| `pnpm dev`           | tsup watch 模式                                  |
| `pnpm build`         | 构建，输出至 `dist/cli.js`                       |
| `pnpm link:global`   | 构建并全局注册 `temp` 命令                       |
| `pnpm dev:global`    | 临时全局注册 `temp` 并开启 watch，退出时自动移除 |
| `pnpm unlink:global` | 取消全局 `temp` 链接                             |
| `pnpm typecheck`     | TypeScript 类型检查                              |
| `pnpm lint`          | ESLint 检查                                      |
| `pnpm format:check`  | Prettier 格式校验                                |
| `pnpm test`          | Vitest 单元测试                                  |
| `pnpm test:coverage` | Vitest 单元测试与覆盖率                          |

## 许可证

本项目采用 [MIT](LICENSE) 许可证。

## 作者

**xcy960815**

- GitHub: [@xcy960815](https://github.com/xcy960815)
- Email: [18763006837@163.com](mailto:18763006837@163.com)

## 相关链接

- [GitHub 仓库](https://github.com/xcy960815/templet-cli-plus)
- [问题反馈](https://github.com/xcy960815/templet-cli-plus/issues)
- [npm 包](https://www.npmjs.com/package/templet-cli-plus)
