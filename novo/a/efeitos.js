// Efeitos visuais (29/11/2026): números contando e barras crescendo na entrada e skeleton no carregamento.
// Tudo respeita "reduzir movimento" do computador.
(function(){
'use strict';
const calmo=matchMedia('(prefers-reduced-motion: reduce)').matches;

// entradas (cards surgindo, barras crescendo) só uma vez: quando os primeiros números aparecem
const H=document.documentElement;H.classList.add('ef-entrada'); // ligada antes dos blocos existirem, senão eles aparecem, somem e voltam
(function vigiaEntrada(){
  if(H.classList.contains('ef-pronto'))return;
  const k=document.querySelector('.kpi-v,.dia-grande strong');
  if(k&&k.offsetParent){setTimeout(()=>{H.classList.remove('ef-entrada');H.classList.add('ef-pronto');},1600);return;}
  setTimeout(vigiaEntrada,150);
})();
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

// ── números contando: uma única vez, na abertura do painel (16/12/2026, pedido do Arisson) ──
// Só na tela que abriu e só no que está à vista. Terminou, desliga: atualizações, filtros e rolagem mostram o número direto.
// Blocos surgindo ao rolar continuam fora (apareciam, sumiam e voltavam).
(function contarNaAbertura(){
  if(calmo)return;
  const raiz={'#crm':'#cc-meudia','#acompanhamento':'#crm-meudia'}[location.hash]||'#app-shell';
  const NUM='.hs-v,.kpi-v,.kx-item strong,.dia-grande strong,.dia-pn,.corrida-num strong,.pc-resumo strong',DUR=700;
  const aVista=()=>{const r=document.querySelector(raiz);if(!r||!r.offsetParent&&raiz!=='#app-shell')return [];
    return [...r.querySelectorAll(NUM)].filter(el=>{if(raiz==='#app-shell'&&el.closest('dialog'))return false;const q=el.getBoundingClientRect();return q.height&&q.top<innerHeight&&q.bottom>0;});};
  let fim=false,contando=false,atual=0;
  const passo=(p)=>{atual=p;const e=1-Math.pow(1-p,3);
    for(const el of aVista()){
      // a tela pode redesenhar no meio: o valor certo é sempre o último que o painel escreveu
      if(el._cnt===undefined||el.textContent!==el._cnt){el._cert=el.textContent;el._cnt=el.textContent;}
      const m=el._cert.match(/^(\s*)(\d[\d.]*)([^]*)$/);if(!m||el.children.length||/^\/\d|:/.test(m[3]))continue; // data e hora não contam
      const n=parseInt(m[2].replace(/\./g,''),10);if(!n||n>99999)continue;
      const v=Math.round(n*e);el._cnt=p>=1?el._cert:m[1]+(m[2].includes('.')?v.toLocaleString('pt-BR'):v)+m[3];if(el.textContent!==el._cnt)el.textContent=el._cnt;
    }};
  const acabar=()=>{if(fim)return;fim=true;obs.disconnect();document.querySelectorAll(NUM).forEach(el=>{if(el._cnt!==undefined&&el.textContent===el._cnt)el.textContent=el._cert;});};
  const obs=new MutationObserver(()=>contando?passo(atual):comecar());
  function comecar(){
    if(!aVista().length)return;
    if(document.hidden){obs.disconnect();return;} // aba em segundo plano: mostra o número direto
    contando=true;const t0=performance.now();passo(0); // se a tela redesenhar no meio, o observador refaz antes de aparecer
    const q=t=>{if(fim)return;const p=Math.min(1,Math.max(0,(t-t0)/DUR));passo(p);if(p<1)requestAnimationFrame(q);else acabar();};
    requestAnimationFrame(q);setTimeout(acabar,DUR+400);
  }
  obs.observe(H,{childList:true,subtree:true,attributes:true,attributeFilter:['style','hidden','open','class']});
  setTimeout(()=>obs.disconnect(),60000);comecar();
})();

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