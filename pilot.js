(() => {
  const panel = document.getElementById('pilot');
  const modes = ['rotor', 'prism', 'echo'];
  const controls = [...panel.querySelectorAll('[name="optics"]')];
  const speed = panel.querySelector('#drive');
  const theater = panel.querySelector('#theater');
  const motion = panel.querySelector('#motion');
  const system = matchMedia('(prefers-reduced-motion: reduce)');
  const terminal = panel.querySelector('.command-bay');
  const command = terminal.querySelector('input');
  const emit = (name, detail) => window.dispatchEvent(new CustomEvent(name, {detail}));
  const fire = () => emit('stage-pulse');
  let motionOverride = false;

  emit('stage-pilot', true);
  function setSpeed() {
    panel.querySelector('#drive-value').value = speed.value + '%';
    emit('stage-drive', Number(speed.value) / 100);
  }
  function setMotion(enabled) {
    motion.setAttribute('aria-pressed', String(enabled));
    motion.textContent = enabled ? '暂停动态' : '恢复动态';
    emit('stage-motion', enabled);
  }
  controls.forEach(radio => {
    radio.addEventListener('change', () => emit('stage-mode', Number(radio.value)));
  });
  speed.addEventListener('input', setSpeed);
  panel.querySelector('#fire').addEventListener('click', fire);
  motion.addEventListener('click', () => {
    motionOverride = true;
    setMotion(motion.getAttribute('aria-pressed') !== 'true');
  });
  system.addEventListener('change', () => {
    if (!motionOverride) setMotion(!system.matches);
  });
  setMotion(!system.matches);

  theater.hidden = !document.fullscreenEnabled;
  theater.addEventListener('click', async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await panel.requestFullscreen();
    } catch {
      theater.textContent = '全屏不可用';
    }
  });
  document.addEventListener('fullscreenchange', () => {
    theater.textContent = document.fullscreenElement ? '退出全屏' : '全屏显示';
  });

  terminal.addEventListener('toggle', () => { if (terminal.open) command.focus(); });
  terminal.querySelector('form').addEventListener('submit', event => {
    event.preventDefault();
    const [action, arg] = command.value.trim().toLowerCase().split(/\s+/);
    let result = 'help / inspect / pulse / drive 0–100 / mode rotor|prism|echo';
    if (action === 'inspect') {
      const active = controls.find(radio => radio.checked);
      result = 'optics.mode = ' + modes[Number(active.value)] + ' · drive = ' + speed.value + '%';
    } else if (action === 'pulse') {
      fire();
      result = 'pulse → emitted';
    } else if (action === 'mode' && modes.includes(arg)) {
      controls[modes.indexOf(arg)].click();
      result = 'optics.mode → ' + arg;
    } else if (action === 'drive' && /^\d{1,3}$/.test(arg) && Number(arg) <= 100) {
      speed.value = arg;
      setSpeed();
      result = 'drive → ' + speed.value + '%';
    }
    terminal.querySelector('output').value = result;
    command.select();
  });
})();