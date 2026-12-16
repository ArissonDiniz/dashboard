// Filtro único (30/11/2026): um botão no menu preto escolhe polo e colaborador,
// e Visão geral, Acompanhamento, CRM (atendimento, painel e equipe) e os números do menu seguem.
// Colaborador com um polo só já fica travado no polo dele.
(function(){
'use strict';
const KEY='filtro-unico-v1';
let st={polo:'',colab:''};
try{Object.assign(st,JSON.parse(localStorage.getItem(KEY)||'{}'));}catch{}
const norm=v=>String(v||'').normalize('NFD').replace(/[̀-ͯ]/g,'').trim().toLowerCase();
const ESC={'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'};
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>ESC[c]);
const polos=()=>(typeof snapshot!=='undefined'&&snapshot&&snapshot.polos)||[];
const travado=()=>polos().length===1&&typeof currentProfile!=='undefined'&&currentProfile&&currentProfile.role!=='admin';
const nomePolo=p=>String(p.name||p.short_name||'').replace(/\/(AC|RO|AM)\b/,'').trim();
function poloAtual(){return polos().find(p=>p.id===st.polo)||null;}
function autor(r){try{return crmState(r).author;}catch{return '';}}
window.FG={
  get polo(){return st.polo;},get colab(){return st.colab;},
  mesmo:(a,b)=>norm(a)===norm(b),
  okCRM:r=>(!st.polo||r.polo_id===st.polo)&&(!st.colab||norm(r.author)===norm(st.colab)),
  okAcomp:r=>!st.colab||norm(autor(r))===norm(st.colab)
};
function salvar(){try{localStorage.setItem(KEY,JSON.stringify(st));}catch{}}
function colaboradores(){
  const s=new Map(),add=n=>{const k=norm(n);if(k&&!s.has(k))s.set(k,String(n).trim());};
  try{Object.values(crmStates||{}).forEach(x=>add(x.author));}catch{}
  try{(window.ccAutores?window.ccAutores():[]).forEach(add);}catch{}
  if(st.colab)add(st.colab);
  return [...s.values()].sort((a,b)=>a.localeCompare(b,'pt-BR'));
}
// esconde os filtros de polo antigos de cada tela (agora quem manda é o do menu)
function esconderAntigos(){
  for(const id of ['f-regiao','f-polo']){const e=document.getElementById(id);if(!e)continue;e.style.display='none';const l=e.previousElementSibling;if(l&&l.classList.contains('fl'))l.style.display='none';const d=e.nextElementSibling;if(d&&d.classList.contains('divv'))d.style.display='none';}
  for(const id of ['crm-polo','cc-polo']){const e=document.getElementById(id);const l=e&&e.closest('label');if(l)l.style.display='none';}
}
function aplicar(auto){
  if(travado())st.polo=polos()[0].id;
  if(st.polo&&!poloAtual())st.polo='';
  esconderAntigos();
  // Visão geral e acompanhamento usam o filtro principal do painel
  const reg=document.getElementById('f-regiao'),sel=document.getElementById('f-polo');
  if(reg&&sel){
    reg.value='TODOS';const p=poloAtual(),k=p?p.short_name:'TODOS';
    if(k!=='TODOS'&&![...sel.options].some(o=>o.value===k)){const o=document.createElement('option');o.value=k;o.textContent=k;sel.appendChild(o);}
    sel.value=k;
  }
  const cp=document.getElementById('crm-polo');if(cp&&[...cp.options].some(o=>o.value==='TODOS'))cp.value='TODOS';
  const cc2=document.getElementById('cc-polo');if(cc2)cc2.value='';
  // dado novo com os mesmos filtros: o painel já desenhou, não desenha de novo (piscava)
  if(!(auto===true&&window.painelJaDesenhado?.()))try{if(typeof renderAll==='function'&&typeof rawRows!=='undefined'&&rawRows.length)renderAll();}catch(e){console.warn(e);}
  try{if(typeof crm!=='undefined'&&crm.open){crm.page=0;drawCRM(false);}}catch(e){console.warn(e);}
  try{if(window.ccFG)window.ccFG();}catch{}
  try{if(window.AREAS_recontar)window.AREAS_recontar();}catch{}
  botao();
}
function rotulo(){
  const p=poloAtual(),parts=[p?nomePolo(p):'Todos os polos'];
  if(st.colab)parts.push(st.colab.split(/\s+/)[0]);
  return parts.join(' · ');
}
function botao(){
  const b=document.getElementById('fg-btn');if(!b)return;
  b.querySelector('.fg-v').textContent=rotulo();
  b.classList.toggle('fg-on',!!(st.colab||(st.polo&&!travado())));
}
function montar(){
  const nav=document.querySelector('#areas-nav .an-in');if(!nav||document.getElementById('fg'))return;
  const w=document.createElement('div');w.id='fg';w.className='fg';
  w.innerHTML='<button type="button" id="fg-btn" class="fg-btn" aria-haspopup="dialog" aria-expanded="false" aria-controls="fg-pop">'+
    '<span class="fg-ic" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/><circle cx="12" cy="10" r="2.4" fill="currentColor"/></svg></span>'+
    '<span class="fg-tx"><span class="fg-t">Mostrando</span><span class="fg-v"></span></span>'+
    '<svg class="fg-seta" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>'+
    '<div id="fg-pop" class="fg-pop" role="dialog" aria-label="Filtrar todo o painel" hidden></div>';
  nav.appendChild(w);
  w.querySelector('#fg-btn').addEventListener('click',e=>{e.stopPropagation();abrir(w.querySelector('#fg-pop').hidden);});
  document.addEventListener('click',e=>{if(!w.contains(e.target))abrir(false);});
  document.addEventListener('keydown',e=>{const pop=document.getElementById('fg-pop');if(e.key==='Escape'&&pop&&!pop.hidden){e.stopImmediatePropagation();abrir(false);document.getElementById('fg-btn').focus();}},true);
  botao();
}
function abrir(on){
  const pop=document.getElementById('fg-pop'),b=document.getElementById('fg-btn');if(!pop)return;
  pop.hidden=!on;b.setAttribute('aria-expanded',String(on));
  // por cima das telas em tela cheia (acompanhamento/CRM ficam na camada do topo)
  if(pop.showPopover){if(!pop.hasAttribute('popover'))pop.setAttribute('popover','manual');try{on?pop.showPopover():pop.hidePopover();}catch{}}
  if(!on)return;
  const rc=b.getBoundingClientRect();pop.style.top=Math.round(rc.bottom+8)+'px';pop.style.right=Math.max(16,Math.round(innerWidth-rc.right))+'px';
  const lp=polos().slice().sort((a,c)=>nomePolo(a).localeCompare(nomePolo(c),'pt-BR')),tv=travado();
  const cols=colaboradores();
  pop.innerHTML='<p class="fg-h">Vale para Visão geral, CRM Comercial, Acompanhamento, Painel e Equipe.</p>'+
    '<label>Polo<select id="fg-polo"'+(tv?' disabled':'')+'>'+(tv?'':'<option value="">Todos os polos</option>')+lp.map(p=>'<option value="'+esc(p.id)+'"'+(p.id===st.polo?' selected':'')+'>'+esc(nomePolo(p))+'</option>').join('')+'</select></label>'+
    (tv?'<p class="fg-n">Seu acesso é só deste polo.</p>':'')+
    '<label>Colaborador<select id="fg-colab"><option value="">Todos os colaboradores</option>'+cols.map(c=>'<option'+(norm(c)===norm(st.colab)?' selected':'')+'>'+esc(c)+'</option>').join('')+'</select></label>'+
    '<p class="fg-n">Com um colaborador escolhido, as listas mostram só quem ele atendeu por último, e a Equipe mostra só ele.</p>'+
    '<button type="button" class="btn btn-gh btn-sm" id="fg-limpar"'+(st.colab||(st.polo&&!tv)?'':' disabled')+'>Limpar filtro</button>';
  pop.querySelector('#fg-polo').onchange=e=>{st.polo=e.target.value;salvar();aplicar();};
  pop.querySelector('#fg-colab').onchange=e=>{st.colab=e.target.value;salvar();aplicar();};
  pop.querySelector('#fg-limpar').onclick=()=>{st.polo='';st.colab='';salvar();aplicar();abrir(false);};
}
// espera o painel abrir; reaplica se o menu for recriado (sair e entrar) ou os dados recarregarem
let ultimoSnap=null,ultimoCRM=-1,volta=0;
setInterval(()=>{
  if(typeof dashboardSession==='undefined'||!dashboardSession||typeof snapshot==='undefined'||!snapshot||typeof rawRows==='undefined'||!rawRows.length){ultimoSnap=null;return;}
  if(!document.getElementById('fg'))montar();
  if(ultimoSnap!==snapshot){ultimoSnap=snapshot;aplicar(true);}
  else{esconderAntigos();try{if(window.AREAS_recontar)window.AREAS_recontar();
    // contar o CRM é pesado: só quando a lista muda de tamanho ou a cada 10 s (antes era a cada 0,7 s e travava os efeitos)
    const n=window.ccAutores?window.ccAutores().length:0;volta++;
    if(window.ccFG&&!document.getElementById('cc-dialog')?.open&&(n!==ultimoCRM||volta%15===0)){ultimoCRM=n;window.ccFG();}}catch{}}
},700);
})();
