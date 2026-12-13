(() => {
  const form = document.querySelector('.archive-search');
  const input = form.elements.q;
  const clear = form.querySelector('.archive-search-clear');
  const reset = document.querySelector('.archive-reset');
  const status = document.querySelector('.archive-search-status');
  const list = document.getElementById('archive-results');
  const filters = document.getElementById('archive-tags');
  const filterToggle = document.querySelector('.archive-filter-toggle');
  if (!filters) return;
  const filterButtons = [...filters.querySelectorAll('button[data-tag]')];
  const availableTags = new Set(filterButtons.map(button => button.dataset.tag).filter(Boolean));
  const selectedTags = new Set();
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const normalize = text => text.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim();
  const entries = [...list.children].flatMap(row => {
    const link = row.querySelector('.archive-entry-link');
    if (!link) return [];
    return [{
      row,
      visible: !row.hidden,
      url: link.href,
      title: normalize(link.querySelector('h2').textContent),
      tags: new Set([...link.querySelectorAll('.post-tags li[data-tag]')].map(tag => tag.dataset.tag))
    }];
  });
  if (!entries.length) return;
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

  function updateToggle() {
    if (!filterToggle) return;
    const open = filterToggle.getAttribute('aria-expanded') === 'true';
    const count = selectedTags.size;
    filterToggle.querySelector('.archive-filter-toggle-label').textContent = open ? '收起' : '筛选';
    filterToggle.dataset.count = count || '';
    const action = open ? '收起标签筛选' : '筛选标签';
    filterToggle.setAttribute('aria-label', count ? `${action}，已选 ${count} 项` : action);
  }

  function updateFilterButtons() {
    updateToggle();
    for (const button of filterButtons) {
      const {tag} = button.dataset;
      button.setAttribute('aria-pressed', String(tag ? selectedTags.has(tag) : selectedTags.size === 0));
    }
  }

  async function search(pushHistory = false) {
    clearTimeout(timer);
    const request = ++revision;
    const query = input.value.trim();
    const url = new URL(location.href);
    if (query) url.searchParams.set('q', query);
    else url.searchParams.delete('q');
    url.searchParams.delete('tag');
    for (const tag of selectedTags) url.searchParams.append('tag', tag);
    if (url.href !== location.href) {
      history[pushHistory ? 'pushState' : 'replaceState'](history.state, '', url);
    }
    clear.hidden = !input.value;
    if (reset) reset.hidden = !query && !selectedTags.size;

    const terms = normalize(query).split(' ').filter(Boolean);
    const activeTags = [...selectedTags];
    const pending = [];
    const matches = entries.map(({url, title, tags}, index) => {
      if (activeTags.length && !activeTags.some(tag => tags.has(tag))) return false;
      const missing = terms.filter(term => !title.includes(term));
      if (missing.length) pending.push({index, url, missing});
      return !missing.length;
    });

    let incomplete = false;
    if (pending.length) {
      list.setAttribute('aria-busy', 'true');
      status.textContent = '正在搜索正文…';
      const results = await Promise.allSettled(pending.map(({url}) => articleText(url)));
      if (request !== revision) return;
      results.forEach((result, offset) => {
        const {index, missing} = pending[offset];
        if (result.status === 'rejected') incomplete = true;
        else matches[index] = missing.every(term => result.value.includes(term));
      });
    }

    const count = matches.filter(Boolean).length;
    const message = query || activeTags.length
      ? (count ? `找到 ${count} 篇文章` : '没有找到匹配的文章。试试更短的关键词。')
      : '';
    showResults(matches, incomplete ? message + ' 部分正文暂时无法搜索。' : message);
  }

  function scheduleSearch(event) {
    clearTimeout(timer);
    revision++;
    clear.hidden = !input.value;
    if (!event.isComposing) timer = setTimeout(search, 160);
  }

  function readQuery() {
    const {searchParams} = new URL(location.href);
    input.value = searchParams.get('q') || '';
    selectedTags.clear();
    for (const tag of searchParams.getAll('tag')) {
      if (availableTags.has(tag)) selectedTags.add(tag);
    }
    updateFilterButtons();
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
  reset?.addEventListener('click', () => {
    selectedTags.clear();
    input.value = '';
    updateFilterButtons();
    input.focus({preventScroll: true});
    search(true);
  });
  for (const button of filterButtons) {
    button.addEventListener('click', () => {
      const {tag} = button.dataset;
      if (!tag) selectedTags.clear();
      else if (!selectedTags.delete(tag)) selectedTags.add(tag);
      updateFilterButtons();
      search(true);
    });
  }
  window.addEventListener('popstate', readQuery);
  reducedMotion.addEventListener('change', () => {
    if (reducedMotion.matches) entries.forEach(entry => entry.animation?.finish());
  });
  form.hidden = false;
  if (filterToggle) {
    const animatedPanel = filters.classList.contains('archive-filter-panel');
    filterToggle.addEventListener('click', () => {
      const open = filterToggle.getAttribute('aria-expanded') === 'false';
      if (animatedPanel) filters.inert = !open;
      else filters.hidden = !open;
      filterToggle.setAttribute('aria-expanded', String(open));
      updateToggle();
    });
    if (animatedPanel) filters.hidden = false;
    filterToggle.hidden = false;
  } else {
    filters.hidden = false;
  }
  readQuery();
})();
