(() => {
  const form = document.querySelector('.archive-search');
  const input = form.elements.q;
  const clear = form.querySelector('.archive-search-clear');
  const status = document.querySelector('.archive-search-status');
  const list = document.getElementById('archive-results');
  if (!list.querySelector('.archive-entry')) return;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const normalize = text => text.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim();
  const entries = [...list.children].map(row => ({
    row,
    visible: !row.hidden,
    url: row.querySelector('.reading-link').href,
    metadata: normalize([...row.querySelectorAll('h2, .archive-entry-body > p, .post-tags li, time')]
      .map(field => field.textContent).join(' '))
  }));
  const bodies = new Map();
  let timer;
  let revision = 0;
  let renderedResults = false;

  // The archive is the publication list. Read body text from the articles it links to.
  function articleText(url) {
    if (!bodies.has(url)) {
      const request = fetch(url).then(async response => {
        if (!response.ok) throw new Error('Article unavailable');
        const page = document.createElement('template');
        page.innerHTML = await response.text();
        const article = page.content.querySelector('.article-body');
        if (!article) throw new Error('Article body missing');
        return normalize(article.textContent);
      }).catch(error => {
        bodies.delete(url);
        throw error;
      });
      bodies.set(url, request);
    }
    return bodies.get(url);
  }

  function settleList() {
    list.hidden = entries.every(entry => entry.row.hidden);
  }

  function showRow(entry, visible, animate) {
    if (entry.visible === visible) return;
    entry.visible = visible;
    const {row} = entry;
    const from = animate && {
      height: `${row.getBoundingClientRect().height}px`,
      opacity: row.hidden ? 0 : getComputedStyle(row).opacity
    };
    entry.animation?.cancel();
    entry.animation = undefined;
    row.inert = !visible;

    if (!animate) {
      row.hidden = !visible;
      return;
    }

    row.hidden = false;
    const to = {height: visible ? `${row.getBoundingClientRect().height}px` : '0px', opacity: visible ? 1 : 0};
    const animation = row.animate([from, to].map(frame => ({...frame, overflow: 'clip'})), {
      duration: 220, easing: 'cubic-bezier(.22, .75, .25, 1)', fill: 'both'
    });
    entry.animation = animation;
    animation.onfinish = () => {
      if (entry.animation !== animation) return;
      row.hidden = !visible;
      entry.animation = undefined;
      animation.cancel();
      settleList();
    };
  }

  function showResults(matches, message) {
    const animate = renderedResults && !reducedMotion.matches;
    if (matches.some(Boolean)) list.hidden = false;
    matches.forEach((match, index) => showRow(entries[index], match, animate));
    renderedResults = true;
    settleList();
    list.removeAttribute('aria-busy');
    status.textContent = message;
  }

  async function search() {
    clearTimeout(timer);
    const request = ++revision;
    const query = input.value.trim();
    const url = new URL(location.href);
    if (query) url.searchParams.set('q', query);
    else url.searchParams.delete('q');
    if (url.href !== location.href) history.replaceState(history.state, '', url);
    clear.hidden = !input.value;

    const terms = normalize(query).split(' ').filter(Boolean);
    const missing = entries.map(({metadata}) => terms.filter(term => !metadata.includes(term)));
    const matches = missing.map(needed => !needed.length);
    if (!terms.length) {
      showResults(matches, '');
      return;
    }

    let incomplete = false;
    if (!matches.every(Boolean)) {
      list.setAttribute('aria-busy', 'true');
      status.textContent = '正在搜索正文…';
      const results = await Promise.allSettled(entries.map(({url}, index) => matches[index] ? '' : articleText(url)));
      if (request !== revision) return;
      results.forEach((result, index) => {
        if (result.status === 'rejected') incomplete = true;
        else matches[index] = missing[index].every(term => result.value.includes(term));
      });
    }

    const count = matches.filter(Boolean).length;
    const message = count ? `找到 ${count} 篇文章` : '没有找到匹配的文章。试试更短的关键词。';
    showResults(matches, incomplete ? message + ' 部分正文暂时无法搜索。' : message);
  }

  function scheduleSearch(event) {
    clearTimeout(timer);
    revision++;
    clear.hidden = !input.value;
    if (!event.isComposing) timer = setTimeout(search, 160);
  }

  function readQuery() {
    input.value = new URL(location.href).searchParams.get('q') || '';
    search();
  }

  input.addEventListener('input', scheduleSearch);
  input.addEventListener('compositionend', scheduleSearch);
  form.addEventListener('submit', event => {
    event.preventDefault();
    search();
  });
  clear.addEventListener('click', () => {
    input.value = '';
    input.focus();
    search();
  });
  window.addEventListener('popstate', readQuery);
  reducedMotion.addEventListener('change', () => {
    if (reducedMotion.matches) entries.forEach(entry => entry.animation?.finish());
  });
  form.hidden = false;
  readQuery();
})();
