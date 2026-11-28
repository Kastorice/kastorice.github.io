(function() {
    const codeBlocks = document.querySelectorAll('.code-block');
    codeBlocks.forEach(block => {
        if (block.querySelector('.copy-btn')) return;
        const btn = document.createElement('button');
        btn.className = 'copy-btn';
        btn.textContent = 'Copy';
        block.appendChild(btn);
        btn.addEventListener('click', () => {
            const code = block.querySelector('code');
            if (!code) return;
            const text = code.innerText || code.textContent;
            navigator.clipboard.writeText(text).then(() => {
                btn.textContent = 'Copied';
                btn.style.background = '#4F8335';
                btn.style.borderColor = '#4F8335';
                btn.style.color = '#fff';
                setTimeout(() => {
                    btn.textContent = 'Copy';
                    btn.style.background = '';
                    btn.style.borderColor = '';
                    btn.style.color = '';
                }, 2000);
            }).catch(() => {
                const textarea = document.createElement('textarea');
                textarea.value = text;
                document.body.appendChild(textarea);
                textarea.select();
                document.execCommand('copy');
                document.body.removeChild(textarea);
                btn.textContent = 'Copied';
                setTimeout(() => {
                    btn.textContent = 'Copy';
                }, 2000);
            });
        });
    });
})();
(() => {
    const body = document.querySelector('.article-body');
    if (!body) return;
    const strip = document.createElement('aside');
    strip.className = 'reader-strip';
    strip.setAttribute('aria-label', '阅读进度');
    const heading = document.createElement('span');
    const percent = document.createElement('b');
    const line = document.createElement('i');
    strip.append(heading, percent, line);
    document.querySelector('.article-page').before(strip);
    const sections = Array.from(body.querySelectorAll('h2'));
    let frame = 0;
    function update() {
        frame = 0;
        const bottom = body.getBoundingClientRect().bottom + scrollY;
        const progress = Math.min(1, Math.max(0, scrollY / Math.max(1, bottom - innerHeight)));
        const current = progress === 1 ? sections.at(-1) : sections.filter(section => section.getBoundingClientRect().top <= strip.offsetHeight + 24).pop();
        heading.textContent = current?.textContent || document.querySelector('.article-title').textContent;
        percent.textContent = Math.round(progress * 100) + '%';
        line.style.transform = 'scaleX(' + progress + ')';
    }
    function schedule() { if (!frame) frame = requestAnimationFrame(update); }
    window.addEventListener('scroll', schedule, {passive: true});
    window.addEventListener('resize', schedule);
    new ResizeObserver(schedule).observe(body);
    update();
})();
