(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const $$ = selector => [...document.querySelectorAll(selector)];
  const { sample, presets, measures, clamp, hz } = Orbit;
  const paths = {
    back: 'M10 5l-7 7 7 7M3 12h18', help: 'M21.5 12A9.5 9.5 0 1 1 2.5 12a9.5 9.5 0 0 1 19 0ZM9 9a3 3 0 1 1 4 2.83q-1 .4-1 2.17m0 3v.4',
    save: 'M4 3h13l4 4v14H3V3h1Zm3 0v6h9V3M7 21v-8h10v8', export: 'M12 2v13m-5-5 5 5 5-5M4 15v6h16v-6',
    move: 'M3 12h18M12 3v18M6 9l-3 3 3 3M18 9l3 3-3 3M9 6l3-3 3 3M9 18l3 3 3-3',
    in: 'M2 12h7l-4-4m4 4-4 4M22 12h-7l4-4m-4 4 4 4', out: 'M9 12H2l4-4m-4 4 4 4m9-4h7l-4-4m4 4-4 4',
    target: 'M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0ZM12 1v6m0 10v6M1 12h6m10 0h6',
    expand: 'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6', shrink: 'M3 9h6V3m6 0v6h6M3 15h6v6m6 0v-6h6',
    minus: 'M4 12h16', plus: 'M4 12h16M12 4v16', reset: 'M4 11a8 8 0 1 1 2 6M4 4v7h7',
    prev: 'M5 5v14M19 5 9 12l10 7Z', next: 'M19 5v14M5 5l10 7-10 7Z', close: 'M5 5l14 14M5 19 19 5'
  };
  function icon(key) {
    const filled = key === 'pause' ? 'M5 4h5v16H5zm9 0h5v16h-5z' : key === 'play' ? 'M6 3l15 9-15 9z' : '';
    return '<svg viewBox="0 0 24 24" aria-hidden="true">' + (filled ?
      '<path fill="currentColor" d="' + filled + '"/>' :
      '<path d="' + paths[key] + '" stroke="currentColor" stroke-width="2" fill="none"/>') + '</svg>';
  }
  $$('[data-icon]').forEach(i => i.innerHTML = icon(i.dataset.icon));
  const press = (node, flag) => node.setAttribute('aria-pressed', String(flag));
  function activate(selector, current) { $$(selector).forEach(b => press(b, b === current)); }
  function range(input, value) {
    input.value = value;
    input.style.setProperty('--pct', (input.valueAsNumber - input.min) / (input.max - input.min) * 100 + '%');
  }
  let notice;
  function message(text) {
    const el = $('#message');
    clearTimeout(notice); el.textContent = text; el.hidden = false;
    notice = setTimeout(() => el.hidden = true, 2800);
  }
  function readHash() {
    const q = new URLSearchParams(location.hash.slice(1));
    if (q.has('s')) {
      try {
        const data = JSON.parse(atob(q.get('s').replaceAll(' ', '+')));
        if (Orbit.valid(data)) return data;
      } catch { }
      message('记录无效，已打开八字轨道');
    }
    const pick = Number(q.get('p'));
    return sample(Number.isInteger(pick) && presets[pick] ? pick : 0);
  }
  const board = new OrbitBoard($('#chart'), false, readHash());
  board.message = message;
  if (location.hash.startsWith('#s=')) board.play(false);
  window.addEventListener('hashchange', () => { board.load(readHash()); board.play(false); });

  function thumbnail(canvas, index, bs = presets[index].create()) {
    const c = canvas.getContext('2d');
    const p = presets[index];
    const pts = [{ bs }, ...Orbit.trace(bs, Orbit.defaults, p.period, 2)];
    const all = pts.flatMap(f => f.bs);
    const xs = all.map(b => b.x), ys = all.map(b => b.y);
    const x = (Math.max(...xs) + Math.min(...xs)) / 2, y = (Math.max(...ys) + Math.min(...ys)) / 2;
    const k = Math.min(177 / (Math.max(...xs) - Math.min(...xs)), 109 / (Math.max(...ys) - Math.min(...ys)));
    const lines = OrbitBoard.paths(pts, pts.length - 1, pts.length, 'bs', { ox: 134 - x * k, oy: 74 + y * k, k });
    for (const [id, track] of lines) {
      c.strokeStyle = c.fillStyle = board.pal[id + 2]; c.lineWidth = 3; c.lineCap = 'round';
      c.beginPath(); for (const point of (index < 2 ? track.slice(0, Math.ceil(track.length / 3) + 1) : track)) c.lineTo(...point); c.stroke();
      const at = track[Math.floor(track.length * .08)];
      c.beginPath(); c.arc(...at, 7.5, 0, 2 * Math.PI); c.fill();
    }
  }
  presets.forEach((p, i) => {
    const btn = document.createElement('button');
    btn.innerHTML = '<small>' + String(i + 1).padStart(2, '0') + '</small><canvas width="260" height="140" aria-hidden="true"></canvas>' + p.name;
    btn.title = p.en;
    btn.onclick = () => {
      board.load(sample(i));
      board.play(!board.motion.matches);
      if (i === 7) thumbnail(btn.querySelector('canvas'), i, board.frame.bs);
    };
    $('#presets').append(btn);
    thumbnail(btn.querySelector('canvas'), i);
  });

  function objects() {
    const box = $('#objects');
    const ids = board.frame.bs.map(b => b.id);
    if (box.dataset.ids !== ids.join()) {
      box.replaceChildren(); box.dataset.ids = ids.join();
      for (const id of ids) {
        const b = document.createElement('button');
        b.textContent = OrbitBoard.nameOf(id);
        b.style.setProperty('--planet', ['#c52c21', '#222322', '#205c99', '#23855d', '#9e491c', '#725399', '#9f3173', '#52702e'][id]);
        b.dataset.id = id;
        b.onclick = () => { board.id = id; board.changed('select'); };
        box.append(b);
      }
    }
    for (const n of box.children) press(n, +n.dataset.id === board.selected.id);
    $('#add').disabled = ids.length >= 8; $('#remove').disabled = ids.length <= 2;
  }
  const fmt = n => Math.abs(n) >= 10000 ? n.toExponential(1) : Math.abs(n) < .00005 ? '0.0000' : n.toFixed(4);
  function graph() {
    const canvas = $('#graph'), ctx = canvas.getContext('2d'), { width: w, height: h } = canvas;
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = '#cbc4b6'; ctx.lineWidth = 1.5;
    for (let y = 0; y <= h; y += h / 4) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    if (!board.frame.alt) { $('#diff').value = '—'; return; }
    const values = [];
    for (let i = board.cursor; i >= 0 && board.frames[i].alt && i > board.cursor - 600; i--)values.push(OrbitBoard.separation(board.frames[i]));
    const highest = Math.max(1e-9, ...values);
    $('#diff').value = values[0].toExponential(3) + ' u';
    ctx.strokeStyle = '#b32a20'; ctx.lineWidth = 3; ctx.beginPath();
    values.reverse().forEach((v, i) => ctx.lineTo(i * w / Math.max(120, values.length - 1), h - 4 - v / highest * (h - 10)));
    ctx.stroke();
  }
  function update(kind) {
    const f = board.frame, selected = board.selected, tick = kind === 'tick';
    const prior = board.cursor < board.frames.length - 1;
    const timeline = $('#timeline');
    timeline.min = board.first; timeline.max = Math.max(board.first + 1, board.frames.length - 1);
    range(timeline, board.cursor);
    timeline.disabled = board.frames.length === board.first + 1;
    $('#time').value = 'T ' + (f.tick / hz).toFixed(2);
    $('#latest').textContent = prior ? '追上' : '当前';
    $('#latest').disabled = !prior;
    $('#prev').disabled = board.cursor === board.first;
    const label = board.playing ? '暂停' : '播放';
    const play = $('#play');
    if (play.textContent !== label) {
      play.innerHTML = icon(board.playing ? 'pause' : 'play') + label;
      play.setAttribute('aria-label', label);
    }
    objects();
    for (const input of $$('[data-prop]')) {
      if (document.activeElement !== input) input.value = +selected[input.dataset.prop].toFixed(6);
    }
    range($('#mass-range'), selected.m);
    const m = measures(f.bs, board.options.g);
    $('#energy').value = fmt(m.energy);
    $('#moment').value = fmt(m.angular);
    $('#error').value = Math.abs(m.energy - board.reference).toExponential(1);
    $('#comparing').hidden = !f.alt;
    $('#split').textContent = f.alt ? '结束对照' : '开始对照';
    $('#delta').disabled = !!f.alt;
    if (!$('#compare').hidden) graph();
    if (tick && !prior && !board.wasReplaying) return;
    board.wasReplaying = prior;
    const followed = board.camera.follow === selected.id;
    press($('#follow'), followed);
    $('#follow span').textContent = (followed ? '取消跟随' : '跟随天体 ') + OrbitBoard.nameOf(selected.id);
    $('#undo').disabled = !board.backup;
    $('#fig').textContent = String(board.index + 1).padStart(2, '0');
    $('#current').textContent = board.edited ? '自定义轨道' : presets[board.index].name;
    const active = $$('#presets button')[board.index];
    activate('#presets button', active);
    if (kind === 'load') {
      $('#presets').scrollLeft = active.offsetLeft - $('#presets').offsetLeft - 12;
      if (board.index >= 1 && board.index <= 4) board.view.trail = board.index === 1 ? 2.8 : presets[board.index].period;
      else board.view.trail = 2.3;
    }
    $('#precision').value = board.options.precision;
    $('#collision').value = board.options.collision;
    for (const [key, value] of Object.entries({ gravity: board.options.g, trail: board.view.trail, stroke: board.view.stroke })) {
      const el = $('#' + key); range(el, value);
      el.nextElementSibling.value = Number(el.value).toFixed(key === 'gravity' ? 2 : 1);
    }
  }
  board.onchange = update;
  update('load');
  $('#play').onclick = () => board.play(!board.playing);
  $('#reset').onclick = () => board.load(board.initial);
  $('#prev').onclick = () => board.seek(board.cursor - 1);
  $('#next').onclick = () => { board.play(false); board.advance(); board.fit(true); board.changed('seek'); };
  $('#latest').onclick = () => board.seek(board.frames.length - 1);
  $('#timeline').oninput = e => board.seek(e.target.valueAsNumber);
  $('#speed').onchange = e => board.speed = +e.target.value;
  $('#fit').onclick = () => { board.autoFit(); board.changed('camera'); };
  $('#smaller').onclick = () => board.zoom(.8);
  $('#larger').onclick = () => board.zoom(1.25);
  $('#follow').onclick = () => board.follow(board.selected.id);
  $('#undo').onclick = () => board.undo();
  const viewer = $('#viewer');
  function expand(on) {
    viewer.classList.toggle('open', on);
    const btn = $('#fullscreen');
    btn.innerHTML = icon(on ? 'shrink' : 'expand');
    btn.title = on ? '退出全屏' : '展开画布'; btn.setAttribute('aria-label', btn.title);
  }
  $('#fullscreen').onclick = async () => {
    const next = !viewer.classList.contains('open');
    expand(next);
    try {
      if (next) await viewer.requestFullscreen?.();
      else if (document.fullscreenElement) await document.exitFullscreen();
    } catch { /* Fixed layout remains available on mobile browsers. */ }
  };
  document.addEventListener('fullscreenchange', () => expand(document.fullscreenElement === viewer));
  document.addEventListener('keydown', e => {
    if ($('dialog[open]') || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'Escape') expand(false);
    if (e.target.closest('input,select,textarea') || (e.code === 'Space' && e.target.closest('button,a'))) return;
    const action = { Space: 'play', KeyR: 'reset', ArrowRight: 'next', ArrowLeft: 'prev' }[e.code];
    if (action) { e.preventDefault(); $('#' + action).click(); }
  });
  for (const btn of $$('.panels button')) btn.onclick = () => {
    activate('.panels button', btn);
    for (const panel of $$('.panel')) panel.hidden = panel.id !== btn.getAttribute('aria-controls');
    update('panel');
  };
  for (const btn of $$('[data-theme]')) btn.onclick = () => {
    activate('[data-theme]', btn); board.theme = btn.dataset.theme;
    viewer.style.setProperty('--chart-ink', board.pal[1]); viewer.style.setProperty('--chart-paper', board.pal[0]);
    board.request();
  };
  for (const btn of $$('[data-mode]')) btn.onclick = () => {
    activate('[data-mode]', btn);
    board.tool = btn.dataset.mode;
    message({ move: '拖动空白处平移画布', attract: '按住空白处吸引天体', repel: '按住空白处推开天体' }[board.tool]);
  };
  function change(fn, preview = false) {
    board.play(false);
    board.beginEdit(); fn(); board.commit();
    if (preview) board.predict();
  }
  for (const el of $$('[data-prop]')) {
    el.onfocus = () => { board.play(false); el.select(); };
    el.onkeydown = e => { if (e.key === 'Enter') el.blur(); };
    el.onchange = () => {
      const k = el.dataset.prop, n = el.valueAsNumber;
      if (!Number.isFinite(n)) { el.value = board.selected[k]; return; }
      const limit = k === 'm' ? [.01, 100] : [-10000, 10000];
      const value = clamp(n, ...limit);
      el.value = value;
      change(() => board.selected[k] = value, true);
    };
  }
  for (const el of [$('#mass-range'), $('#gravity')]) {
    let start = false;
    el.oninput = () => {
      const value = el.valueAsNumber;
      if (!start) { board.play(false); board.beginEdit(); start = true; }
      if (el.id === 'gravity') board.options.g = value;
      else board.selected.m = value;
      board.predict();
    };
    el.onchange = () => { start = false; board.commit(); board.predict(); };
  }
  $('#add').onclick = () => change(() => {
    const bs = board.frame.bs;
    let id = 0; while (bs.some(b => b.id === id)) id++;
    const { x, y } = board.camera;
    const candidates = Array.from({ length: 12 }, (_, i) => Orbit.body(id, x + .7 * Math.cos(i * .52), y + .7 * Math.sin(i * .52), .3, -.2));
    const gap = b => Math.min(...bs.map(a => Math.hypot(a.x - b.x, a.y - b.y)));
    bs.push(candidates.sort((a, b) => gap(b) - gap(a))[0]); board.id = id; board.autoFit();
  }, true);
  $('#remove').onclick = () => change(() => {
    board.frame.bs = board.frame.bs.filter(b => b.id !== board.id);
    board.id = board.frame.bs[0].id; board.autoFit();
  }, true);
  $('#precision').onchange = e => { const value = +e.target.value; change(() => board.options.precision = value); };
  $('#collision').onchange = e => { const value = e.target.value; change(() => board.options.collision = value); };
  for (const el of [$('#trail'), $('#stroke')]) el.oninput = () => {
    board.view[el.id] = +el.value; range(el, el.value); el.nextElementSibling.value = (+el.value).toFixed(1); board.request();
  };
  for (const el of $$('[data-layer]')) el.onchange = () => { board.view[el.dataset.layer] = el.checked; board.request(); };
  $('#split').onclick = () => {
    const on = !board.frame.alt;
    board.compare(on ? +$('#delta').value : 0);
    if (on) { board.play(true); message('对照已启动，虚线表示扰动后的系统'); }
  };

  // Pause behind modal windows. Loading a stored state deliberately leaves it paused.
  let resume = false;
  for (const d of $$('dialog')) {
    const close = document.createElement('button');
    close.className = 'close'; close.innerHTML = icon('close'); close.setAttribute('aria-label', '关闭');
    d.prepend(close); close.onclick = () => d.close();
    d.addEventListener('click', e => {
      if (e.target === d) {
        const r = d.getBoundingClientRect();
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close();
      }
    });
    d.onclose = () => { if (resume) board.play(true); };
  }
  for (const btn of $$('[data-dialog]')) btn.onclick = () => {
    resume = board.playing; board.play(false);
    if (btn.dataset.dialog === 'files') {
      $('#url').hidden = true; $('#file-status').textContent = ''; listRecords();
    }
    if (btn.dataset.dialog === 'output') { $('#progress').textContent = ''; formatNote(); }
    $('#' + btn.dataset.dialog).showModal();
  };
  const storage = 'kastorice.orbits.v1';
  function records() {
    try { return JSON.parse(localStorage.getItem(storage) || '[]').filter(r => Orbit.valid(r.state)); }
    catch { return []; }
  }
  function write(items) {
    try { localStorage.setItem(storage, JSON.stringify(items)); listRecords(); return true; }
    catch { $('#file-status').textContent = '此浏览器无法保存记录，请复制实验链接。'; return false; }
  }
  function listRecords() {
    const box = $('#records'); box.replaceChildren();
    records().forEach(({ date, state }, i) => {
      const row = document.createElement('div'), load = document.createElement('button'), del = document.createElement('button');
      load.textContent = (state.edited ? '自定义' : presets[state.index].name) + ' · ' + date;
      load.title = '载入此刻';
      del.setAttribute('aria-label', '删除这条记录'); del.innerHTML = icon('close');
      load.onclick = () => { resume = false; board.load(state); $('#files').close(); };
      del.onclick = () => { if (del.textContent === '确认删除') write(records().filter((_, n) => n !== i)); else del.textContent = '确认删除'; };
      row.append(load, del); box.append(row);
    });
  }
  $('#save').onclick = () => {
    const item = { date: new Date().toLocaleString('zh-CN', { hour12: false }), state: board.snapshot() };
    if (write([item, ...records()])) $('#file-status').textContent = '已保存，点击记录可载入。';
  };
  $('#share').onclick = async () => {
    const field = $('#url');
    field.value = location.href.split('#')[0] + '#s=' + btoa(JSON.stringify(board.snapshot()));
    field.hidden = false; field.select();
    try { await navigator.clipboard.writeText(field.value); $('#file-status').textContent = '链接已复制。'; }
    catch { $('#file-status').textContent = '请复制上面的链接。'; }
  };
  function formatNote() {
    const kind = $('#format').value, dynamic = kind === 'GIF' || kind === 'WebM';
    $('#format-note').textContent = dynamic ? '从当前状态向前模拟 4 个时间单位，生成 4 秒动画。生成时请保持页面可见。' :
      kind === 'SVG' ? '导出矢量轨迹和天体图。可在矢量编辑器中单独修改线条。' : '导出当前画布的双倍分辨率图像。';
    if (kind === 'WebM' && (!window.MediaRecorder || !MediaRecorder.isTypeSupported('video/webm'))) {
      $('#format-note').textContent = '此浏览器无法生成 WebM，请选择 GIF 或静态格式。'; $('#download').disabled = true;
    } else $('#download').disabled = false;
  }
  $('#format').onchange = formatNote;

  function svg(art) {
    const { w, h, view, pal, frame } = board;
    const project = board.project(), { k, ox, oy } = project;
    const lines = OrbitBoard.paths(board.frames, board.cursor, Math.round(view.trail * hz), 'bs', project);
    let s = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + h + '"><rect width="100%" height="100%" fill="' + pal[0] + '"/>';
    if (!art && view.grid) {
      s += '<defs><pattern id="grid" patternUnits="userSpaceOnUse" width="24" height="24" x="' + ox + '" y="' + oy + '"><path d="M24 0H0V24" stroke="' + pal[1] + '" opacity=".17" fill="none"/></pattern></defs><rect width="100%" height="100%" fill="url(#grid)"/>';
    }
    const points = pts => pts.map(p => p.map(x => x.toFixed(3)).join(',')).join(' ');
    const at = b => [ox + k * b.x, oy - k * b.y];
    if (!art && view.guide) s += '<polygon points="' + points(frame.bs.map(at)) + '" stroke="' + pal[1] + '" stroke-dasharray="4 5" opacity=".45" fill="none"/>';
    for (const [id, pts] of lines) s += '<polyline points="' + points(pts) + '" fill="none" stroke="' + pal[id + 2] + '" stroke-linecap="round" stroke-linejoin="round" stroke-width="' + view.stroke + '"/>';
    if (!art) for (const b of frame.bs) {
      const [x, y] = at(b), r = clamp(board.radius * Math.cbrt(b.m), 8, 30);
      s += '<g fill="' + pal[b.id + 2] + '" transform="translate(' + x + ' ' + y + ')"><circle r="' + r + '" stroke="' + pal[0] + '" stroke-width="2"/>';
      if (view.labels) s += '<text x="' + (r + 6) + '" y="-12" font-family="monospace">' + OrbitBoard.nameOf(b.id) + '</text>';
      s += '</g>';
    }
    return new Blob([s + '</svg>'], { type: 'image/svg+xml' });
  }

  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  async function animate(kind, canvas, art) {
    const sim = Object.assign(Object.create(OrbitBoard.prototype), board, {
      compact: false, playing: true, camera: { ...board.camera }, future: null, force: null,
      frames: board.frames.slice(0, board.cursor + 1), onchange: null, message: null, request() { }
    });
    const ctx = canvas.getContext('2d', { willReadFrequently: kind === 'GIF' });
    const { width, height } = canvas;
    const chunks = [];
    let recorder, worker, finished, stream;
    try {
      if (kind === 'GIF') {
        worker = new Worker('orbit-gif.js?v=0548aab2c206');
        finished = new Promise((resolve, reject) => {
          worker.onerror = () => reject(new Error('无法启动 GIF 编码，请通过网站访问。'));
          worker.onmessage = e => resolve(new Blob([e.data], { type: 'image/gif' }));
        });
        worker.postMessage({ width, height, palette: board.pal });
      } else {
        stream = canvas.captureStream(20);
        recorder = new MediaRecorder(stream, { mimeType: 'video/webm', videoBitsPerSecond: 4500000 });
        recorder.ondataavailable = e => chunks.push(e.data);
        finished = new Promise(resolve => recorder.onstop = () => resolve(new Blob(chunks, { type: 'video/webm' })));
        recorder.start();
      }
      const start = performance.now();
      for (let i = 0; i < 80; i++) {
        if (!$('#output').open) throw new Error('已取消。');
        sim.draw(canvas, art);
        if (worker) {
          const buf = ctx.getImageData(0, 0, width, height).data.buffer;
          worker.postMessage({ buf }, [buf]);
        }
        $('#progress').textContent = '正在绘制 ' + (i + 1) + ' / 80';
        await wait(worker ? 6 : Math.max(1, start + (i + 1) * 50 - performance.now()));
        for (let j = 0; j < 3; j++)if (!sim.advance()) throw new Error('天体距离过近，请调整后再试。');
        sim.fit();
      }
      if (worker) worker.postMessage({ finish: true }); else recorder.stop();
      return await finished;
    } finally {
      worker?.terminate(); stream?.getTracks().forEach(t => t.stop());
    }
  }
  $('#download').onclick = async () => {
    const kind = $('#format').value, art = $('#content').value === 'art';
    const canvas = document.createElement('canvas');
    const scale = kind === 'PNG' ? 2 : Math.min(2, (kind === 'GIF' ? 640 : 1280) / board.w, 900 / board.h);
    canvas.width = Math.round(board.w * scale / 2) * 2; canvas.height = Math.round(board.h * scale / 2) * 2;
    const controls = $$('#output select,#download');
    if (art && (!board.view.trail || board.cursor === 0 || board.frame.cut) && ['PNG', 'SVG'].includes(kind)) {
      $('#progress').textContent = '还没有可见轨迹，请开启尾迹并播放片刻。'; return;
    }
    controls.forEach(b => b.disabled = true);
    try {
      let blob;
      if (kind === 'SVG') blob = svg(art);
      else if (kind === 'PNG') {
        board.draw(canvas, art); blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
      } else blob = await animate(kind, canvas, art);
      if (!blob?.size) throw new Error('未能生成文件，请更换格式。');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = 'three-body-' + board.frame.tick + '.' + kind.toLowerCase();
      a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      $('#progress').textContent = '文件已生成。';
    } catch (e) { $('#progress').textContent = e.message; }
    finally { controls.forEach(b => b.disabled = false); }
  };
})();
