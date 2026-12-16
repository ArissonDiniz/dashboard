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
(function contarNaAbertura(){
  if(calmo)return;
  const raiz={'#crm':'#cc-meudia','#acompanhamento':'#crm-meudia'}[location.hash]||'#app-shell';
  const NUM='.hs-v,.kpi-v,.kx-item strong,.dia-grande strong,.dia-pn,.corrida-num strong,.pc-resumo strong',DUR=750;
  let nums=null,fim=false,atual=0;
  // acha os números uma vez só; mexe no texto por dentro (data), para não acordar os outros vigias da página a cada quadro
  function achar(){
    const r=document.querySelector(raiz);if(!r||!r.offsetParent&&raiz!=='#app-shell')return [];
    const l=[];for(const el of r.querySelectorAll(NUM)){
      if(raiz==='#app-shell'&&el.closest('dialog'))continue;const q=el.getBoundingClientRect();if(!q.height||q.top>=innerHeight||q.bottom<=0)continue;
      const no=el.firstChild;if(!no||no.nodeType!==3||el.childNodes.length!==1)continue;
      const certo=el._num&&el._num.no===no&&no.data===el._num.posto?el._num.certo:no.data;
      const m=certo.match(/^(\s*)(\d[\d.]*)([^]*)$/);if(!m||/^\/\d|:/.test(m[3]))continue; // data e hora não contam
      const n=parseInt(m[2].replace(/\./g,''),10);if(!n||n>99999)continue;
      l.push(el._num={el,no,certo,posto:no.data,n,ant:m[1],dep:m[3],mil:m[2].includes('.')});
    }
    return l;
  }
  function pintar(p){
    atual=p;const e=1-Math.pow(1-p,3);
    for(const x of nums){if(x.no.data!==x.posto)continue; // o painel escreveu por cima: vale o dele
      const v=Math.round(x.n*e),s=p>=1?x.certo:x.ant+(x.mil?v.toLocaleString('pt-BR'):v)+x.dep;if(s!==x.posto)x.no.data=x.posto=s;}
  }
  const acabar=()=>{if(fim)return;fim=true;obs.disconnect();pintar(1);for(const x of nums)x.el.classList.remove('ef-num');};
  const obs=new MutationObserver(()=>{if(!nums)return comecar();nums=achar();pintar(atual);}); // a tela redesenhou no meio: refaz antes de aparecer
  function comecar(){
    const l=achar();if(!l.length)return;
    if(document.hidden){obs.disconnect();return;} // aba em segundo plano: mostra o número direto
    nums=l;for(const x of l)x.el.classList.add('ef-num');pintar(0);
    obs.disconnect();obs.observe(H,{childList:true,subtree:true});
    let ant=0,feito=0;
    // se o navegador engasgar num quadro, a contagem continua de onde parou em vez de pular
    const q=t=>{if(fim)return;if(ant)feito+=Math.min(t-ant,34);ant=t;const p=Math.min(1,feito/DUR);pintar(p);p<1?requestAnimationFrame(q):acabar();};
    requestAnimationFrame(q);setTimeout(acabar,2000);
  }
  obs.observe(H,{childList:true,subtree:true,attributes:true,attributeFilter:['style','hidden','open','class']});
  setTimeout(()=>{if(!nums)obs.disconnect();},60000);comecar();
})();

// ── blocos surgindo só ao rolar para baixo (16/12/2026, pedido do Arisson) ──
// O bloco é escondido antes, ainda fora da tela, e nunca depois de visto: por isso não pisca.
// "fundo" é o ponto mais baixo já visto da página; acima dele tudo aparece direto (subir, atualizar, filtrar).
(function surgirDescendo(){
  if(calmo)return;
  const BLOCO=':is(.card,.kpi,.hs,.ci,.admin-section)';
  let fundo=scrollY+innerHeight,ag=0;const escondidos=new Set();
  const io=new IntersectionObserver(()=>mostrar());
  function mostrar(){
    let i=0;const fim=scrollY+innerHeight>=document.documentElement.scrollHeight-40;
    for(const el of [...escondidos]){
      if(!el.isConnected){escondidos.delete(el);io.unobserve(el);continue;}
      const r=el.getBoundingClientRect();
      if(r.height&&r.top>innerHeight*.95&&!(fim&&r.top<innerHeight))continue;
      escondidos.delete(el);io.unobserve(el);
      if(r.bottom>0&&r.height){el.style.setProperty('--ef-atraso',Math.min(i++,5)*60+'ms');el.classList.add('ef-vem');}
      el.classList.add('ef-ja');el.classList.remove('ef-ver');
      setTimeout(()=>{el.classList.remove('ef-vem');el.style.removeProperty('--ef-atraso');},1000);
    }
    fundo=Math.max(fundo,scrollY+innerHeight);
  }
  function esconder(){
    const raiz=document.querySelector('#app-shell');if(!raiz)return;
    for(const el of raiz.querySelectorAll(BLOCO)){
      if(el._desce||el.closest('dialog')||el.parentElement.closest('.ef-ver'))continue;
      const r=el.getBoundingClientRect();if(!r.height)continue;el._desce=1;
      // listas de alunos nunca ficam escondidas: ninguém pode achar que a lista acabou
      if(r.top+scrollY<fundo+10||el.querySelector('.ef-ver,.crm-list,#crm-editor'))continue;
      el.classList.add('ef-ver');escondidos.add(el);io.observe(el);
    }
  }
  const rever=()=>{esconder();mostrar();};
  let rv=0;new MutationObserver(()=>{if(!rv){rv=1;requestAnimationFrame(()=>{rv=0;rever();});}}).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden','open']});
  addEventListener('scroll',()=>{if(!ag){ag=1;requestAnimationFrame(()=>{ag=0;mostrar();});}},{passive:true});
  addEventListener('resize',mostrar);addEventListener('beforeprint',()=>escondidos.forEach(el=>el.classList.remove('ef-ver')));
  rever();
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