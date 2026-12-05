(() => {
    const article = document.querySelector('.article-body');
    const mast = document.querySelector('.folio-mast');
    const progress = mast.querySelector('.reading-progress');
    const titleArchiveLink = document.querySelector('.article-kicker .article-return');
    const homeLink = mast.querySelector('.mast-identity');
    const mastArchiveLink = mast.querySelector('.mast-archive-return');
    const mobileNav = matchMedia('(max-width: 850px)');
    const contents = document.querySelector('.contents .rail-scroll');
    const percent = document.querySelector('.contents .progress-label');
    const links = [...contents.querySelectorAll('a')];
    const headings = links.map(link => document.getElementById(decodeURIComponent(link.hash.slice(1))));
    const wideLayout = matchMedia('(min-width: 68rem)');
    const archiveLink = document.querySelector('.reader-archive .rail-heading a');
    const archiveList = document.querySelector('.reader-archive-list');
    const archiveCount = document.querySelector('.archive-count');

    const noHover = matchMedia('(hover: none)');
    let touchedHeading = null;
    document.addEventListener('click', event => {
        if (!(event.target instanceof Element)) return;
        const touch = event.pointerType === 'touch' || event.pointerType === 'pen'
            || (!event.pointerType && noHover.matches);
        const heading = touch && !event.target.closest('a, button')
            ? event.target.closest('.article-body :is(h2, h3, h4, h5, h6)')
            : null;
        const next = heading === touchedHeading ? null : heading;
        if (next === touchedHeading) return;
        touchedHeading?.removeAttribute('data-touched');
        touchedHeading = next;
        touchedHeading?.setAttribute('data-touched', '');
    });

    const counter = document.querySelector('.word-count[hidden]');
    if (counter) {
        const text = document.createTreeWalker(article, NodeFilter.SHOW_TEXT, node =>
            node.parentElement.closest('pre') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT
        );
        const prose = [];
        while (text.nextNode()) prose.push(text.currentNode.data);
        const words = prose.join('').match(/\p{Script=Han}|[a-zA-Z0-9]+(?:['’][a-zA-Z0-9]+)*/gu) || [];
        counter.textContent = words.length.toLocaleString('zh-CN') + ' 字';
        counter.title = '正文按汉字、英文单词和数字串计数，略去代码块、空白和标点。';
        counter.hidden = false;
    }

    let loadingArchive = false;
    const archiveMonths = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    async function loadArchive() {
        if (!wideLayout.matches || !archiveList.hidden || loadingArchive) return;
        loadingArchive = true;
        try {
            const response = await fetch(archiveLink.href);
            if (!response.ok) return;
            const archive = document.createElement('template');
            archive.innerHTML = await response.text();
            const rows = document.createDocumentFragment();
            const entries = archive.content.querySelectorAll('.archive-list .archive-entry');
            let yearList;
            let currentYear;
            for (const entry of entries) {
                const published = entry.querySelector('time')?.dateTime;
                const [year, month, day] = published?.split('-') ?? [];
                const yearLabel = year || '日期未定';
                if (yearLabel !== currentYear) {
                    const label = document.createElement('h3');
                    label.className = 'archive-year';
                    label.textContent = yearLabel;
                    yearList = document.createElement('ol');
                    yearList.className = 'rail-index';
                    yearList.setAttribute('role', 'list');
                    yearList.setAttribute('aria-label', yearLabel);
                    rows.append(label, yearList);
                    currentYear = yearLabel;
                }
                const row = document.createElement('li');
                const link = document.createElement('a');
                const entryLink = entry.querySelector('.archive-entry-link, .reading-link');
                link.href = new URL(entryLink.getAttribute('href'), response.url).href;
                const date = document.createElement('time');
                date.className = 'rail-date';
                const monthLabel = archiveMonths[Number(month) - 1];
                if (monthLabel && /^\d{2}$/.test(day)) {
                    date.dateTime = published;
                    const monthText = document.createElement('span');
                    monthText.lang = 'en';
                    monthText.textContent = monthLabel;
                    const dayText = document.createElement('span');
                    dayText.textContent = day;
                    date.append(monthText, ' ', dayText);
                }
                const title = document.createElement('span');
                title.textContent = entry.querySelector('h2').textContent;
                link.append(date, title);
                if (link.pathname === location.pathname) link.setAttribute('aria-current', 'page');
                row.append(link);
                yearList.append(row);
            }
            archiveList.replaceChildren(rows);
            archiveList.hidden = archiveCount.hidden = !entries.length;
            archiveCount.textContent = String(entries.length).padStart(3, '0');
        } catch {
            // The link in the panel heading still opens the full archive.
        } finally {
            loadingArchive = false;
        }
    }
    wideLayout.addEventListener('change', loadArchive);
    loadArchive();

    let current = -1;
    let lastPercent = -1;
    let frame = 0;
    let geometry;
    function keepActiveVisible(link) {
        const item = link.getBoundingClientRect();
        const viewport = contents.getBoundingClientRect();
        if (item.top < viewport.top) contents.scrollTop += item.top - viewport.top;
        else if (item.bottom > viewport.bottom) contents.scrollTop += item.bottom - viewport.bottom;
    }

    function updatePosition() {
        frame = 0;
        const y = window.scrollY;
        if (!geometry) {
            const bounds = article.getBoundingClientRect();
            const headerHeight = mast.offsetHeight + progress.offsetHeight;
            geometry = {
                start: bounds.top + y - headerHeight,
                distance: Math.max(1, bounds.height - innerHeight + headerHeight),
                returnAt: mobileNav.matches ? titleArchiveLink.getBoundingClientRect().bottom + y - headerHeight : Infinity,
                chapterStarts: wideLayout.matches
                    ? headings.map(heading => heading.getBoundingClientRect().top + y - headerHeight - 36)
                    : []
            };
        }
        const showArchive = y >= geometry.returnAt;
        if (homeLink.inert !== showArchive) {
            const nextLink = showArchive ? mastArchiveLink : homeLink;
            const previousLink = showArchive ? homeLink : mastArchiveLink;
            nextLink.inert = false;
            if (document.activeElement === previousLink) nextLink.focus({preventScroll: true});
            previousLink.inert = true;
        }
        const fraction = Math.max(0, Math.min(1, (y - geometry.start) / geometry.distance));
        let index = -1;
        const starts = geometry.chapterStarts;
        if (fraction === 1) index = starts.length - 1;
        else {
            for (let i = 0; i < starts.length && starts[i] <= y; i++) index = i;
        }
        if (current !== index) {
            links[current]?.removeAttribute('aria-current');
            if (index >= 0) {
                links[index].setAttribute('aria-current', 'location');
                keepActiveVisible(links[index]);
            }
            current = index;
        }
        const value = Math.round(fraction * 100);
        if (value !== lastPercent) {
            progress.value = value;
            percent.textContent = value + '%';
            lastPercent = value;
        }
    }
    function scheduleUpdate() {
        if (!frame) frame = requestAnimationFrame(updatePosition);
    }
    function invalidatePosition() {
        geometry = undefined;
        scheduleUpdate();
    }
    progress.hidden = false;
    percent.hidden = false;
    updatePosition();
    window.addEventListener('scroll', scheduleUpdate, {passive: true});
    window.addEventListener('resize', invalidatePosition);
    window.addEventListener('pageshow', invalidatePosition);
    document.fonts?.addEventListener('loadingdone', invalidatePosition);
    if (window.ResizeObserver) {
        const readerLayout = new ResizeObserver(invalidatePosition);
        for (const element of [document.querySelector('main'), article, mast]) readerLayout.observe(element);
    }
})();
