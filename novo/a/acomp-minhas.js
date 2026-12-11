// Acompanhamento > aba "Minhas matrículas" (11/12/2026).
// Mostra os alunos que o relatório diz que o colaborador matriculou (ESPECIALIZACAO_MATRICULOU),
// ligado pelo nome e sobrenome do acesso. Administrador vê o colaborador escolhido no filtro "Mostrando".
(function(){
'use strict';
const norm=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim();
const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ehAdm=()=>{try{return currentProfile?.role==='admin';}catch{return false;}};
const alvo=()=>{try{return ehAdm()?(window.FG_colab?.()||''):(currentProfile?.name||'');}catch{return '';}};
// nome escolhido no filtro único (o filtro guarda no navegador)
window.FG_colab=()=>{try{return JSON.parse(localStorage.getItem('filtro-unico-v1')||'{}').colab||'';}catch{return '';}};
const bate=(quem,vendedor)=>{const p=norm(quem).split(' ').filter(Boolean),v=' '+norm(vendedor)+' ';return p.length>=2&&p.every(w=>v.includes(' '+w+' '));};
const meu=r=>{const a=alvo();return !!a&&bate(a,r.ESPECIALIZACAO_MATRICULOU);};
const modo=()=>{try{return $c('priority').value==='minhas';}catch{return false;}};

function instala(){
  const sel=document.getElementById('crm-priority');
  if(!sel)return false;
  if(window.FG&&!FG._minhas){const o2=FG.okAcomp;FG.okAcomp=r=>modo()?meu(r):o2(r);FG._minhas=1;}
  if(sel.querySelector('option[value="minhas"]'))return !!(window.FG&&FG._minhas);
  const o=document.createElement('option');o.value='minhas';o.textContent='Minhas matrículas';sel.appendChild(o);
  const tot=document.querySelector('[data-view="total"]');
  if(tot&&!document.querySelector('[data-view="minhas"]')){const b=tot.cloneNode(false);b.dataset.view='minhas';b.removeAttribute('onclick');b.textContent='Minhas matrículas';b.title='Alunos que o relatório diz que você matriculou';b.setAttribute('aria-pressed','false');b.onclick=()=>window.crmView('minhas');tot.after(b);}
  // no modo "minhas", o filtro de colaborador passa a ser quem matriculou (não quem atendeu por último)
  const cv=window.crmView;
  window.crmView=crmView=function(key){
    if(key!=='minhas'){const r=cv.apply(this,arguments);marca();return r;}
    if(crm.edit){cancelEditCRM();if(crm.edit)return;}
    $c('payment').value='total';$c('priority').value='minhas';$c('period').value='all';$c('status').value='';
    ['academic','credit','due'].forEach(id=>{const x=$c(id);if(x)x.value='';});
    filterCRM();marca();
  };
  return !!(window.FG&&FG._minhas);
}
function marca(){
  const m=modo();
  if(m)document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view==='minhas')));
  else{const b=document.querySelector('[data-view="minhas"]');if(b)b.setAttribute('aria-pressed','false');}
  resumo(m);
}
function resumo(m){
  let box=document.getElementById('minhas-resumo');
  if(!m){if(box)box.remove();return;}
  const cnt=document.getElementById('crm-count');if(!cnt)return;
  if(!box){box=document.createElement('div');box.id='minhas-resumo';box.className='minhas-resumo';cnt.before(box);}
  const a=alvo();
  if(!a){const h0='<p>'+(ehAdm()?'Escolha um colaborador em <strong>Mostrando</strong>, no menu de cima, para ver as matrículas dele.':'Seu acesso ainda não está ligado a um consultor do portal. Peça ao administrador para colocar seu nome e sobrenome iguais aos do portal.')+'</p>';if(box.innerHTML!==h0)box.innerHTML=h0;return;}
  let todos=[];try{todos=[...rawRows,...missingRows].filter(r=>!r._missing&&(typeof scope!=='function'||scope(r))&&meu(r));}catch{}
  try{const p=JSON.parse(localStorage.getItem('filtro-unico-v1')||'{}').polo;if(p&&typeof getPoloKey==='function')todos=todos.filter(r=>String(r.CODIGO_DO_POLO)===String(p)||getPoloKey(r)===p);}catch{}
  const canc=todos.filter(r=>r.DATA_CANCELAMENTO).length,vivos=todos.filter(r=>!r.DATA_CANCELAMENTO),pg=vivos.filter(r=>r.PRIMEIRA_MENSALIDADE_COBRADA_PAGA==='S').length;
  const vend=[...new Set(todos.map(r=>r.ESPECIALIZACAO_MATRICULOU))].filter(Boolean);
  if(!todos.length){const h1='<p>Nenhuma matrícula no nome de <strong>'+e(a)+'</strong> no relatório deste semestre.</p>';if(box.innerHTML!==h1)box.innerHTML=h1;return;}
  const k=(n,t,c)=>'<div class="mr-k'+(c?' '+c:'')+'"><strong>'+n+'</strong><span>'+t+'</span></div>';
  const html='<p class="mr-t">Matrículas de <strong>'+e(vend.join(', ')||a)+'</strong> no relatório</p><div class="mr-ks">'+
    k(vivos.length,vivos.length===1?'matrícula':'matrículas')+k(pg,pg===1?'paga':'pagas','mr-pg')+k(vivos.length-pg,'sem pagar','mr-np')+k(canc,canc===1?'cancelada':'canceladas','mr-cc')+'</div>';
  if(box.innerHTML!==html)box.innerHTML=html;
}
const vigia=setInterval(()=>{if(instala())clearInterval(vigia);},700);instala();
// redesenha o resumo sempre que a lista muda
let obs=null;const liga=()=>{const rows=document.getElementById('crm-rows');if(!rows||obs)return;obs=new MutationObserver(()=>marca());obs.observe(rows,{childList:true});};setInterval(liga,1500);

const css=document.createElement('style');css.textContent=`
.minhas-resumo{background:#fff;border:1px solid rgba(35,31,32,.14);border-radius:12px;padding:12px 16px;margin:0 0 12px}
.minhas-resumo p{margin:0}
.mr-t{font-size:15px}
.mr-ks{display:grid;grid-template-columns:repeat(4,minmax(90px,1fr));gap:10px;margin-top:10px}
.mr-k{border-radius:10px;background:#F6F6F5;padding:10px 12px}
.mr-k strong{display:block;font-size:26px;line-height:1.1}
.mr-k span{font-size:14px}
.mr-pg strong{color:#00A6A6}
.mr-np{background:#FFDD00}
@media(max-width:640px){.mr-ks{grid-template-columns:1fr 1fr}}`;
document.head.appendChild(css);
})();
