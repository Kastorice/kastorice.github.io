(() => {
    const article = document.querySelector('.article-body');
    const strip = document.querySelector('.reader-strip');
    const details = document.querySelector('.contents details');
    const headingLabel = strip.querySelector('.current-heading');
    const progress = strip.querySelector('progress');
    const percent = strip.querySelector('.progress-label');
    const title = document.querySelector('h1').textContent;
    const links = [...details.querySelectorAll('a')];
    const headings = links.map(link => document.getElementById(link.hash.slice(1)));

    // Use a usable, expanded table of contents when scripts are unavailable.
    const compact = matchMedia('(max-width: 50rem)');
    details.open = !compact.matches;
    compact.addEventListener('change', () => { details.open = !compact.matches; });
    strip.querySelector('.toc-shortcut').addEventListener('click', () => {
        details.open = true;
    });
    details.addEventListener('click', event => {
        if (compact.matches && event.target.closest('a')) details.open = false;
    });

    let current = -1;
    let frame = 0;
    function updatePosition() {
        frame = 0;
        const bounds = article.getBoundingClientRect();
        const top = bounds.top + window.scrollY - strip.offsetHeight;
        const available = Math.max(1, bounds.bottom + window.scrollY - innerHeight - top);
        const fraction = Math.max(0, Math.min(1, (window.scrollY - top) / available));
        let index = -1;
        for (let i = 0; i < headings.length; i++) {
            if (headings[i].getBoundingClientRect().top > strip.offsetHeight + 48) break;
            index = i;
        }
        if (fraction === 1) index = headings.length - 1;
        if (current !== index) {
            links[current]?.removeAttribute('aria-current');
            links[index]?.setAttribute('aria-current', 'location');
            current = index;
        }
        const caption = headings[index]?.textContent || title;
        if (headingLabel.textContent !== caption) headingLabel.textContent = caption;
        const value = Math.round(fraction * 100);
        progress.value = value;
        percent.textContent = value + '%';
    }
    function scheduleUpdate() {
        if (!frame) frame = requestAnimationFrame(updatePosition);
    }
    strip.hidden = false;
    updatePosition();
    window.addEventListener('scroll', scheduleUpdate, {passive: true});
    window.addEventListener('resize', scheduleUpdate);
    new ResizeObserver(scheduleUpdate).observe(document.querySelector('main'));

    function copySelection(text, button) {
        const field = document.createElement('textarea');
        field.className = 'copy-field';
        field.value = text;
        document.body.append(field);
        field.select();
        let copied = false;
        try {
            copied = document.execCommand('copy');
        } finally {
            field.remove();
            button.focus({preventScroll: true});
        }
        return copied;
    }

    for (const block of article.querySelectorAll('.code-block')) {
        const code = block.querySelector('code');
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'copy-btn';
        button.textContent = '复制代码';
        button.setAttribute('aria-live', 'polite');
        block.append(button);
        let feedbackTimer;
        button.addEventListener('click', async () => {
            clearTimeout(feedbackTimer);
            let copied;
            try {
                await navigator.clipboard.writeText(code.textContent);
                copied = true;
            } catch {
                copied = copySelection(code.textContent, button);
            }
            button.dataset.result = copied ? 'copied' : 'failed';
            button.textContent = copied ? '已复制' : '请手动复制';
            feedbackTimer = setTimeout(() => {
                button.removeAttribute('data-result');
                button.textContent = '复制代码';
            }, 2200);
        });
    }
})();
