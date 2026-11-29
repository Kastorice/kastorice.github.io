(() => {
  const header = document.querySelector('.folio-mast');
  const cover = document.querySelector('.cover-run');
  const poster = document.querySelector('.cover-poster');
  const menu = document.querySelector('#mobile-index');
  const toggle = document.querySelector('.index-toggle');
  const dialog = document.querySelector('#proof-reader');
  const openProof = document.querySelector('.proof-trigger');
  const sheet = dialog.querySelector('.reader-sheet');
  const slider = dialog.querySelector('#split');
  const note = dialog.querySelector('.reader-note');
  const navLinks = [...header.querySelectorAll('.desktop-index a')];
  const chapters = navLinks.map(link => document.querySelector(link.hash));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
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
    if (reduced.matches || top > cover.offsetHeight) return;
    const progress = Math.min(1, Math.max(0, top / Math.max(1, cover.offsetHeight - innerHeight + offset)));
    poster.style.setProperty('--reveal', (100 - progress * 90).toFixed(1) + '%');
    poster.style.setProperty('--image-shift', (progress * -5).toFixed(1) + 'px');
  }
  function schedule() { if (!frame) frame = requestAnimationFrame(updateScroll); }
  window.addEventListener('scroll', schedule, {passive:true});
  window.addEventListener('resize', schedule);
  reduced.addEventListener('change', schedule);
  new ResizeObserver(schedule).observe(document.body);
  updateScroll();

  const notes = {
    original: '原稿保留了人物发丝、梅花与背景色块的完整层次。',
    red: '朱红版提取帽花、衣饰和背景里的红色。拖动滑块，对照它们在原稿中的位置。',
    ink: '墨黑版提取帽檐、发束与斜向轮廓。拖动滑块，看看暗部如何连成一整块。'
  };
  function splitAt(value) {
    sheet.style.setProperty('--right', (100 - value) + '%');
    dialog.querySelector('#split-amount').value = value + '%';
  }
  function selectPlate(plate) {
    sheet.dataset.plate = plate;
    slider.disabled = plate === 'original';
    slider.value = '100';
    splitAt(100);
    note.textContent = notes[plate];
  }
  dialog.querySelectorAll('[name=plate]').forEach(radio => {
    radio.onchange = () => selectPlate(radio.value);
  });
  slider.oninput = () => splitAt(Number(slider.value));
  openProof.hidden = false;
  openProof.onclick = () => {
    closeMenu();dialog.showModal();document.body.classList.add('proof-open');
  };
  dialog.querySelector('.reader-close').onclick = () => dialog.close();
  dialog.addEventListener('close', () => document.body.classList.remove('proof-open'));
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) dialog.close();
  });
})();