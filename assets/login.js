// Login animado (29/11/2026): formas em camadas e cartão inclinando com o mouse
(function(){
const tela=document.getElementById('auth-screen');if(!tela)return;
const marca=tela.querySelector('.auth-marca'),card=tela.querySelector('.auth-card');
if(marca&&!marca.querySelector('.lg-formas'))marca.insertAdjacentHTML('afterbegin','<div class="lg-formas" aria-hidden="true"><span class="lg-f lg-f1"></span><span class="lg-f lg-f2"></span><span class="lg-f lg-f3"></span><span class="lg-f lg-f4"></span></div>');
if(matchMedia('(prefers-reduced-motion: reduce)').matches||!matchMedia('(hover:hover)').matches)return;
let raf=0;
tela.addEventListener('pointermove',e=>{if(raf)return;raf=requestAnimationFrame(()=>{raf=0;
  const mx=e.clientX/innerWidth*2-1,my=e.clientY/innerHeight*2-1;marca.style.setProperty('--mx',mx.toFixed(3));marca.style.setProperty('--my',my.toFixed(3));
  const r=card.getBoundingClientRect(),cx=Math.max(-1,Math.min(1,(e.clientX-r.left)/r.width*2-1)),cy=Math.max(-1,Math.min(1,(e.clientY-r.top)/r.height*2-1));
  card.style.setProperty('--cx',cx.toFixed(3));card.style.setProperty('--cy',cy.toFixed(3));});});
tela.addEventListener('pointerleave',()=>{['--mx','--my'].forEach(v=>marca.style.setProperty(v,0));['--cx','--cy'].forEach(v=>card.style.setProperty(v,0));});
})();
