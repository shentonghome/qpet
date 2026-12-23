'use strict';

const { ipcRenderer } = require('electron');

window.addEventListener('DOMContentLoaded', () => {
  const box = document.getElementById('debugBox');
  function fit() {
    // On narrow monitors lay out a wider text block, then scale it into the gap.
    const width = Math.max(268, window.innerWidth);
    box.style.width = width + 'px';
    const scale = Math.min(window.innerWidth / width, window.innerHeight / Math.max(1, box.offsetHeight));
    box.style.transform = `scale(${scale})`;
  }
  window.addEventListener('resize', fit);
  ipcRenderer.on('debug:text', (_, text) => {
    if (box.textContent === text) return;
    box.textContent = text;
    fit();
  });
});
