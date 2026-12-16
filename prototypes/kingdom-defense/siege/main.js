'use strict';

// Semantic buttons follow the exact canvas controls. Native WeChat uses the
// same hit regions; the web layer adds keyboard and screen-reader access.
const siegeControls = document.getElementById('game-controls');
const siegeStatus = document.getElementById('game-status');
let siegeApplication;
function syncSiegeControls(controls, summary) {
  const focusedId = document.activeElement?.dataset?.action;
  siegeControls.replaceChildren(...controls.map(control => {
    const button = document.createElement('button');
    button.type = 'button'; button.textContent = control.label;
    button.dataset.action = control.id; button.disabled = control.disabled;
    if (control.id.startsWith('target:')) button.setAttribute('aria-pressed', String(control.selected));
    button.style.cssText = `left:${control.x}px;top:${control.y}px;width:${control.w}px;height:${control.h}px`;
    button.addEventListener('click', () => siegeApplication.dispatch(control.id));
    if (focusedId === control.id) queueMicrotask(() => button.focus({preventScroll: true}));
    return button;
  }));
  siegeStatus.textContent = summary;
}
siegeApplication = KingdomSiegeApp.start({
  document, window, Image,
  localStorage: {getItem: key => window.localStorage.getItem(key), setItem: (key, value) => window.localStorage.setItem(key, value)},
  requestAnimationFrame: fn => requestAnimationFrame(fn),
  onControls: syncSiegeControls,
});
