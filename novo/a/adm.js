// Administração como área do painel: menu ao lado, uma seção por vez, acessos com busca e ficha lateral (16/12/2026).
// Carregar por último entre os arquivos que mexem em drawAdmin.
(function(){
'use strict';
const GRUPOS=[
  ['Captação',[['envio','Enviar planilhas'],['lp','Página de inscrição'],['prom','Promotores']]],
  ['Semestre',[['campaign','Semestres e prazos'],['goals','Metas por polo']]],
  ['Equipe',[['accounts','Acessos'],['pvmsgs','Mensagens']]],
  ['Registro',[['audit','Histórico']]]
];
const TITULO={};GRUPOS.forEach(g=>g[1].forEach(([k,t])=>TITULO[k]=t));
TITULO.pvmsgs='Mensagens do acompanhamento';
const KEY='adm-secao-v1';
let atual='envio';try{const s=localStorage.getItem(KEY);if(TITULO[s])atual=s;}catch{}
const F={q:'',perfil:''};
const norm=v=>String(v||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
const el=id=>document.getElementById(id);

function moldura(){
  const dlg=el('admin-dialog');if(dlg.querySelector('.adm-lay'))return;
  const lay=document.createElement('div');lay.className='adm-lay';
  lay.innerHTML='<nav class="adm-menu" aria-label="Seções da Administração">'+GRUPOS.map(([g,l])=>'<div><p>'+g+'</p>'+l.map(([k,t])=>'<button type="button" data-s="'+k+'">'+t+'</button>').join('')+'</div>').join('')+'</nav><div class="adm-conteudo"><h2 id="adm-titulo" tabindex="-1"></h2></div>';
  dlg.append(lay);
  const c=lay.querySelector('.adm-conteudo');c.append(el('admin-message'),el('admin-secret'),el('admin-body'));
  lay.querySelector('nav').addEventListener('click',e=>{const b=e.target.closest('[data-s]');if(b)abre(b.dataset.s,true);});
}
function mostra(){
  const body=el('admin-body');
  document.querySelectorAll('.adm-menu [data-s]').forEach(b=>b.setAttribute('aria-current',b.dataset.s===atual?'page':'false'));
  el('adm-titulo').textContent=TITULO[atual];
  body.querySelectorAll('[data-admin-section]').forEach(s=>{const on=s.dataset.adminSection===atual;s.hidden=!on;s.open=on;});
}
function abre(s,clique){
  if(!TITULO[s])return;
  atual=s;try{localStorage.setItem(KEY,s);}catch{}
  fechaFicha();mostra();
  if(clique){el('admin-dialog').scrollTop=0;document.querySelector('.adm-menu [aria-current=page]')?.scrollIntoView({block:'nearest',inline:'center'});}
}
window.ADM={abre};

// ---------- acessos ----------
function acessos(){
  const sec=document.querySelector('[data-admin-section="accounts"] .admin-section-body');if(!sec||!adminData)return;
  sec.innerHTML='<div class="ac-topo"><label class="ac-busca"><span class="sr-only">Buscar acesso</span><input id="ac-q" type="search" placeholder="Nome, e-mail ou polo" value="'+esc(F.q)+'"></label>'+
    '<label><span class="sr-only">Perfil</span><select id="ac-p"><option value="">Todos os acessos</option><option value="admin">Administradores</option><option value="collaborator">Colaboradores</option><option value="off">Desativados</option></select></label>'+
    '<button class="btn" onclick="editUser()">Novo acesso</button></div><p id="ac-n" class="ac-n" role="status"></p><ul id="ac-lista" class="ac-lista"></ul>'+
    '<aside id="admin-editor" class="ac-ficha" role="dialog" aria-label="Ficha do acesso" hidden></aside>';
  el('ac-p').value=F.perfil;
  el('ac-q').oninput=e=>{F.q=e.target.value;lista();};el('ac-p').onchange=e=>{F.perfil=e.target.value;lista();};
  lista();
}
function polosDe(u){
  if(u.role==='admin')return 'Rede inteira';
  const ids=adminData.memberships.filter(m=>m.user_id===u.id).map(m=>m.polo_id),l=snapshot.polos.filter(p=>ids.includes(p.id)).map(p=>cap(p.short_name));
  return !l.length?'Nenhum polo':l.length===snapshot.polos.length?'Todos os polos':l.length>3?l.slice(0,2).join(', ')+' e mais '+(l.length-2):l.join(', ');
}
function lista(){
  const q=norm(F.q).trim(),todos=adminData.users.map((u,i)=>({u,i,p:polosDe(u)}));
  const nomes=u=>snapshot.polos.filter(p=>adminData.memberships.some(m=>m.user_id===u.id&&m.polo_id===p.id)).map(p=>p.short_name+' '+p.name).join(' ');
  const l=todos.filter(({u})=>(!F.perfil||(F.perfil==='off'?!u.active:u.active&&u.role===F.perfil))&&(!q||norm(u.name+' '+u.email+' '+nomes(u)).includes(q))).sort((a,b)=>b.u.active-a.u.active||a.u.name.localeCompare(b.u.name,'pt-BR'));
  el('ac-n').textContent=l.length===todos.length?todos.length+' acessos':l.length+' de '+todos.length+' acessos';
  el('ac-lista').innerHTML=l.map(({u,i,p})=>{const eu=u.id===currentProfile.id;return '<li'+(u.active?'':' class="off"')+'><div class="ac-quem"><strong>'+esc(u.name)+'</strong><span>'+esc(u.email)+'</span></div>'+
    '<div class="ac-polos">'+esc(p)+'</div>'+
    '<div class="ac-tags">'+(u.role==='admin'?'<b class="adm">Administrador</b>':'')+(eu?'<b>Você</b>':'')+(!u.active?'<b class="falta">Desativado</b>':u.must_change_password?'<b class="falta">Falta trocar a senha</b>':'')+'</div>'+
    '<div class="ac-bt">'+(eu?'':'<button class="btn btn-gh btn-sm" onclick="editUser('+i+')">Editar</button>'+(u.active?'<button class="btn btn-gh btn-sm" onclick="resetUser('+i+')">Nova senha</button>':''))+'</div></li>';}).join('')||'<li class="ac-vazio">Nenhum acesso com essa busca.</li>';
}
let voltaFoco=null;
function abreFicha(i,excluir){
  const f=el('admin-editor');if(!f||!f.innerHTML)return;
  if(f.hidden)voltaFoco=document.activeElement;
  f.hidden=false;f.insertAdjacentHTML('afterbegin','<button type="button" class="ac-x" aria-label="Fechar ficha" onclick="admFechaFicha()"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>');
  if(!excluir&&i!==undefined)f.insertAdjacentHTML('beforeend','<button type="button" class="btn btn-gh ac-excluir" onclick="confirmDeleteUser('+i+')">Excluir este acesso</button>');
  f.scrollTop=0;f.querySelector('input:not([disabled])')?.focus({preventScroll:true});
}
function fechaFicha(){const f=el('admin-editor');if(!f||f.hidden)return false;f.hidden=true;f.innerHTML='';voltaFoco?.focus?.({preventScroll:true});voltaFoco=null;return true;}
window.admFechaFicha=fechaFicha;
const _edit=window.editUser,_del=window.confirmDeleteUser;
window.editUser=function(i){_edit(i);abreFicha(i);};
window.confirmDeleteUser=function(i){_del(i);abreFicha(i,true);};

// metas: um polo por linha, em duas colunas, com um botão curto
function metas(){
  const fs=[...document.querySelectorAll('[data-admin-section="goals"] form.admin-goal')];if(!fs.length)return;
  const g=document.createElement('div');g.className='adm-metas';fs[0].before(g);
  fs.forEach(f=>{g.append(f);const b=f.querySelector('button'),n=f.querySelector('strong');if(n)n.textContent=cap(n.textContent);if(b){b.textContent='Salvar';b.setAttribute('aria-label','Salvar meta de '+(n?.textContent||''));}});
}

// ---------- histórico: importações e ações numa seção só ----------
const ACAO={create:'Criou acesso',edit:'Editou acesso',reset:'Gerou senha provisória',delete:'Excluiu acesso'};
const DT=new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Rio_Branco',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});
const quando=d=>{const x=new Date(d);return isNaN(x)?String(d||''):DT.format(x).replace(',','');};
function historico(){
  const body=el('admin-body'),imp=body.querySelector('[data-admin-section="imports"]'),sec=body.querySelector('[data-admin-section="audit"] .admin-section-body');if(!sec)return;imp?.remove();
  const us=adminData.users,quem=id=>us.find(u=>u.id===id)?.name;
  const alvo=a=>quem(a.target_id)||(snapshot.polos.find(p=>String(a.target_id).includes(p.id))?.short_name)||(/^[0-9a-f-]{36}$/i.test(a.target_id||'')?'':a.target_id)||'';
  sec.innerHTML='<section class="lpa-quadro"><h4>Últimas importações de matrículas</h4>'+(adminData.imports.length?'<div class="lpa-rolar"><table class="lpa-tab"><thead><tr><th>Quando</th><th>Semestre</th><th>Alunos</th><th>Novos</th><th>Passaram a pagos</th><th>Fora do relatório</th></tr></thead><tbody>'+
     adminData.imports.map(b=>'<tr><td>'+esc(quando(b.imported_at))+'</td><td>'+esc(b.campaign_id)+'</td><td>'+(b.result?.rows??'')+'</td><td>'+(b.result?.new??'')+'</td><td>'+(b.result?.became_paid??'')+'</td><td>'+(b.result?.missing??'')+'</td></tr>').join('')+'</tbody></table></div>':'<p>Nenhuma importação.</p>')+'</section>'+
   '<section class="lpa-quadro"><h4>Últimas ações dos administradores</h4>'+(adminData.audit.length?'<ul class="adm-acoes">'+adminData.audit.map(a=>'<li><span>'+esc(quando(a.created_at))+'</span><strong>'+esc(ACAO[a.action]||a.action)+'</strong><span>'+esc(alvo(a))+'</span><span>'+esc(quem(a.actor_id)||'')+'</span></li>').join('')+'</ul>':'<p>Nenhuma ação.</p>')+'</section>'+
   '<section class="lpa-quadro adm-backup"><div><h4>Cópia de segurança</h4><p>O arquivo tem dados pessoais dos alunos. Guarde em lugar privado.</p></div><button class="btn btn-gh" onclick="backupData()">Baixar backup</button></section>';
}

const _draw=window.drawAdmin;
window.drawAdmin=function(){
  moldura();_draw.apply(this,arguments);
  if(!adminData||!snapshot)return;
  acessos();metas();historico();mostra();
};
// aberta como área do menu; a lista antiga some enquanto a nova carrega
const _open=window.openAdmin;
window.openAdmin=async function(...a){if(currentProfile?.role!=='admin')return;moldura();document.querySelectorAll('.adm-menu [data-s]').forEach(b=>b.setAttribute('aria-current',b.dataset.s===atual?'page':'false'));el('adm-titulo').textContent=TITULO[atual];return _open.apply(this,a);};
})();
