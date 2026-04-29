# 数据上传页面

参考 Datawrapper 上传界面的 React + Tailwind CSS 项目，支持测试环境和生产环境。

## 技术栈

- React 18
- Vite 5
- Tailwind CSS 3

## 环境说明

| 环境 | 命令 | 说明 |
|------|------|------|
| 开发 | `npm run dev` | 本地开发，默认 development |
| 测试 | `npm run build:test` | 构建测试环境包 |
| 生产 | `npm run build` | 构建生产环境包 |

## 环境变量

- `.env` - 开发环境
- `.env.test` - 测试环境
- `.env.production` - 生产环境

主要变量：`VITE_APP_ENV`、`VITE_APP_TITLE`、`VITE_API_BASE_URL`

## 快速开始

```bash
# 安装依赖
npm install

# 开发
npm run dev

# 构建测试环境
npm run build:test

# 构建生产环境
npm run build

# 预览构建结果
npm run preview
```

## 项目结构

```
src/
├── config/
│   └── env.js           # 环境配置
├── components/
│   ├── StepIndicator/   # 步骤指示器
│   ├── DataInputArea/   # 数据输入框
│   ├── UploadOptions/   # 上传方式选择（仅本地文件）
│   ├── EnvironmentBadge/      # 环境标签
│   └── UploadPage/      # 上传主页面
├── App.jsx
├── main.jsx
└── index.css
```
