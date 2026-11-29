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
// entradas (cards surgindo, barras crescendo) só uma vez: quando os primeiros números aparecem
const H=document.documentElement;
(function vigiaEntrada(){
  if(H.classList.contains('ef-pronto'))return;
  const k=document.querySelector('.kpi-v,.dia-grande strong');
  if(k&&k.offsetParent){H.classList.add('ef-entrada');setTimeout(()=>{H.classList.remove('ef-entrada');H.classList.add('ef-pronto');},1600);return;}
  setTimeout(vigiaEntrada,150);
})();
function contar(el){
  if(el._contando)return;
  if(!el._visto&&!calmo&&!numVistos.has(chave(el))){const r=el.getBoundingClientRect();if(r.height&&r.top>innerHeight){if(!el._pend){el._pend=1;ioNum.observe(el);}return;}}
  el._visto=1;
  const txt=el.textContent.trim(),m=txt.match(/^(\d[\d.]*)(.*)$/);if(!m)return;
  const fim=parseInt(m[1].replace(/\./g,''),10),resto=m[2];if(!isFinite(fim))return;
  const k=chave(el),ini=ultimo.has(k)?ultimo.get(k):(H.classList.contains('ef-pronto')?fim:0);ultimo.set(k,fim);
  if(calmo||ini===fim||fim>99999)return;
  const fmt=n=>(m[1].includes('.')?n.toLocaleString('pt-BR'):String(n))+resto,t0=performance.now(),dur=fim-ini>20?800:450;
  el._contando=true;
  const passo=t=>{const p=Math.min(1,(t-t0)/dur),e=1-Math.pow(1-p,3);el.textContent=fmt(Math.round(ini+(fim-ini)*e));
    if(p<1)requestAnimationFrame(passo);else{el.textContent=txt;el._contando=false;}};
  requestAnimationFrame(passo);
}
const numVistos=new Set();
const ioNum=new IntersectionObserver(es=>es.forEach(en=>{if(!en.isIntersecting)return;const el=en.target;ioNum.unobserve(el);el._pend=0;el._visto=1;const k=chave(el);if(numVistos.has(k))return;numVistos.add(k);ultimo.set(k,0);setTimeout(()=>contar(el),180);}),{rootMargin:'0px 0px -8% 0px'});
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
document.addEventListener('click',e=>{const b=e.target.closest('.dia-comecar,.ficha-copia');if(!b||calmo)return;b.classList.remove('ef-toque');void b.offsetWidth;b.classList.add('ef-toque');},true);

// ── surgir ao rolar (29/11/2026): cada bloco aparece quando entra na tela ──
const BLOCO='.card,.kpi,.hs,.ci,.kg>*,.meudia,.cc-kpi,.cc-p-card,.dia-passo,.admin-section';
const ioBloco=new IntersectionObserver(es=>{
  let i=0;
  es.forEach(en=>{if(!en.isIntersecting)return;const el=en.target;ioBloco.unobserve(el);
    el.style.setProperty('--ef-atraso',Math.min(i++,6)*60+'ms');
    el.classList.remove('ef-ver');el.classList.add('ef-visto');
    setTimeout(()=>{el.classList.remove('ef-visto');el.style.removeProperty('--ef-atraso');},1400);});
},{rootMargin:'0px 0px -6% 0px',threshold:.08});
// o painel redesenha os blocos sozinho: quem já apareceu uma vez não some de novo (era a "piscadeira")
const vistos=new Set();
function lugar(el){let k='',e=el;for(let i=0;e&&i<6&&e!==document.body;i++){if(e.id){k=e.id+'>'+k;break;}const pai=e.parentElement;k=(e.className&&typeof e.className==='string'?e.className.split(' ')[0]:e.tagName)+':'+(pai?[...pai.children].indexOf(e):0)+'>'+k;e=pai;}return k;}
function registrar(el){
  if(el._ef||calmo)return;const r=el.getBoundingClientRect();if(!r.height)return;el._ef=1;
  // listas de alunos/pessoas nunca ficam escondidas: ninguém pode achar que a lista acabou
  if(el.closest('dialog,#crm-editor,#modal')||el.querySelector('table,.rank-list,.crm-list,#cursos-list,[class*="lista"]'))return;
  const k=lugar(el);if(vistos.has(k))return;vistos.add(k);
  if(r.top<innerHeight*.94)return; // já está na tela: fica como está
  el.classList.add('ef-ver');ioBloco.observe(el);
}
let agendado=0;
function procurar(){if(agendado)return;agendado=1;requestAnimationFrame(()=>{agendado=0;document.querySelectorAll(BLOCO).forEach(registrar);});}
new MutationObserver(procurar).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['open','hidden','style']});
document.addEventListener('scroll',procurar,{capture:true,passive:true});
procurar();

// ── barra de leitura no topo e botão "voltar ao topo" ──
const barra=document.createElement('div');barra.className='ef-progresso';barra.setAttribute('aria-hidden','true');
const topo=document.createElement('button');topo.type='button';topo.className='ef-topo';topo.title='Voltar ao topo';topo.setAttribute('aria-label','Voltar ao topo');
topo.innerHTML='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M5 12l7-7 7 7"/></svg>';
document.body.append(barra,topo);
let rolando=document.scrollingElement;
function alvoAtual(){const d=[...document.querySelectorAll('dialog[open]')].pop();return d&&d.scrollHeight>d.clientHeight?d:document.scrollingElement;}
function medir(){rolando=alvoAtual();const max=rolando.scrollHeight-rolando.clientHeight,y=rolando.scrollTop,p=max>0?y/max:0;
  barra.style.transform='scaleX('+p.toFixed(4)+')';barra.classList.toggle('on',max>400&&y>20);topo.classList.toggle('on',y>innerHeight*.9);
  const d=document.querySelector('dialog[open]');if(d&&topo.parentNode!==d)d.append(topo,barra);else if(!d&&topo.parentNode!==document.body)document.body.append(barra,topo);}
document.addEventListener('scroll',()=>requestAnimationFrame(medir),{capture:true,passive:true});
new MutationObserver(()=>requestAnimationFrame(medir)).observe(document.body,{attributes:true,subtree:true,attributeFilter:['open']});
topo.addEventListener('click',()=>rolando.scrollTo({top:0,behavior:calmo?'auto':'smooth'}));

// ── painel do CRM: ao trocar período/polo, cards entram em sequência e barras crescem ──
new MutationObserver(ms=>{if(calmo)return;for(const m of ms)for(const n of m.addedNodes){if(n.nodeType!==1)continue;
  const g=n.matches?.('.cc-p-grade,.cc-kpis')?n:null;if(!g)continue;const pai=g.parentElement;if(!pai||pai._efEnt)continue;
  pai._efEnt=1;pai.classList.add('ef-ent');setTimeout(()=>{pai.classList.remove('ef-ent');pai._efEnt=0;},1500);}})
  .observe(document.body,{childList:true,subtree:true});
})();