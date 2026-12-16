// ══════ ACOMPANHAMENTO V4 (09/12/2026) ══════
// Só preenchimento rápido, data da recepção, cancelamento com protocolo, abas novas,
// histórico com o que foi feito em cada atendimento e todos os telefones do aluno.
(function(){
'use strict';
const dm=d=>d?String(d).slice(8,10)+'/'+String(d).slice(5,7):'';
const hoje=()=>crmToday();

// ---------- data da recepção vem do banco ----------
const _sfdb=stateFromDB;
stateFromDB=function(s){const o=_sfdb(s);o.reception=(s&&s.reception_on)||'';return o;};

// ---------- pediu cancelamento: sai das listas de trabalho e vai para Cancelados ----------
const FORA=['Cancelado','Não concluiu o ensino médio','Solicitou cancelamento'];
crmCancelled=function(r){return Core.cancelled(r)||FORA.includes(crmState(r).status);};
const _tipo=tipoAluno;
tipoAluno=function(r){return crmState(r).status==='Solicitou cancelamento'?'cancelado':_tipo(r);};

// ---------- listas ----------
const _psm=postSaleMatch;
postSaleMatch=function(r,key,t){
  if(r._missing||crmCancelled(r))return false;
  const s=crmState(r);
  if(key==='welcome')return (s.welcome==='Pendente'||s.welcome==='Tentativa sem resposta')&&s.status!=='Contato inexistente';
  if(key==='welcome_sched')return s.welcome==='Agendada';
  if(key==='rec_check')return s.welcome==='Agendada'&&!!s.reception&&s.reception<=t;
  if(key==='atendidos')return !!s.lastContact;
  if(key==='conval')return s.status==='Aguardando convalidação';
  // não pagou, já teve contato e nada o traz de volta para o Meu dia
  if(key==='sem_retorno')return !Core.paid(r)&&!!s.lastContact&&!s.nextContact&&!s.promised&&!['Contato inexistente','Aluno ProUni ou com bolsa 100%'].includes(s.status)&&tipoAluno(r)!=='prouni'&&!postSaleMatch(r,'welcome',t)&&!(s.welcome==='Agendada'&&s.reception);
  return _psm(r,key,t);
};
// as duas listas novas filtram aqui (valem para a campanha toda)
const NOVAS=['conval','sem_retorno'];
const _cm=crmMatches;
crmMatches=function(r,type,range,mode){const p=$c('priority').value;if(!NOVAS.includes(p))return _cm(r,type,range,mode);return _cm(r,type,{from:null,to:null},mode)&&postSaleMatch(r,p,hoje());};
for(const [v,n] of [['conval','Aguardando convalidação'],['sem_retorno','Sem pagar e sem retorno marcado']])if(!$c('priority').querySelector('option[value="'+v+'"]'))$c('priority').add(new Option(n,v));
if(typeof FILA_ACOMP!=='undefined'&&!FILA_ACOMP.some(x=>x[0]==='rec_check'))FILA_ACOMP.splice(4,0,['rec_check','Recepções para confirmar','o aluno veio ao polo?',false]);

const VIEWS={total:['total',''],welcome:['ativos','welcome'],welcome_sched:['ativos','welcome_sched'],naoPaga:['naoPaga',''],paga:['paga',''],atendidos:['total','atendidos'],conval:['total','conval'],sem_retorno:['naoPaga','sem_retorno'],cancel:['cancel','']};
crmView=function(key){
  if(crm.edit){cancelEditCRM();if(crm.edit)return;}
  const [pay,pri]=VIEWS[key]||VIEWS.total;
  if(key!=='cancel'&&$c('status').value==='Cancelado'||NOVAS.includes(key))$c('status').value='';
  $c('payment').value=pay;$c('priority').value=pri;if(NOVAS.includes(key))$c('period').value='all';['academic','credit','due'].forEach(id=>$c(id).value='');
  if(key==='cancel')$c('period').value='all';
  filterCRM();
};
const _sync=syncCRMView;
syncCRMView=function(){
  _sync.apply(this,arguments);
  const pri=$c('priority').value,pay=$c('payment').value;
  const atual=Object.keys(VIEWS).find(k=>VIEWS[k][1]===pri&&(pri||VIEWS[k][0]===pay))||'';
  document.querySelectorAll('[data-view]').forEach(e=>e.setAttribute('aria-pressed',String(e.dataset.view===atual)));
  contaAbas();
};
// número em cada aba (segue o polo e o colaborador escolhidos em "Mostrando")
function contaAbas(){
  if($c('priority').value==='minhas')return;
  const t=hoje(),tudo={from:null,to:null},polo=$c('polo').value,ok=r=>scope(r)&&(polo==='TODOS'||getPoloKey(r)===polo)&&(!window.FG||FG.okAcomp(r));
  const rows=rawRows.filter(ok),canc=[...rawRows,...missingRows].filter(ok);
  document.querySelectorAll('#crm-dialog .crm-tabs [data-view]').forEach(b=>{
    const v=VIEWS[b.dataset.view];if(!v)return;
    const n=(v[0]==='cancel'?canc:rows).filter(r=>_cm(r,v[0],tudo,filterMode())&&(!v[1]||postSaleMatch(r,v[1],t))).length;
    let k=b.querySelector('b');if(!k){k=document.createElement('b');b.append(k);}if(k.textContent!==String(n))k.textContent=n;
  });
}
// Meu dia: aluno que está em dois grupos (ex.: retorno de hoje e recepção pendente) conta uma vez só
const _dia=renderMeuDia;
renderMeuDia=function(){
  const h=DIA.html;
  DIA.html=o=>{const t=hoje(),n=linhasDoDia().filter(r=>FILA_ACOMP.some(([k])=>postSaleMatch(r,k,t))).length,f=linhasDoDia(true).filter(r=>crmState(r).lastContact===t).length;
    return h.call(DIA,{...o,n,unidade:n===1?'aluno para atender hoje':'alunos para atender hoje',pct:n+f?Math.round(f*100/(n+f)):100});};
  try{return _dia.apply(this,arguments);}finally{DIA.html=h;}
};

// ---------- coluna Situação: recepção e cancelamento ----------
const _sit=situacaoCelula;
situacaoCelula=function(r,s,t){
  let h=_sit(r,s,t);const extra=[];
  if(s.welcome==='Agendada')extra.push('<span class="sit-chip '+(s.reception&&s.reception<t?'sit-alerta-leve':'sit-atencao')+'">Recepção '+(s.reception?(s.reception===t?'hoje':dm(s.reception)):'agendada')+'</span>');
  if(s.welcome==='Concluído')extra.push('<span class="sit-chip sit-ok">Veio ao polo</span>');
  if(s.status==='Solicitou cancelamento')extra.push('<span class="sit-chip '+(s.nextContact&&s.nextContact<t?'sit-alerta-leve':'sit-neutro')+'">Protocolo de cancelamento'+(s.nextContact?', deferimento '+dm(s.nextContact):'')+'</span>');
  return extra.length?h.replace('<div class="sit-chips">','<div class="sit-chips">'+extra.join('')):h;
};

// ---------- botões rápidos ----------
const ACOES={
  semResposta:{t:'Mandei mensagem, sem resposta'},
  aguardando:{t:'Falei, aguardando resposta'},
  vaiPagar:{t:'Prometeu pagar',data:['promised','Data que o aluno prometeu pagar']},
  agendouRecepcao:{t:'Agendei a recepção no polo',data:['rec','Dia da recepção no polo']},
  recepcaoFeita:{t:'Veio ao polo (recepção feita)'},
  boasVindas:{t:'Boas-vindas feitas'},
  retornar:{t:'Retornar em outra data',data:['next','Retornar em']},
  convalidacao:{t:'Aguardando convalidação'},
  bolsa:{t:'ProUni ou bolsa 100%'},
  querCancelar:{t:'Pediu cancelamento (protocolo aberto)',data:['next','Data prevista do deferimento']},
  voltar:{t:'Desistiu de cancelar / quer voltar'},
  confirmouCancel:{t:'Cancelamento deferido'},
  ensinoMedio:{t:'Não concluiu o ensino médio'},
  numeroInexistente:{t:'Número inexistente'}
};
const LISTA={
  naoPagou:['semResposta','aguardando','retornar','vaiPagar','convalidacao','bolsa','agendouRecepcao','recepcaoFeita','querCancelar','ensinoMedio','numeroInexistente'],
  prouni:['semResposta','aguardando','retornar','boasVindas','agendouRecepcao','recepcaoFeita','querCancelar','ensinoMedio','numeroInexistente'],
  pago:['semResposta','aguardando','retornar','boasVindas','agendouRecepcao','recepcaoFeita','querCancelar','ensinoMedio','numeroInexistente'],
  cancelado:['semResposta','voltar','confirmouCancel','numeroInexistente']
};
botoesRapidos=function(){
  const r=crm.edit,tipo=r?tipoAluno(r):'naoPagou';
  return '<div class="rapido v4-rapido"><span>O que aconteceu neste atendimento?</span><div class="rapido-botoes">'+LISTA[tipo].map(k=>'<button type="button" class="btn btn-gh" data-acao="'+k+'" aria-pressed="false" onclick="preencherRapido(\''+k+'\')">'+ACOES[k].t+'</button>').join('')+'</div>'+
   '<div id="v4-data" class="v4-data" hidden><label><span id="v4-data-rot"></span><input type="date" id="v4-data-in"></label><p id="v4-data-dica" class="v4-dica"></p></div>'+
   '<p id="v4-efeito" class="v4-efeito" role="status" aria-live="polite"></p></div>';
};
function tentativas(){const h=crm.v4hist||[];let n=0;for(const e of h){const s=e.state||{};if(s.outcome==='Sem resposta'||s.welcome==='Tentativa sem resposta')n++;else if(s.outcome&&s.outcome!=='Não informado')break;}return n;}
function intervalo(n){return n<=0?1:n===1?2:n===2?4:7;}
preencherRapido=function(k){
  const a=ACOES[k];if(!a)return;
  const t=hoje(),set=(id,v)=>{const e=$c(id);if(e)e.value=v;},st=crmState(crm.edit);
  set('last',t);set('event','contact');set('promised',st.promised||'');set('welcome',st.welcome||'Pendente');set('outcome','Não informado');set('next','');
  const statusAtual=st.status;
  ({
    semResposta:()=>{if(st.welcome==='Pendente')set('welcome','Tentativa sem resposta');set('outcome','Sem resposta');set('edit-status',statusAtual==='Solicitou cancelamento'?statusAtual:'Aguardando retorno');set('next',Core.plus(t,intervalo(tentativas())));},
    aguardando:()=>{set('edit-status','Aguardando retorno');set('next',Core.plus(t,1));},
    vaiPagar:()=>{set('outcome','Prometeu pagamento');set('edit-status','Aguardando retorno');},
    agendouRecepcao:()=>{set('welcome','Agendada');set('outcome','Conversou');set('edit-status','Retornar depois');},
    recepcaoFeita:()=>{set('welcome','Concluído');set('outcome','Conversou');set('edit-status','Contatado');set('next',Core.paid(crm.edit)?'':Core.plus(t,3));},
    boasVindas:()=>{set('outcome','Conversou');set('edit-status','Contatado');if(st.welcome==='Pendente'||st.welcome==='Tentativa sem resposta'){}},
    retornar:()=>{set('outcome','Conversou');set('edit-status','Retornar depois');},
    convalidacao:()=>{set('outcome','Conversou');set('edit-status','Aguardando convalidação');set('next',Core.plus(t,7));},
    bolsa:()=>{set('outcome','Conversou');set('edit-status','Aluno ProUni ou com bolsa 100%');},
    querCancelar:()=>{set('outcome','Conversou');set('edit-status','Solicitou cancelamento');},
    voltar:()=>{set('outcome','Conversou');set('edit-status','Retornar depois');set('next',Core.plus(t,1));},
    confirmouCancel:()=>{set('outcome','Conversou');set('edit-status','Cancelado');},
    ensinoMedio:()=>{set('outcome','Conversou');set('edit-status','Não concluiu o ensino médio');},
    numeroInexistente:()=>{set('edit-status','Contato inexistente');set('event','record_update');}
  })[k]();
  crm.v4acao=k;crm.dirty=true;
  document.querySelectorAll('.v4-rapido [data-acao]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.acao===k)));
  const box=document.getElementById('v4-data'),inp=document.getElementById('v4-data-in');
  if(a.data){
    box.hidden=false;document.getElementById('v4-data-rot').textContent=a.data[1];inp.min=k==='retornar'||k==='agendouRecepcao'?Core.plus(t,k==='retornar'?1:0):t;
    inp.value=a.data[0]==='promised'?(st.promised&&st.promised>=t?st.promised:''):a.data[0]==='rec'?(st.reception&&st.reception>=t?st.reception:''):'';
    document.getElementById('v4-data-dica').textContent=k==='agendouRecepcao'?'O sistema lembra você de chamar o aluno na véspera e, no dia, de confirmar se ele veio.':k==='querCancelar'?'O aluno sai das listas e vai para Cancelados. No dia previsto aparece como "conferir deferimento".':'';
    inp.oninput=aplicarData;inp.onchange=()=>{aplicarData();if(inp.value)irObs();};aplicarData();setTimeout(()=>{inp.scrollIntoView({behavior:'smooth',block:'center'});inp.focus({preventScroll:true});},0);
  }else{box.hidden=true;inp.value='';setTimeout(irObs,0);}
  efeito();
};
function irObs(){const n=$c('notes');if(!n)return;n.scrollIntoView({behavior:'smooth',block:'center'});n.focus({preventScroll:true});n.classList.add('v4-pisca');setTimeout(()=>n.classList.remove('v4-pisca'),1200);}
function aplicarData(){
  const k=crm.v4acao,a=ACOES[k],v=document.getElementById('v4-data-in').value,t=hoje();if(!a||!a.data)return;
  const set=(id,x)=>{const e=$c(id);if(e)e.value=x;};
  if(a.data[0]==='promised'){set('promised',v);set('next',v?(v>t?v:Core.plus(t,1)):'');}
  if(a.data[0]==='next')set('next',v);
  if(a.data[0]==='rec'){crm.v4rec=v;set('next',v?(Core.plus(v,-1)>t?Core.plus(v,-1):v>t?v:Core.plus(t,1)):'');}
  efeito();
}
function efeito(){
  const el=document.getElementById('v4-efeito');if(!el)return;const k=crm.v4acao,next=$c('next')?.value;
  const txt={
    semResposta:'Sai da lista de hoje e volta para nova tentativa em '+dm(next)+'.',
    aguardando:'Fica aguardando a resposta. Se não responder, volta amanhã ('+dm(next)+') para chamar de novo.',
    vaiPagar:next?'Volta para você em '+dm(next)+' para conferir o pagamento.':'Escolha a data que o aluno prometeu pagar.',
    agendouRecepcao:crm.v4rec?'Recepção no dia '+dm(crm.v4rec)+'. Você será lembrado de chamar o aluno em '+dm(next)+'.':'Escolha o dia da recepção.',
    recepcaoFeita:'Recepção concluída.'+(next?' Volta em '+dm(next)+' para acompanhar o pagamento.':''),
    boasVindas:'Boas-vindas registradas.',
    retornar:next?'Sai da lista e volta em '+dm(next)+'.':'Escolha a data do retorno.',
    convalidacao:'Fica em convalidação e volta em '+dm(next)+' para conferir.',
    bolsa:'Sai da conta de quem não pagou.',
    querCancelar:next?'Vai para Cancelados com deferimento previsto em '+dm(next)+'.':'Informe a data prevista do deferimento do protocolo.',
    voltar:'Volta para as listas de trabalho amanhã.',
    confirmouCancel:'Fica em Cancelados.',
    ensinoMedio:'Sai de todas as listas de trabalho.',
    numeroInexistente:'Sai da recepção pendente. Confira os outros telefones acima antes de desistir.'
  }[k]||'';
  el.textContent=txt?'Ao salvar: '+txt:'';
}

// ---------- ficha: só o rápido à vista, telefones, observação nova a cada atendimento ----------
const _enx=fichaEnxuta;
fichaEnxuta=function(){
  const ed=document.getElementById('crm-editor');const ja=ed&&ed.dataset.enxuta;
  _enx();if(!ed||ja||!ed.dataset.enxuta||ed.dataset.v4)return;ed.dataset.v4='1';
  crm.v4acao=null;crm.v4rec='';
  const det=ed.querySelector('.ficha-ajustes');
  if(det){det.open=false;const sm=det.querySelector('summary');if(sm)sm.firstChild.textContent='Ajustar à mão ';const d=det.querySelector('.ficha-ajustes-dica');if(d)d.textContent='só se nenhum botão servir';
    det.addEventListener('toggle',()=>{if(det.open)crm.v4manual=true;});}
  crm.v4manual=false;
  const notes=$c('notes');if(notes){notes.value='';notes.placeholder='O que foi conversado hoje? (a observação anterior está no histórico e no quadro amarelo)';const lb=notes.closest('label');if(lb&&lb.firstChild.nodeType===3)lb.firstChild.textContent='Observação deste atendimento';}
  // telefones
  const r=crm.edit;if(r&&window.TEL){
    const box=document.createElement('div');(ed.querySelector('.ficha-linha')||ed.querySelector('h3')).after(box);
    const princ=(whatsappNumber(r.CELULAR)||whatsappNumber(r.TELEFONE)||'').slice(2);
    TEL.montar(box,'I:'+r._key,{principal:princ,aoEscolher:n=>{const mb=ed.querySelector('.pv-msgbox');if(mb){mb.dataset.n='55'+n;const tl=mb.querySelector('a[href^="tel:"]');if(tl)tl.href='tel:+55'+n;}}});
  }
  // lembrete da recepção no topo
  const s=r?crmState(r):null;
  if(s&&s.welcome==='Agendada'&&s.reception){const p=document.createElement('p');p.className='v4-aviso';const t=hoje();p.textContent=s.reception>t?'Recepção marcada para '+dm(s.reception)+'. Lembre o aluno de vir ao polo.':s.reception===t?'A recepção é hoje. Depois confirme se o aluno veio.':'A recepção era em '+dm(s.reception)+'. O aluno veio? Marque "Veio ao polo" ou agende de novo.';ed.querySelector('h3').after(p);}
  if(s&&s.status==='Solicitou cancelamento'){const p=document.createElement('p');p.className='v4-aviso';p.textContent='Protocolo de cancelamento aberto'+(s.nextContact?', deferimento previsto para '+dm(s.nextContact):'')+'. Quando for deferido, marque "Cancelamento deferido".';ed.querySelector('h3').after(p);}
};
const _rpc=rpc;
rpc=async function(m,...a){const out=await _rpc(m,...a);if(m==='getHistory')crm.v4hist=out;return out;};

// ---------- salvar: exige escolher o que aconteceu, grava o resumo na observação e a data da recepção ----------
const _save=saveCRM;
saveCRM=async function(){
  if(crm.saving||!crm.edit)return _save();
  const k=crm.v4acao,a=ACOES[k],t=hoje();
  if(!k&&!crm.v4manual){messageCRM('Escolha o que aconteceu neste atendimento (botões acima).');document.querySelector('.v4-rapido')?.scrollIntoView({behavior:'smooth',block:'center'});return;}
  if(a&&a.data&&!document.getElementById('v4-data-in').value){messageCRM('Preencha: '+a.data[1]+'.');document.getElementById('v4-data-in').focus();return;}
  const notes=$c('notes'),antes=notes.value;
  if(k){
    const next=$c('next').value,extra=[];
    if(k==='agendouRecepcao'&&crm.v4rec)extra.push('recepção dia '+dm(crm.v4rec));
    if(k==='vaiPagar'&&$c('promised').value)extra.push('para '+dm($c('promised').value));
    if(k==='querCancelar'&&next)extra.push('deferimento previsto '+dm(next));
    else if(next&&k!=='vaiPagar')extra.push('próximo contato '+dm(next));
    if(k==='semResposta')extra.unshift((tentativas()+1)+'ª tentativa');
    const linha='['+ACOES[k].t+(extra.length?' · '+extra.join(' · '):'')+']';
    if(!antes.startsWith(linha))notes.value=(linha+' '+antes).trim();
  }
  const key=crm.edit._key,ver=crmState(crm.edit).version||0,rec=k==='agendouRecepcao'?crm.v4rec:'';
  try{await _save();}finally{if(crm.edit&&crm.edit._key===key&&notes.isConnected)notes.value=antes;}
  const st=crmStates[key];
  if(rec&&st&&(st.version||0)>ver){
    try{const {error}=await db.rpc('set_reception',{p_campaign:snapshot.campaign.id,p_key:key,p_date:rec});if(error)throw error;st.reception=rec;drawCRM(false);}
    catch(e){if(typeof aviso==='function')aviso('Recepção não gravada','O atendimento foi salvo, mas a data da recepção não: '+e.message,{tipo:'erro',tempo:12000});}
  }
};

// ---------- histórico: o resumo entre colchetes vira o título ----------
const _etapa=etapaAtendimento;
etapaAtendimento=function(s,prev){
  const m=String(s.notes||'').match(/^\[([^\]]+)\]/);
  if(m){const t=m[1];const c=/cancel|inexistente|ensino médio/i.test(t)?'et-alerta':/Veio ao polo|bolsa|Boas-vindas/i.test(t)?'et-ok':/Prometeu|Agendei|aguardando|Retornar|convalidação/i.test(t)?'et-espera':'et-neutro';return [t,c];}
  return _etapa(s,prev);
};
const _hist=historyHTML;
historyHTML=function(history){
  const h=_hist(history);
  // tira o resumo repetido do texto da observação (já está no título)
  return h.replace(/(<blockquote class="hist-note">)\[[^\]]*\]\s*/g,'$1').replace(/<blockquote class="hist-note"><\/blockquote>/g,'');
};
const _prev=lastNotePreview;
lastNotePreview=function(history){return _prev(history).replace(/(<p>)\[([^\]]*)\]\s*/,'$1<strong>$2.</strong> ');};
})();

// "Ver alunos" de Matrículas geradas mostra todas, inclusive canceladas (antes escondia os cancelados e dava número menor)
(function(){
  const _m=crmMatches;
  crmMatches=function(r,type,range,mode){if(type==='geral')return Core.metric(r,'total',range,mode);return _m(r,type,range,mode);};
  const _d=detailStudents;
  detailStudents=function(type,index){_d(type==='total'?'total':type,index);if(type==='total'){$c('payment').value='geral';filterCRM();}};
  const _dr=drawCRM;
  drawCRM=function(...a){const r=_dr.apply(this,a);if($c('payment').value==='geral'){const c=$c('context');if(c)c.textContent='Todas as matrículas geradas no período, inclusive canceladas';}return r;};
})();
