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

  const studies = document.querySelector('.practice-list');
  const proof = document.querySelector('.practice-plate');
  const details = [...studies.querySelectorAll('details')];
  const legend = proof.querySelector('.proof-legend span');
  const proofLabels = {design: 'LAYOUT STUDY', code: 'TAG STRUCTURE', writing: 'FIRST DRAFT'};
  const studyAnimations = new Map();
  let activeStudy = details.find(detail => detail.open);
  let legendFade;

  function showStudy(detail, open, animate = !reducedMotion.matches) {
    const [summary, content] = detail.children;
    const start = animate ? detail.getBoundingClientRect().height : 0;
    studyAnimations.get(detail)?.cancel();
    studyAnimations.delete(detail);
    summary.setAttribute('aria-expanded', String(open));
    content.inert = !open;

    // Measure the target in its natural layout, then keep the content visible while closing.
    detail.open = open;
    if (!animate) return;
    const end = detail.getBoundingClientRect().height;
    if (Math.abs(end - start) < 1) return;
    detail.open = true;
    const animation = detail.animate([
      {height: `${start}px`, overflow: 'clip'}, {height: `${end}px`, overflow: 'clip'}
    ], {duration: 290, easing: disclosureEasing, fill: 'both'});
    studyAnimations.set(detail, animation);
    animation.onfinish = () => {
      if (studyAnimations.get(detail) !== animation) return;
      detail.open = open;
      studyAnimations.delete(detail);
      animation.cancel();
    };
  }

  details.forEach(detail => {
    // Native grouping is retained when scripts are unavailable.
    detail.removeAttribute('name');
    showStudy(detail, detail === activeStudy, false);
    detail.firstElementChild.addEventListener('click', event => {
      event.preventDefault();
      const previous = activeStudy;
      activeStudy = previous === detail ? undefined : detail;
      if (previous) showStudy(previous, false);
      if (!activeStudy) return;
      showStudy(activeStudy, true);
      const kind = activeStudy.dataset.proof;
      if (kind === proof.dataset.proof) return;
      proof.dataset.proof = kind;
      legend.textContent = proofLabels[kind];
      legendFade?.cancel();
      if (!reducedMotion.matches) {
        legendFade = legend.animate([{opacity: .25}, {opacity: 1}], {duration: 230, easing: 'ease-out'});
      }
    });
  });

  reducedMotion.addEventListener('change', () => {
    profileResize?.cancel();
    profileEnter?.cancel();
    profileLeave?.cancel();
    for (const panel of panels) {
      panel.hidden = panel.inert;
      panel.classList.remove('is-leaving');
    }
    legendFade?.cancel();
    for (const detail of [...studyAnimations.keys()]) showStudy(detail, detail === activeStudy, false);
  });

  const track = document.getElementById('experience-track');
  const controls = document.querySelector('.timeline-controls');
  const [previous, next] = controls.querySelectorAll('button');
  const meter = document.querySelector('.track-meter');
  let trackWidth;
  let maxScroll;

  function measureTimeline() {
    trackWidth = track.clientWidth;
    maxScroll = track.scrollWidth - trackWidth;
    controls.hidden = maxScroll <= 1;
    track.classList.toggle('has-meter', !controls.hidden);
    if (!controls.hidden) meter.style.setProperty('--thumb-width', (100 * trackWidth / (maxScroll + trackWidth)) + '%');
    updateControls();
  }

  function updateControls() {
    const left = track.scrollLeft;
    previous.toggleAttribute('disabled', left <= 1);
    next.toggleAttribute('disabled', left >= maxScroll - 1);
    if (!controls.hidden && trackWidth) meter.style.setProperty('--thumb-offset', (100 * left / trackWidth) + '%');
  }

  function scrollTimeline(direction) {
    track.scrollBy({
      left: direction * track.firstElementChild.getBoundingClientRect().width,
      behavior: reducedMotion.matches ? 'instant' : 'smooth'
    });
  }
  previous.addEventListener('click', () => scrollTimeline(-1));
  next.addEventListener('click', () => scrollTimeline(1));
  track.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    if (event.key === 'Home' || event.key === 'End') {
      track.scrollTo({left: event.key === 'Home' ? 0 : track.scrollWidth, behavior: 'instant'});
    } else {
      scrollTimeline(event.key === 'ArrowLeft' ? -1 : 1);
    }
  });
  track.addEventListener('scroll', updateControls, {passive: true});
  let drag;
  track.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'mouse' || event.button !== 0 || controls.hidden) return;
    drag = {id: event.pointerId, x: event.clientX, left: track.scrollLeft};
    track.setPointerCapture(event.pointerId);
  });
  track.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    const distance = drag.x - event.clientX;
    if (!track.classList.contains('is-dragging') && Math.abs(distance) < 6) return;
    track.classList.add('is-dragging');
    track.scrollLeft = drag.left + distance;
  });
  track.addEventListener('selectstart', event => { if (drag) event.preventDefault(); });
  track.addEventListener('lostpointercapture', event => {
    if (drag?.id !== event.pointerId) return;
    drag = null;
    if (!track.classList.contains('is-dragging')) return;
    const width = track.firstElementChild.getBoundingClientRect().width;
    const target = Math.round(track.scrollLeft / width) * width;
    track.classList.remove('is-dragging');
    track.scrollTo({left: target, behavior: reducedMotion.matches ? 'instant' : 'smooth'});
  });
  if (window.ResizeObserver) {
    const trackLayout = new ResizeObserver(measureTimeline);
    trackLayout.observe(track);
    trackLayout.observe(track.firstElementChild);
  } else {
    window.addEventListener('resize', measureTimeline);
  }
  measureTimeline();
})();
