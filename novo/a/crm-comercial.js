// CRM Comercial: leads e inscritos que ainda não fizeram matrícula.
// Usa db, currentProfile, snapshot e esc do painel principal.
(function(){
'use strict';
const ST={
  'Matrícula feita':{cls:'cc-s-mat',help:'Conta para você. Fica aguardando o relatório do portal confirmar.'},
  'Não atendeu':{cls:'cc-s-wait',ico:'Sem resposta',btn:'Mandei mensagem, sem resposta',help:'Sai da sua lista e volta para nova tentativa: amanhã, depois em 3 dias, depois em 7 dias e, a partir daí, de 15 em 15 dias.'},
  'Aguardando resposta':{cls:'cc-s-talk',ico:'Aguardando resposta',btn:'Entrei em contato, aguardando resposta',help:'Fica no topo da sua lista. Se em 20 a 30 minutos a pessoa não responder, marque Sem resposta.'},
  'Conversando':{cls:'cc-s-talk',ico:'Conversando',help:'Fica no topo da sua lista.'},
  'Aguardando convalidação':{cls:'cc-s-conv',ico:'Aguardando convalidação',help:'Vai para a aba Convalidação.'},
  'Retornar em outra data':{cls:'cc-s-date',ico:'Retornar em outra data',help:'Some da lista e volta na data escolhida.'},
  'Sem interesse no momento':{cls:'cc-s-off',ico:'Sem interesse no momento',help:'Sai da lista. Pode voltar em outro semestre.'},
  'Curso não ofertado no momento':{cls:'cc-s-off',ico:'Curso não ofertado no momento',help:'O polo não oferta esse curso agora. Sai da lista e pode voltar em outro semestre.'},
  'Não concluiu o ensino médio':{cls:'cc-s-off',ico:'Não concluiu o ensino médio',help:'Sai da lista. Volta em outro semestre só se vier de novo na planilha do portal.'},
  'Número inexistente':{cls:'cc-s-off',ico:'Número inexistente',help:'Sai da lista.'},
  'Lista negra':{cls:'cc-s-black',ico:'Lista negra',help:'Nunca mais aparece, nem em outro semestre. Use só para quem pediu para não ser mais chamado, e escreva o motivo.'}
};
// no banco continua 'Não atendeu'; na tela aparece "Sem resposta"
function rot(s){return s==='Não atendeu'?'Sem resposta':s;}
const CLOSED=['Sem interesse no momento','Curso não ofertado no momento','Não concluiu o ensino médio','Número inexistente','Lista negra'];
const PAGE=50;
const conversa=r=>r.status==='Conversando'||r.status==='Aguardando resposta';
const cc={rows:[],view:'inscrito',page:0,edit:null,saving:false,loading:false,campaign:null};
const $=id=>document.getElementById('cc-'+id);

const fDia=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Rio_Branco'}); // um só: criar a cada chamada deixava a lista lenta
function today(){return fDia.format(new Date());}
function addDays(d,n){const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10);}
// data com hora vem do banco em outro fuso: converte para o dia do Acre (contato às 20h contava no dia seguinte)
function dia(ts){const s=String(ts||'');if(s.length<=10)return s;const d=new Date(s);return isNaN(d)?s.slice(0,10):fDia.format(d);}
function br(d){if(!d)return '';const s=dia(d).split('-');return s[2]+'/'+s[1]+'/'+s[0];}
const dm=d=>br(d).slice(0,5);
function dias(ts){if(!ts)return null;const a=new Date(dia(ts)+'T12:00:00Z'),b=new Date(today()+'T12:00:00Z');return Math.max(0,Math.round((b-a)/864e5));}
function primeiro(n){const p=String(n||'').trim().split(/\s+/)[0]||'';return p?p.charAt(0).toUpperCase()+p.slice(1).toLowerCase():'';}
function curso(c){return String(c||'').replace(/^Curso (Superior de Tecnologia|de Bacharelado|de Licenciatura|de Tecnologia|Superior)( em| de)?\s*/i,'').trim();}
function poloNome(id){const p=(snapshot?.polos||[]).find(p=>p.id===id);if(!p)return '';return String(p.name||'').replace(/\/(AC|RO|AM)\b/,'');}
function fone(m){return m&&m.length>=10?m.replace(/^(\d{2})(\d{4,5})(\d{4})$/,'($1) $2-$3'):'';}
function cpfFmt(c){return c&&c.length===11?c.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/,'$1.$2.$3-$4'):'';}
function msg(t,kind){const m=$('message');m.textContent=t||'';m.className=kind?'cc-msg cc-msg-'+kind:'cc-msg';}

// ---------- regras de lista ----------
function due(r){return r.next_contact&&r.next_contact<=today();}
function agendado(r){return r.next_contact&&r.next_contact>today();}
function parada(r){return conversa(r)&&!!r.last_contact&&dia(r.last_contact)<today();}
function presa(r){const d=dias(r.last_contact);return conversa(r)&&d!==null&&d>2;}
function avisaPresas(){
  const l=cc.rows.filter(r=>inView(r,'conversa')&&presa(r));if(!l.length)return;
  const k='crm-presas-'+today()+'-'+(currentProfile?.name||'');if(localStorage.getItem(k))return;localStorage.setItem(k,'1');
  const adm=currentProfile?.role==='admin';
  caixa((l.length===1?'1 pessoa está':l.length+' pessoas estão')+' em Conversando há mais de 2 dias sem nenhum registro novo'+(adm?' (contando a equipe toda)':'')+'. Se ela parou de responder, abra a ficha e marque "Mandei mensagem, sem resposta". Assim ela volta para a lista no dia certo e não fica presa.',{titulo:'Contatos presos em Conversando',ok:'Ver conversas',cancelar:'Depois'}).then(v=>{if(v)ccView('conversa');});
}
function closed(r){return CLOSED.includes(r.status);}
// já estava no CRM e preencheu o formulário de novo (anúncio ou promotor), sem contato depois disso: volta para a fila
function voltou(r){return !!cc.origens?.[r.pkey]?.voltou&&r.status!=='Matrícula feita';}
function ativo(r){return voltou(r)||!closed(r)&&r.status!=='Aguardando convalidação'&&r.status!=='Matrícula feita'&&!agendado(r);}
function travado(r){return !!cc.locks?.[r.pkey];}
// novo: ainda sem contato e chegou há até 2 dias
function quente(r){if(voltou(r))return true;const d=dias(r.created);return !r.status&&d!==null&&d<=2;}
function prioridade(r){
  if(voltou(r))return 1;
  if(conversa(r))return 0;
  if(due(r)&&r.status==='Retornar em outra data')return 1;
  if(quente(r))return 2;
  if(!r.status)return 3;
  if(due(r))return 4;
  return 5;
}
function meu(r){return currentProfile?.role==='admin'||!r.author||String(r.author).trim().toLowerCase()===String(currentProfile?.name||'').trim().toLowerCase();}
function inView(r,v){
  if(window.FG&&!FG.okCRM(r))return false;
  // Inscritos e Leads: todos em andamento, inclusive quem volta em outra data (antes só quem era para chamar hoje, e a aba zerava)
  if(v==='inscrito'||v==='lead')return r.kind===v&&!closed(r)&&r.status!=='Matrícula feita';
  if(v==='semresp')return r.status==='Não atendeu';
  if(v==='conversando')return ativo(r)&&conversa(r);
  if(v==='quente')return ativo(r)&&quente(r);
  if(v==='conversa')return ativo(r)&&conversa(r)&&meu(r);
  if(v==='retorno')return ativo(r)&&!!r.status&&!conversa(r)&&due(r)&&meu(r);
  if(v==='semcontato')return ativo(r)&&!r.status&&!quente(r);
  if(v==='fila')return ativo(r)&&!travado(r)&&(voltou(r)||(conversa(r)||!r.status||due(r))&&meu(r));
  if(v==='mat')return r.status==='Matrícula feita';
  if(v==='hoje')return ativo(r)&&!!r.status&&!conversa(r)&&due(r);
  if(v==='agenda')return r.status==='Retornar em outra data'&&!closed(r);
  if(v==='conv')return r.status==='Aguardando convalidação';
  if(v==='fim')return ['Sem interesse no momento','Curso não ofertado no momento','Não concluiu o ensino médio','Número inexistente'].includes(r.status);
  return true;
}
function filtered(){
  const q=($('search').value||'').trim().toLowerCase(),qd=q.replace(/\D/g,'');
  const polo=$('polo').value,cur=$('curso').value,sit=$('sit').value,ord=$('ordem').value;
  let out=cc.rows.filter(r=>inView(r,cc.view));
  if(polo)out=out.filter(r=>r.polo_id===polo);
  if(cur)out=out.filter(r=>curso(r.course)===cur);
  if(sit)out=out.filter(r=>(r.status||'Sem contato')===sit);
  if(q)out=out.filter(r=>String(r.name).toLowerCase().includes(q)||(qd.length>=3&&((r.cpf||'').includes(qd)||(r.mobile||'').includes(qd)||(r.inscription_id||'').includes(qd))));
  const t=r=>r.created?Date.parse(r.created):0;
  if(ord==='recentes')out.sort((a,b)=>t(b)-t(a));
  else if(ord==='antigos')out.sort((a,b)=>t(a)-t(b));
  else if(ord==='retorno')out.sort((a,b)=>String(a.next_contact||'9').localeCompare(String(b.next_contact||'9'))||t(b)-t(a));
  else if(cc.view==='semresp'||cc.view==='agenda')out.sort((a,b)=>String(a.next_contact||'').localeCompare(String(b.next_contact||''))||t(b)-t(a));
  else out.sort((a,b)=>prioridade(a)-prioridade(b)||t(b)-t(a));
  return out;
}

