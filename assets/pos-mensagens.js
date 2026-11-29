// Acompanhamento (pós-venda): mensagens do WhatsApp com versões editáveis, no mesmo esquema do CRM Comercial.
// Ficam na mesma tabela do CRM (crm_templates), com chaves começando por "pv_".
(function(){
'use strict';
const SIT=[
  ['pv_nao_pagou','Matrícula a efetivar: primeiro contato'],
  ['pv_sem_resp','Matrícula a efetivar: sem resposta'],
  ['pv_np_recepcao_agendada','Matrícula a efetivar: recepção agendada'],
  ['pv_np_recepcao_feita','Matrícula a efetivar: já veio ao polo'],
  ['pv_prometeu','Matrícula a efetivar: prometeu pagar'],
  ['pv_convalidacao','Aguardando convalidação'],
  ['pv_pg_sem_recepcao','Matrícula efetivada: convidar para a recepção'],
  ['pv_pg_tentativa','Matrícula efetivada: recepção sem resposta'],
  ['pv_recepcao','Matrícula efetivada: recepção agendada'],
  ['pv_boas_vindas','Matrícula efetivada e recepção feita'],
  ['pv_cancelou','Cancelou: convite para voltar']
];
const V=(titulo,texto)=>({titulo,texto});
const PADRAO={
  pv_nao_pagou:[
    V('Acolhedora','Oi, {nome}! Tudo bem? {apresentacao} Que bom que você escolheu {curso}! Para a sua matrícula ser efetivada, falta só o pagamento da primeira mensalidade{vencimento}. Quer que eu te mande o boleto por aqui?'),
    V('Direta','Oi, {nome}! {apresentacao} Sua matrícula em {curso} está quase pronta: ela é efetivada assim que a primeira mensalidade é paga{vencimento}. Posso te enviar o boleto agora?'),
    V('Com pergunta','Oi, {nome}, tudo bem? {apresentacao} Ficou alguma dúvida sobre a primeira mensalidade? É ela que efetiva a sua matrícula em {curso}, e eu te ajudo com o que precisar.')
  ],
  pv_sem_resp:[
    V('Lembrete leve','Oi, {nome}! Tentei falar com você, mas acho que não deu certo. Sua matrícula em {curso} ainda não foi efetivada porque falta a primeira mensalidade. Posso te ajudar a resolver hoje?'),
    V('Curta','Oi, {nome}! Viu minha mensagem? Falta só a primeira mensalidade para efetivar sua matrícula. Me chama quando puder.'),
    V('Facilitando','Oi, {nome}! Sei que a rotina é corrida. Se preferir, te explico por áudio rapidinho como efetivar sua matrícula em {curso}. Qual o melhor horário para você?')
  ],
  pv_np_recepcao_agendada:[
    V('Lembrete da visita','Oi, {nome}! {apresentacao} Passando para lembrar da sua visita aqui no polo. Aproveitando, se quiser já deixar a matrícula efetivada, dá para pagar a primeira mensalidade antes ou a gente resolve juntos aqui. Te espero!'),
    V('Curta','Oi, {nome}! Te esperamos no polo {polo} para a recepção. Lá a gente também resolve a primeira mensalidade e deixa sua matrícula efetivada.')
  ],
  pv_np_recepcao_feita:[
    V('Depois da visita','Oi, {nome}! Foi muito bom te receber aqui no polo! Agora falta só um passo: o pagamento da primeira mensalidade{vencimento}, que efetiva sua matrícula em {curso}. Quer que eu te mande o boleto?'),
    V('Curta','Oi, {nome}! Obrigado pela visita ao polo. Para efetivar sua matrícula, falta só a primeira mensalidade. Posso te enviar o boleto?')
  ],
  pv_prometeu:[
    V('Lembrando o combinado','Oi, {nome}! {apresentacao} Passando para lembrar do pagamento da primeira mensalidade que combinamos{prometido}. Com ele, sua matrícula em {curso} fica efetivada. Precisa do boleto de novo?'),
    V('Curta','Oi, {nome}! Conseguiu pagar a primeira mensalidade que combinamos? Assim sua matrícula já fica efetivada. Se precisar do boleto, me avisa.')
  ],
  pv_convalidacao:[
    V('Pedindo histórico','Oi, {nome}! {apresentacao} Conseguiu separar o histórico para a análise das disciplinas? Assim que chegar, eu adianto tudo para você.'),
    V('Curta','Oi, {nome}! Conseguiu o histórico para a convalidação? Pode mandar por aqui mesmo.')
  ],
  pv_pg_sem_recepcao:[
    V('Parabéns e convite','Oi, {nome}! {apresentacao} Sua matrícula em {curso} está efetivada, seja muito bem-vindo(a) à UNIASSELVI! Queremos te receber aqui no polo para te apresentar tudo e tirar suas dúvidas. Qual dia fica melhor para você vir?'),
    V('Curta','Oi, {nome}! Matrícula efetivada, que alegria ter você com a gente! Quando você pode passar aqui no polo {polo} para a recepção?')
  ],
  pv_pg_tentativa:[
    V('Novo convite','Oi, {nome}! Tentei falar com você para marcar sua recepção aqui no polo. É rapidinho: a gente mostra como funcionam as aulas, o AVA e as provas. Qual dia e horário ficam bons para você?'),
    V('Curta','Oi, {nome}! Ainda não marcamos sua recepção no polo {polo}. Me diz um dia que fica bom para você?')
  ],
  pv_recepcao:[
    V('Lembrete da visita','Oi, {nome}! {apresentacao} Passando para lembrar da sua recepção aqui no polo. Estamos te esperando! Se precisar mudar o dia, me avisa.'),
    V('Curta','Oi, {nome}! Lembrete: sua recepção aqui no polo {polo} está marcada. Te esperamos!')
  ],
  pv_boas_vindas:[
    V('Acompanhando','Oi, {nome}! {apresentacao} Como estão as primeiras aulas de {curso}? Conseguiu acessar o AVA certinho? Qualquer dúvida, é só me chamar.'),
    V('Curta','Oi, {nome}! Tudo certo com as aulas e o AVA? Estou por aqui se precisar.')
  ],
  pv_cancelou:[
    V('Porta aberta','Oi, {nome}! {apresentacao} Vi que você cancelou sua matrícula em {curso}. Aconteceu alguma coisa em que eu possa ajudar? Se quiser voltar, a gente resolve juntos.'),
    V('Curta','Oi, {nome}! Ainda dá tempo de voltar para {curso}. Quer conversar sobre isso?')
  ]
};
const MARCAS=[['{nome}','primeiro nome do aluno'],['{consultor}','seu primeiro nome'],['{polo}','nome do polo'],['{curso}','curso do aluno'],['{apresentacao}','“Aqui é Ana, do polo UNIASSELVI Rio Branco.”'],['{vencimento}','“, com vencimento em 10/12” (some quando não há data)'],['{prometido}','“para 05/12” (data que o aluno prometeu; some quando não há)']];

const F=window.MsgFab(SIT,PADRAO,MARCAS,c=>({nome:'Maria',consultor:c,polo:'Rio Branco',curso:'Pedagogia',apresentacao:'Aqui é '+c+', do polo UNIASSELVI Rio Branco.',vencimento:', com vencimento em 10/12',prometido:' para 05/12'}));

function situacao(r){
  const s=crmState(r),tipo=tipoAluno(r),w=s.welcome;
  if(tipo==='cancelado')return 'pv_cancelou';
  if(tipo==='naoPagou'){
    if(s.status==='Aguardando convalidação')return 'pv_convalidacao';
    if(s.outcome==='Prometeu pagamento'&&s.promised)return 'pv_prometeu';
    if(w==='Concluído')return 'pv_np_recepcao_feita';
    if(w==='Agendada')return 'pv_np_recepcao_agendada';
    if(s.outcome==='Sem resposta'||w==='Tentativa sem resposta')return 'pv_sem_resp';
    return 'pv_nao_pagou';
  }
  // pagou a 1ª (ou ProUni/bolsa 100%): o foco passa a ser a recepção no polo
  if(w==='Concluído')return 'pv_boas_vindas';
  if(w==='Agendada')return 'pv_recepcao';
  if(w==='Tentativa sem resposta'||s.outcome==='Sem resposta')return 'pv_pg_tentativa';
  return 'pv_pg_sem_recepcao';
}
const prim=v=>{const p=String(v||'').trim().split(/\s+/)[0]||'';return p?p.charAt(0).toUpperCase()+p.slice(1).toLowerCase():'';};
const ddmm=d=>d?String(d).slice(8,10)+'/'+String(d).slice(5,7):'';
function sugerida(r){const n=F.versoes(situacao(r)).length||1;return (crmState(r).version||0)%n;}
function mensagem(r,iv){
  const c=prim(currentProfile?.name)||'equipe',p=cap(getPoloKey(r)||'').replace(/(De|Da|Do|Das|Dos|E)/g,m=>m.toLowerCase());
  const lista=F.versoes(situacao(r)),v=lista[iv??sugerida(r)]||lista[0];
  const curso=String(r.NOME_DO_CURSO||'').trim().toLowerCase().replace(/(^|\s)\S/g,m=>m.toUpperCase()).replace(/\b(De|Da|Do|Das|Dos|E|Em)\b/g,m=>m.toLowerCase());
  const venc=Core.paid(r)?'':ddmm(Core.expectedDue(r));
  return F.preencher(v?.texto||'',{nome:prim(r.NOME)||'tudo bem',consultor:c,polo:p,curso,
    apresentacao:'Aqui é '+c+', do polo UNIASSELVI'+(p?' '+p:'')+'.',vencimento:venc?', com vencimento em '+venc:'',prometido:crmState(r).promised?' para '+ddmm(crmState(r).promised):''});
}

// ---------- ficha: escolher versão, editar e mandar ----------
whatsappContact=function(r){
  const n=whatsappNumber(r.CELULAR)||whatsappNumber(r.TELEFONE);
  if(!n)return '<p class="crm-info">WhatsApp indisponível: confira o telefone com DDD no relatório.</p>';
  const vs=F.versoes(situacao(r)),sug=sugerida(r),nome=SIT.find(x=>x[0]===situacao(r))[1];
  return '<div class="cc-msgbox pv-msgbox" data-n="'+n+'"><p class="pv-sit">Mensagem sugerida para: <strong>'+esc(nome)+'</strong></p>'+
    '<div class="cc-versoes" role="group" aria-label="Escolha a versão da mensagem"><span>Versão:</span>'+
    vs.map((v,j)=>'<button type="button" data-iv="'+j+'" aria-pressed="'+(j===sug)+'">'+esc(v.titulo||'Versão '+(j+1))+'</button>').join('')+'</div>'+
    '<label class="cc-msgtxt"><span class="sr-only">Texto da mensagem (pode editar antes de mandar)</span><textarea class="pv-txt" rows="5" maxlength="2000">'+esc(mensagem(r,sug))+'</textarea></label>'+
    '<p class="cc-msgdica">Pode mudar o texto só para este aluno antes de mandar. O modelo não muda.</p>'+
    '<a class="btn whatsapp-contact pv-wa" href="#" target="_blank" rel="noopener noreferrer">Chamar no WhatsApp com esta mensagem</a>'+
    '<div class="pv-acoes"><a class="btn btn-gh" href="tel:+'+n+'">Ligar</a><button type="button" class="btn btn-gh pv-copiar">Copiar mensagem</button></div></div>';
};
document.addEventListener('click',async e=>{
  const box=e.target.closest('.pv-msgbox');if(!box||!crm.edit)return;
  const t=box.querySelector('.pv-txt');
  const b=e.target.closest('[data-iv]');
  if(b){
    const atual=box.querySelector('[data-iv][aria-pressed=true]');
    if(atual&&t.value.trim()!==mensagem(crm.edit,+atual.dataset.iv).trim()&&!(await caixa('Você mudou o texto. Trocar de versão apaga a mudança.',{titulo:'Trocar de versão?',ok:'Trocar',cancelar:'Voltar'})))return;
    box.querySelectorAll('[data-iv]').forEach(x=>x.setAttribute('aria-pressed',x===b));t.value=mensagem(crm.edit,+b.dataset.iv);return;
  }
  if(e.target.closest('.pv-wa')){e.target.closest('.pv-wa').href='https://wa.me/'+box.dataset.n+'?text='+encodeURIComponent(t.value.trim());return;}
  const c=e.target.closest('.pv-copiar');
  if(c){try{await navigator.clipboard.writeText(t.value.trim());c.textContent='✓ Copiado';setTimeout(()=>c.textContent='Copiar mensagem',1800);}catch{t.select();}}
});

// ---------- administração: seção "Mensagens do acompanhamento" ----------
const _drawAdminPV=drawAdmin;
drawAdmin=function(...a){
  _drawAdminPV.apply(this,a);
  if(currentProfile?.role!=='admin')return;
  const body=document.getElementById('admin-body');if(!body||body.querySelector('[data-admin-section="pvmsgs"]'))return;
  body.insertAdjacentHTML('beforeend',adminSection('pvmsgs','Mensagens do acompanhamento (WhatsApp)','<p class="context">Textos que aparecem na ficha do aluno no acompanhamento. Cada situação pode ter várias versões; o colaborador escolhe na hora e a sugerida muda a cada contato.</p><div id="pv-editor"><p class="context">Abra esta seção para editar.</p></div>'));
  const sec=body.querySelector('[data-admin-section="pvmsgs"]');
  const abrir=()=>{if(sec.open&&!sec.dataset.ok){sec.dataset.ok=1;F.carregar().then(()=>F.editor(document.getElementById('pv-editor')));}};
  sec.addEventListener('toggle',abrir);abrir();
};

// carrega as versões salvas quando o painel abre e quando o acompanhamento abre
const _drawCRMpv=drawCRM;let carregado=false;
drawCRM=function(...a){if(!carregado){carregado=true;F.carregar();}return _drawCRMpv.apply(this,a);};
window.PVMSG=Object.assign({situacao,mensagem},F);
})();
