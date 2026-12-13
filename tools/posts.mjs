import {randomUUID} from 'node:crypto';
import {existsSync, mkdirSync, readFileSync, readdirSync, renameSync, unlinkSync, writeFileSync} from 'node:fs';
import {basename, dirname, extname, join, relative, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseDocument} from 'yaml';
import {mast} from './mast.mjs';
import {archiveFilters, archiveRows, generated, homeCards, prepareArticle, renderPost} from './post-render.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const markdownDir = join(root, 'content/posts');
const legacyDir = join(root, 'content/legacy');
const postsDir = join(root, 'posts');
const descriptors = [['title', '文章标题'], ['author', '作者'], ['date', '发布时间'], ['summary', '摘要']];
const allowedFields = new Set([...descriptors.map(([name]) => name), 'tags']);
const sourceTypes = [[legacyDir, '.html'], [markdownDir, '.md']];

function read(path) {
  return readFileSync(path, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
}

function label(path) {
  const fromRoot = relative(root, path);
  return fromRoot.startsWith('..') ? path : fromRoot.replaceAll('\\', '/');
}

function validSlug(slug) {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 80 ||
      /^(?:index|con|prn|aux|nul|com[1-9]|lpt[1-9])$/.test(slug)) {
    throw new Error(`文件名「${slug}」不可用。请使用小写英文字母、数字或连字符，例如 my-new-post.md。`);
  }
  return slug;
}

function publicationDate(value) {
  const match = /^(\d{4}-\d{2}-\d{2})(?:T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d))?$/.exec(value);
  if (match) {
    const time = Date.parse(value);
    const day = new Date(`${match[1]}T00:00:00Z`);
    if (Number.isFinite(time) && Number.isFinite(day.valueOf()) && day.toISOString().slice(0, 10) === match[1]) return time;
  }
  throw new Error('date（发布时间）必须是有效日期，例如 2026-12-05 或 2026-12-05T18:30:00+08:00。');
}

function parseSource(slug, path, source, legacy) {
  try {
    const match = /^---[ \t]*\n([\s\S]*?)\n---[ \t]*(?:\n|$)/.exec(source);
    if (!match) throw new Error('文件开头需要用两行 --- 包住 YAML 元数据。');
    const frontMatter = parseDocument(match[1], {schema: 'core'});
    if (frontMatter.errors.length) throw new Error(frontMatter.errors[0].message.trim());
    const fields = frontMatter.toJS({maxAliasCount: 0});
    if (!fields || typeof fields !== 'object' || Array.isArray(fields)) throw new Error('元数据应为 YAML 字段列表。');
    for (const field of Object.keys(fields)) {
      if (!allowedFields.has(field)) throw new Error(`未知元数据字段 ${field}。`);
    }
    for (const [field, name] of descriptors) {
      if (typeof fields[field] !== 'string' || !fields[field].trim()) throw new Error(`${field}（${name}）需要填写文字。`);
      fields[field] = fields[field].trim();
    }
    const {tags} = fields;
    if (!Array.isArray(tags) || !tags.length || tags.some(tag => typeof tag !== 'string' || !tag.trim())) {
      throw new Error('tags（标签）需要填写至少一个文字标签。');
    }
    fields.tags = [...new Set(tags.map(tag => tag.trim()))];
    const time = publicationDate(fields.date);

    let body = source.slice(match[0].length).replace(/^(?:[ \t]*\n)+/, '').trimEnd();
    let contents;
    if (legacy) {
      const parts = body.split('\n<!-- post:contents -->\n');
      if (parts.length !== 2) throw new Error('旧文章的正文和目录之间需要一行 <!-- post:contents -->。');
      [body, contents] = parts;
    }
    if (!body.trim()) throw new Error('正文不能为空。');
    return {...fields, slug, path, time, body, contents, legacy};
  } catch (error) {
    throw new Error(`${label(path)} · ${error.message}`);
  }
}

function readSources() {
  const sources = new Map();
  for (const [directory, extension] of sourceTypes) {
    if (!existsSync(directory)) continue;
    for (const item of readdirSync(directory, {withFileTypes: true})) {
      if (extname(item.name).toLowerCase() !== extension) continue;
      const path = join(directory, item.name);
      if (!item.isFile() || extname(item.name) !== extension) throw new Error(`请使用普通的 ${extension} 文件 · ${label(path)}`);
      const slug = validSlug(basename(item.name, extension));
      if (sources.has(slug)) throw new Error(`文章文件名重复 · ${label(path)}`);
      sources.set(slug, parseSource(slug, path, read(path), extension === '.html'));
    }
  }
  return sources;
}

function fillSection(page, section, content) {
  const start = `<!-- posts:${section}:start -->`;
  const end = `<!-- posts:${section}:end -->`;
  const slot = new RegExp(`^( +)${start}\\n[\\s\\S]*?^\\1${end}$`, 'gm');
  if ([...page.matchAll(slot)].length !== 1) throw new Error(`缺少或重复使用 posts:${section} 生成区块。`);
  return page.replace(slot, (_, indent) => `${indent}${start}\n${content.replace(/^.+$/gm, line => indent + line)}\n${indent}${end}`);
}

