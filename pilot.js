(() => {
  const panel = document.getElementById('pilot');
  const input = panel.querySelector('#drive');
  const emit = (name,detail) => window.dispatchEvent(new CustomEvent(name,{detail}));
  const theater = panel.querySelector('#theater');
  let ownsFullscreen = false;
  theater.hidden = !document.fullscreenEnabled;
  theater.onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else { await document.documentElement.requestFullscreen(); ownsFullscreen = true; }
    } catch { theater.textContent='全屏不可用'; }
  };
  document.addEventListener('fullscreenchange', () => {
    theater.textContent = document.fullscreenElement ? '窗口模式' : '全屏';
    if (!document.fullscreenElement) ownsFullscreen=false;
  });
  document.getElementById('takeover').addEventListener('click', () => {
    panel.showModal();
    document.body.classList.add('in-cockpit');
    emit('stage-pilot',true);
    emit('stage-mode',Number(panel.querySelector(':checked').value));
    emit('stage-drive',Number(input.value)/100);
  });
  panel.querySelector('#release').onclick = () => panel.close();
  panel.addEventListener('close', () => {
    if (ownsFullscreen && document.fullscreenElement) document.exitFullscreen().catch(()=>{});
    document.body.classList.remove('in-cockpit');
    emit('stage-pilot',false);
    emit('stage-mode',Number(document.querySelector('[name="project-mode"]:checked')?.value || 0));
    emit('stage-drive',.4);
  });
  panel.querySelectorAll('[name=optics]').forEach(radio=>{
    radio.onchange=()=>emit('stage-mode',Number(radio.value));
  });
  input.oninput=()=>{
    panel.querySelector('#drive-value').textContent=input.value+'%';
    emit('stage-drive',Number(input.value)/100);
  };
  const fire = () => document.querySelector('#pulse').click();
  const terminal = panel.querySelector('.command-bay');
  const command = terminal.querySelector('input');
  const response = terminal.querySelector('output');
  const modes = ['rotor','prism','echo'];
  terminal.addEventListener('toggle',()=>{ if(terminal.open) command.focus(); });
  terminal.querySelector('form').onsubmit = event => {
    event.preventDefault();
    const tokens=command.value.trim().toLowerCase().split(/\s+/);
    let result='可用指令：help / inspect / pulse / drive 0–100 / mode rotor|prism|echo';
    if(tokens[0]==='pulse'){fire(); result='pulse → emitted';}
    if(tokens[0]==='inspect'){
      const mode=modes[Number(panel.querySelector(':checked').value)];
      result='optics.mode = '+mode+'   drive = '+input.value+'%';
    }
    if(tokens[0]==='mode' && modes.includes(tokens[1])){
      panel.querySelectorAll('[name=optics]')[modes.indexOf(tokens[1])].click();
      result='optics.mode → '+tokens[1];
    }
    if(tokens[0]==='drive' && /^\d{1,3}$/.test(tokens[1]) && Number(tokens[1])<=100){
      input.value=tokens[1];input.dispatchEvent(new Event('input'));
      result='drive → '+input.value+'%';
    }
    response.textContent=result;command.select();
  };
  panel.querySelector('#pilot-pulse').onclick=fire;
  panel.addEventListener('click', event => {
    if (event.target === panel || event.target.classList.contains('pilot-reticle')) fire();
  });
})();
