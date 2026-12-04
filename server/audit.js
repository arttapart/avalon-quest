window._aud=new Map();
window.AUDIT=function(tag){const scE=document.querySelector('.screen');if(!scE)return;const sc=scE.getBoundingClientRect();const ph=(window.G&&G.phase)||'?';
 const rad=cs=>['borderTopLeftRadius','borderTopRightRadius','borderBottomLeftRadius','borderBottomRightRadius'].some(k=>parseFloat(cs[k])>0);
 const add=(what)=>{const k=what+' @'+(tag||ph);if(!_aud.has(k))_aud.set(k,1);};
 if(Math.abs(sc.left)>1||Math.abs(sc.top)>1||Math.abs(sc.right-innerWidth)>1||Math.abs(sc.bottom-innerHeight)>1)add('screen not full viewport '+[sc.left,sc.top,sc.right,sc.bottom].map(Math.round));
 if(rad(getComputedStyle(scE)))add('.screen radius');if(rad(getComputedStyle(scE,'::after')))add('.screen::after radius');
 for(const el of document.querySelectorAll('.screen *')){const r=el.getBoundingClientRect();if(r.width<2||r.height<2)continue;
  const cs=getComputedStyle(el);if(cs.visibility==='hidden'||cs.display==='none')continue;
  const full=r.left<=sc.left+2&&r.right>=sc.right-2&&r.top<=sc.top+2&&r.bottom>=sc.bottom-2;
  if(full&&rad(cs))add('full-cover radius: '+el.tagName.toLowerCase()+(el.id?'#'+el.id:'')+'.'+[...el.classList].join('.')+' '+cs.borderTopLeftRadius);
  if(full&&rad(getComputedStyle(el,'::before')))add('full-cover ::before radius '+el.className);
  if(full&&rad(getComputedStyle(el,'::after')))add('full-cover ::after radius '+el.className);}
};
/* windows: 1.5s after a window opened, nothing behind it may still be animating (the scene must be frozen) */
window._modalSince=0;
window.WINCHECK=function(){const sc=document.getElementById('scr');if(!sc||!sc.querySelector('.smk,.mBg')){_modalSince=0;return;}
 const now=performance.now();if(!_modalSince){_modalSince=now;return;}if(now-_modalSince<1500)return;
 for(const a of document.getAnimations()){if(a.playState!=='running')continue;const t=a.effect&&a.effect.target;if(!t||!t.closest||!sc.contains(t))continue;
  if(t.closest('.smk')&&a.effect.getTiming().iterations===Infinity)_aud.set('window backdrop keeps animating: '+a.animationName,1);
  if(!t.closest('.smk,.tmodal,.night.isOpen,.bc,.mLoad'))_aud.set('animation behind open window: '+(a.animationName||a.transitionProperty)+' on '+String(t.className).slice(0,30)+' @'+((window.G&&G.phase)||'?'),1);}};
setInterval(()=>{try{AUDIT();WINCHECK()}catch(e){}},250);
