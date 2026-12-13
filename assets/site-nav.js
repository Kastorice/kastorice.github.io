(() => {
  const header = document.querySelector('.folio-mast');
  const toggle = header.querySelector('.index-toggle');
  const menu = document.getElementById(toggle.getAttribute('aria-controls'));
  const mobile = matchMedia('(max-width:850px)');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const collapsed = {clipPath: 'inset(0 0 100% 0)', opacity: 0};
  const expanded = {clipPath: 'inset(0 0 0% 0)', opacity: 1};
  let open = false;
  let animation;

  function setOpen(next, animate = true) {
    if (next === open && animate) return;
    open = next;
    toggle.setAttribute('aria-expanded', String(open));
    menu.inert = !open;
    const visible = !menu.hidden;
    const shouldAnimate = animate && !reducedMotion.matches && mobile.matches && (visible || open)
      && typeof menu.animate === 'function';
    let from = collapsed;
    if (shouldAnimate && visible) {
      const style = getComputedStyle(menu);
      from = {clipPath: style.clipPath, opacity: style.opacity};
    }
    animation?.cancel();
    animation = undefined;

    menu.hidden = !open && !shouldAnimate;
    if (!shouldAnimate) return;

    animation = menu.animate([from, open ? expanded : collapsed], {
      duration: open ? 260 : 220, easing: 'cubic-bezier(.22, .75, .25, 1)', fill: 'both'
    });
    const current = animation;
    current.onfinish = () => {
      if (current !== animation) return;
      menu.hidden = !open;
      current.cancel();
      animation = undefined;
    };
  }

  toggle.hidden = false;
  toggle.addEventListener('click', () => setOpen(!open));
  menu.addEventListener('click', event => {
    if (event.target.closest('a')) setOpen(false);
  });
  document.addEventListener('pointerdown', event => {
    if (open && !menu.contains(event.target) && !toggle.contains(event.target)) setOpen(false);
  });
  document.addEventListener('focusin', event => {
    if (open && !menu.contains(event.target) && !toggle.contains(event.target)) setOpen(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && open) {
      setOpen(false);
      toggle.focus();
    }
  });
  mobile.addEventListener('change', () => setOpen(false, false));
  reducedMotion.addEventListener('change', () => setOpen(open, false));
  new MutationObserver(() => {
    if (header.inert) setOpen(false, false);
  }).observe(header, {attributeFilter: ['inert']});
  window.addEventListener('pageshow', () => setOpen(false, false));
})();
