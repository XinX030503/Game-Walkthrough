---
title: 博客维护指南
published: 2026-11-18
updated: 2026-12-28
description: Astro 与 Firefly 博客的写作、本地预览和发布简明指南。
tags: [博客, Astro, Cloudflare Pages]
category: 博客
pinned: false
draft: false
---

这份简明指南适用于使用 Astro、Firefly 和 Cloudflare Pages 的博客，涵盖写作、预览和发布。

## 写文章

在 `site/src/content/posts/` 新建 Markdown 文件，文件名建议用英文小写和连字符。文章开头填写 `title`、`published` 和 `description`，并按需设置分类、标签和封面。

图片可以放进 `site/public/assets/posts/`，在文章中用 `/assets/posts/图片名` 引用。已发布的文章改文件名会改变网址，有外链时记得为旧网址添加重定向。

`draft: true` 可以让文章不出现在生产构建中。未准备公开的草稿和素材请留在本地，公开仓库里的文件即使未发布也能被看到。

## 本地预览

在仓库根目录打开终端，运行以下命令。第一次使用或依赖变化时需要安装依赖。

```sh
cd site
pnpm install
pnpm dev
```

打开终端显示的本地地址，检查文章排版、图片和手机端效果。改动主题或布局时，也可以运行 `pnpm build` 检查生产构建。

## 发布

1. 本地预览并确认本次改动。
2. 用 `git status` 和 `git diff` 检查改动，只暂存本次确认发布的文件。提交前用 `git diff --cached` 核对暂存内容。
3. 提交并推送到生产分支，Cloudflare Pages 会从 GitHub 获取源码并自动构建。
4. 等待部署完成，打开线上页面确认效果。如果构建失败，先查看构建日志。

密码、密钥和访问令牌请保存在专用的密钥设置中，避免写入文章、公开仓库或会打包给浏览器的代码。

## 常用修改位置

| 内容 | 路径 |
| --- | --- |
| 文章 | `site/src/content/posts/` |
| 关于页 | `site/src/content/spec/about.md` |
| 标题、主题、壁纸和评论配置 | `site/src/config/` |
| 静态图片 | `site/public/assets/` |