// nome vazio ou só pontuação no portal
function nomeOk(v){return /[A-Za-zÀ-ÿ]/.test(String(v||''))?v:'Sem nome no cadastro';}
// ---------- mensagem pronta ----------
// versão sugerida: muda a cada contato, para não mandar o mesmo texto duas vezes
function vSugerida(r){const n=CCMSG.versoes(CCMSG.situacao(r)).length||1;return (r.attempts||0)%n;}
function mensagem(r,iv){
  const n=primeiro(r.name)||'tudo bem',c=primeiro(currentProfile?.name)||'equipe',p=poloNome(r.polo_id);
  const eu='Aqui é '+c+', do time comercial da UNIASSELVI'+(p?' polo '+p:'')+'.';
  const cs=curso(r.course);
  const alvo=r.kind==='inscrito'?'garantir sua vaga'+(cs?' em '+cs:''):'começar sua graduação neste semestre';
  const lista=CCMSG.versoes(CCMSG.situacao(r)),v=lista[iv??vSugerida(r)]||lista[0];
  return CCMSG.preencher(v?.texto||'',{nome:n,consultor:c,polo:p,curso:cs,apresentacao:eu,objetivo:alvo,de_volta:r.reinscrito?'Que bom ter você de volta! ':''});
}
function waLink(r){return r.mobile?'https://wa.me/55'+r.mobile+'?text='+encodeURIComponent(mensagem(r)):'';}

// ---------- carregar ----------
async function load(silent){
  if(cc.loading){cc.denovo=true;return;}cc.loading=true;
  if(!silent)msg('Carregando...');
  const g=cc.gravou||0;
  try{
    cc.campaign=document.getElementById('f-campaign')?.value||APP_CONFIG.campaign;
    const [{data,error},sum,lk]=await Promise.all([db.rpc('crm_list',{p_campaign:cc.campaign}),db.rpc('crm_summary',{p_campaign:cc.campaign}),db.rpc('crm_locks_of',{p_campaign:cc.campaign}),CCMSG.carregar(),carregaOrigens(cc.campaign)]);
    if(error)throw error;
    // alguém salvou enquanto a lista vinha: ela já está velha, busca outra
    if(g!==(cc.gravou||0)){cc.denovo=true;return;}
    cc.sum=sum.data||null;cc.locks=lk.data||{};
    novidades(data||[]);
    cc.rows=encaixaFicha(data||[]);
    if(!cc.started){cc.started=true;cc.view=cc.rows.some(r=>inView(r,'quente'))?'quente':'fila';}
    fillSelects();render();contatosHoje(true);window.CMATR?.carrega();if(!silent)msg('');
  }catch(e){msg('Não foi possível carregar o CRM: '+e.message,'erro');}
  finally{cc.loading=false;if(cc.denovo){cc.denovo=false;load(true);}}
}
// lista nova chegou com uma ficha aberta: não mexe no que a pessoa está escrevendo.
// Se um colega atendeu essa mesma pessoa e nada foi preenchido ainda, mostra a ficha atualizada.
function encaixaFicha(lista){
  const r=cc.edit;if(!r)return lista;
  const i=lista.findIndex(x=>x.pkey===r.pkey);if(i<0)return lista;
  const n=lista[i];
  if(!cc.saving&&!fichaMexida()&&(n.version!==r.version||n.fkey!==r.fkey)){cc.edit=n;setTimeout(()=>{if(cc.edit===n)pintaFicha(n);},0);}
  else lista[i]=r;
  return lista;
}
function fichaMexida(){const r=cc.edit,n=$('note'),t=$('wa-txt'),v=document.querySelector('.cc-versoes [aria-pressed=true]');
  return !!((n&&n.value.trim())||document.querySelector('.cc-opt[aria-pressed=true]')||(t&&r&&t.value.trim()!==mensagem(r,v?+v.dataset.iv:undefined).trim())||document.querySelector('#cc-tels .tel-novo'));}
function fillSelects(){
  const keep=(id,opts,first)=>{const s=$(id),v=s.value;s.innerHTML='<option value="">'+first+'</option>'+opts.map(o=>'<option value="'+esc(o[0])+'">'+esc(o[1])+'</option>').join('');if(opts.some(o=>o[0]===v))s.value=v;};
  const polos=[...new Set(cc.rows.map(r=>r.polo_id))].map(id=>[id,poloNome(id)||id]).sort((a,b)=>a[1].localeCompare(b[1]));
  keep('polo',polos,'Todos os polos');$('polo').closest('label').hidden=polos.length<2;
  const cursos=[...new Set(cc.rows.map(r=>curso(r.course)).filter(Boolean))].sort().map(c=>[c,c]);
  keep('curso',cursos,'Todos os cursos');
}

// ---------- avisos de inscrito/lead novo ----------
function novidades(lista){
  const marca=r=>r.pkey+(voltou(r)?'|'+cc.origens[r.pkey].chegadas[0].em:'');
  const vistos=cc.vistos;cc.vistos=new Set(lista.map(marca));
  if(!vistos||cc.vistosCamp!==cc.campaign){cc.vistosCamp=cc.campaign;return;}
  const novos=lista.filter(r=>!vistos.has(marca(r))&&quente(r));
  if(!novos.length)return;
  const ins=novos.filter(r=>r.kind==='inscrito'),lea=novos.filter(r=>r.kind==='lead');
  const abrir=r=>()=>{openCC();const go=()=>{const j=cc.rows.findIndex(x=>x.pkey===r.pkey);if(j>=0)ccOpen(j);};cc.loading?setTimeout(go,1500):go();};
  if(novos.length<=2)novos.forEach(r=>aviso((voltou(r)?'Procurou de novo: ':r.kind==='inscrito'?'Novo inscrito: ':'Novo lead: ')+primeiro(r.name),[origemDe(r)?.curta,curso(r.course),poloNome(r.polo_id)].filter(Boolean).join(' · '),{tipo:'novo',tempo:15000,acao:{label:'Chamar agora',fn:abrir(r)}}));
  else aviso('Chegaram '+novos.length+' pessoas novas',(ins.length?ins.length+' inscritos':'')+(ins.length&&lea.length?' e ':'')+(lea.length?lea.length+' leads':'')+' para chamar.',{tipo:'novo',tempo:15000,acao:{label:'Ver os novos',fn:()=>{openCC();cc.view='quente';render();}}});
}

