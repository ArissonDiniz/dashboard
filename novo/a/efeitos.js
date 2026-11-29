// Efeitos visuais (29/11/2026): números contando, barras crescendo e skeleton no carregamento.
// Tudo respeita "reduzir movimento" do computador.
(function(){
'use strict';
const calmo=matchMedia('(prefers-reduced-motion: reduce)').matches;

// ── números contando ──
const NUM='.hs-v,.kpi-v,.kx-item strong,.ci-n,.dia-grande strong,.dia-pn,.corrida-num strong,.an-n,.pc-resumo strong';
// o painel redesenha os cards a cada atualização: o valor anterior fica guardado pela posição, não pelo elemento
const ultimo=new Map();
function chave(el){const c=el.className||el.tagName,dono=el.closest('[id]'),irm=dono?[...dono.querySelectorAll(el.tagName+(el.className?'.'+[...el.classList].join('.'):''))]:[];return (dono?dono.id:'')+'|'+c+'|'+irm.indexOf(el)+'|'+(el.closest('.kpi,.hs,.ci,.dia-passo')?.querySelector('.kpi-l,.hs-l,.ci-t,.dia-pt,span')?.textContent||'');}
// entradas (cards surgindo, barras crescendo) só nos primeiros segundos depois de abrir
setTimeout(()=>document.documentElement.classList.add('ef-pronto'),4000);
new MutationObserver(()=>{const s=document.getElementById('app-shell');if(s&&!s.hidden&&!document.documentElement.classList.contains('ef-pronto'))setTimeout(()=>document.documentElement.classList.add('ef-pronto'),2500);}).observe(document.documentElement,{attributes:true,subtree:true,attributeFilter:['hidden']});
function contar(el){
  if(el._contando)return;
  const txt=el.textContent.trim(),m=txt.match(/^(\d[\d.]*)(.*)$/);if(!m)return;
  const fim=parseInt(m[1].replace(/\./g,''),10),resto=m[2];if(!isFinite(fim))return;
  const k=chave(el),ini=ultimo.has(k)?ultimo.get(k):(document.documentElement.classList.contains('ef-pronto')?fim:0);ultimo.set(k,fim);
  if(calmo||ini===fim||fim>99999)return;
  const fmt=n=>(m[1].includes('.')?n.toLocaleString('pt-BR'):String(n))+resto,t0=performance.now(),dur=fim-ini>20?800:450;
  el._contando=true;
  const passo=t=>{const p=Math.min(1,(t-t0)/dur),e=1-Math.pow(1-p,3);el.textContent=fmt(Math.round(ini+(fim-ini)*e));
    if(p<1)requestAnimationFrame(passo);else{el.textContent=txt;el._contando=false;}};
  requestAnimationFrame(passo);
}
function varrer(raiz){if(raiz.nodeType!==1)return;if(raiz.matches?.(NUM))contar(raiz);raiz.querySelectorAll?.(NUM).forEach(contar);}
new MutationObserver(ms=>{for(const m of ms){
  if(m.type==='characterData'){const el=m.target.parentElement;if(el&&el.matches(NUM))contar(el);continue;}
  m.addedNodes.forEach(n=>{if(n.nodeType===3){const el=n.parentElement;if(el&&el.matches(NUM))contar(el);}else varrer(n);});
}}).observe(document.body,{childList:true,subtree:true,characterData:true});

// ── skeleton enquanto o painel carrega ──
function esqueleto(){
  const l=document.getElementById('loading');if(!l||l.querySelector('.skel'))return;
  const b=(w,h,c='')=>'<span class="skel-b '+c+'" style="width:'+w+';height:'+h+'"></span>';
  l.insertAdjacentHTML('beforeend','<div class="skel" aria-hidden="true"><div class="skel-hero">'+b('40%','28px')+b('70%','18px')+'<div class="skel-lin">'+b('100%','70px')+b('100%','70px')+b('100%','70px')+'</div></div>'+
    '<div class="skel-grade">'+Array(6).fill('<div class="skel-card">'+b('36px','36px','skel-r')+b('60%','14px')+b('40%','30px')+'</div>').join('')+'</div></div>');
}
esqueleto();

// ── skeleton na ficha enquanto o histórico carrega ──
function fichaEsqueleto(){
  const ed=document.getElementById('crm-editor');if(!ed)return;
  let s=document.getElementById('ficha-skel');
  if(!s){s=document.createElement('div');s.id='ficha-skel';s.className='ficha-skel';s.setAttribute('aria-hidden','true');
    const b=(w,h)=>'<span class="skel-b" style="width:'+w+';height:'+h+'"></span>';
    s.innerHTML=b('55%','28px')+b('100%','44px')+b('100%','56px')+b('100%','90px')+b('100%','140px')+b('100%','90px');ed.before(s);}
  s.hidden=false;
}
function ligarFicha(){
  if(typeof editCRM!=='function'||editCRM._skel){setTimeout(ligarFicha,500);return;}
  const o=editCRM;editCRM=async function(...a){fichaEsqueleto();try{return await o.apply(this,a);}finally{const s=document.getElementById('ficha-skel');if(s)s.hidden=true;}};editCRM._skel=1;
}
ligarFicha();

// ── botão confirma ao salvar ──
document.addEventListener('click',e=>{const b=e.target.closest('.dia-comecar,.btn,.ficha-copia,.dia-passo');if(!b||calmo)return;b.classList.remove('ef-toque');void b.offsetWidth;b.classList.add('ef-toque');},true);
})();
