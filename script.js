(() => {
  const header = document.querySelector('.folio-mast');
  const menu = document.querySelector('#mobile-index');
  const navLinks = [...header.querySelectorAll('.desktop-index a')];
  const mobileLinks = [...menu.querySelectorAll('a')];
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const disclosureEasing = 'cubic-bezier(.22, .75, .25, 1)';
  const chapters = navLinks.map(link => document.getElementById(link.hash.slice(1)));
  let chapterTops;
  let activationOffset;
  let scrollEnd;
  let current = -1;
  let frame = 0;

  function invalidateScrollLayout() {
    chapterTops = undefined;
    schedule();
  }

  function updateScroll() {
    frame = 0;
    const y = window.scrollY;
    if (!chapterTops) {
      chapterTops = chapters.map(chapter => chapter.getBoundingClientRect().top + y);
      activationOffset = header.offsetHeight + innerHeight * .27;
      scrollEnd = document.documentElement.scrollHeight - innerHeight - 2;
    }
    let active = -1;
    for (const [i, top] of chapterTops.entries()) {
      if (top <= y + activationOffset) active = i;
    }
    if (y >= scrollEnd) active = chapters.length - 1;
    if (active !== current) {
      navLinks[current]?.removeAttribute('aria-current');
      mobileLinks[current]?.removeAttribute('aria-current');
      navLinks[active]?.setAttribute('aria-current', 'location');
      const mobileLink = mobileLinks[active];
      if (mobileLink && mobileLink.hash === navLinks[active].hash) mobileLink.setAttribute('aria-current', 'location');
      current = active;
    }
  }
  function schedule() { if (!frame) frame = requestAnimationFrame(updateScroll); }
  window.addEventListener('scroll', schedule, {passive:true});
  window.addEventListener('resize', invalidateScrollLayout);
  if (window.ResizeObserver) {
    const chapterLayout = new ResizeObserver(invalidateScrollLayout);
    for (const element of [document.body, header, ...chapters]) chapterLayout.observe(element);
  }
  updateScroll();

  const about = document.getElementById('about');
  const tabList = about.querySelector('.profile-tabs');
  const tabs = [...tabList.querySelectorAll('a')];
  const panels = tabs.map(tab => document.getElementById(tab.hash.slice(1)));
  const profileCopy = about.querySelector('.profile-copy');
  let activeTab;
  let profileResize;
  let profileEnter;
  let profileLeave;

  function activateTab(active, animate = false) {
    if (active === activeTab) return;
    const incoming = panels[active];
    const outgoing = panels[activeTab];
    const transition = animate && !reducedMotion.matches && outgoing;
    const start = transition ? profileCopy.getBoundingClientRect().height : 0;
    const incomingOpacity = transition && !incoming.hidden ? Number(getComputedStyle(incoming).opacity) : 0;
    const outgoingOpacity = transition ? Number(getComputedStyle(outgoing).opacity) : 0;
    profileResize?.cancel();
    profileEnter?.cancel();
    profileLeave?.cancel();
    tabs.forEach((tab, index) => {
      const selected = index === active;
      const panel = panels[index];
      const leaving = Boolean(transition && panel === outgoing);
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      panel.inert = !selected;
      panel.hidden = !selected && !leaving;
      panel.classList.toggle('is-leaving', leaving);
    });
    activeTab = active;

    if (!transition) return;
    const end = profileCopy.getBoundingClientRect().height;
    const timing = {duration: 240, easing: disclosureEasing};
    if (Math.abs(end - start) >= 1) {
      profileResize = profileCopy.animate([
        {height: `${start}px`, overflow: 'clip'}, {height: `${end}px`, overflow: 'clip'}
      ], timing);
    }
    const leaving = outgoing.animate({opacity: [outgoingOpacity, 0]}, {
      duration: 120, easing: 'ease-out', fill: 'both'
    });
    profileLeave = leaving;
    leaving.onfinish = () => {
      if (profileLeave !== leaving) return;
      outgoing.hidden = true;
      outgoing.classList.remove('is-leaving');
      leaving.cancel();
    };
    profileEnter = incoming.animate({opacity: [incomingOpacity, 1]}, {
      duration: 180, delay: incomingOpacity ? 0 : 60, easing: 'ease-out', fill: 'backwards'
    });
  }

  function followProfileLink() {
    const target = document.getElementById(location.hash.slice(1));
    const index = panels.findIndex(panel => target && panel.contains(target));
    if (index >= 0) {
      activateTab(index);
      // Keep the heading and switch visible when the browser aligns the initial URL fragment.
      const panel = panels[index];
      const inset = panel.getBoundingClientRect().top - about.getBoundingClientRect().top;
      panel.style.scrollMarginTop = inset + 'px';
      about.scrollIntoView();
    } else if (target === about) {
      activateTab(0);
    }
  }

  function chooseTab(index) {
    activateTab(index, true);
    history.replaceState(history.state, '', tabs[index].hash);
  }

  tabList.setAttribute('role', 'tablist');
  tabs.forEach((tab, index) => {
    const panel = panels[index];
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', panel.id);
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', tab.id);
    panel.tabIndex = 0;
    tab.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      chooseTab(index);
    });
    tab.addEventListener('keydown', event => {
      const targets = {
        ArrowLeft: (index + tabs.length - 1) % tabs.length,
        ArrowRight: (index + 1) % tabs.length,
        Home: 0, End: tabs.length - 1, ' ': index
      };
      if (!Object.hasOwn(targets, event.key)) return;
      event.preventDefault();
      const target = targets[event.key];
      chooseTab(target);
      tabs[target].focus();
    });
  });
  activateTab(0);
  followProfileLink();
  window.addEventListener('hashchange', followProfileLink);
  if (panels.some(panel => '#' + panel.id === location.hash)) {
    document.fonts.ready.then(() => {
      // A font swap can move the panel by a few pixels after the initial jump.
      if (Math.abs(about.getBoundingClientRect().top - header.offsetHeight) < 12) followProfileLink();
    });
  }

  reducedMotion.addEventListener('change', () => {
    profileResize?.cancel();
    profileEnter?.cancel();
    profileLeave?.cancel();
    for (const panel of panels) {
      panel.hidden = panel.inert;
      panel.classList.remove('is-leaving');
    }
  });

  const viewer = document.querySelector('.mt-viewer');
  if (typeof viewer.showModal === 'function') {
    for (const link of document.querySelectorAll('.mt-zoom')) {
      link.addEventListener('click', event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        const shot = new Image(1200, 2608);
        shot.alt = link.getAttribute('aria-label').replace('放大查看', '');
        shot.src = link.href;
        viewer.querySelector('.viewer-frame').replaceChildren(shot);
        viewer.showModal();
      });
    }
    viewer.addEventListener('click', event => {
      if (event.target === viewer) viewer.close();
    });
  }

  const chart = document.getElementById('orbit-preview');
  const deck = document.querySelector('.orbit-tools');
  const preset = deck.querySelector('select');
  const play = document.getElementById('preview-play');
  const link = document.querySelector('.orbit-notes a');
  const plate = document.querySelector('.plate-id');
  function init() {
    if (!chart.getContext('2d')) return;
    const board = new OrbitBoard(chart, true);
    Orbit.presets.forEach((p,i)=>preset.add(new Option(p.name, i)));
    function sync() {
      preset.value = board.index;
      plate.textContent = 'FIG. ' + String(board.index+1).padStart(2, '0');
      play.title = board.playing ? '暂停' : '继续';
      play.setAttribute('aria-label',play.title);
      play.classList.toggle('paused',!board.playing);
      link.href = 'three-body.html#p=' + board.index;
    }
    board.onchange = kind => { if (kind !== 'tick') sync(); };
    preset.onchange = () => board.load(Orbit.sample(+preset.value));
    play.onclick = () => board.play(!board.playing);
    document.getElementById('preview-reset').onclick = () => board.load(board.initial);
    document.getElementById('preview-random').onclick = () => board.load(Orbit.sample(7));
    link.addEventListener('click', () => {
      if(board.edited || board.index === 7 || !board.playing) {
        link.href = 'three-body.html#s=' + btoa(JSON.stringify(board.snapshot()));
      }
    });
    deck.hidden = false;
    sync();
  }
  if ('IntersectionObserver' in window) {
    const near = new IntersectionObserver(([entry])=>{
      if (entry.isIntersecting) { near.disconnect(); init(); }
    }, {rootMargin: '600px 0px'});
    near.observe(chart);
  } else init();
})();
