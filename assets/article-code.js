(() => {
    const languageAliases = {svg: 'markup', html: 'markup', xml: 'markup'};

    function copySelection(text, button) {
        const field = document.createElement('textarea');
        field.className = 'copy-field';
        field.value = text;
        document.body.append(field);
        field.select();
        try {
            return document.execCommand('copy');
        } finally {
            field.remove();
            button.focus({preventScroll: true});
        }
    }

    for (const block of document.querySelectorAll('.article-body .code-block')) {
        const code = block.querySelector('code');
        const source = code.textContent.replace(/^\n/, '');
        const label = block.dataset.lang || '文本';
        const identifier = label.toLowerCase();
        const language = languageAliases[identifier] || identifier;
        const prism = window.Prism;
        const grammar = prism?.languages[language];
        if (grammar) code.innerHTML = prism.highlight(source, grammar, language);
        else code.textContent = source;

        const panel = document.createElement('div');
        panel.className = 'code-panel';
        const toolbar = document.createElement('div');
        toolbar.className = 'code-toolbar';
        const languageLabel = document.createElement('span');
        languageLabel.textContent = label;
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'copy-btn';
        button.setAttribute('aria-live', 'polite');
        const copyLabel = document.createElement('span');
        copyLabel.className = 'copy-label';
        copyLabel.textContent = '复制代码';
        button.append(copyLabel);
        toolbar.append(languageLabel, button);
        block.before(panel);
        panel.append(toolbar, block);

        const gutter = document.createElement('span');
        gutter.className = 'code-line-numbers';
        gutter.setAttribute('aria-hidden', 'true');
        const lines = source.replace(/\n$/, '').split('\n').length;
        for (let index = 1; index <= lines; index++) {
            const number = document.createElement('span');
            number.dataset.line = index;
            gutter.append(number);
        }
        block.prepend(gutter);
        block.tabIndex = 0;
        block.setAttribute('aria-label', label + ' 代码块');

        let feedbackTimer;
        button.addEventListener('click', async () => {
            clearTimeout(feedbackTimer);
            let copied;
            try {
                await navigator.clipboard.writeText(source);
                copied = true;
            } catch {
                copied = copySelection(source, button);
            }
            button.dataset.result = copied ? 'copied' : 'failed';
            copyLabel.textContent = copied ? '已复制' : '请手动复制';
            feedbackTimer = setTimeout(() => {
                button.removeAttribute('data-result');
                copyLabel.textContent = '复制代码';
            }, 2200);
        });
    }
})();
