'use strict';

// Semantic buttons follow the exact canvas controls. Native WeChat uses the
// same hit regions; the web layer adds keyboard and screen-reader access.
const citadelControls = document.getElementById('game-controls');
const citadelStatus = document.getElementById('game-status');
let citadelApplication;
function syncCitadelControls(controls, summary) {
  const focusedId = document.activeElement?.dataset?.action;
  citadelControls.replaceChildren(...controls.map(control => {
    const button = document.createElement('button');
    button.type = 'button'; button.textContent = control.label;
    button.dataset.action = control.id; button.disabled = control.disabled;
    if (control.detail) button.setAttribute('aria-description', control.detail);
    if (control.id.startsWith('lane:') || control.id.startsWith('weapon:') || control.id.startsWith('target:')) button.setAttribute('aria-pressed', String(control.selected));
    button.style.cssText = `left:${control.x}px;top:${control.y}px;width:${control.w}px;height:${control.h}px`;
    // The canvas needs the exact point for minimap taps and drags. Keep the
    // semantic button focusable so keyboard activation still returns home.
    if(control.id==='minimap')button.style.pointerEvents='none';
    let press,moved=false;
    button.addEventListener('pointerdown',event=>{press={x:event.clientX,y:event.clientY};moved=false;});
    button.addEventListener('pointermove',event=>{if(press&&Math.hypot(event.clientX-press.x,event.clientY-press.y)>8)moved=true;});
    button.addEventListener('pointercancel',()=>{press=null;moved=true;});
    button.addEventListener('click',event=>{if(event.detail===0||!moved)citadelApplication.dispatch(control.id);press=null;});
    if (focusedId === control.id) queueMicrotask(() => button.focus({preventScroll: true}));
    return button;
  }));
  citadelStatus.textContent = summary;
}
const citadelQuery=new URLSearchParams(window.location.search);
citadelApplication = CitadelApp.start({
  document, window, Image,
  localStorage: {getItem: key => window.localStorage.getItem(key), setItem: (key, value) => window.localStorage.setItem(key, value)},
  requestAnimationFrame: fn => requestAnimationFrame(fn),
  onControls: syncCitadelControls,
  playtest: citadelQuery.get('playtest')==='1'&&!citadelQuery.has('siegeGrowth'),
  siegeGrowth: citadelQuery.get('siegeGrowth')==='1',
});
