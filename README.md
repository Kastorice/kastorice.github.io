This is my web!!!
Click [here](https://kastorice.github.io) to visit it.

## 在 GitHub 网页管理文章

复制一份[文章模板](content/post-template.md)，保存为 UTF-8 的 `.md` 文件。填写开头 `---` 之间的标题、标签、作者、日期和摘要。日期使用 `YYYY-MM-DD`。文件名去掉 `.md` 后就是文章网址的一部分，例如 `my-first-post.md` 对应 `/posts/my-first-post.html`。修改标题时可以保留原文件名，让已有链接继续有效。完整写法可参考[《这个网站是怎么做出来的？从一张胡桃海报到一篇 Markdown》](content/posts/how-this-site-was-built.md)。

| 操作 | 在 GitHub 网页上怎么做 |
| --- | --- |
| 新建 | 打开 `content/posts/`，点 **Add file → Upload files** 上传 Markdown，然后提交到 `main`。 |
| 修改 | 打开对应的 `.md`，点编辑按钮并提交修改。 |
| 删除 | 打开对应的 `.md`，从菜单选择 **Delete file**，再提交删除。 |

提交到 `main` 后，**Actions → Publish blog** 会把文章生成到 `posts/`，同步首页最新三篇、归档条目及标签计数、字数和详情页的「所有文章」，再发布到 GitHub Pages。可以在同一页查看进度，或用 **Run workflow** 手动重跑。如果内容校验失败，先查看运行日志中的文件名和错误信息，再修改对应源文件。

仓库的 GitHub Pages 使用 **Deploy from a branch → main → /(root)**。发布流程写入生成的文件后，会请求 GitHub Pages 构建该提交。

`content/legacy/` 存放原有文章的 HTML 源稿。修改或删除这些文章时操作对应的源稿。`posts/` 下的文章页面与归档由程序生成。

归档页会自动配图。想指定题图时，把同名的 `.webp`、`.png`、`.jpg` 或 `.jpeg` 图片放到 `assets/covers/`，例如 `my-first-post.md` 对应 `assets/covers/my-first-post.webp`。桌面端按 8∶5 展示，手机端会从中心裁切，适合把主体放在画面中间。

## 在本地管理文章

在仓库根目录下使用 Node.js 24，第一次运行时安装依赖。

```sh
npm ci
npm run posts -- upsert "/path/to/my-first-post.md"
npm run posts -- delete my-first-post
npm run posts -- build
npm run posts -- check
```

- `upsert` 导入 Markdown 并重新生成页面。同名文件会更新现有文章。
- `delete` 按文件名去掉后缀的部分删除源稿，并同步移除网页及列表项。
- `build` 用于手动编辑 `content/` 后重新生成页面。
- `check` 检查现有页面是否与源稿一致。

在本地确认后，将源稿与生成的页面一起提交并推送到 `main`。
