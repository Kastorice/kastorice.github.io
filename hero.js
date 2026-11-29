(() => {
  const run = document.querySelector('.cover-run');
  const poster = run.querySelector('.cover-poster');
  const svg = poster.querySelector('.cover-art');
  const chrome = poster.querySelector('.cover-chrome');
  const coverCopy = chrome.querySelector('.cover-text');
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
  const gate = svg.querySelector('.poster-gate');
  const gateCut = svg.querySelector('.poster-gate-cut');
  const ghost = svg.querySelector('.poster-ghost');
  const branch = svg.querySelector('.poster-branch');
  const lettering = svg.querySelector('.poster-lettering');
  const names = [...svg.querySelectorAll('#poster-name text')];
  const songCut = svg.querySelector('#poster-song-cut');
  const songDiagonal = songCut.querySelector('path');
  const chuanCut = svg.querySelector('#poster-chuan-cut');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const parallaxLayers = [
    [gate, 10, 6, 4.2, gateCut],
    [ghost, 19, 12, 5.4],
    [branch, 25, 15, 6.6],
    [lettering, 22, 13, 7.2],
    [coverCopy, 13, 8, 9],
    [next, 11, 6, 8]
  ].map(([element, reachX, reachY, damping, companion]) => ({
    elements: companion ? [element, companion] : [element], reachX, reachY, damping, x: 0, y: 0
  }));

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
  let releasedDirection = 0;
  let swipe = null;
  let pointerX = 0;
  let pointerY = 0;
  let pointerRestTimer = 0;
  let lastParallaxFrame = 0;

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
    const chapter = about.getBoundingClientRect();
    const chapterTop = chapter.top + window.scrollY - mast.offsetHeight;
    const chapterEnd = chapter.bottom + window.scrollY - mast.offsetHeight;
    const artworkDistance = Math.max(1, (chapterTop - heroTop) * .78);

    layout = {
      width, height, narrow, finalRadius, subjectScale, heroTop, chapterTop, chapterEnd, artworkDistance,
      posterWidth: pixels.width,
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
    const titleDivider = (layout.titleX[0] + layout.titleX[1]) / 2;
    songCut.setAttribute('width', titleDivider);
    chuanCut.setAttribute('x', titleDivider);
    chuanCut.setAttribute('width', artWidth - titleDivider);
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
    const geometryShift = `translate(${-width * .13 * geometryOut} ${-height * .082 * geometryOut})`;
    geometry.setAttribute('transform', geometryShift);
    songDiagonal.setAttribute('transform', geometryShift);
    geometry.setAttribute('opacity', 1 - geometryOut);
    const gateShift = `translate(${-width * .18 * gateOut} ${height * .13 * gateOut})`;
    for (const rail of [gate, gateCut]) {
      rail.setAttribute('transform', gateShift);
      rail.setAttribute('opacity', 1 - gateOut);
    }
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

  function drawParallax(now) {
    const dt = lastParallaxFrame ? Math.min(.05, (now - lastParallaxFrame) / 1000) : 1 / 60;
    const span = clamp(layout.posterWidth / 1100, .42, 1);
    let settling = false;
    for (const layer of parallaxLayers) {
      const targetX = pointerX * layer.reachX * span;
      const targetY = pointerY * layer.reachY * span;
      const ease = 1 - Math.exp(-dt * layer.damping);
      const x = Math.abs(targetX - layer.x) < .045 ? targetX : mix(layer.x, targetX, ease);
      const y = Math.abs(targetY - layer.y) < .045 ? targetY : mix(layer.y, targetY, ease);
      if (x !== layer.x || y !== layer.y) {
        layer.x = x;
        layer.y = y;
        for (const element of layer.elements) {
          element.style.setProperty('--pointer-x', x.toFixed(3) + 'px');
          element.style.setProperty('--pointer-y', y.toFixed(3) + 'px');
        }
      }
      settling ||= x !== targetX || y !== targetY;
    }
    lastParallaxFrame = settling ? now : 0;
    if (settling) schedule();
  }

  function canPlay(direction) {
    if (!motion || !layout) return false;
    const top = window.scrollY;
    return direction > 0
      ? top < layout.chapterTop - 3
      : top > layout.heroTop + 3 && top < layout.chapterEnd - 2;
  }

  function startPlayback(direction, fromLink = false) {
    const start = window.scrollY;
    const target = direction > 0 ? layout.chapterTop : layout.heroTop;
    const remaining = Math.abs(target - start) / Math.max(1, layout.chapterTop - layout.heroTop);
    const duration = Math.max(1, transitionMs * clamp(remaining, 0, 1.4));
    window.scrollTo({top: start, behavior: 'instant'});
    playback = {start, target, direction, duration, fromLink, lastScroll: start, started: null};
    schedule();
  }

  function finishPlayback() {
    const {fromLink, direction} = playback;
    playback = null;
    wheelRelease = performance.now() + 260;
    releasedDirection = direction;
    if (fromLink) {
      if (location.hash !== next.hash) history.pushState(null, '', next.hash);
      aboutHeading.focus({preventScroll: true});
    } else if (direction < 0 && location.hash && location.hash !== '#home') {
      history.replaceState(history.state, '', '#home');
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
    const {start, target, duration} = playback;
    const top = mix(start, target, phase(time, 0, duration));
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
      if (playback && Math.abs(previousChapterTop - layout.chapterTop) > 1) {
        startPlayback(playback.direction, playback.fromLink);
      }
    }

    if (!motion) {
      poster.removeAttribute('data-breathing');
      document.documentElement.removeAttribute('data-cover-return');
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
    document.documentElement.toggleAttribute('data-cover-return', canPlay(-1));
    const onCover = !playback && window.scrollY <= layout.heroTop + 1;
    poster.toggleAttribute('data-breathing', onCover);
    if (!onCover) pointerX = pointerY = 0;
    drawParallax(now);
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
  function restPointer() {
    if (pointerX === 0 && pointerY === 0) return;
    pointerX = pointerY = 0;
    schedule();
  }
  function setMotion() {
    motion = layered && !reduced.matches;
    document.body.classList.toggle('poster-motion', motion);
    if (!motion) {
      pointerX = pointerY = lastParallaxFrame = 0;
      for (const layer of parallaxLayers) {
        layer.x = layer.y = 0;
        for (const element of layer.elements) {
          element.style.removeProperty('--pointer-x');
          element.style.removeProperty('--pointer-y');
        }
      }
    }
    if (!motion && playback) {
      const destination = playback.direction > 0 ? about : run;
      destination.scrollIntoView({behavior: 'instant'});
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
  poster.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || !poster.hasAttribute('data-breathing') || !layout) return;
    const {left, top, width, height} = poster.getBoundingClientRect();
    pointerX = clamp((event.clientX - left) / width * 2 - 1, -1, 1);
    pointerY = clamp((event.clientY - top) / height * 2 - 1, -1, 1);
    clearTimeout(pointerRestTimer);
    pointerRestTimer = setTimeout(restPointer, 650);
    schedule();
  }, {passive: true});
  poster.addEventListener('pointerleave', () => {
    clearTimeout(pointerRestTimer);
    restPointer();
  });
  next.addEventListener('click', event => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || !canPlay(1)) return;
    if (playback?.direction < 0) return;
    event.preventDefault();
    if (playback) playback.fromLink = true;
    else startPlayback(1, true);
  });
  addEventListener('wheel', event => {
    const {deltaY, deltaX} = event;
    if (!motion || event.ctrlKey || event.shiftKey || !deltaY || Math.abs(deltaY) <= Math.abs(deltaX)) return;
    const now = performance.now();
    const direction = Math.sign(deltaY);
    const tail = direction === releasedDirection && now < wheelRelease && now - lastWheel < 160;
    if (!playback && !tail && !canPlay(direction)) return;
    if (event.cancelable) event.preventDefault();
    lastWheel = now;
    if (!playback && !tail) startPlayback(direction);
  }, {passive: false});
  function rememberSwipe(event) {
    const finger = event.touches[0];
    swipe = event.touches.length === 1 && (playback || canPlay(1) || canPlay(-1))
      ? {x: finger.clientX, y: finger.clientY, captured: false} : null;
  }
  function readSwipe(event) {
    if (!swipe || event.touches.length !== 1) return;
    const finger = event.touches[0];
    const delta = swipe.y - finger.clientY;
    const direction = Math.sign(delta);
    if (!swipe.captured && (Math.abs(delta) < Math.max(4, Math.abs(finger.clientX - swipe.x))
      || (!playback && !canPlay(direction)))) return;
    if (event.cancelable) event.preventDefault();
    if (!swipe.captured && Math.abs(delta) >= 12) {
      swipe.captured = true;
      if (!playback && canPlay(direction)) startPlayback(direction);
    }
  }
  addEventListener('touchstart', rememberSwipe, {passive: true});
  addEventListener('touchmove', readSwipe, {passive: false});
  addEventListener('keydown', event => {
    if (!['ArrowUp', 'PageUp', 'ArrowDown', 'PageDown', ' '].includes(event.key) || event.defaultPrevented || event.shiftKey
      || event.ctrlKey || event.altKey || event.metaKey || event.target.closest?.('a, button, input, textarea, select, [contenteditable]')) return;
    const direction = ['ArrowUp', 'PageUp'].includes(event.key) ? -1 : 1;
    if (!playback && !canPlay(direction)) return;
    event.preventDefault();
    if (!playback && !event.repeat) startPlayback(direction);
  });
  addEventListener('scroll', schedule, {passive: true});
  addEventListener('resize', resize, {passive: true});
  reduced.addEventListener('change', setMotion);
  const geometryObserver = new ResizeObserver(resize);
  geometryObserver.observe(poster);
  geometryObserver.observe(dock);
  geometryObserver.observe(about);
  schedule();
  requestAnimationFrame(enableLayers);
})();
