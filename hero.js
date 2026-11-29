(() => {
  const run = document.querySelector('.cover-run');
  const poster = run.querySelector('.cover-poster');
  const svg = poster.querySelector('.cover-art');
  const chrome = poster.querySelector('.cover-chrome');
  const about = document.querySelector('#about');
  const mast = document.querySelector('.folio-mast');
  const dock = mast.querySelector('.mast-portrait');
  const flyer = document.querySelector('.flying-portrait');
  const portrait = svg.querySelector('.poster-portrait');
  const artwork = portrait.querySelector('use');
  const mask = svg.querySelector('#portrait-mask circle');
  const matte = portrait.querySelector('.portrait-matte');
  const rim = portrait.querySelector('.portrait-rim');
  const ground = svg.querySelector('.poster-ground');
  const ghost = svg.querySelector('.poster-ghost');
  const branch = svg.querySelector('.poster-branch');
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
  let lastCoverAmount = -1;
  let lastMast = -1;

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
    const travel = about.getBoundingClientRect().top - run.getBoundingClientRect().top - pixels.height;

    layout = {
      width, height, narrow, finalRadius, screenHeight: pixels.height,
      firstRadius: Math.hypot(cornerX, cornerY) + 2,
      faceLeft: pixels.left + (cx - x) * pxPerUnit,
      faceTop: (cy - y) * pxPerUnit,
      diameter: finalRadius * 2 * pxPerUnit,
      targetX: target.left + target.width / 2,
      targetY: target.top + target.height / 2,
      targetSize: target.width,
      travel: Math.max(1, travel),
      ghostX: (x + width * .87 - 1325) * narrow,
      ghostY: height * .025 * narrow,
      branchX: (x + width * .84 - 1340) * narrow,
      titleX: [x + width * mix(.194, .193, narrow), x + width * mix(.815, .840, narrow)],
      titleY: [y + height * mix(.354, .184, narrow), y + height * mix(.453, .191, narrow)],
      titleSize: Math.min(width * mix(.197, .285, narrow), height * .37)
    };

    if (!layered) return;
    svg.setAttribute('viewBox', [x, y, width, height].join(' '));
    artwork.setAttribute('transform', place(faceOffsetX, faceOffsetY, subjectScale, faceX, faceY));
    for (const circle of [mask, matte, rim]) {
      circle.setAttribute('cx', cx);
      circle.setAttribute('cy', cy);
    }
    matte.setAttribute('r', finalRadius);
    rim.setAttribute('r', finalRadius - subjectScale);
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
      mask.setAttribute('r', mix(layout.firstRadius, layout.finalRadius, maskAmount));
      const outline = phase(progress, .32, dockStart);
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

  function drawPlates(progress, coverAmount) {
    const {width, height, narrow, ghostX, ghostY, branchX, titleX, titleY} = layout;
    const leave = .20 * phase(progress, .78, 1) + .80 * phase(coverAmount, .11, .93);
    ghost.setAttribute('transform', place(ghostX + width * .065 * leave, ghostY - height * .03 * leave, mix(1, .60, narrow), 1325, 260));
    ghost.setAttribute('opacity', 1 - leave);
    branch.setAttribute('transform', place(branchX + width * .085 * leave, height * .085 * leave, mix(1, .74, narrow), 1340, 796));
    branch.setAttribute('opacity', 1 - leave);

    names.forEach((letter, i) => {
      const angle = i === 0 ? -10 : -8;
      const direction = i === 0 ? -1 : 1;
      letter.setAttribute('transform', `translate(${direction * width * .055 * leave} 0) rotate(${angle} ${titleX[i]} ${titleY[i]})`);
      letter.setAttribute('opacity', 1 - leave);
    });
    const opacity = 1 - phase(progress, .69, .98);
    chrome.style.setProperty('--cover-chrome-opacity', opacity);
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

  function render() {
    frame = 0;
    const resized = layoutDirty;
    if (resized) {
      measure();
      layoutDirty = false;
    }

    if (!motion) {
      const aboutTop = about.getBoundingClientRect().top;
      drawMast(aboutTop < poster.offsetHeight * .36 ? 1 : 0);
      if (layered && (resized || lastProgress !== 0)) {
        drawPortrait(0);
        drawPlates(0, 0);
        lastProgress = 0;
      }
      return;
    }

    const distance = -run.getBoundingClientRect().top;
    const progress = clamp(distance / layout.travel);
    const coverAmount = clamp((distance - layout.travel) / layout.screenHeight);
    if (!resized && progress === lastProgress && coverAmount === lastCoverAmount) return;
    if (resized || progress !== lastProgress) drawPortrait(progress);
    drawPlates(progress, coverAmount);
    drawMast(phase(progress, .73, mastOpen));
    lastProgress = progress;
    lastCoverAmount = coverAmount;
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
    resize();
  }

  // Leave the source poster visible until its external SVG symbols are available.
  let checks = 0;
  function enableLayers() {
    if (!ground.getBBox().width || !artwork.getBBox().width) {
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
  addEventListener('scroll', schedule, {passive: true});
  addEventListener('resize', resize, {passive: true});
  reduced.addEventListener('change', setMotion);
  const geometryObserver = new ResizeObserver(resize);
  geometryObserver.observe(poster);
  geometryObserver.observe(dock);
  schedule();
  requestAnimationFrame(enableLayers);
})();
