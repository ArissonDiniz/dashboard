// Efeitos visuais (29/11/2026): barras crescendo na entrada e skeleton no carregamento.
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

// Tirados em 16/12/2026 a pedido do Arisson: blocos surgindo ao rolar e números contando do zero.
// O bloco aparecia, sumia e voltava, e o número mostrava valor falso por um instante. Não recolocar.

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