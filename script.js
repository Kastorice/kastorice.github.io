(() => {
  const chapters = [
    ['home','序幕','OVERTURE'], ['about','关于','PROFILE'],
    ['skills','技能','TOOLKIT'], ['projects','项目','PROJECTS'],
    ['experience','经历','TIMELINE'], ['articles','文章','WRITING'],
    ['contact','联系','CONTACT']
  ];
  const dialog = document.querySelector('#index-panel');
  const track = document.querySelector('#track');
  const links = document.querySelector('#index-links');
  const sections = chapters.map(([id]) => document.getElementById(id));
  const motion = document.getElementById('motion');
  const sound = document.getElementById('sound');
  const systemMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let motionOn = !systemMotion.matches;
  let manualMotion = false;
  let audioContext;
  let soundOn = false;
  let pulseTimer;
  let current = -1;
  let updateFrame = 0;
  const pad = (number, size = 2) => String(number).padStart(size, '0');
  const emit = (name, detail) => window.dispatchEvent(new CustomEvent(name, {detail}));

  chapters.forEach(([id,label,en], index) => {
    const tick = document.createElement('a');
    tick.href = '#' + id;
    tick.setAttribute('aria-label', label);
    tick.title = label;
    track.append(tick);
    const item = tick.cloneNode();
    item.removeAttribute('aria-label');
    for (const [tag, text] of [['small', pad(index+1)], ['b',label], ['em',en]]) {
      const node = document.createElement(tag);
      node.textContent = text;
      item.append(node);
    }
    item.addEventListener('click', () => dialog.close());
    links.append(item);
  });

  function sync() {
    updateFrame = 0;
    const margin = innerHeight * .4;
    let index = 0;
    sections.forEach((section, i) => {
      if (section && section.getBoundingClientRect().top <= margin) index = i;
    });
    const maximum = Math.max(1, document.documentElement.scrollHeight-innerHeight);
    const progress = Math.max(0,Math.min(1,scrollY/maximum));
    if (progress > .999) index = chapters.length - 1;
    if (index !== current) {
      const previous = current;
      current = index;
      const [id,label] = chapters[index];
      if (previous >= 0 && motionOn && !dialog.open && !document.body.classList.contains('in-cockpit')) {
        const cut = document.querySelector('.chapter-cut');
        cut.firstElementChild.textContent=pad(index+1)+' / '+chapters[index][2];
        cut.classList.remove('crossing');
        void cut.offsetWidth;
        cut.classList.add('crossing');
      }
      document.getElementById('current-no').textContent = pad(index+1);
      document.getElementById('current-name').textContent = label;
      document.querySelector('.transport-chapter').href = '#' + id;
      [...track.children].forEach((tick,i) => {
        if (i === index) tick.setAttribute('aria-current','location');
        else tick.removeAttribute('aria-current');
        tick.toggleAttribute('data-past', i < index);
      });
    }
    document.getElementById('progress').textContent = pad(Math.round(progress*100),3)+'%';
  }
  function scheduleSync() { if (!updateFrame) updateFrame=requestAnimationFrame(sync); }
  addEventListener('scroll',scheduleSync,{passive:true});
  addEventListener('resize',scheduleSync);
  new ResizeObserver(scheduleSync).observe(document.body);
  sync();

  function setMotion(on) {
    motionOn=on;
    motion.setAttribute('aria-pressed',String(on));
    motion.querySelector('.motion-glyph').textContent=on?'Ⅱ':'▷';
    motion.setAttribute('aria-label',on?'暂停动态效果':'恢复动态效果');
    document.body.classList.toggle('still',!on);
    emit('stage-motion',on);
  }
  motion.onclick=()=>{manualMotion=true;setMotion(!motionOn);};
  systemMotion.addEventListener('change', e=>{if(!manualMotion)setMotion(!e.matches);});
  setMotion(motionOn);
  function tone(from, to, duration, type='sine') {
    if (!soundOn || audioContext?.state!=='running') return;
    const time = audioContext.currentTime;
    const osc = audioContext.createOscillator(), volume = audioContext.createGain();
    osc.type=type;
    osc.frequency.setValueAtTime(from,time);
    osc.frequency.exponentialRampToValueAtTime(to,time+duration);
    volume.gain.setValueAtTime(.0001,time);
    volume.gain.exponentialRampToValueAtTime(.085,time+.015);
    volume.gain.exponentialRampToValueAtTime(.0001,time+duration);
    osc.connect(volume).connect(audioContext.destination);
    osc.start(time);osc.stop(time+duration);
    osc.onended=()=>{osc.disconnect();volume.disconnect();};
  }
  sound.onclick=async()=>{
    if(!soundOn) {
      try {
        audioContext ||= new (window.AudioContext || window.webkitAudioContext)();
        await audioContext.resume();
      } catch { sound.title='当前浏览器无法启用音效';return; }
    }
    soundOn=!soundOn;
    sound.setAttribute('aria-pressed',String(soundOn));
    sound.setAttribute('aria-label',soundOn?'关闭音效':'开启音效');
    if(soundOn) tone(270,620,.19);
    else if(audioContext) await audioContext.suspend();
  };
  function openIndex() {
    if(dialog.open) return;
    dialog.showModal();
    document.body.classList.add('index-open');
    tone(350,510,.11);
  }
  document.getElementById('open-index').onclick=openIndex;
  document.getElementById('close-index').onclick=()=>dialog.close();
  dialog.addEventListener('close',()=>document.body.classList.remove('index-open'));
  dialog.addEventListener('click',e=>{
    if(e.target!==dialog)return;
    const r=dialog.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom) dialog.close();
  });

  const cover=document.querySelector('.cover');
  const pulse=document.getElementById('pulse');
  pulse.onclick=()=>{
    emit('stage-pulse');
    tone(210,42,.84);
    clearTimeout(pulseTimer);
    document.body.classList.remove('firing');
    if(motionOn){void document.body.offsetWidth;document.body.classList.add('firing');}
    pulse.querySelector('span').textContent='脉冲已发射';
    pulseTimer=setTimeout(()=>{
      document.body.classList.remove('firing');
      pulse.querySelector('span').textContent='发射脉冲';
    },1000);
  };
  cover.addEventListener('pointermove',e=>{
    if(!motionOn)return;
    const delta=Math.round((e.clientX / innerWidth - .5)*90);
    document.getElementById('azimuth').textContent=(delta<0?'−':'+')+pad(Math.abs(delta),3);
  });
  document.addEventListener('keydown',e=>{
    if(e.target.closest('input,textarea,select,[contenteditable=true]') || e.ctrlKey || e.metaKey || e.altKey || e.repeat)return;
    if(e.key.toLowerCase()==='i'){e.preventDefault();if(dialog.open)dialog.close();else openIndex();}
  });
})();
