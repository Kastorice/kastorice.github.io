(() => {
  const header = document.querySelector('.folio-mast');
  const menu = document.querySelector('#mobile-index');
  const toggle = document.querySelector('.index-toggle');
  const navLinks = [...header.querySelectorAll('.desktop-index a')];
  const chapters = navLinks.map(link => document.querySelector(link.hash));
  const mobile = matchMedia('(max-width:850px)');
  let current = -2;
  let frame = 0;

  function closeMenu() {
    toggle.setAttribute('aria-expanded', 'false');
    menu.hidden = true;
  }
  toggle.hidden = false;
  toggle.onclick = () => {
    if (!menu.hidden) closeMenu();
    else { menu.hidden = false; toggle.setAttribute('aria-expanded', 'true'); }
  };
  menu.addEventListener('click', event => { if (event.target.closest('a')) closeMenu(); });
  document.addEventListener('pointerdown', event => {
    if (!menu.hidden && !menu.contains(event.target) && !toggle.contains(event.target)) closeMenu();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !menu.hidden) { closeMenu(); toggle.focus(); }
  });
  mobile.addEventListener('change', closeMenu);
  new MutationObserver(() => {
    if (header.inert && !menu.hidden) closeMenu();
  }).observe(header, {attributeFilter: ['inert']});

  function updateScroll() {
    frame = 0;
    const top = window.scrollY;
    const height = document.documentElement.scrollHeight;
    const fraction = Math.min(1, Math.max(0, top / Math.max(1, height - innerHeight)));
    header.style.setProperty('--progress', fraction.toFixed(4));
    const offset = header.offsetHeight;
    let active = -1;
    for (const [i, chapter] of chapters.entries()) {
      if (chapter.getBoundingClientRect().top <= offset + innerHeight * .27) active = i;
    }
    if (fraction >= .999) active = chapters.length - 1;
    if (active !== current) {
      for (const link of [...navLinks, ...menu.querySelectorAll('a')]) {
        if (link.hash === navLinks[active]?.hash) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      }
      current = active;
    }
  }
  function schedule() { if (!frame) frame = requestAnimationFrame(updateScroll); }
  window.addEventListener('scroll', schedule, {passive:true});
  window.addEventListener('resize', schedule);
  new ResizeObserver(schedule).observe(document.body);
  updateScroll();

})();