function planBuild(sources) {
  const articles = [...sources.values()]
    .sort((a, b) => b.time - a.time || a.slug.localeCompare(b.slug, 'en'))
    .map(prepareArticle);
  const footer = read(join(root, 'tools/footer.html')).trimEnd();
  const homeFooter = footer.replace('{{return}}', '<a class="footer-up" href="#home">回到封面</a>');
  const archiveFooter = footer.replace('{{return}}', '<a class="footer-up" href="#top">回到页首</a>');
  const articleFooter = footer.replace('{{return}}', '<a class="footer-archive" href="index.html">文章归档</a>');
  const template = read(join(root, 'tools/post.html')).replace('{{mast}}', mast('reader')).replace('{{footer}}', articleFooter);
  const home = join(root, 'index.html');
  const archive = join(postsDir, 'index.html');
  function page(path, sections) {
    let html = read(path);
    for (const [name, content] of Object.entries(sections)) html = fillSection(html, name, content);
    return [path, html];
  }
  const coverDir = join(root, 'assets/covers');
  const covers = existsSync(coverDir)
    ? new Set(readdirSync(coverDir, {withFileTypes: true}).filter(entry => entry.isFile()).map(entry => entry.name))
    : new Set();
  const tags = new Set(articles.flatMap(post => post.tags));
  const words = articles.reduce((sum, post) => sum + post.words, 0).toLocaleString('zh-CN');
  const outputs = new Map([
    page(home, {mast: mast('home'), home: homeCards(articles), footer: homeFooter}),
    page(archive, {
      mast: mast('archive'),
      totals: `<span><b>${articles.length}</b> 篇文章</span><span><b>${tags.size}</b> 个标签</span><span><b>${words}</b> 字</span>`,
      filters: archiveFilters(articles), archive: archiveRows(articles, covers), footer: archiveFooter
    })
  ]);
  const postFiles = new Map(readdirSync(postsDir, {withFileTypes: true}).map(item => [item.name.toLowerCase(), item]));
  const owned = new Set();
  for (const item of postFiles.values()) {
    if (!item.isFile() || !item.name.endsWith('.html')) continue;
    const path = join(postsDir, item.name);
    if (read(path).startsWith(`<!doctype html>\n${generated}\n`)) owned.add(path);
  }

  for (const post of articles) {
    const filename = `${post.slug}.html`;
    const path = join(postsDir, filename);
    if (postFiles.has(filename) && !owned.has(path) && !post.legacy) {
      throw new Error(`${label(path)} 已存在且由手工维护。请改用其他文件名。`);
    }
    if (postFiles.has(filename) && (!postFiles.get(filename).isFile() || postFiles.get(filename).name !== filename)) {
      throw new Error(`${label(path)} 与现有文件路径冲突。`);
    }
    outputs.set(path, renderPost(template, post, articles));
  }

  const changes = [...outputs].filter(([path, contents]) => {
    try {
      return read(path) !== contents;
    } catch (error) {
      if (error.code === 'ENOENT') return true;
      throw error;
    }
  });
  for (const path of owned) {
    if (!outputs.has(path)) changes.push([path, null]);
  }
  return changes;
}

function replaceFile(path, contents) {
  if (contents === null) {
    unlinkSync(path);
    return;
  }
  const temporary = join(dirname(path), `.post-${randomUUID()}.tmp`);
  writeFileSync(temporary, contents, {flag: 'wx'});
  try {
    renameSync(temporary, path);
  } catch (error) {
    unlinkSync(temporary);
    throw error;
  }
}

function run([command = 'build', argument, ...extra]) {
  if (command === '--help' || command === 'help') {
    console.log('npm run posts -- build | check | upsert <文章.md> | delete <文件名（不含扩展名）>');
    return;
  }
  if (extra.length || !(['build', 'check'].includes(command) && !argument || ['upsert', 'delete'].includes(command) && argument)) {
    throw new Error('用法 · npm run posts -- build | check | upsert <文章.md> | delete <文件名>');
  }

  const sources = readSources();
  let sourceChange;
  if (command === 'upsert') {
    const input = resolve(argument);
    if (extname(input) !== '.md') throw new Error('请提供 .md 文件。');
    const slug = validSlug(basename(input, '.md'));
    if (sources.get(slug)?.legacy) throw new Error(`「${slug}」是旧版 HTML 文章，请编辑 content/legacy/${slug}.html 或使用其他文件名。`);
    const contents = read(input);
    const target = join(markdownDir, `${slug}.md`);
    sources.set(slug, parseSource(slug, input, contents, false));
    if (input !== target) sourceChange = [target, contents.endsWith('\n') ? contents : `${contents}\n`];
  }
  if (command === 'delete') {
    const slug = validSlug(argument);
    const post = sources.get(slug);
    if (!post) throw new Error(`找不到文章「${slug}」。`);
    sourceChange = [post.path, null];
    sources.delete(slug);
  }

  const changes = planBuild(sources);
  if (command === 'check' && changes.length) {
    throw new Error(`以下生成文件需要更新，请运行 npm run posts -- build：\n${changes.map(([path]) => label(path)).join('\n')}`);
  }
  if (sourceChange) {
    mkdirSync(dirname(sourceChange[0]), {recursive: true});
    replaceFile(...sourceChange);
  }
  for (const [path, contents] of changes) {
    replaceFile(path, contents);
    console.log(`${contents === null ? '删除' : '生成'} ${label(path)}`);
  }
  console.log(`${sources.size} 篇文章，${changes.length} 个输出文件${command === 'check' ? '待更新' : '更新'}。`);
}

try {
  run(process.argv.slice(2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
