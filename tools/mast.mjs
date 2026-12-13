const sections = [
  ['about', '关于'], ['skills', '技能'], ['projects', '项目'],
  ['experience', '经历'], ['articles', '文章'], ['contact', '联系']
];

// Render real links at publication time, including the reader's mobile return action.
export function mast(page) {
  const home = page === 'home';
  const reader = page === 'reader';
  const root = home ? '' : '../index.html';
  const archive = home ? 'posts/index.html' : 'index.html';
  function links(mobile) {
    return sections.map(([id, label]) => {
      const isArchive = mobile && id === 'articles';
      const href = isArchive ? archive : root + '#' + id;
      const current = isArchive && !home ? ' aria-current="' + (reader ? 'location' : 'page') + '"' : '';
      return `<a href="${href}"${current}>${label}</a>`;
    }).join('\n    ');
  }
  const identity = `<a class="identity mast-identity" href="${root}#home" aria-label="Kastorice's Blog，回到首页">
      <img class="mast-portrait portrait-badge" src="${home ? '' : '../'}assets/hu-tao-avatar.jpg" width="420" height="421" alt="">
      <span class="identity-name" lang="en">Kastorice's <span>Blog</span></span>
    </a>`;
  const brand = reader ? `<div class="reader-nav-identity">
    ${identity}
    <a class="article-return mast-archive-return" href="index.html" inert><span class="article-return-icon" aria-hidden="true"></span>返回文章归档</a>
  </div>` : identity;
  const progress = reader ? '\n  <progress class="reading-progress" aria-label="文章阅读进度" max="100" value="0" hidden></progress>' : '';
  return `<header class="folio-mast${home ? '' : ' folio-mast--pinned'}">
  ${brand}
  <nav class="desktop-index" aria-label="主导航">
    ${links(false)}
  </nav>
  <a class="mast-articles" href="${archive}"${page === 'archive' ? ' aria-current="page"' : ''} aria-label="文章归档">
    <span class="mast-articles-full">文章归档</span><span class="mast-articles-short">归档</span>
  </a>
  <button type="button" class="index-toggle" aria-controls="mobile-index" aria-expanded="false" hidden>菜单<span class="index-icon" aria-hidden="true"></span></button>${progress}
</header>
<nav hidden class="mobile-index" id="mobile-index" aria-label="站点菜单">
    ${links(true)}
</nav>`;
}
