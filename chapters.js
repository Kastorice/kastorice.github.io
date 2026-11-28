(() => {
  const controls = document.querySelector('.project-picker');
  if (!controls) return;
  controls.addEventListener('change', (event) => {
    if (event.target.name !== 'project-mode') return;
    window.dispatchEvent(new CustomEvent('stage-mode', {
      detail: Number(event.target.value)
    }));
  });
})();
