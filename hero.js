(() => {
  const run = document.querySelector('.cover-run');
  const poster = run.querySelector('.cover-poster');
  const svg = poster.querySelector('.cover-art');
  const chrome = poster.querySelector('.cover-chrome');
  const next = poster.querySelector('.cover-next');
  const about = document.querySelector('#about');
  const aboutHeading = about.querySelector('h2');
  const mast = document.querySelector('.folio-mast');
  const dock = mast.querySelector('.mast-portrait');
  const flyer = document.querySelector('.flying-portrait');
  const portrait = svg.querySelector('.poster-portrait');
  const artwork = portrait.querySelector('use');
  const mask = svg.querySelector('#portrait-mask circle');
  const matte = portrait.querySelector('.portrait-matte');
  const rim = portrait.querySelector('.portrait-rim');
  const geometry = svg.querySelector('.poster-geometry');
  const paperSlash = geometry.querySelector('.poster-paper-slash');
  const gate = svg.querySelector('.poster-gate');
  const ghost = svg.querySelector('.poster-ghost');
  const branch = svg.querySelector('.poster-branch');
  const lettering = svg.querySelector('.poster-lettering');
  const names = [...svg.querySelectorAll('#poster-name text')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  const artWidth = 1672;
  const artHeight = 940.5;
  const crop = flyer.viewBox.baseVal;
  const faceX = crop.x + crop.width / 2;
  const faceY = crop.y + crop.height / 2;
  const dockStart = .43;
  const dockEnd = .80;
  const mastOpen = .89;
  const transitionMs = 880;

  const clamp = (n, min = 0, max = 1) => Math.max(min, Math.min(max, n));
  const mix = (from, to, t) => from + (to - from) * t;
  function phase(progress, from, to) {
    const t = clamp((progress - from) / (to - from));
    return t * t * (3 - 2 * t);
  }
  function place(x, y, scale, pivotX, pivotY) {
    return `translate(${x} ${y}) translate(${pivotX} ${pivotY}) scale(${scale}) translate(${-pivotX} ${-pivotY})`;
  }

  let frame = 0;
  let layered = false;
  let motion = false;
  let layout;
  let layoutDirty = true;
  let lastProgress = -1;
  let lastMast = -1;
  let playback = null;
  let lastWheel = -Infinity;
  let wheelRelease = -Infinity;
  let swipe = null;

  function measure() {
    const pixels = poster.getBoundingClientRect();
    const aspect = pixels.width / Math.max(1, pixels.height);
    const width = Math.min(artWidth, artHeight * aspect);
    const height = Math.min(artHeight, artWidth / aspect);
    const narrow = 1 - phase(aspect, .72, 1.27);
    const x = clamp(823 - width * mix(.50, .63, narrow), 0, artWidth - width);
    const y = (artHeight - height) * .27;
    const faceOffsetX = width * .014 * narrow;
    const faceOffsetY = height * .11 * narrow;
    const subjectScale = mix(1, .79, narrow);
    const cx = faceX + faceOffsetX;
    const cy = faceY + faceOffsetY;
    const finalRadius = crop.width * subjectScale / 2;
    const pxPerUnit = pixels.width / width;
    const cornerX = Math.max(cx - x, x + width - cx);
    const cornerY = Math.max(cy - y, y + height - cy);
    const target = dock.getBoundingClientRect();
    const heroTop = run.getBoundingClientRect().top + window.scrollY;
    const chapterTop = about.getBoundingClientRect().top + window.scrollY - mast.offsetHeight;
    const artworkDistance = Math.max(1, (chapterTop - heroTop) * .78);

    layout = {
      width, height, narrow, finalRadius, subjectScale, heroTop, chapterTop, artworkDistance,
      firstRadius: Math.hypot(cornerX, cornerY) + 2,
      faceLeft: pixels.left + (cx - x) * pxPerUnit,
      faceTop: (cy - y) * pxPerUnit,
      diameter: finalRadius * 2 * pxPerUnit,
      targetX: target.left + target.width / 2,
      targetY: target.top + target.height / 2,
      targetSize: target.width,
      ghostX: (x + width * .87 - 1325) * narrow,
      ghostY: height * .025 * narrow,
      branchX: (x + width * .84 - 1340) * narrow,
      titleX: [x + width * mix(.194, .193, narrow), x + width * mix(.815, .840, narrow)],
      titleY: [y + height * mix(.354, .184, narrow), y + height * mix(.453, .191, narrow)],
      titleSize: Math.min(width * mix(.197, .285, narrow), height * .37)
    };

    if (!layered) return;
    svg.setAttribute('viewBox', [x, y, width, height].join(' '));
    // Carry a paper diagonal through the left glyph at every crop.
    const slashWidth = layout.titleSize * .235;
    const slashTop = layout.titleX[0] - layout.titleSize * .22 + (layout.titleY[0] - y) * .4;
    const slashBottom = slashTop - height * .4;
    paperSlash.setAttribute('d', `M ${slashTop} ${y} h ${slashWidth} L ${slashBottom + slashWidth} ${y + height} h ${-slashWidth} Z`);
    artwork.setAttribute('transform', place(faceOffsetX, faceOffsetY, subjectScale, faceX, faceY));
    for (const circle of [mask, matte, rim]) {
      circle.setAttribute('cx', cx);
      circle.setAttribute('cy', cy);
    }
    matte.setAttribute('r', finalRadius);
    rim.setAttribute('stroke-width', 2 * subjectScale);
    names.forEach((letter, i) => {
      letter.setAttribute('x', layout.titleX[i]);
      letter.setAttribute('y', layout.titleY[i]);
      letter.setAttribute('font-size', layout.titleSize);
    });
  }

  function drawPortrait(progress) {
    const maskAmount = phase(progress, .025, dockStart);
    const lifted = progress > dockStart;
    const handedOff = progress >= mastOpen;
    const showFloating = lifted && !handedOff;
    portrait.setAttribute('visibility', lifted ? 'hidden' : 'visible');
    flyer.toggleAttribute('hidden', !showFloating);
    mast.toggleAttribute('data-docked', handedOff);
    if (!lifted) {
      const radius = mix(layout.firstRadius, layout.finalRadius, maskAmount);
      mask.setAttribute('r', radius);
      const outline = phase(progress, .32, dockStart);
      rim.setAttribute('r', radius - layout.subjectScale);
      matte.setAttribute('opacity', outline);
      rim.setAttribute('opacity', outline);
    }
    if (showFloating) {
      const t = phase(progress, dockStart, dockEnd);
      const arc = Math.sin(Math.PI * t);
      const x = mix(layout.faceLeft, layout.targetX, t) + arc * Math.min(58, layout.faceLeft * .16);
      const y = mix(layout.faceTop, layout.targetY, t) - arc * Math.min(64, layout.faceTop * .14);
      const diameter = mix(layout.diameter, layout.targetSize, t);
      flyer.style.transform = `translate(${x - diameter / 2}px, ${y - diameter / 2}px) scale(${diameter / layout.targetSize})`;
    }
  }

  function drawPlates(progress) {
    const {width, height, narrow, ghostX, ghostY, branchX, titleX, titleY} = layout;
    const geometryOut = phase(progress, .12, .84);
    const gateOut = phase(progress, .075, .60);
    const ghostOut = phase(progress, .09, .69);
    const branchOut = phase(progress, .06, .74);
    const lettersOut = phase(progress, .13, .73);
    geometry.setAttribute('transform', `translate(${-width * .13 * geometryOut} ${-height * .082 * geometryOut})`);
    geometry.setAttribute('opacity', 1 - geometryOut);
    gate.setAttribute('transform', `translate(${-width * .18 * gateOut} ${height * .13 * gateOut})`);
    gate.setAttribute('opacity', 1 - gateOut);
    ghost.setAttribute('transform', place(ghostX + width * .16 * ghostOut, ghostY - height * .12 * ghostOut, mix(1, .60, narrow), 1325, 260));
    ghost.setAttribute('opacity', 1 - ghostOut);
    branch.setAttribute('transform', place(branchX + width * .14 * branchOut, height * .16 * branchOut, mix(1, .74, narrow), 1340, 796));
    branch.setAttribute('opacity', 1 - branchOut);

    lettering.setAttribute('opacity', 1 - lettersOut);
    names.forEach((letter, i) => {
      const angle = i === 0 ? -10 : -8;
      const direction = i === 0 ? -1 : 1;
      letter.setAttribute('transform', `translate(${direction * width * .115 * lettersOut} ${-height * .045 * lettersOut}) rotate(${angle} ${titleX[i]} ${titleY[i]})`);
    });
    const chromeOut = phase(progress, .065, .48);
    const opacity = 1 - chromeOut;
    chrome.style.setProperty('--cover-chrome-opacity', opacity);
    chrome.style.setProperty('--cover-chrome-shift', (18 * chromeOut) + 'px');
    chrome.inert = opacity < .15;
  }

  function drawMast(amount) {
    if (amount === lastMast) return;
    lastMast = amount;
    mast.toggleAttribute('data-visible', amount > 0);
    mast.style.setProperty('--mast-inset', ((1 - amount) * 100) + '%');
    mast.style.setProperty('--mast-opacity', amount);
    mast.inert = amount < .99;
  }

  function canStart() {
    return motion && layout && window.scrollY < layout.chapterTop - 3;
  }

  function startPlayback(fromLink = false) {
    const start = window.scrollY;
    const remaining = (layout.chapterTop - start) / Math.max(1, layout.chapterTop - layout.heroTop);
    const duration = Math.max(1, transitionMs * clamp(remaining));
    playback = {start, duration, fromLink, lastScroll: start, started: null};
    schedule();
  }

  function finishPlayback() {
    const {fromLink} = playback;
    playback = null;
    wheelRelease = performance.now() + 260;
    if (fromLink) {
      if (location.hash !== next.hash) history.pushState(null, '', next.hash);
      aboutHeading.focus({preventScroll: true});
    }
  }

  function advancePlayback(now) {
    if (!playback) return;
    if (Math.abs(window.scrollY - playback.lastScroll) > 3) {
      playback = null;
      return;
    }
    playback.started ??= now;
    const time = now - playback.started;
    const {start, duration} = playback;
    const top = mix(start, layout.chapterTop, phase(time, 0, duration));
    window.scrollTo({top, behavior: 'instant'});
    playback.lastScroll = window.scrollY;
    if (time >= duration) finishPlayback();
    else schedule();
  }

  function render(now = performance.now()) {
    frame = 0;
    const resized = layoutDirty;
    if (resized) {
      const previousChapterTop = layout?.chapterTop;
      measure();
      layoutDirty = false;
      if (playback && Math.abs(previousChapterTop - layout.chapterTop) > 1) startPlayback(playback.fromLink);
    }

    if (!motion) {
      const aboutTop = about.getBoundingClientRect().top;
      drawMast(aboutTop < poster.offsetHeight * .36 ? 1 : 0);
      if (layered && (resized || lastProgress !== 0)) {
        drawPortrait(0);
        drawPlates(0);
        lastProgress = 0;
      }
      return;
    }

    advancePlayback(now);
    // The chapter starts rising with the mask and finishes over a clean red field.
    const progress = clamp((window.scrollY - layout.heroTop) / layout.artworkDistance);
    if (!resized && progress === lastProgress) return;
    drawPortrait(progress);
    drawPlates(progress);
    drawMast(phase(progress, .73, mastOpen));
    lastProgress = progress;
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(render);
  }
  function resize() {
    layoutDirty = true;
    schedule();
  }
  function setMotion() {
    motion = layered && !reduced.matches;
    document.body.classList.toggle('poster-motion', motion);
    if (!motion && playback) {
      about.scrollIntoView({behavior: 'instant'});
      finishPlayback();
    }
    resize();
  }

  // Leave the source poster visible until its external SVG symbols are available.
  let checks = 0;
  function enableLayers() {
    if (!geometry.getBBox().width || !artwork.getBBox().width) {
      if (++checks < 180) requestAnimationFrame(enableLayers);
      return;
    }

    const anchor = document.querySelector(':target');
    const anchoredToChapter = anchor && !run.contains(anchor)
      && Math.abs(anchor.getBoundingClientRect().top - mast.offsetHeight) < 4;
    layered = true;
    setMotion();
    if (anchoredToChapter) anchor.scrollIntoView();
    render();
    document.body.classList.add('poster-layered');
  }

  mast.inert = true;
  next.addEventListener('click', event => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || !canStart()) return;
    event.preventDefault();
    if (playback) playback.fromLink = true;
    else startPlayback(true);
  });
  addEventListener('wheel', event => {
    const {deltaY, deltaX} = event;
    if (!motion || event.ctrlKey || event.shiftKey || !deltaY || Math.abs(deltaY) <= Math.abs(deltaX)) return;
    const now = performance.now();
    const tail = deltaY > 0 && now < wheelRelease && now - lastWheel < 160;
    if (!playback && !tail && (deltaY < 0 || !canStart())) return;
    if (event.cancelable) event.preventDefault();
    if (deltaY > 0) lastWheel = now;
    if (!playback && !tail) startPlayback();
  }, {passive: false});
  poster.addEventListener('touchstart', event => {
    const finger = event.touches[0];
    swipe = canStart() && event.touches.length === 1
      ? {x: finger.clientX, y: finger.clientY, top: window.scrollY, direction: 0} : null;
  }, {passive: true});
  poster.addEventListener('touchmove', event => {
    if (!swipe || event.touches.length !== 1) return;
    const finger = event.touches[0];
    const delta = swipe.y - finger.clientY;
    if (swipe.direction === 0) {
      if (Math.abs(delta) < Math.max(12, Math.abs(finger.clientX - swipe.x))) return;
      swipe.direction = Math.sign(delta);
      if (swipe.direction > 0 && !playback && canStart()) startPlayback();
    }
    if (event.cancelable) event.preventDefault();
    if (swipe.direction < 0 && !playback) {
      window.scrollTo({top: Math.max(layout.heroTop, swipe.top + delta), behavior: 'instant'});
    }
  }, {passive: false});
  addEventListener('keydown', event => {
    if (!['ArrowDown', 'PageDown', ' '].includes(event.key) || event.defaultPrevented || event.shiftKey
      || event.ctrlKey || event.altKey || event.metaKey || event.target.closest?.('a, button, input, textarea, select, [contenteditable]')) return;
    if (!playback && !canStart()) return;
    event.preventDefault();
    if (!playback && !event.repeat) startPlayback();
  });
  addEventListener('scroll', schedule, {passive: true});
  addEventListener('resize', resize, {passive: true});
  reduced.addEventListener('change', setMotion);
  const geometryObserver = new ResizeObserver(resize);
  geometryObserver.observe(poster);
  geometryObserver.observe(dock);
  schedule();
  requestAnimationFrame(enableLayers);
})();
