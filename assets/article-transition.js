(() => {
    const root = document.documentElement;
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    const canAnimate = typeof Element.prototype.animate === 'function';
    const referrer = document.referrer && new URL(document.referrer);
    const directory = new URL('.', location.href).pathname;
    const navigation = performance.getEntriesByType('navigation')[0];

    // Set the cover before the browser can paint the incoming article.
    if (canAnimate && !reducedMotion.matches && navigation?.type === 'navigate'
        && referrer && referrer.origin === location.origin
        && new URL('.', referrer).pathname === directory
        && ![location.pathname, directory, `${directory}index.html`].includes(referrer.pathname)) {
        root.dataset.articleCovered = '';
    }

    document.addEventListener('DOMContentLoaded', () => {
        const cover = document.querySelector('.article-transition-cover');
        const list = document.querySelector('.reader-archive-list');
        let arrival;
        let departure;

        if (root.hasAttribute('data-article-covered')) {
            if (!reducedMotion.matches) {
                arrival = cover.animate({opacity: [1, 0]}, {
                    duration: 360, easing: 'ease-in-out', fill: 'backwards'
                });
            }
            delete root.dataset.articleCovered;
        }

        list.addEventListener('click', async event => {
            const link = event.target.closest('a');
            if (!link || link.matches('[aria-current]') || event.defaultPrevented || event.button !== 0
                || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey
                || reducedMotion.matches || !canAnimate) return;
            event.preventDefault();
            if (departure) return;

            const opacity = getComputedStyle(cover).opacity;
            arrival?.cancel();
            departure = cover.animate({opacity: [opacity, 1]}, {
                duration: 180, easing: 'ease-in', fill: 'forwards'
            });
            try {
                await departure.finished;
            } catch {
                return;
            }

            // Keep the mask opaque while the destination document is loading.
            root.dataset.articleCovered = '';
            departure.cancel();
            location.assign(link.href);
        });

        window.addEventListener('pageshow', event => {
            if (!event.persisted) return;
            arrival?.cancel();
            departure?.cancel();
            departure = undefined;
            delete root.dataset.articleCovered;
        });
    });
})();