// ---------- tela ----------
function counts(){
  const c={};['quente','inscrito','lead','hoje','agenda','conv','fim','conversa','retorno','semcontato','fila','mat','semresp','conversando'].forEach(v=>c[v]=cc.rows.filter(r=>inView(r,v)).length);
  c.aguardando=c.mat;c.mat+=confirmadas().length;return c;
}
// matrículas que o relatório já confirmou (saem da lista de trabalho, mas continuam na aba Matrículas feitas)
function confirmadas(){return window.CMATR?.lista()||[];}
window.ccMatPronta=()=>{if($('dialog')?.open&&!cc.edit)render();};
// contatos de hoje: administrador vê os da equipe, no polo ou colaborador escolhido em "Mostrando"
async function contatosHoje(forca){
  if(currentProfile?.role!=='admin')return;
  const p=window.FG?.polo||'',k=window.FG?.colab||'',chave=cc.campaign+'|'+p+'|'+k;if(!forca&&cc.hojeK===chave)return;cc.hojeK=chave;
  try{let n;
    if(k){const {data}=await db.rpc('crm_team',{p_campaign:cc.campaign,p_from:today(),p_to:today()});const t=(data||[]).find(x=>FG.mesmo(x.name,k));n=t?t.contatos:0;
      if(p&&t){const {data:d}=await db.rpc('crm_team_detail',{p_campaign:cc.campaign,p_actor:t.actor_id,p_from:today(),p_to:today()});n=(d||[]).filter(x=>x.polo_id===p).length;}}
    else if(p){const {data}=await db.rpc('crm_dashboard',{p_campaign:cc.campaign,p_from:today(),p_to:today(),p_polo:p});n=data?.contatos;}
    else n=cc.sum?.equipe_hoje;
    if(cc.hojeK===chave&&n!=null&&n!==cc.hojeN){cc.hojeN=n;if($('dialog')?.open&&!cc.edit)render();}
  }catch{}
}
const DICA={
  fila:'Quem precisa de contato hoje: conversas abertas, novos, retornos do dia e quem ainda não teve contato.',
  quente:'Chegaram há até 2 dias e ninguém falou ainda.',conversando:'Conversas abertas. Se a pessoa parou de responder, marque "Mandei mensagem, sem resposta".',
  hoje:'Voltaram hoje ou estão atrasados: sem resposta e retornos combinados.',
  agenda:'Retornos combinados com a pessoa. Voltam sozinhos para o Meu dia na data marcada.',
  conv:'Aguardando a análise do histórico. Quando sair, gere o contrato.',
  inscrito:'Todos os inscritos em andamento, inclusive quem volta em outra data.',lead:'Todos os leads em andamento, inclusive quem volta em outra data.',
  fim:'Saíram da lista: sem interesse, curso não ofertado, sem ensino médio ou número inexistente.',
  mat:'As confirmadas vêm do relatório do portal. "Aguardando" é quem foi marcado aqui e o relatório ainda não confirmou.'
};
function dica(){
  if(cc.view!=='semresp')return DICA[cc.view]||'';
  const l=cc.rows.filter(r=>inView(r,'semresp')),h=l.filter(due).length;
  return 'Mandei mensagem e não respondeu. Cada pessoa volta sozinha para o Meu dia na data marcada: '+h+' para chamar hoje, '+(l.length-h)+' nos próximos dias. Se a pessoa responder antes, abra a ficha e registre.';
}
function linhaConfirmada(r){
  return '<tr onclick="if(!event.target.closest(\'button\'))this.querySelector(\'button\').click()"><td><strong>'+esc(nomeOk(r.name))+'</strong><span class="cc-sub">Matrícula confirmada</span></td><td>'+esc(curso(r.course))+'<span class="cc-sub">'+esc(poloNome(r.polo_id))+'</span></td>'+
   '<td class="cc-tempo">'+dm(r.enrolled_on)+'</td><td><span class="cc-tag '+(r.paid?'cc-s-mat':'cc-s-wait')+'">'+(r.paid?'Pagou a 1ª':'Falta pagar a 1ª')+'</span><span class="cc-sub">Matriculou: '+esc(r.colab||r.seller||'não informado')+'</span></td>'+
   '<td class="cc-acoes"><button class="btn btn-gh btn-sm" data-i="'+esc(r.inscription_id)+'" data-n="'+esc(r.name)+'" onclick="CMATR.abre(this.dataset.i,this.dataset.n)">Ver no acompanhamento</button></td></tr>';
}
function render(){
  const c=counts(),adm=currentProfile?.role==='admin';
  document.querySelectorAll('#cc-tabs [data-v]').forEach(b=>{b.setAttribute('aria-pressed',b.dataset.v===cc.view);const k=b.querySelector('b');if(k)k.textContent=c[b.dataset.v];});
  window.AREAS_badge?.('crm',c.fila,c.fila+' pessoas para chamar hoje');
  const fila=c.fila,feitos=(adm?cc.hojeN??cc.sum?.equipe_hoje:cc.sum?.meus_hoje)||0,total=feitos+fila,pct=total?Math.round(feitos*100/total):100;
  const chip=(v,t)=>'<button type="button" class="cc-chip'+(cc.view===v?' cc-ativo':'')+'" data-v="'+v+'" onclick="ccView(this.dataset.v)"'+(c[v]?'':' disabled')+'><strong>'+c[v]+'</strong> '+t+'</button>';
  const mes=today().slice(0,7),mm=window.CMATR?.pronto()?confirmadas().filter(r=>String(r.enrolled_on).slice(0,7)===mes).length:null,ma=adm?c.aguardando:cc.sum?.minhas_aguardando||0;
  const passos=[['conversa','Conversando','inclui aguardando resposta'],['quente','Novos','chegaram há até 2 dias'],['retorno','Retornos de hoje','combinados para hoje'],['semcontato','Sem contato','ainda ninguém falou']];
  $('meudia').innerHTML=DIA.html({rotulo:'Meu dia',n:fila,unidade:fila===1?'pessoa para chamar hoje':'pessoas para chamar hoje',vazio:'Tudo em dia! Ninguém esperando contato agora.',
    pct,feitos:'<strong>'+feitos+'</strong> '+(feitos===1?'contato feito':'contatos feitos')+(adm?' hoje pela equipe':' hoje por você')+(mm===null?'':', <strong>'+mm+'</strong> '+(mm===1?'matrícula':'matrículas')+(adm?' pelo CRM neste mês':(mm===1?' sua':' suas')+' neste mês'))+(ma?'. <button type="button" class="dia-link" data-v="mat" onclick="ccView(this.dataset.v)">'+ma+' aguardando confirmação</button>':''),
    acao:'ccComecar()',dica:'Abre a primeira pessoa da fila. Depois de salvar, a próxima abre sozinha.',
    passos:passos.map(([v,t,d])=>({n:c[v],t,d,ativo:cc.view===v,onclick:"ccView('"+v+"')"})),
    extra:(()=>{const n=cc.rows.filter(r=>inView(r,'conversa')&&parada(r)).length,np=cc.rows.filter(r=>inView(r,'conversa')&&presa(r)).length;return n?'<div class="cc-parada"><span class="cc-parada-n">'+n+'</span><p><strong>'+(n===1?'conversa parada':'conversas paradas')+' há mais de 24h'+(np?', '+np+' presa'+(np===1?'':'s')+' há mais de 2 dias':'')+'</strong><span>Se a pessoa parou de responder, marque "Mandei mensagem, sem resposta" para ela voltar à lista.</span></p><button type="button" class="cc-parada-btn" data-v="conversa" onclick="ccView(this.dataset.v)">Ver conversas</button></div>':'';})()});
  let list=filtered();
  if(cc.view==='mat'){const q=($('search').value||'').trim().toLowerCase(),cu=$('curso').value;if(!$('sit').value)list=list.concat(confirmadas().filter(r=>(!q||String(r.name).toLowerCase().includes(q)||String(r.inscription_id).includes(q))&&(!cu||curso(r.course)===cu)).map(r=>({...r,_conf:1})));}
  const pages=Math.max(1,Math.ceil(list.length/PAGE));cc.page=Math.min(cc.page,pages-1);
  const slice=list.slice(cc.page*PAGE,(cc.page+1)*PAGE);
  $('count').textContent=list.length+(list.length===1?' pessoa':' pessoas')+' nesta lista. '+dica();
  $('rows').innerHTML=slice.length?slice.map(r=>r._conf?linhaConfirmada(r):row(r)).join(''):'<tr><td colspan="5" class="cc-vazio">'+(cc.rows.length?'Ninguém nesta lista com esses filtros.':'Nenhum lead ou inscrito ainda. Baixe as planilhas de leads e inscritos no Portal Comercial: o vigia envia sozinho.')+'</td></tr>';
  $('page').textContent='Página '+(cc.page+1)+' de '+pages;
  $('prev').disabled=cc.page===0;$('next').disabled=cc.page>=pages-1;
  if(cc.rows.length&&location.hash==='#crm')setTimeout(avisaPresas,600);
}
function placar(){
  const s=cc.sum;if(!s)return '';
  return '<div class="cc-placar"><div><strong>'+s.meus_hoje+'</strong><span>seus contatos hoje</span></div><div><strong>'+s.equipe_hoje+'</strong><span>da equipe hoje</span></div><div><strong>'+s.matriculas+'</strong><span>matrículas pelo CRM</span></div></div>';
}
window.ccComecar=function(){cc.view='fila';cc.feitos=new Set();$('ordem').value='prioridade';cc.page=0;render();const l=filtered();if(l.length)ccOpen(cc.rows.indexOf(l[0]));};
function card(v,n,t,urg){return '<button type="button" class="meudia-item'+(urg?' meudia-urgente':'')+(cc.view===v?' meudia-ativo':'')+'" onclick="ccView(\''+v+'\')"><strong>'+n+'</strong><span>'+t+'</span></button>';}
function tag(r){
  if(travado(r))return '<span class="cc-tag cc-lock">'+esc(primeiro(cc.locks[r.pkey]))+' está atendendo</span>';
  if(voltou(r))return '<span class="cc-tag cc-hot-tag">Procurou de novo</span>';
  if(quente(r))return '<span class="cc-tag cc-hot-tag">'+(dias(r.created)===0?'Chegou hoje':'Novo')+'</span>';
  if(!r.status)return '<span class="cc-tag cc-s-new">Sem contato</span>';
  let t=r.status;if(r.status==='Retornar em outra data'&&r.next_contact)t='Retornar em '+br(r.next_contact);
  if(r.status==='Não atendeu')t='Sem resposta ('+r.attempts+'x)'+(due(r)?' · chamar hoje':r.next_contact?' · volta '+dm(r.next_contact):'');
  if(r.status==='Aguardando convalidação'&&dias(r.last_contact)>=7)t+=' · há '+dias(r.last_contact)+' dias';
  if(conversa(r)&&r.author)t+=' com '+primeiro(r.author);
  if(presa(r))return '<span class="cc-tag cc-s-wait" title="Sem registro novo há mais de 2 dias">'+esc(t)+' · presa há '+dias(r.last_contact)+' dias</span>';
  if(parada(r))return '<span class="cc-tag cc-s-wait" title="Sem registro novo há mais de 24h">'+esc(t)+' · parou de responder?</span>';
  return '<span class="cc-tag '+ST[r.status].cls+'">'+esc(t)+'</span>';
}
function row(r){
  const i=cc.rows.indexOf(r),d=dias(voltou(r)?cc.origens[r.pkey].chegadas[0].em:r.created),cs=curso(r.course);
  const og=origemDe(r),sub=og?og.curta:(r.kind==='inscrito'?(r.offer||'Inscrito'):(r.origin||'Lead'));
  const wa=r.mobile?'<a class="btn btn-sm cc-wa" href="'+waLink(r)+'" target="_blank" rel="noopener noreferrer" onclick="ccOpened('+i+')" aria-label="Chamar '+esc(primeiro(r.name))+' no WhatsApp">WhatsApp</a>':'';
  return '<tr'+(quente(r)?' class="cc-hot"':'')+' onclick="if(!event.target.closest(\'a,button\'))ccOpen('+i+')"><td><strong>'+esc(nomeOk(r.name))+'</strong><span class="cc-sub">'+(r.kind==='inscrito'?'Inscrito':'Lead')+' · '+esc(sub)+'</span></td>'+
   '<td>'+(cs?esc(cs):'<span class="cc-muted">Curso não informado</span>')+'<span class="cc-sub">'+esc(poloNome(r.polo_id))+'</span></td>'+
   '<td class="cc-tempo">'+(d===null?'':(d===0?'Hoje':d===1?'Ontem':'Há '+d+' dias'))+'</td>'+
   '<td>'+tag(r)+(r.last_contact?'<span class="cc-sub">'+esc(primeiro(r.author)||'')+' em '+br(r.last_contact)+'</span>':'')+'</td>'+
   '<td class="cc-acoes">'+wa+'<button class="btn btn-gh btn-sm" onclick="ccOpen('+i+')">Abrir ficha</button></td></tr>';
}

// ---------- origem: página do anúncio ou promotor de rua (função crm_origens) ----------
cc.origens=cc.origens||{};
async function carregaOrigens(camp){try{const {data}=await db.rpc('crm_origens',{p_campaign:camp});cc.origens=data||{};}catch{}}
function origemDe(r){
  let o=cc.origens[r.pkey]||(r.lead_key&&cc.origens[r.lead_key]);if(!o)return null;
  if(o.chegadas?.length)o={...o.chegadas[0],source:o.chegadas[0].tipo,chegou_em:o.chegadas[0].em};
  if(o.source==='portal')return null;
  const hora=o.chegou_em?' em '+br(o.chegou_em):'';
  if(o.source==='manual')return {curta:(o.canal||'Lançado pela equipe')+(o.lancado_por?' · '+primeiro(o.lancado_por):''),longa:(o.canal||'Lançado pela equipe')+' · lançado por '+(o.lancado_por||'colaborador')+hora+(o.obs?' · '+o.obs:'')};
  if(o.source==='lista')return {curta:'Lista · '+(o.canal&&o.canal!=='Lista'?o.canal:o.arquivo||''),longa:'Lista '+(o.canal&&o.canal!=='Lista'?'\u201c'+o.canal+'\u201d ':'')+'('+(o.arquivo||'arquivo')+') · importada por '+(o.lancado_por||'colaborador')+hora};
  if(o.source==='promotor'){const p=o.promotor||'promotor';return {curta:'Ação de rua · '+p,longa:'Ação de rua'+(o.acao?' \u201c'+o.acao+'\u201d':'')+' · promotor '+p+hora};}
  const partes=[o.campanha&&'campanha '+o.campanha,o.conjunto&&'conjunto '+o.conjunto,o.anuncio&&'anúncio '+o.anuncio,o.posicao&&String(o.posicao).replace(/_/g,' ')].filter(Boolean);
  return {curta:'Anúncio'+(o.anuncio?' · '+o.anuncio:''),longa:'Página do anúncio'+(partes.length?' · '+partes.join(' · '):' (sem etiqueta do anúncio)')+hora};
}
// tudo que a pessoa escreveu no formulário, uma caixa por envio
function preenchido(r){
  const l=(cc.origens[r.pkey]||cc.origens[r.lead_key])?.chegadas;if(!l?.length)return '';
  const um=c=>{const hora=new Date(c.em).toLocaleString('pt-BR',{timeZone:'America/Rio_Branco',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
    const de=c.tipo==='promotor'?[['Promotor',c.promotor],['Ação',c.acao]]:[['Campanha',c.campanha],['Conjunto',c.conjunto],['Anúncio',c.anuncio],['Posição',c.posicao&&String(c.posicao).replace(/_/g,' ')]];
    const dd=[['Nome',c.nome],['WhatsApp',fone(c.mobile)],['Curso',c.curso],['Polo escolhido',poloNome(c.polo_id)],...de].filter(x=>x[1]);
    return '<div class="cc-form"><p><strong>'+(c.tipo==='promotor'?'Cadastrado por promotor na rua':'Formulário da página')+'</strong><span>'+hora+'</span></p><dl class="cc-dados">'+dd.map(d=>'<div><dt>'+d[0]+'</dt><dd>'+esc(d[1])+'</dd></div>').join('')+'</dl></div>';};
  return '<h4>O que a pessoa preencheu</h4>'+um(l[0])+(l.length>1?'<details class="cc-form-mais"><summary>Ver '+(l.length===2?'o outro envio':'os outros '+(l.length-1)+' envios')+'</summary>'+l.slice(1).map(um).join('')+'</details>':'');
}
// ---------- ficha ----------
function passo(r){
  if(r.status==='Aguardando convalidação')return ['Aguardando convalidação','Quando a análise sair, gere o contrato pelo código de inscrição.','conv'];
  if(r.kind==='inscrito')return ['Finalizar a matrícula','Gere o contrato no sistema com o código de inscrição e ajude no primeiro pagamento.','ins'];
  return [r.course?'Fazer a inscrição':'Descobrir o curso e fazer a inscrição','Ajude a pessoa a se inscrever pelo site ou faça a inscrição por ela.','lead'];
}
function ficha(r){
  const [t,s,k]=passo(r),i=cc.rows.indexOf(r),cs=curso(r.course);
  const avisos=[];
  if(voltou(r))avisos.push('Esta pessoa já estava no CRM e preencheu o formulário de novo. Está interessada agora.');
  if(r.reinscrito)avisos.push('Já tinha se inscrito antes. Pergunte o que faltou da outra vez.');
  if(r.lead_key)avisos.push('Veio da lista de leads. O histórico de antes continua aqui.');
  if(!r.mobile)avisos.push('Sem celular válido na planilha.');
  const semResp=conversa(r)?'<div class="cc-semresp"><span>'+(parada(r)?'Sem registro novo desde '+br(r.last_contact)+'. ':'')+'A pessoa não respondeu?</span><button type="button" class="btn btn-sm" onclick="ccSemResposta()">Marcar: mandei mensagem, sem resposta</button></div>':'';
  const copia=(v,l)=>v?'<button type="button" class="cc-copy" data-v="'+esc(v)+'" onclick="ccCopy(this.dataset.v,this)" aria-label="Copiar '+l+'">Copiar</button>':'';
  const dados=[
    ['Celular',r.mobile?fone(r.mobile):'Não informado',r.mobile?copia(r.mobile,'celular'):''],
    r.inscription_id?['Código de inscrição',r.inscription_id,copia(r.inscription_id,'código de inscrição')]:null,
    r.cpf?['CPF',cpfFmt(r.cpf),copia(r.cpf,'CPF')]:null,
    ['Curso',cs||'Não informado',''],
    r.offer?['Forma de ingresso',r.offer,'']:null,
    preenchido(r)?null:origemDe(r)?['Veio de',origemDe(r).longa,'']:(!r.offer&&r.origin?['Origem',r.origin,'']:null),
    ['Polo',poloNome(r.polo_id),''],
    r.created?[r.kind==='inscrito'?'Inscrição em':'Cadastro em',br(r.created)+' ('+(dias(r.created)===0?'hoje':dias(r.created)===1?'ontem':'há '+dias(r.created)+' dias')+')','']:null
  ].filter(Boolean);
  const vs=CCMSG.versoes(CCMSG.situacao(r)),sug=vSugerida(r);
  const wa=r.mobile?'<div class="cc-msgbox"><div class="cc-versoes" role="group" aria-label="Escolha a versão da mensagem"><span>Mensagem:</span>'+
      vs.map((v,j)=>'<button type="button" data-iv="'+j+'" aria-pressed="'+(j===sug)+'" onclick="ccVersao(this)">'+esc(v.titulo||'Versão '+(j+1))+'</button>').join('')+'</div>'+
      '<label class="cc-msgtxt"><span class="sr-only">Texto da mensagem (pode editar antes de mandar)</span><textarea id="cc-wa-txt" rows="5" maxlength="2000">'+esc(mensagem(r,sug))+'</textarea></label>'+
      '<p class="cc-msgdica">Pode mudar o texto só para esta pessoa antes de mandar. O modelo não muda.</p></div>'+
    '<a class="btn whatsapp-contact" href="#" onclick="return ccWa(this)" target="_blank" rel="noopener noreferrer">Chamar no WhatsApp com esta mensagem</a>':'';
  const btns=Object.keys(ST).filter(x=>x!=='Matrícula feita').map(s=>'<button type="button" class="cc-opt '+ST[s].cls+'" data-s="'+esc(s)+'" aria-pressed="false" onclick="ccPick(this)">'+esc(ST[s].btn||s)+'</button>').join('');
  return '<button class="btn btn-gh btn-sm drawer-close" onclick="ccClose()">Fechar ficha</button>'+
   '<h3>'+esc(nomeOk(r.name))+'</h3><p class="cc-kind">'+(r.kind==='inscrito'?'Inscrito':'Lead')+(r.status?' · '+tag(r):'')+'</p>'+
   (r.notes?'<div class="obs-antiga" role="note"><span>Leia antes de chamar. Última anotação'+(r.author?' de <strong>'+esc(primeiro(r.author))+'</strong>':'')+(r.last_contact?' em '+br(r.last_contact):'')+'</span><p>'+esc(r.notes)+'</p></div>':'')+
   (avisos.length?'<ul class="cc-avisos">'+avisos.map(a=>'<li>'+a+'</li>').join('')+'</ul>':'')+semResp+'<div id="cc-tels"></div>'+wa+
   '<h4>Dados para a matrícula</h4><dl class="cc-dados">'+dados.map(d=>'<div><dt>'+esc(d[0])+'</dt><dd>'+esc(d[1])+d[2]+'</dd></div>').join('')+'</dl>'+
   preenchido(r)+
   '<div class="cc-resultado"><h4>Como foi o contato?</h4><p class="crm-info">Escolha o resultado, escreva a anotação se quiser e clique em <strong>Salvar</strong> no rodapé.</p>'+
   '<button type="button" class="cc-opt cc-opt-mat cc-s-mat" data-s="Matrícula feita" aria-pressed="false" onclick="ccPick(this)">✓ Matrícula feita</button>'+
   '<div class="cc-opts" role="group" aria-label="Resultado do contato">'+btns+'</div>'+
   '<div id="cc-date-wrap" class="cc-data" hidden><label>Retornar em<input id="cc-date" type="date" min="'+today()+'" value="'+addDays(today(),1)+'"></label></div>'+
   '<label class="cc-nota">Anotação (opcional)<textarea id="cc-note" rows="2" maxlength="1000" placeholder="Ex.: pediu para ligar depois das 18h"></textarea></label>'+
   '<p id="cc-edit-msg" class="cc-msg" role="status" aria-live="polite"></p></div>'+
   '<h4>Histórico</h4><div id="cc-hist" class="crm-info">Carregando...</div>'+
   '<div class="cc-rodape"><p id="cc-escolha">Escolha como foi o contato</p><button id="cc-save" class="btn" onclick="ccSaveEscolha()" disabled>Salvar e ir para o próximo</button></div>';
}
async function hist(r){
  const keys=[r.pkey];if(r.lead_key)keys.push(r.lead_key);
  try{
    const {data,error}=await db.rpc('crm_history_of',{p_campaign:cc.campaign,p_keys:keys});if(error)throw error;
    if(cc.edit!==r)return;
    $('hist').innerHTML=data?.length?'<ol class="cc-hist">'+data.map(h=>'<li><strong>'+esc(rot(h.status))+(h.next_contact&&h.status==='Retornar em outra data'?' ('+br(h.next_contact)+')':'')+'</strong><span>'+esc(primeiro(h.actor_name))+', '+new Date(h.created_at).toLocaleString('pt-BR',{timeZone:'America/Rio_Branco',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})+(h.pkey!==r.pkey?' · quando era lead':'')+'</span>'+(h.note?'<p>'+esc(h.note)+'</p>':'')+'</li>').join('')+'</ol>':'Nenhum contato registrado ainda.';
  }catch(e){if(cc.edit===r)$('hist').textContent='Não foi possível carregar o histórico.';}
}

// ---------- em atendimento ----------
function trava(r,on){
  if(!r)return;db.rpc('crm_lock',{p_campaign:cc.campaign,p_pkey:r.pkey,p_on:on}).then(()=>{},()=>{});
  clearInterval(cc.hb);if(on)cc.hb=setInterval(()=>{if(cc.edit===r)db.rpc('crm_lock',{p_campaign:cc.campaign,p_pkey:r.pkey,p_on:true}).then(()=>{},()=>{});},60000);
}
async function atualizaTravas(){
  try{const {data}=await db.rpc('crm_locks_of',{p_campaign:cc.campaign});const novo=JSON.stringify(data||{});if(novo!==JSON.stringify(cc.locks||{})){cc.locks=data||{};render();}}catch{}
}
setInterval(()=>{if($('dialog')?.open&&!document.hidden&&cc.modo!=='painel'&&cc.modo!=='equipe')atualizaTravas();},30000);
window.addEventListener('beforeunload',()=>{if(cc.edit)trava(cc.edit,false);});

// ---------- ações globais ----------
window.openCC=function(){
  const d=$('dialog');montaModos();if(!d.open)d.showModal();cc.page=0;ccModo('atend');load();
};
window.closeCC=async function(){if(cc.saving)return;if(cc.edit&&!(await confirmLeave()))return;ccCloseEditor();$('dialog').close();};
async function confirmLeave(){const n=document.getElementById('cc-note');const dirty=(n&&n.value.trim())||document.querySelector('.cc-opt[aria-pressed=true]');return !dirty||await caixa('Você escolheu um resultado ou escreveu uma anotação e ainda não salvou.',{titulo:'Contato não salvo',ok:'Descartar',cancelar:'Voltar para a ficha',perigo:true});}
function ccCloseEditor(){if(cc.edit&&!cc.saving)trava(cc.edit,false);clearInterval(cc.hb);cc.edit=null;const e=$('editor');e.hidden=true;e.innerHTML='';}
window.ccView=function(v){cc.view=v;cc.feitos=new Set();cc.page=0;render();$('rows').closest('.tw').scrollIntoView({block:'start',behavior:'smooth'});};
window.ccFilter=function(){cc.page=0;render();};
window.ccReset=function(){['search','polo','curso','sit'].forEach(k=>$(k).value='');$('ordem').value='prioridade';ccFilter();};
window.ccPage=function(d){cc.page+=d;render();$('rows').closest('.tw').scrollIntoView({block:'start'});};
window.ccOpen=async function(i){
  const r=cc.rows[i];if(!r)return;if(cc.edit&&cc.edit!==r&&!(await confirmLeave()))return;
  if(travado(r)&&!(await caixa(primeiro(cc.locks[r.pkey])+' está atendendo '+primeiro(r.name)+' agora. Se abrir, vocês podem chamar a mesma pessoa.',{titulo:'Em atendimento',ok:'Abrir mesmo assim',cancelar:'Deixar com '+primeiro(cc.locks[r.pkey])})))return;
  if(cc.edit&&cc.edit!==r)trava(cc.edit,false);
  cc.edit=r;trava(r,true);pintaFicha(r);
};
function pintaFicha(r){
  const e=$('editor');e.innerHTML=ficha(r);e.hidden=false;e.scrollTop=0;e.querySelector('h3').setAttribute('tabindex','-1');e.querySelector('h3').focus();hist(r);
  if(window.TEL)TEL.montar($('tels'),r.pkey,{principal:r.mobile,aoEscolher:n=>{if(cc.edit!==r)return;r._mob=n;}});
}
window.ccClose=async function(){if(!(await confirmLeave()))return;ccCloseEditor();};
window.ccSemResposta=function(){const b=document.querySelector('#cc-editor .cc-opt[data-s="Não atendeu"]');if(!b)return;b.click();b.scrollIntoView({behavior:'smooth',block:'center'});document.getElementById('cc-note')?.focus();};
window.ccOpened=function(i){/* abriu o WhatsApp pela lista: abre a ficha para registrar o resultado */setTimeout(()=>{if(cc.edit!==cc.rows[i])ccOpen(i);},300);};
window.ccPick=function(b){
  const s=b.dataset.s;
  document.querySelectorAll('.cc-opt').forEach(x=>x.setAttribute('aria-pressed',x===b));
  $('date-wrap').hidden=s!=='Retornar em outra data';if(s==='Retornar em outra data')$('date').focus();
  $('escolha').innerHTML='Resultado: <strong>'+esc(rot(s))+'</strong>. '+esc(efeito(cc.edit,s));
  $('save').disabled=false;$('save').textContent=s==='Lista negra'?'Colocar na lista negra e ir para o próximo':s==='Matrícula feita'?'Registrar matrícula e ir para o próximo':'Salvar e ir para o próximo';
};
// o que acontece com a pessoa ao salvar, dito antes de confirmar
function efeito(r,s){
  const nome=primeiro(r?.name)||'A pessoa';
  if(s==='Não atendeu'){
    const n=r?.attempts||0,d=[1,3,7,15][Math.min(n,3)],volta=addDays(today(),d);
    return nome+' sai da sua lista agora e volta '+(d===1?'amanhã':'em '+d+' dias')+' ('+br(volta)+') para a '+(n+2)+'ª tentativa. A sequência é: amanhã, 3 dias, 7 dias e depois de 15 em 15 dias.';
  }
  return ST[s].help;
}
window.ccSave=async function(s){
  const r=cc.edit;if(!r||cc.saving||!ST[s])return;
  const next=s==='Retornar em outra data'?$('date').value:null,note=$('note').value;
  if(s==='Retornar em outra data'&&(!next||next<today())){$('edit-msg').textContent='Escolha uma data de hoje em diante.';return;}
  if(s==='Lista negra'&&!note.trim()){$('edit-msg').textContent='Escreva o motivo na anotação. A lista negra é para sempre: se a pessoa só não quer agora, use "Sem interesse no momento".';$('note').focus();return;}
  if(s==='Lista negra'&&!(await caixa(r.name+' nunca mais vai aparecer no CRM, nem quando vier em planilha nova.',{titulo:'Colocar na lista negra?',ok:'Colocar na lista negra',perigo:true})))return;
  (cc.feitos=cc.feitos||new Set()).add(r.pkey);
  cc.saving=true;document.querySelectorAll('.cc-opt,#cc-save').forEach(x=>x.disabled=true);$('edit-msg').textContent='Salvando...';
  try{
    const pLk=db.rpc('crm_locks_of',{p_campaign:cc.campaign}).then(x=>x.data,()=>null); // quem os colegas estão atendendo agora
    const {data,error}=await db.rpc('crm_save',{p_campaign:cc.campaign,p_pkey:r.pkey,p_status:s,p_next:next,p_note:note,p_version:r.fkey===r.pkey?r.version:0});
    if(error)throw error;
    cc.saving=false;clearInterval(cc.hb);cc.edit=null;$('editor').hidden=true;$('editor').innerHTML='';
    // atualiza só esta pessoa na tela e já abre a próxima; a lista completa vem por trás (antes a ficha esperava a lista inteira)
    const propria=r.fkey===r.pkey;
    Object.assign(r,{status:s,next_contact:data?.next_contact||null,notes:note.trim()||r.notes,attempts:propria?(r.attempts||0)+1:1,last_contact:new Date().toISOString(),author:currentProfile?.name||r.author,version:propria?(r.version||0)+1:1,fkey:r.pkey});
    if(cc.origens?.[r.pkey])cc.origens[r.pkey].voltou=false;
    if(s==='Lista negra')cc.rows=cc.rows.filter(x=>x.pkey!==r.pkey);
    cc.gravou=(cc.gravou||0)+1;const lk=await Promise.race([pLk,new Promise(ok=>setTimeout(()=>ok(null),400))]);if(lk){delete lk[r.pkey];cc.locks=lk;}
    render();setTimeout(()=>load(true),0);msg('Contato de '+primeiro(r.name)+' salvo ('+rot(s).toLowerCase()+').','ok');
    // nas listas gerais, só passa para quem é de hoje; não adianta quem está marcado para outro dia
    const livre=['agenda','conv','fim','mat'].includes(cc.view),prox=filtered().find(x=>!cc.feitos.has(x.pkey)&&!travado(x)&&(livre||(ativo(x)&&(voltou(x)||conversa(x)||!x.status||due(x))))),j=prox?cc.rows.indexOf(prox):-1;
    if(j>=0)ccOpen(j);else msg('Contato de '+primeiro(r.name)+' salvo. Não há mais ninguém para chamar hoje nesta lista.','ok');
  }catch(e){cc.saving=false;document.querySelectorAll('.cc-opt,#cc-save').forEach(x=>x.disabled=false);$('edit-msg').textContent='Não salvou: '+e.message;}
};
window.ccSaveEscolha=function(){const b=document.querySelector('.cc-opt[aria-pressed=true]');if(b)ccSave(b.dataset.s);};
function textoFicha(){const t=document.getElementById('cc-wa-txt');return t?t.value.trim():cc.edit?mensagem(cc.edit):'';}
window.ccCopyMsg=function(b){if(cc.edit)ccCopy(textoFicha(),b);};
window.ccWa=function(a){const r=cc.edit;if(!r?.mobile)return false;a.href='https://wa.me/55'+(r._mob||r.mobile)+'?text='+encodeURIComponent(textoFicha());return true;};
window.ccVersao=async function(b){
  const t=$('wa-txt'),r=cc.edit;if(!t||!r)return;
  const atual=document.querySelector('.cc-versoes [aria-pressed=true]'),orig=atual?mensagem(r,+atual.dataset.iv):'';
  if(t.value.trim()!==orig.trim()&&!(await caixa('Você mudou o texto da mensagem. Trocar de versão apaga essa mudança.',{titulo:'Trocar de versão?',ok:'Trocar',cancelar:'Manter meu texto'})))return;
  document.querySelectorAll('.cc-versoes [data-iv]').forEach(x=>x.setAttribute('aria-pressed',x===b));t.value=mensagem(r,+b.dataset.iv);
};
// o próprio botão vira "✓ Copiado" por 2 segundos
window.ccCopy=async function(v,b){
  try{await navigator.clipboard.writeText(v);}catch{aviso('Não consegui copiar','Selecione e copie: '+v,{tipo:'erro',tempo:15000});return;}
  if(!b)return;clearTimeout(b._t);if(!b.dataset.txt)b.dataset.txt=b.textContent;
  b.textContent='✓ Copiado';b.classList.add('cc-copiado');
  b._t=setTimeout(()=>{b.textContent=b.dataset.txt;b.classList.remove('cc-copiado');},2000);
};

document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('dialog')?.open){e.preventDefault();if(cc.edit)ccClose();else closeCC();}});
// atualização automática a cada minuto quando ninguém está editando
setInterval(()=>{
  if(document.hidden||cc.saving||typeof currentProfile==='undefined'||!currentProfile||document.getElementById('app-shell')?.hidden)return;
  if($('dialog')?.open&&!cc.edit)load(true);else silencioso();
},60000);
// com o CRM fechado ou com uma ficha aberta: só confere se chegou gente nova, sem mexer na tela
async function silencioso(){
  try{const camp=document.getElementById('f-campaign')?.value||APP_CONFIG.campaign;cc.campaign=cc.campaign||camp;
    const [{data,error}]=await Promise.all([db.rpc('crm_list',{p_campaign:camp}),carregaOrigens(camp)]);if(error)return;novidades(data||[]);
    const antes=cc.rows;cc.rows=data||[];try{const f=counts().fila;window.AREAS_badge?.('crm',f,f+' pessoas para chamar hoje');}catch{}
    if($('dialog')?.open)cc.rows=antes;}catch{}
}
// o painel chama isto quando recarrega os dados (envio de planilha ou dados novos)
window.crmRecarregar=()=>{if(cc.saving)return;if($('dialog')?.open&&!cc.edit)load(true);else silencioso();};
// número do CRM no menu assim que o painel abre (tenta até o login terminar)
(function primeiro(n){if(typeof currentProfile!=='undefined'&&currentProfile&&typeof db!=='undefined'){silencioso();return;}if(n<600)setTimeout(()=>primeiro(n+1),300);})(0);

// ---------- modos: Atendimento | Painel | Equipe ----------
function montaModos(){
  if($('modos'))return;
  const dlg=$('dialog'),ref=$('meudia');
  const nav=document.createElement('nav');nav.id='cc-modos';nav.className='cc-modos';nav.setAttribute('aria-label','Áreas do CRM');
  nav.innerHTML='<button type="button" data-m="atend" aria-pressed="true">Atendimento</button><button type="button" data-m="painel" aria-pressed="false">Painel</button>'+
    (currentProfile?.role==='admin'?'<button type="button" data-m="equipe" aria-pressed="false">Equipe</button><button type="button" data-m="msgs" aria-pressed="false">Mensagens</button>':'');
  nav.addEventListener('click',e=>{const b=e.target.closest('[data-m]');if(b)ccModo(b.dataset.m);});
  const atend=document.createElement('div');atend.id='cc-atend';
  ref.parentNode.insertBefore(nav,ref);ref.parentNode.insertBefore(atend,ref);
  [ref,$('tabs'),dlg.querySelector('.cc-filtros'),$('count'),dlg.querySelector('.tw'),dlg.querySelector('.cc-paginas')].forEach(el=>el&&atend.appendChild(el));
  const pn=document.createElement('div');pn.id='cc-painel';pn.hidden=true;atend.after(pn);
  const eq=document.createElement('div');eq.id='cc-equipe';eq.hidden=true;pn.after(eq);
  const ms=document.createElement('div');ms.id='cc-msgs';ms.hidden=true;eq.after(ms);
  if(!$('tabs').querySelector('[data-v="mat"]')){const b=document.createElement('button');b.className='btn btn-gh';b.dataset.v='mat';b.innerHTML='Matrículas feitas<b></b>';b.onclick=()=>ccView('mat');$('tabs').appendChild(b);}
}
window.ccModo=async function(m){
  if(cc.modo==='msgs'&&m!=='msgs'&&CCMSG.sujo()&&!(await caixa('Você mudou as mensagens e não salvou.',{titulo:'Mensagens não salvas',ok:'Descartar',cancelar:'Voltar',perigo:true})))return;
  cc.modo=m;document.querySelectorAll('#cc-modos [data-m]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.m===m));
  $('atend').hidden=m!=='atend';$('painel').hidden=m!=='painel';$('equipe').hidden=m!=='equipe';$('msgs').hidden=m!=='msgs';
  if(m==='painel')painel();if(m==='equipe')equipe();if(m==='msgs')CCMSG.carregar().then(()=>CCMSG.editor($('msgs')));
};
function periodo(k){
  const t=today();
  if(k==='hoje')return [t,t];
  if(k==='ontem'){const y=addDays(t,-1);return [y,y];}
  if(k==='7')return [addDays(t,-6),t];
  if(k==='mes')return [t.slice(0,8)+'01',t];
  return [snapshot?.campaign?.starts_on||addDays(t,-180),t];
}
const NOMES_PER={hoje:'Hoje',ontem:'Ontem','7':'Últimos 7 dias',mes:'Este mês',sem:'Semestre todo'};
function seletorPeriodo(fn,atual,lista){return '<div class="cc-per" role="group" aria-label="Período">'+lista.map(k=>'<button type="button" data-p="'+k+'" aria-pressed="'+(k===atual)+'" onclick="'+fn+'(this.dataset.p)">'+NOMES_PER[k]+'</button>').join('')+'</div>';}
function barras(lista,rot,val,extra){
  const max=Math.max(1,...lista.map(val));
  return lista.length?'<ul class="cc-barras">'+lista.map(x=>'<li><span class="cc-b-rot">'+esc(rot(x))+'</span><span class="cc-b-trilho"><span style="width:'+Math.round(val(x)*100/max)+'%"></span></span><strong>'+val(x)+'</strong>'+(extra?'<span class="cc-b-extra">'+extra(x)+'</span>':'')+'</li>').join('')+'</ul>':'<p class="cc-muted">Nada neste período.</p>';
}

// Painel
async function painel(per){
  cc.pPer=per||cc.pPer||'mes';const [de,ate]=periodo(cc.pPer);const pl=(window.FG&&FG.polo)||'';
  const polos=[...new Set(cc.rows.map(r=>r.polo_id))].map(id=>[id,poloNome(id)||id]).sort((a,b)=>a[1].localeCompare(b[1]));
  const el=$('painel');el.innerHTML='<div class="cc-p-topo">'+seletorPeriodo('ccPainel',cc.pPer,['hoje','7','mes','sem'])+
    (false?'<label class="cc-p-polo">Polo<select onchange="ccPainelPolo(this.value)"><option value="">Todos os polos</option>'+polos.map(p=>'<option value="'+esc(p[0])+'"'+(p[0]===pl?' selected':'')+'>'+esc(p[1])+'</option>').join('')+'</select></label>':'')+
    '</div><p class="cc-muted">Carregando...</p>';
  try{
    const {data:d,error}=await db.rpc('crm_dashboard',{p_campaign:cc.campaign,p_from:de,p_to:ate,p_polo:pl||null});if(error)throw error;
    const novo=d.pendentes!=null,pessoas=d.leads+d.inscritos,base=novo?d.contatados+d.pendentes:pessoas,pctc=base?Math.round(d.contatados*100/base):100;
    const h=d.horas_1o_contato;const tempo=h==null?'—':h<1?'menos de 1 h':h<48?Math.round(h)+' h':Math.round(h/24)+' dias';
    const k=(n,t,sub)=>'<div class="cc-kpi"><strong>'+n+'</strong><span>'+t+'</span>'+(sub?'<small>'+sub+'</small>':'')+'</div>';
    const res=Object.entries(d.por_resultado||{}).map(([s,n])=>({s,n})).sort((a,b)=>b.n-a.n);
    el.querySelector('.cc-muted').outerHTML='<p class="cc-p-legenda">'+NOMES_PER[cc.pPer]+' · '+(pl?esc(poloNome(pl)):'todos os polos do seu acesso')+'</p>'+
      '<div class="cc-kpis">'+k(d.matriculas,d.matriculas===1?'matrícula pelo CRM':'matrículas pelo CRM',novo?d.matriculas_pagas+(d.matriculas_pagas===1?' paga':' pagas')+' · '+(d.matriculas-d.matriculas_pagas)+' sem pagar':'confirmadas pelo relatório')+k(pessoas,'chegaram','leads '+d.leads+' · inscritos '+d.inscritos)+
      (novo?k(pctc+'%','receberam contato',d.contatados+' contatadas · '+(d.pendentes?d.pendentes+' para chamar':'ninguém faltando'))+k(d.direto,d.direto===1?'matriculou direto':'matricularam direto','sem contato no CRM'+(d.fora?' · mais '+d.fora+' fora da lista':'')):k(pctc+'%','receberam contato',d.contatados+' de '+pessoas))+k(tempo,'até o 1º contato','média')+k(d.contatos,d.contatos===1?'contato registrado':'contatos registrados','')+'</div>'+
      '<div class="cc-p-grade">'+
      '<section class="cc-p-card"><h4>De onde vêm as matrículas</h4>'+barras(d.por_origem,x=>x.origem,x=>x.matriculas)+'</section>'+
      '<section class="cc-p-card"><h4>Por polo</h4>'+barras(d.por_polo,x=>poloNome(x.polo_id)||x.polo_id,x=>x.pessoas,x=>x.contatados+' contatados · '+(novo?x.direto+' direto · '+(x.pendentes?x.pendentes+' para chamar · ':''):'')+x.matriculas+' pelo CRM')+'</section>'+
      '<section class="cc-p-card"><h4>Resultado dos contatos</h4>'+barras(res,x=>rot(x.s),x=>x.n)+'</section></div>';
  }catch(e){el.querySelector('.cc-muted').textContent='Não consegui carregar o painel: '+e.message;}
}
window.ccPainel=p=>painel(p);
window.ccPainelPolo=v=>{cc.pPolo=v;painel();};

// Equipe (só administrador)
async function equipe(per){
  cc.ePer=per||cc.ePer||'hoje';const [de,ate]=periodo(cc.ePer);const tk=cc.eqTk=(cc.eqTk||0)+1;
  const el=$('equipe');el.innerHTML='<div class="cc-p-topo">'+seletorPeriodo('ccEquipe',cc.ePer,['hoje','ontem','7','mes'])+'</div><p class="cc-muted">Carregando...</p>';
  try{
    const {data,error}=await db.rpc('crm_team',{p_campaign:cc.campaign,p_from:de,p_to:ate});if(error)throw error;
    let lista=data||[];const fg=window.FG||{};
    if(fg.colab)lista=lista.filter(t=>FG.mesmo(t.name,fg.colab));
    if(fg.polo){
      const dash=await db.rpc('crm_dashboard',{p_campaign:cc.campaign,p_from:de,p_to:ate,p_polo:fg.polo});
      lista=await Promise.all(lista.map(async t=>{
        const {data:dd}=await db.rpc('crm_team_detail',{p_campaign:cc.campaign,p_actor:t.actor_id,p_from:de,p_to:ate});
        const h=(dd||[]).filter(x=>x.polo_id===fg.polo),c=s=>h.filter(x=>x.status===s).length;
        const m=(dash.data?.ranking||[]).find(x=>FG.mesmo(x.name,t.name));
        return {...t,contatos:h.length,pessoas:new Set(h.map(x=>x.name)).size,conversando:c('Conversando')+c('Aguardando resposta'),nao_atendeu:c('Não atendeu'),retornos:c('Retornar em outra data'),convalidacao:c('Aguardando convalidação'),
          encerrados:h.filter(x=>CLOSED.includes(x.status)).length,matriculas:m?m.matriculas:0,aguardando:0};
      }));
      lista=lista.filter(t=>t.contatos||t.matriculas);
    }
    if(tk!==cc.eqTk)return;
    cc.time=lista;
    el.querySelector('.cc-muted').outerHTML=cc.time.length?'<p class="cc-p-legenda">'+NOMES_PER[cc.ePer]+'. Clique no nome para ver o que a pessoa fez.</p><div class="tw"><table class="pt cc-eq"><thead><tr><th>Consultor</th><th>Contatos</th><th title="Conversando e aguardando resposta">Conversando</th><th>Sem resposta</th><th>Retornos marcados</th><th>Convalidação</th><th title="Saíram da lista: sem interesse, número inexistente, lista negra, curso não ofertado ou não concluiu o ensino médio">Atendidos</th><th>Matrículas</th></tr></thead><tbody>'+
      cc.time.map((t,i)=>'<tr><td><button type="button" class="cc-link cc-eq-nome" onclick="ccEquipeVer('+i+')">'+esc(t.name||'Sem nome')+'</button><span class="cc-sub">'+t.pessoas+' pessoas</span></td><td><strong>'+t.contatos+'</strong></td><td>'+t.conversando+'</td><td>'+t.nao_atendeu+'</td><td>'+t.retornos+'</td><td>'+t.convalidacao+'</td><td>'+t.encerrados+'</td><td><strong>'+t.matriculas+'</strong>'+(t.aguardando?'<span class="cc-sub">+'+t.aguardando+' aguardando</span>':'')+'</td></tr>').join('')+'</tbody></table></div><div id="cc-eq-det"></div>':'<p class="cc-p-legenda">Ninguém registrou contato neste período.</p>';
  }catch(e){if(tk!==cc.eqTk)return;const m=el.querySelector('.cc-muted');if(m)m.textContent='Não consegui carregar a equipe: '+e.message;}
}
window.ccEquipe=p=>equipe(p);
window.ccEquipeVer=async function(i){
  const t=cc.time[i],[de,ate]=periodo(cc.ePer),el=$('eq-det');if(!t||!el)return;
  if(el.dataset.aberto===String(i)&&el.innerHTML){el.innerHTML='';el.dataset.aberto='';return;}el.dataset.aberto=i;
  el.innerHTML='<h4>'+esc(t.name)+'</h4><p class="cc-muted">Carregando...</p>';
  try{let {data,error}=await db.rpc('crm_team_detail',{p_campaign:cc.campaign,p_actor:t.actor_id,p_from:de,p_to:ate});if(error)throw error;if(window.FG?.polo)data=(data||[]).filter(h=>h.polo_id===FG.polo);
    el.innerHTML='<div class="cc-det-topo"><h4>O que '+esc(primeiro(t.name))+' fez ('+NOMES_PER[cc.ePer].toLowerCase()+')</h4><button type="button" class="btn btn-gh btn-sm" onclick="ccEquipeVer('+i+')">Recolher</button></div>'+(data.length?'<ol class="cc-hist">'+data.map(h=>'<li><strong>'+esc(h.name)+' · '+esc(rot(h.status))+(h.next&&h.status==='Retornar em outra data'?' ('+br(h.next)+')':'')+'</strong><span>'+(h.kind==='inscrito'?'Inscrito':'Lead')+' · '+esc(poloNome(h.polo_id))+' · '+new Date(h.at).toLocaleString('pt-BR',{timeZone:'America/Rio_Branco',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})+'</span>'+(h.note?'<p>'+esc(h.note)+'</p>':'')+'</li>').join('')+'</ol>':'<p class="cc-muted">Nada registrado.</p>');
    el.scrollIntoView({block:'start',behavior:'smooth'});
  }catch(e){el.innerHTML='<p>Não consegui carregar: '+esc(e.message)+'</p>';}
};
// filtro único do menu (30/11/2026): redesenha o que estiver na tela
window.ccFG=function(){try{
  const f=counts().fila;window.AREAS_badge?.('crm',f,f+' pessoas para chamar hoje');
  if($('dialog')?.open){cc.page=0;render();contatosHoje();if(cc.modo==='painel')painel();if(cc.modo==='equipe')equipe();}
}catch{}};
window.ccAutores=()=>cc.rows.map(r=>r.author).filter(Boolean);
})();

// 09/12/2026: escolheu o resultado, desce para a anotação (ou para a data, se precisar)
(function(){const o=window.ccPick;if(!o)return;window.ccPick=function(b){const r=o.apply(this,arguments);setTimeout(()=>{const w=document.getElementById('cc-date-wrap'),d=document.getElementById('cc-date'),n=document.getElementById('cc-note');const alvo=w&&!w.hidden&&d?d:n;if(!alvo)return;alvo.scrollIntoView({behavior:'smooth',block:'center'});alvo.focus({preventScroll:true});if(alvo===n){n.classList.add('v4-pisca');setTimeout(()=>n.classList.remove('v4-pisca'),1200);}else if(!d.dataset.v4){d.dataset.v4=1;d.addEventListener('change',()=>{n?.scrollIntoView({behavior:'smooth',block:'center'});n?.focus({preventScroll:true});});}},50);return r;};})();
