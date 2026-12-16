// Configuração PÚBLICA: somente URL e chave publishable/anon. Nunca use service_role aqui.
window.APP_CONFIG = Object.freeze({
  supabaseUrl: 'https://ylaqhnlbrtarnpxpamkd.supabase.co',
  supabaseKey: 'sb_publishable_5alOV1WiFpzVNgDzBDGn_w_xG0Vm3c_',
  campaign: '2027.1',
  reportStaleHours: 24
});

;
/* Regras compartilhadas e testáveis. Datas civis no fuso da campanha. */
(function(root){
 const clean=v=>String(v??'').trim();
 const statuses=['Não contatado','Contatado','Aguardando retorno','Retornar depois','Contato inexistente','Solicitou cancelamento','Cancelado','Aguardando convalidação','Aluno ProUni ou com bolsa 100%','Não concluiu o ensino médio'];
 let exempt=()=>false;function setExempt(f){exempt=f;}
 let dueHook=null;function setDue(f){dueHook=f;}
 const empty=()=>({welcome:'Pendente',outcome:'Não informado',promised:'',event:'record_update',status:statuses[0],notes:'',lastContact:'',nextContact:'',author:'',updatedAt:'',version:0});
 const cancelled=r=>!['','nan','none','nat','null'].includes(clean(r.DATA_CANCELAMENTO).toLowerCase());
 const paid=r=>clean(r.PRIMEIRA_MENSALIDADE_COBRADA_PAGA)==='S';
 function dateOnly(v){const s=clean(v);if(!s)return null;let m=s.match(/^(\d{4})-(\d{2})-(\d{2})/),d=m?m[1]+'-'+m[2]+'-'+m[3]:null;if(!d){m=s.match(/^(\d{2})\/(\d{2})\/(\d{4})/);if(m)d=m[3]+'-'+m[2]+'-'+m[1];}return d&&dateValid(d)?d:null;}
 function dateValid(s){return !s||/^\d{4}-\d{2}-\d{2}$/.test(s)&&!isNaN(Date.parse(s+'T12:00:00Z'))&&new Date(s+'T12:00:00Z').toISOString().slice(0,10)===s;}
 function today(zone,now=new Date()){return new Intl.DateTimeFormat('sv-SE',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).format(now);}
 function plus(d,n){return new Date(Date.parse(d+'T12:00:00Z')+n*86400000).toISOString().slice(0,10);}
 function range(period,t,from='',to=''){
  if(period==='all')return {from:null,to:null};if(period==='today')return {from:t,to:t};
  if(period==='week'){const dow=new Date(t+'T12:00:00Z').getUTCDay()||7;return{from:plus(t,1-dow),to:plus(t,7-dow)};}
  if(period==='month')return{from:t.slice(0,7)+'-01',to:plus(t.slice(0,7)+'-01',32).slice(0,7)+'-01',exclusiveTo:true};
  if(period==='year')return{from:t.slice(0,4)+'-01-01',to:t.slice(0,4)+'-12-31'};
  if(!dateValid(from)||!dateValid(to)||from&&to&&from>to)throw Error('Confira o intervalo: a data inicial deve ser anterior ou igual à final.');
  return {from:from||null,to:to||null};
 }
 function inRange(value,range){if(!range.from&&!range.to)return true;const d=dateOnly(value);return !!d&&(!range.from||d>=range.from)&&(!range.to||(range.exclusiveTo?d<range.to:d<=range.to));}
 function metric(r,type,range,mode='events'){
  if(r._missing)return type==='missing';if(type==='missing')return false;
  const entered=inRange(r.DATA_MATRICULA,range);
  if(type==='paga')return paid(r)&&(mode==='cohort'?entered:inRange(r.DATA_PRIMEIRA_MENSALIDADE_COBRADA_PAGA,range));
  if(type==='cancel')return cancelled(r)&&(mode==='cohort'?entered:inRange(r.DATA_CANCELAMENTO,range));
  if(!entered)return false;
  if(type==='ativos')return !cancelled(r);if(type==='naoPaga')return !cancelled(r)&&!paid(r)&&!exempt(r);return true;
 }
 function draft(d,t){
  if(!statuses.includes(d.status)||typeof d.notes!=='string'||d.notes.length>6000)throw Error('Confira status e observações (máximo de 6.000 caracteres).');
  if(!dateValid(d.lastContact)||!dateValid(d.nextContact)||d.lastContact>t)throw Error('Confira as datas; último contato não pode ser futuro.');
  if(!['Não contatado','Contato inexistente','Solicitou cancelamento','Cancelado','Aguardando convalidação','Aluno ProUni ou com bolsa 100%'].includes(d.status)&&!d.lastContact)throw Error('Informe a data do último contato.');
  if((d.welcome==='Tentativa sem resposta'||d.outcome==='Sem resposta')&&d.lastContact===t&&!['Contato inexistente','Solicitou cancelamento','Cancelado'].includes(d.status)&&(!d.nextContact||d.nextContact<=t))throw Error('Sem resposta hoje: agende o próximo contato para amanhã ou depois.');
  if(d.status==='Retornar depois'&&!d.nextContact)throw Error('Informe a data de retorno.');
  if(d.nextContact&&d.lastContact&&d.nextContact<d.lastContact)throw Error('Retorno anterior ao contato.');return d;
 }
 const due=(s,t)=>s.nextContact?(s.nextContact<t?'late':s.nextContact===t?'today':'future'):'none';
 const idle=(s,t,n)=>!s.lastContact||(Date.parse(t)-Date.parse(s.lastContact))/86400000>=n;
 function priority(a,b,t){const rank=s=>({late:0,today:1,future:3,none:s.status==='Não contatado'?2:4})[due(s,t)];return rank(a)-rank(b)||(a.nextContact||'9999').localeCompare(b.nextContact||'9999')||(a.lastContact||'').localeCompare(b.lastContact||'');}
 function goalEligible(r,c){const enrolled=dateOnly(r.DATA_MATRICULA),payment=dateOnly(r.DATA_PRIMEIRA_MENSALIDADE_COBRADA_PAGA);return !r._missing&&paid(r)&&!!enrolled&&!!payment&&enrolled>=c.starts_on&&(!c.ends_on||enrolled<=c.ends_on)&&payment>=c.starts_on&&(!(c.payment_ends_on||c.ends_on)||payment<=(c.payment_ends_on||c.ends_on))&&(c.include_cancelled_paid_in_goal!==false||!cancelled(r));}
 function academicNote(r){return clean(r._engagement)==='Nota disciplina (data)';}
 function expectedDueBase(r){if(dueHook){const o=dueHook(r);if(o)return o;}const d=dateOnly(r.DATA_MATRICULA);if(!d)return null;const y=Number(d.slice(0,4)),m=Number(d.slice(5,7));return m===6?y+'-08-10':(y+(m===12?1:0))+'-'+String(m%12+1).padStart(2,'0')+'-10';}
 function dueState(r,t){if(r._missing||cancelled(r)||paid(r)||exempt(r))return 'na';const d=expectedDue(r);return !d?'unknown':d<t?'overdue':d===t?'today':'future';}

 // Vencimento no próximo dia útil bancário: fim de semana e feriados nacionais (fixos e móveis) passam para o dia seguinte.
 function pascoa(y){const a=y%19,b=Math.floor(y/100),c=y%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451),mes=Math.floor((h+l-7*m+114)/31),dia=((h+l-7*m+114)%31)+1;return y+'-'+String(mes).padStart(2,'0')+'-'+String(dia).padStart(2,'0');}
 const feriadosCache={};
 function feriados(y){if(feriadosCache[y])return feriadosCache[y];const p=pascoa(y),s=new Set(['01-01','04-21','05-01','09-07','10-12','11-02','11-15','11-20','12-25'].map(x=>y+'-'+x));[-48,-47,-2,60].forEach(n=>s.add(plus(p,n)));return feriadosCache[y]=s;}
 function diaUtil(d){let x=d;for(let i=0;i<10;i++){const w=new Date(x+'T12:00:00Z').getUTCDay();if(w!==0&&w!==6&&!feriados(Number(x.slice(0,4))).has(x))return x;x=plus(x,1);}return x;}
 function expectedDue(r){const d=expectedDueBase(r);return d?diaUtil(d):null;}
 const core={diaUtil,setExempt,setDue,exempt:r=>exempt(r),academicNote,expectedDue,dueState,goalEligible,clean,statuses,empty,cancelled,paid,dateOnly,dateValid,today,plus,range,inRange,metric,draft,due,idle,priority};
 root.Core=core;if(typeof module!=='undefined')module.exports=core;
})(typeof window!=='undefined'?window:globalThis);

;

// ══════════════ CONFIG ══════════════


// Metas por polo
const METAS=Object.create(null);
const POLO_CFG=Object.create(null);
const POLO_REG=Object.create(null);
const PC=['#231F20','#FFDD00','#00A6A6','#575756','#8A8987','#B8B7B5','#4F4B4C','#7FD2D2','#FFEB80'];
const MEDALS=['','',''];
const SISTEMA=['sistema leo','leo web','leo app'];

let rawRows=[],charts={},lastLoad=null,rankExpanded=false,isDark=false;
// Amarelo vivo tem baixo contraste em fundo claro: nesses casos usamos um dourado mais escuro
function warnColor(){return isDark?'#FFD600':'#735400';}
let _toastCount=0;

// ══════ SPARKS ══════
document.addEventListener('click',e=>{
  for(let i=0;i<8;i++){
    const s=document.createElement('div');s.className='spark';
    const angle=(360/8)*i*(Math.PI/180),dist=28+Math.random()*28,sz=3+Math.random()*4;
    s.style.cssText=`left:${e.clientX}px;top:${e.clientY}px;width:${sz}px;height:${sz}px;background:${Math.random()>.5?'#FFD600':'#fff'};--sx:${Math.cos(angle)*dist}px;--sy:${Math.sin(angle)*dist}px;animation-duration:${.4+Math.random()*.3}s`;
    document.body.appendChild(s);setTimeout(()=>s.remove(),700);
  }
});

// ══════ RIPPLE ══════
document.addEventListener('click',e=>{
  const b=e.target.closest('.btn');if(!b)return;
  const r=document.createElement('span');r.className='ripple';
  const rc=b.getBoundingClientRect(),sz=Math.max(rc.width,rc.height)*2;
  r.style.cssText=`width:${sz}px;height:${sz}px;left:${e.clientX-rc.left-sz/2}px;top:${e.clientY-rc.top-sz/2}px`;
  b.appendChild(r);setTimeout(()=>r.remove(),550);
});

// ══════ CLOCK ══════
(()=>{
  const D=['Domingo','Segunda-feira','Terça-feira','Quarta-feira','Quinta-feira','Sexta-feira','Sábado'];
  const M=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
  const tick=()=>{
    const n=new Date(),zone=window.dashboardZone||'America/Rio_Branco';
    document.getElementById('ck-t').textContent=n.toLocaleTimeString('pt-BR',{timeZone:zone});
    document.getElementById('ck-d').textContent=n.toLocaleDateString('pt-BR',{timeZone:zone,weekday:'long',day:'numeric',month:'long',year:'numeric'});
  };
  tick();setInterval(tick,1000);
})();

// ══════ TEMA ══════
function toggleTheme(){
  isDark=!isDark;
  document.documentElement.setAttribute('data-theme',isDark?'dark':'light');
  document.getElementById('theme-btn').textContent=isDark?' Dark':' Light';
  if(rawRows.length)renderAll();
  showToast(isDark?'':'',isDark?'Modo escuro ativado':'Modo claro ativado','','info');
}

// ══════ TOAST ══════
function showToast(ic,title,msg,type='info'){
  if(_toastCount>=3)return; // max 3 simultâneos
  _toastCount++;
  const c=document.getElementById('toast-c');
  const t=document.createElement('div');t.className='toast';
  const colors={success:'#22c55e',warning:'#f97316',danger:'#ef4444',info:'#FFD600',pay:'#22c55e'};
  const col=colors[type]||colors.info;
  t.innerHTML=`<div class="t-ic">${ic}</div><div class="t-body">
    <div class="t-title">${title}</div>${msg?`<div class="t-msg">${msg}</div>`:''}
    <div class="t-bar"><div class="t-bf" style="background:${col}"></div></div></div>`;
  t.style.borderLeftColor=col;t.style.borderLeftWidth='3px';
  c.appendChild(t);
  setTimeout(()=>{t.classList.add('out');setTimeout(()=>{t.remove();_toastCount=Math.max(0,_toastCount-1);},350);},5000);
}

// ══════ FETCH ══════
async function refreshData(e){if(e)e.stopPropagation();await fetchData();}
// ══════ POLO KEY ══════
function getPoloInfo(row){
  const n=(row['NOME_DO_POLO']||'').trim();
  if(POLO_CFG[n])return POLO_CFG[n];
  const nl=n.toLowerCase();
  const f=Object.entries(POLO_CFG).find(([k])=>k.toLowerCase()===nl);
  if(f)return f[1];
  return{k:n.toUpperCase(),r:'?'};
}
function getPoloKey(r){return getPoloInfo(r).k;}

// ══════ PARSE DATA: ROBUSTO ══════
// Google Sheets CSV exporta "2026-06-03 00:00:00"
// Criamos data LOCAL: new Date(ano, mes-1, dia)
function parseDateStr(raw){
  if(!raw||raw==='nan'||raw==='None'||raw==='null'||!raw.trim())return null;
  const s=raw.trim();
  // YYYY-MM-DD (com ou sem hora: "2026-06-03" ou "2026-06-03 00:00:00")
  const m1=s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if(m1){const d=new Date(+m1[1],+m1[2]-1,+m1[3],12,0,0,0);if(!isNaN(d))return d;}
  // DD/MM/YYYY
  const m2=s.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  if(m2){const d=new Date(+m2[3],+m2[2]-1,+m2[1],12,0,0,0);if(!isNaN(d))return d;}
  // MM/DD/YYYY (fallback)
  const m3=s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if(m3){const d=new Date(+m3[3],+m3[1]-1,+m3[2],12,0,0,0);if(!isNaN(d))return d;}
  return null;
}
function parseDatePag(row){return parseDateStr(row['DATA_PRIMEIRA_MENSALIDADE_COBRADA_PAGA']||'');}
// Debug: expor no console para diagnóstico
window._debugDates=()=>{
  const rows=rawRows.filter(r=>(r['PRIMEIRA_MENSALIDADE_COBRADA_PAGA']||'').trim()==='S');
  const{from,to}=getDateRange();
  console.group('DEBUG pagamentos');
  console.log('Período:',from?from.toLocaleDateString('pt-BR'):'','até',to?to.toLocaleDateString('pt-BR'):'');
  rows.forEach(r=>{
    const d=parseDatePag(r);
    const raw=r['DATA_PRIMEIRA_MENSALIDADE_COBRADA_PAGA'];
    const ok=d&&(!from||d>=from)&&(!to||d<=to);
    console.log(raw,'para',d?d.toLocaleDateString('pt-BR'):'ERRO','| no período:',ok,'| polo:',r['NOME_DO_POLO']);
  });
  console.groupEnd();
};

// ══════ FILTRO PERÍODO ══════

function onRegiaoChange(){
  const reg=document.getElementById('f-regiao').value;
  const sel=document.getElementById('f-polo');
  const prev=sel.value;
  sel.innerHTML='<option value="TODOS">Todos os polos</option>';
  const polos=[...new Set(rawRows.map(r=>{const i=getPoloInfo(r);if(reg!=='TODOS'&&i.r!==reg)return null;return i.k;}))].filter(Boolean).sort();
  polos.forEach(p=>{const o=document.createElement('option');o.value=p;o.textContent=cap(p)+(POLO_REG[p]?' ('+POLO_REG[p]+')':'');sel.appendChild(o)});
  if(polos.includes(prev))sel.value=prev;
  renderAll();
}

// Retorna {from, to} como datas LOCAIS




// ══════ DATA DE MATRÍCULA (ENTRADA): detecta automaticamente a coluna na planilha ══════
// Assim o filtro de período passa a valer para TODAS as métricas (total, ativos, cancelados,
// pagos e não pagos), não só para "1ª mensalidade paga".
let _matriculaDateKey;
function getMatriculaDateKey(){
  if(_matriculaDateKey!==undefined)return _matriculaDateKey;
  if(!rawRows.length){_matriculaDateKey=null;return null;}
  const keys=Object.keys(rawRows[0]);
  const candidates=keys.filter(k=>/^DATA/i.test(k)&&/MATRICUL/i.test(k)&&!/CANCEL/i.test(k)&&!/MENSALIDADE/i.test(k));
  _matriculaDateKey=candidates[0]||null;
  if(!_matriculaDateKey)console.warn('Coluna de data de matrícula não encontrada: o filtro de período afetará apenas "1ª mensalidade paga".');
  return _matriculaDateKey;
}
function getMatriculaDate(row){
  const key=getMatriculaDateKey();
  if(!key)return null;
  return parseDateStr(row[key]||'');
}
// Retorna true se o aluno "entrou" (matriculou-se) dentro do período selecionado no filtro


function periodLabel(){
  const v=document.getElementById('f-period').value;
  const labels={all:'Todo o período',today:'Hoje',week:'Esta semana',month:'Este mês',year:'Este ano',custom:'Personalizado'};
  if(v!=='custom')return labels[v]||v;
  const f=document.getElementById('f-from').value,t=document.getElementById('f-to').value;
  return f&&t?f.split('-').reverse().join('/')+' até '+t.split('-').reverse().join('/'):'Personalizado';
}

// ══════ PROCESS: filtra por polo/região e considera período ══════




function getCursos(rows){
  const mp=Object.create(null);
  const reg=document.getElementById('f-regiao').value;
  const polo=document.getElementById('f-polo').value;
  rows.forEach(r=>{
    if(!noPeriodoEntrada(r))return;
    const inf=getPoloInfo(r);
    if(reg!=='TODOS'&&inf.r!==reg)return;
    if(polo!=='TODOS'&&inf.k!==polo)return;
    const c=(r['NOME_DO_CURSO']||'').trim();if(!c)return;
    if(!mp[c])mp[c]={nome:c,total:0};mp[c].total++;
  });
  return Object.values(mp).sort((a,b)=>b.total-a.total);
}

function sum(a,k){return a.reduce((s,b)=>s+(b[k]||0),0)}
function cap(s){return(s||'').split(' ').map(w=>w?w[0].toUpperCase()+w.slice(1).toLowerCase():w).join(' ')}

// ══════ META LABEL + VALOR: respeita filtro ══════
function metaLabel(){
  const polo=document.getElementById('f-polo').value;
  const reg=document.getElementById('f-regiao').value;
  if(polo!=='TODOS')return 'Meta de '+cap(polo);
  if(reg!=='TODOS'){const rn={AC:'do Acre',RO:'de Rondônia',AM:'do Amazonas'};return 'Meta '+(rn[reg]||reg);}
  return 'Meta total da rede';
}

// ══════ FINISH LOAD ══════
function finishLoad(){
  // Guardar o polo selecionado antes de recriar o select
  const selPolo=document.getElementById('f-polo');
  const prevPolo=selPolo.value||'TODOS';
  const reg=document.getElementById('f-regiao').value||'TODOS';

  // Popular polos sem alterar região/período selecionados
  const polos=Object.keys(METAS).filter(Boolean).sort();
  selPolo.innerHTML='<option value="TODOS">Todos os polos</option>';
  polos.filter(p=>reg==='TODOS'||POLO_REG[p]===reg).forEach(p=>{
    const o=document.createElement('option');o.value=p;
    o.textContent=cap(p)+(POLO_REG[p]?' ('+POLO_REG[p]+')':'');
    selPolo.appendChild(o);
  });
  // Restaurar polo se ainda existir
  if([...selPolo.options].some(o=>o.value===prevPolo))selPolo.value=prevPolo;

  showContent();renderAll();
  if(!avisosDeEntrada)return; // atualização automática não repete os avisos do canto
  // Toasts iniciais
  setTimeout(()=>{
    if(!dashboardSession)return;
    const data=processData(rawRows);
    const pg=sum(data,'paga');
    if(pg>0){showToast('','Pagamentos registrados',pg+' pagamento'+(pg!==1?'s':'')+' confirmado'+(pg!==1?'s':'')+' no período atual.','pay');}
    // Verificar se o último pagamento foi há mais de 3 dias
    const pagRows=rawRows.filter(r=>(r['PRIMEIRA_MENSALIDADE_COBRADA_PAGA']||'').trim()==='S');
    if(pagRows.length){
      const dates=pagRows.map(r=>parseDatePag(r)).filter(Boolean).sort((a,b)=>b-a);
      if(dates.length){
        const diff=Math.round((new Date()-dates[0])/(86400000));
        if(diff>=3)setTimeout(()=>dashboardSession&&showToast('','Atenção','Último pagamento há '+diff+' dia'+(diff!==1?'s':'')+'. Acione os colaboradores!','warning'),1500);
      }
    }
  },1000);
}

// ══════ RENDER ALL ══════


// ══════ HERO ══════


// ══════ PROJEÇÃO ══════


// ══════ KPIs ══════


// ══════ MODAL: detalhes dos KPIs ══════
function openModal(type,title){if(['total','ativos','paga','naoPaga','cancel'].includes(type))openCRM(type);}

// botão detalhes dos KPIs usa onclick direto no elemento

// ══════ EXPANDIR GRÁFICOS: recria com dados ao vivo ══════
function expandMetaBars(){
  document.getElementById('mbox').className='mbox mbox-big';
  document.getElementById('mtitle').textContent='Progresso da meta por polo';
  const src=document.getElementById('meta-bars');
  document.getElementById('mbody').innerHTML=`<div style="padding:8px 0;max-height:600px;overflow-y:auto">${src.innerHTML.replace(/tier-(?=(?:tip-)?\d+-)/g,'expanded-tier-')}</div>`;
  document.getElementById('modal').style.display='flex';
}

function expandChart(canvasId,titulo,chartKey){
  document.getElementById('mbox').className='mbox mbox-big';
  document.getElementById('mtitle').textContent=titulo;
  // Criar canvas novo dentro do modal
  const wrap=document.createElement('div');
  wrap.style.cssText='position:relative;height:520px;width:100%';
  const nc=document.createElement('canvas');
  nc.id='modal-cv';
  wrap.appendChild(nc);
  document.getElementById('mbody').innerHTML='';
  document.getElementById('mbody').appendChild(wrap);
  // Recriar o gráfico com dados atuais no canvas novo
  const data=processData(rawRows);
  if(window._mc){window._mc.destroy();window._mc=null;}
  if(chartKey==='st')     _buildExpandSt(nc,data);
  else if(chartKey==='nao')   _buildExpandNao(nc,data);
  else if(chartKey==='dist')  _buildExpandDist(nc,data);
  document.getElementById('modal').style.display='flex';
}


function _buildExpandNao(nc,data){
  const s=[...data].filter(d=>d.total>0).sort((a,b)=>b.naoPaga-a.naoPaga);
  window._mc=new Chart(nc,{type:'bar',
    data:{labels:s.map(d=>cap(d.polo)),datasets:[{label:'Não pagaram',data:s.map(d=>d.naoPaga),backgroundColor:s.map((_,i)=>PC[i%PC.length]+'99'),borderColor:s.map((_,i)=>PC[i%PC.length]),borderWidth:1,borderRadius:6,maxBarThickness:40}]},
    options:{indexAxis:'y',responsive:true,maintainAspectRatio:false,
      plugins:{legend:{display:false},tooltip:TO()},
      scales:{x:{ticks:{color:TC(),font:{size:12}},grid:{color:GC()},beginAtZero:true},y:{ticks:{color:TC(),font:{size:12,family:'Inter'}},grid:{display:false}}}}
  });
}
function _buildExpandDist(nc,data){
  const r=data.filter(d=>d.total>0);
  window._mc=new Chart(nc,{type:'pie',
    data:{labels:r.map(d=>cap(d.polo)),datasets:[{data:r.map(d=>d.total),backgroundColor:PC.slice(0,r.length).map(c=>c+'aa'),borderColor:isDark?'#0c0d11':'#fff',borderWidth:3}]},
    options:{responsive:true,maintainAspectRatio:false,
      plugins:{legend:{display:true,position:'right',labels:{color:isDark?'#aaa':'#555',font:{family:'Inter',size:12},boxWidth:12,padding:10}},tooltip:TO()}}
  });
}
function closeModal(){
  document.getElementById('modal').style.display='none';
  if(window._mc){window._mc.destroy();window._mc=null;}
}
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeModal()});

// ══ EXPORTAR LISTA DE ALUNOS ══


// ══════ CHART OPTS ══════
function TO(){
  return{backgroundColor:isDark?'#14151a':'#fff',
    borderColor:isDark?'rgba(255,214,0,.18)':'rgba(0,0,0,.15)',borderWidth:1,
    titleColor:isDark?'#fff':'#111',bodyColor:isDark?'#888':'#555',
    padding:11,cornerRadius:9,
    titleFont:{family:'Inter',weight:'700',size:12},bodyFont:{family:'Inter',size:11}};
}
function GC(){return isDark?'rgba(255,255,255,.04)':'rgba(0,0,0,.07)';}


// ══════ BARRAS META ══════
function toggleGoalTier(id){const e=document.getElementById(id);if(!e)return;const open=e.classList.toggle('tier-open');e.querySelector('button').setAttribute('aria-expanded',String(open));}
function goalTiers(d){
 const polo=snapshot?.polos.find(p=>p.short_name===d.polo),g=snapshot?.goals.find(g=>g.polo_id===polo?.id);
 return [{key:'bronze',label:'Bronze',target:g?.bronze,color:'#c88a50'},{key:'silver',label:'Prata',target:g?.silver,color:'#aebdce'},{key:'gold',label:'Ouro',target:d.meta,color:'#ffd600'}].filter(t=>Number.isInteger(t.target)&&t.target>0);
}
function renderMetaBars(data){
 const relevant=data.filter(d=>d.total>0||d.paga>0||d.meta>0);
 if(!relevant.length){document.getElementById('meta-bars').innerHTML='<p class="context">Sem dados ou metas cadastradas.</p>';return;}
 document.getElementById('meta-bars').innerHTML=relevant.map(d=>{
  const tiers=goalTiers(d).map(t=>({...t,color:t.key==='gold'?'#FFDD00':t.color}));
  if(!d.meta||!tiers.length)return '<div class="corrida-item"><div class="corrida-topo"><span class="corrida-polo">'+esc(cap(d.polo))+'</span><span class="corrida-selo corrida-sem">Sem meta cadastrada</span></div><p class="corrida-proximo">'+d.paga+' pagamentos até agora.</p></div>';
  const max=Math.max(d.meta,d.paga),pos=v=>Math.min(100,v/max*100);
  const reached=tiers.filter(t=>d.paga>=t.target),best=reached[reached.length-1],next=tiers.find(t=>d.paga<t.target);
  const selo=best?'<span class="corrida-selo" style="--selo:'+best.color+'">Bateu a meta '+best.label.toLowerCase()+'</span>':'<span class="corrida-selo corrida-sem">Ainda sem medalha</span>';
  const falta=n=>(n===1?'Falta <strong>1</strong> pagamento':'Faltam <strong>'+n+'</strong> pagamentos');const proximo=next?falta(next.target-d.paga)+' para a meta '+next.label.toLowerCase()+' ('+next.target+').':(d.paga>d.meta?'Passou a meta ouro em <strong>'+(d.paga-d.meta)+'</strong> pagamentos.':'Meta ouro batida em cheio.');
  const zonas=tiers.map((t,k)=>{const a=k?pos(tiers[k-1].target):0;return '<span class="corrida-zona" style="left:'+a+'%;width:'+(pos(t.target)-a)+'%;--zona:'+t.color+'"></span>';}).join('');
  const marcas=tiers.filter((t,k)=>!tiers.slice(k+1).some(o=>o.target===t.target)).map(t=>'<span class="corrida-marca'+(d.paga>=t.target?' ok':'')+'" style="left:'+pos(t.target)+'%"><b>'+t.target+'</b></span>').join('');
  const chips=tiers.map(t=>{const ok=d.paga>=t.target;return '<li class="corrida-chip'+(ok?' ok':'')+'" style="--chip:'+t.color+'"><span class="corrida-bolinha"></span><span><strong>'+t.label+' ('+t.target+')</strong><br>'+(ok?'Batida':(t.target-d.paga===1?'Falta 1':'Faltam '+(t.target-d.paga)))+'</span></li>';}).join('');
  return '<div class="corrida-item"><div class="corrida-topo"><span class="corrida-polo">'+esc(cap(d.polo))+'</span>'+selo+'<span class="corrida-num"><strong>'+d.paga+'</strong> de '+d.meta+' ('+Math.round(d.paga/d.meta*100)+'% do ouro)</span></div>'
   +'<div class="corrida-pista" role="img" aria-label="'+esc(cap(d.polo))+': '+d.paga+' pagamentos. '+(best?'Bateu a meta '+best.label.toLowerCase()+'.':'Ainda sem medalha.')+'">'+zonas+'<span class="corrida-feito" style="width:'+pos(d.paga)+'%;background:linear-gradient(90deg,'+tiers.map((t,k)=>{const s=k?pos(tiers[k-1].target):0,e=t===tiers[tiers.length-1]?100:pos(t.target);return t.color+' '+(s/Math.max(pos(d.paga),.01)*100)+'%,'+t.color+' '+(e/Math.max(pos(d.paga),.01)*100)+'%';}).join(',')+')"></span>'+marcas+'</div>'
   +'<ul class="corrida-chips">'+chips+'</ul><p class="corrida-proximo">'+proximo+'</p></div>';
 }).join('');
}

// ══════ STATUS CHART ══════


// ══════ NÃO PAGOU ══════
function renderNaoChart(data){
  const s=[...data].filter(d=>d.total>0).sort((a,b)=>b.naoPaga-a.naoPaga);
  if(charts.nao)charts.nao.destroy();
  charts.nao=new Chart(document.getElementById('ch-nao'),{type:'bar',
    data:{labels:s.map(d=>cap(d.polo)),datasets:[{label:'Não pagaram',data:s.map(d=>d.naoPaga),
      backgroundColor:s.map((_,i)=>PC[i%PC.length]+'77'),borderColor:s.map((_,i)=>PC[i%PC.length]),
      borderWidth:1,borderRadius:4,maxBarThickness:18}]},
    options:{indexAxis:'y',responsive:true,maintainAspectRatio:false,
      plugins:{legend:{display:false},tooltip:TO()},
      scales:{x:{ticks:{color:TC(),font:{size:10}},grid:{color:GC()},beginAtZero:true},
        y:{ticks:{color:TC(),font:{size:10,family:'Inter'}},grid:{display:false}}}}
  });
}

// ══════ DISTRIBUIÇÃO ══════
function renderDistChart(data){
  const r=data.filter(d=>d.total>0);
  if(charts.dist)charts.dist.destroy();
  charts.dist=new Chart(document.getElementById('ch-dist'),{type:'pie',
    data:{labels:r.map(d=>cap(d.polo)),datasets:[{data:r.map(d=>d.total),
      backgroundColor:PC.slice(0,r.length).map(c=>c+'aa'),borderColor:isDark?'#0c0d11':'#fff',borderWidth:3}]},
    options:{responsive:true,maintainAspectRatio:false,
      plugins:{legend:{display:true,position:'bottom',labels:{color:TC(),font:{size:9,family:'Inter'},boxWidth:7,padding:6}},tooltip:TO()}}
  });
}

// ══════ RANK ══════
function renderRankColab(rows){
  const colabs=getColabs(rows);
  const maxP=Math.max(...colabs.map(c=>c.paga),1);
  const TOP=5;
  function mkItem(c,i){
    const medal='';
    const color=i===0?warnColor():i===1?'#c0c0c0':i===2?'#cd7f32':PC[i%PC.length];
    return `<div class="ritem">
      ${medal?`<div class="rmed">${medal}</div>`:`<div class="rnum">${i+1}º</div>`}
      <div class="rinfo">
        <div class="rname">${esc(c.nome)}</div>
        <div class="rbg"><div class="rbf" style="width:${Math.round(c.paga/maxP*100)}%;background:${color}"></div></div>
      </div>
      <div style="text-align:right">
        <div class="rbadge" style="background:${i===0?'rgba(255,214,0,.1)':'rgba(128,128,128,.08)'};color:${color};border:1px solid ${color}22">
          ${c.paga} pago${c.paga!==1?'s':''}
        </div>
        <div style="font-size:9px;color:var(--tx3);margin-top:3px">${c.total} matrícula${c.total!==1?'s':''}</div>
      </div>
    </div>`;
  }
  if(!colabs.length){document.getElementById('rank-top').innerHTML='<div style="color:var(--tx3);font-size:12px;padding:12px">Sem dados no período/filtro selecionado.</div>';document.getElementById('rank-more-btn').style.display='none';return;}
  document.getElementById('rank-top').innerHTML=colabs.slice(0,TOP).map((c,i)=>mkItem(c,i)).join('');
  document.getElementById('rank-rest').innerHTML=colabs.slice(TOP).map((c,i)=>mkItem(c,i+TOP)).join('');
  const rest=colabs.slice(TOP).length;
  const btn=document.getElementById('rank-more-btn');
  if(rest>0){btn.style.display='flex';document.getElementById('rank-rest').className='rmore-hidden'+(rankExpanded?' open':'');document.getElementById('rmi').textContent=rankExpanded?'Ver menos':'Ver mais';document.getElementById('rmtx').textContent=rankExpanded?'Recolher':'Ver mais '+rest+' colaborador'+(rest!==1?'es':'');}
  else btn.style.display='none';
}
function toggleRankMore(){
  rankExpanded=!rankExpanded;
  document.getElementById('rank-rest').className='rmore-hidden'+(rankExpanded?' open':'');
  document.getElementById('rmi').textContent=rankExpanded?'Ver menos':'Ver mais';
  const n=document.getElementById('rank-rest').children.length;
  document.getElementById('rmtx').textContent=rankExpanded?'Recolher':'Ver mais '+n+' colaborador'+(n!==1?'es':'');
}

// ══════ CURSOS ══════
function renderCursos(rows){
  const cursos=getCursos(rows);
  const maxT=Math.max(...cursos.map(c=>c.total),1);
  if(!cursos.length){document.getElementById('cursos-list').innerHTML='<div style="color:var(--tx3);font-size:12px">Sem dados.</div>';return;}
  const top=cursos.slice(0,5);
  const bot=cursos.length>5?cursos.slice(-3).filter(c=>c.total<(top[top.length-1]?.total||999)):[];
  const tC=[warnColor(),'#22c55e','#3b82f6','#a855f7','#06b6d4'];
  const mkci=(c,i,col)=>`<div class="ci"><div class="ci-rank">${i+1}º</div>
    <div class="ci-name" title="${esc(c.nome)}">${esc(c.nome)}</div>
    <div class="ci-bg"><div class="ci-f" style="width:${Math.round(c.total/maxT*100)}%;background:${col}"></div></div>
    <div class="ci-n" style="color:${col}">${c.total}</div></div>`;
  let html=`<div class="curso-sec"><div class="curso-sec-label"> Mais vendidos</div>${top.map((c,i)=>mkci(c,i,tC[i]||'#555')).join('')}</div>`;
  if(bot.length)html+=`<div class="curso-sec"><div class="curso-sec-label"> Menos vendidos</div>${bot.map((c,i)=>mkci(c,cursos.length-bot.length+i,'#ef4444')).join('')}</div>`;
  document.getElementById('cursos-list').innerHTML=html;
}

// ══════ TABLE ══════


// ══════ UI ══════
function showLoading(){['content','filters','hero-sec','proj-bar'].forEach(id=>{const e=document.getElementById(id);if(e)e.style.display='none'});document.getElementById('loading').style.display='flex';}
let segurando=0,avisosDeEntrada=true; // enquanto os dados chegam, a tela espera para ser desenhada uma vez só (fim do arquivo)
function hideLoading(){if(segurando)return;document.getElementById('loading').style.display='none'}
function showContent(){if(segurando)return;hideLoading();for(const [id,d] of [['hero-sec','block'],['filters','flex'],['content','block']])document.getElementById(id).style.display=d;}

// ══════ BOOT ══════
// Listener para cliques nos KPIs
document.addEventListener('click', function(e){
  var kpi = e.target.closest('.kpi[data-mid]');
  if(kpi){
    var mid = kpi.getAttribute('data-mid');
    var ml  = kpi.getAttribute('data-ml');
    openModal(mid, ml);
  }
});



;
let authEpoch=0;
let sellerProduction=null,sellerProductionError=false;
let db=null,dashboardSession=null,crmStates={},missingRows=[],snapshot=null,dataBusy=false,currentProfile=null;
function esc(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function authMessage(s){document.getElementById('auth-message').textContent=s;}
function clearPrivateUI(){
 authEpoch++;
 sellerProduction=null;sellerProductionError=false;rawRows=[];missingRows=[];crmStates={};snapshot=null;dashboardSession=null;currentProfile=null;
 if(typeof resetUpdateNotice==='function')resetUpdateNotice();
 document.getElementById('admin-secret').textContent='';
 document.querySelectorAll('.toast').forEach(e=>e.remove());closeModal();
 document.querySelectorAll('dialog[open]').forEach(x=>x.close());
 if(typeof crm!=='undefined'){crm.open=false;crm.edit=null;crm.dirty=false;crm.historyToken++;document.getElementById('crm-rows').innerHTML='';document.getElementById('crm-editor').innerHTML='';}
 ['kg1','kg2','hero-st','meta-bars','rank-top','rank-rest','cursos-list','polo-table','mbody','admin-body','crm-promise-summary'].forEach(id=>{const e=document.getElementById(id);if(e)e.innerHTML='';});
 Object.values(charts).forEach(c=>c.destroy());charts={};
 document.getElementById('auth-screen').hidden=false;document.getElementById('auth-screen').inert=false;
 document.getElementById('app-shell').hidden=true;document.getElementById('app-shell').inert=true;
 document.getElementById('login-form').hidden=false;document.getElementById('password-form').hidden=true;
}
async function boot(){
 try{
  const cfg=window.APP_CONFIG;
  if(!cfg||cfg.supabaseUrl.includes('SEU_PROJETO')||cfg.supabaseKey.includes('SUA_CHAVE')){authMessage('Configure config.js com a URL e a chave pública do seu projeto Supabase.');return;}
  if(!window.supabase)throw Error('Não foi possível carregar o componente de login. Confira a conexão.');
  db=supabase.createClient(cfg.supabaseUrl,cfg.supabaseKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});
  db.auth.onAuthStateChange((event)=>{if(event==='SIGNED_OUT')clearPrivateUI();});
  const {data,error}=await db.auth.getSession();if(error)throw error;if(data.session)await enterSession();
 }catch(e){authMessage(e.message);}
}
function erroDeRede(e){return !e.status||e.status>=500||e.name==='AuthRetryableFetchError'||/fetch|network|timeout|load failed/i.test(e.message||'');}
async function login(e){
 e.preventDefault();const btn=document.getElementById('login-submit');btn.disabled=true;authMessage('Entrando...');
 try{if(!db)throw Error('Configure o projeto antes de entrar.');
  if(navigator.onLine===false)throw Error('Sem internet neste computador. Confira a conexão e tente de novo. Sua senha não foi recusada.');
  const cred={email:document.getElementById('login-email').value.trim().toLowerCase(),password:document.getElementById('login-password').value};
  // internet fraca: tenta de novo sozinho antes de desistir (02/12/2026, caso da Carolyne em Sena)
  let error;for(let t=0;t<3;t++){try{({error}=await db.auth.signInWithPassword(cred));}catch(x){error={status:0,message:String(x?.message||x)};}
   if(!error||!erroDeRede(error))break;authMessage('Internet lenta, tentando de novo ('+(t+2)+'ª vez)...');await new Promise(r=>setTimeout(r,1500*(t+1)));}
  if(error){if(erroDeRede(error))throw Error('Não conseguimos falar com o servidor: a internet caiu ou está muito lenta. Sua senha não foi recusada. Tente de novo em alguns segundos.');
   if(error.status===429||/rate limit|too many/i.test(error.message||''))throw Error('Muitas tentativas de entrada seguidas deste local. Espere 5 minutos e tente de novo.');
   if(/email not confirmed/i.test(error.message||''))throw Error('Essa conta ainda não foi confirmada. Fale com o administrador.');
   document.getElementById('login-password').value='';throw Error('E-mail ou senha não conferem. Confira se o Caps Lock está ligado e se o e-mail está certo.');}
  document.getElementById('login-password').value='';await enterSession();
 }catch(e){authMessage(e.message);}finally{btn.disabled=false;}
}
async function enterSession(){
 const {data:{user},error:uerr}=await db.auth.getUser();if(uerr||!user)throw Error('Sessão inválida.');
 const {data:p,error}=await db.from('profiles').select('*').eq('id',user.id).single();
 if(error||!p?.active){await logout();throw Error('Sua conta ainda não foi liberada ou foi desativada. Consulte o administrador.');}
 currentProfile=p;
 if(p.must_change_password||p.password_op){document.getElementById('login-form').hidden=true;document.getElementById('password-form').hidden=false;authMessage('Defina uma senha exclusiva para o dashboard antes de acessar os alunos. A senha provisória expira em 24 horas.');return;}
 document.getElementById('auth-screen').hidden=true;document.getElementById('app-shell').hidden=false;document.getElementById('app-shell').inert=false;
 document.getElementById('admin-button').hidden=p.role!=='admin';authMessage('');await fetchData();
}
async function logout(){if(db)await db.auth.signOut({scope:'local'});clearPrivateUI();authMessage('');}
function showPasswordChange(){document.getElementById('app-shell').hidden=true;document.getElementById('app-shell').inert=true;document.getElementById('auth-screen').hidden=false;document.getElementById('login-form').hidden=true;document.getElementById('password-form').hidden=false;authMessage('Trocar senha do dashboard.');}
async function edge(name,body){
 const {data,error}=await db.functions.invoke(name,{body});
 if(error){let msg=error.message;try{msg=(await error.context.json()).error||msg;}catch{}throw Error(msg);}
 if(data?.error)throw Error(data.error);return data;
}
async function changePassword(e){
 e.preventDefault();const btn=document.getElementById('password-submit');btn.disabled=true;
 const next=document.getElementById('new-password').value;
 try{if(next!==document.getElementById('confirm-password').value)throw Error('As novas senhas não conferem.');
 await edge('change-password',{current_password:document.getElementById('current-password').value,new_password:next});
 document.getElementById('password-form').reset();await logout();authMessage('Senha alterada. Entre novamente com sua nova senha.');
 }catch(e){authMessage(e.message);}finally{btn.disabled=false;}
}
function toLegacy(s){const p=snapshot.polos.find(p=>p.id===s.polo_id);return {
 _engagement:s.engagement_status??null,_credit:s.has_credit??null,_lastAccess:s.last_access_on??null,_accessSystem:s.last_access_system??null,_key:s.inscription_id,_missing:!s.present,_changedAt:s.last_seen_at,
 NOME:s.name,CODIGO_ALUNO:s.student_code,CODIGO_DA_INSCRICAO:s.inscription_id,CODIGO_DO_CURSO:s.course_code,NOME_DO_CURSO:s.course_name,NOME_DO_POLO:p?.name||s.polo_id,CODIGO_DO_POLO:s.polo_id,
 DATA_MATRICULA:s.enrolled_on,DATA_CANCELAMENTO:s.cancelled_on||'',PRIMEIRA_MENSALIDADE_COBRADA_PAGA:s.paid?'S':'N',DATA_PRIMEIRA_MENSALIDADE_COBRADA_PAGA:s.paid_on||'',
 TELEFONE:s.phone,CELULAR:s.mobile,EMAIL:s.email,ESPECIALIZACAO_MATRICULOU:s.seller_name,ESPECIALIZACAO_MATRICULOU_CODIGO:s.seller_code};}
function stateFromDB(s){return s?{welcome:s.welcome_status||'Pendente',outcome:s.contact_outcome||'Não informado',promised:s.promised_payment_on||'',event:'record_update',status:s.status,notes:s.notes,lastContact:s.last_contact||'',nextContact:s.next_contact||'',author:s.author_name,updatedAt:s.updated_at,version:s.version}:Core.empty();}
async function fetchData(){
 if(dataBusy||typeof crm!=='undefined'&&crm.saving)return;
 if(typeof crm!=='undefined'&&crm.dirty&&!(await caixa('Descartar alterações não salvas e atualizar?',{titulo:'Alterações não salvas',ok:'Descartar',cancelar:'Continuar editando',perigo:true}))){document.getElementById('f-campaign').value=snapshot.campaign.id;return;}
 const epoch=authEpoch;dataBusy=true;document.getElementById('crm-dialog').inert=true;let semConexao=false;
 // tela de carregamento só ao entrar ou trocar de semestre; na atualização automática os números continuam na tela
 avisosDeEntrada=!snapshot||snapshot.campaign.id!==document.getElementById('f-campaign').value;if(avisosDeEntrada)showLoading();
 try{
 const campaign=document.getElementById('f-campaign').value||APP_CONFIG.campaign;
 const {data,error,status}=await db.rpc('dashboard_snapshot',{p_campaign:campaign});if(epoch!==authEpoch)return;if(error){semConexao=status===0||status>=500;throw error;}if(!data.campaign)throw Error('Campanha não encontrada.');
 snapshot=data;currentProfile=data.profile;document.getElementById('admin-button').hidden=currentProfile.role!=='admin';
 Object.keys(METAS).forEach(k=>delete METAS[k]);Object.keys(POLO_CFG).forEach(k=>delete POLO_CFG[k]);Object.keys(POLO_REG).forEach(k=>delete POLO_REG[k]);
 data.polos.forEach(p=>{POLO_CFG[p.name]={k:p.short_name,r:p.region};POLO_REG[p.short_name]=p.region;METAS[p.short_name]=data.goals.find(g=>g.polo_id===p.id)?.target||0;});
 const regionFilter=document.getElementById('f-regiao'),selectedRegion=regionFilter.value;
 const regions=[...new Set(data.polos.map(p=>p.region))].sort();regionFilter.innerHTML='<option value="TODOS">Todas as regiões</option>'+regions.map(r=>'<option value="'+esc(r)+'">'+esc(r)+'</option>').join('');regionFilter.value=regions.includes(selectedRegion)?selectedRegion:'TODOS';
 const records=data.students.map(toLegacy);rawRows=records.filter(r=>!r._missing);missingRows=records.filter(r=>r._missing);crmStates=Object.create(null);data.followups.forEach(f=>crmStates[f.inscription_id]=stateFromDB(f));
 window.dashboardZone=data.campaign.timezone;
 dashboardSession={email:currentProfile.email,admin:currentProfile.role==='admin',zone:data.campaign.timezone,polos:data.polos.map(p=>p.name)};
 const camp=document.getElementById('f-campaign');camp.innerHTML=data.campaigns.map(c=>'<option value="'+esc(c.id)+'">'+esc(c.name)+'</option>').join('');camp.value=campaign;
 const ranking=await db.rpc('seller_production',{p_campaign:campaign});if(epoch!==authEpoch)return;
 sellerProduction=ranking.error?[]:(ranking.data||[]);sellerProductionError=!!ranking.error;
 lastLoad=new Date(data.loaded_at);_matriculaDateKey=undefined;finishLoad();if(typeof acceptUpdateSnapshot==='function')acceptUpdateSnapshot();
 document.getElementById('session-label').textContent=currentProfile.name+', '+currentProfile.email;
 document.getElementById('load-error').hidden=true;document.getElementById('load-retry').hidden=true;
 if(typeof crm!=='undefined'&&crm.open){crm.dirty=false;crm.edit=null;crm.historyToken++;drawCRM();}
 }catch(e){
 if(epoch!==authEpoch)return;
 // internet caiu ou servidor fora: mantém o que já está na tela; a conferência de cada minuto tenta de novo
 if(semConexao&&snapshot){document.getElementById('f-campaign').value=snapshot.campaign.id;updateNotice.error=true;renderUpdateNotice();return;}
 // Authorization errors clear cached student data rather than retaining an old view.
 clearPrivateUI();authMessage('Não foi possível carregar os dados: '+e.message+'. Entre novamente ou consulte o administrador.');
 }finally{dataBusy=false;document.getElementById('crm-dialog').inert=false;hideLoading();}
}
// histórico do próximo aluno buscado junto com o salvamento: a ficha seguinte abre sem esperar
let historicoAdiantado=null;
function adiantarHistorico(key){
 if(!key)return;const p=buscarHistorico(key);p.catch(()=>{});historicoAdiantado={key,p,em:Date.now()};
}
async function rpc(method,...args){
 if(method==='getHistory'){
 const h=historicoAdiantado;historicoAdiantado=null;
 if(h&&h.key===args[0]&&Date.now()-h.em<15000){try{return await h.p;}catch{}}
 return buscarHistorico(args[0]);
 }
 if(method==='saveContact')return salvarContato(args[0]);
 throw Error('Operação desconhecida.');
}
async function buscarHistorico(key){
 let all=[],offset=0;
 for(;;){const {data,error}=await db.from('contact_history').select('id,state').eq('campaign_id',snapshot.campaign.id).eq('inscription_id',key).order('id',{ascending:false}).range(offset,offset+499);if(error)throw error;all.push(...data);if(data.length<500)break;offset+=500;}
 return all.map(e=>({state:stateFromDB(e.state)}));
}
async function salvarContato(v){
 const {data,error}=await db.rpc('save_acompanhamento',{p_campaign:snapshot.campaign.id,p_key:v.key,p_version:v.version,p_request:v.requestId,p_status:v.draft.status,p_notes:v.draft.notes,p_last:v.draft.lastContact||null,p_next:v.draft.nextContact||null,p_welcome:v.draft.welcome,p_outcome:v.draft.outcome,p_promised:v.draft.promised||null,p_event:v.draft.event});
 if(error)throw error;return {...data,state:stateFromDB(data.state)};
}
window.addEventListener('load',boot);
window.addEventListener('pagehide',()=>{document.querySelectorAll('input[type=password]').forEach(e=>e.value='');});

;
function filterMode(){return document.getElementById('f-mode').value;}
function localToday(){return Core.today(dashboardSession?.zone||'America/Rio_Branco');}
function getDateRange(){return Core.range(document.getElementById('f-period').value,localToday(),document.getElementById('f-from').value,document.getElementById('f-to').value);}
function scope(r){const p=getPoloInfo(r),reg=document.getElementById('f-regiao').value,po=document.getElementById('f-polo').value;return(reg==='TODOS'||p.r===reg)&&(po==='TODOS'||p.k===po);}
function matchesMetric(r,type){return scope(r)&&Core.metric(r,type,getDateRange(),filterMode());}
function pagouNoPeriodo(r){return Core.metric(r,'paga',getDateRange(),filterMode());}
function noPeriodoEntrada(r){return Core.inRange(r.DATA_MATRICULA,getDateRange());}
function goalEligible(r){return Core.goalEligible(r,snapshot.campaign);}
function cumulative(){return processData(rawRows,true).map(d=>({...d,paga:d.goalPaid}));}
function processData(rows,all=false){
 const mp=Object.create(null),range=all?{from:null,to:null}:getDateRange();
 Object.keys(METAS).forEach(p=>{if(scope({NOME_DO_POLO:snapshot?.polos.find(x=>x.short_name===p)?.name||p}))mp[p]={polo:p,reg:POLO_REG[p],total:0,ativos:0,cancel:0,paga:0,naoPaga:0,cohortPaid:0,activePaid:0,goalPaid:0,cohortCancel:0,meta:METAS[p]};});
 rows.filter(scope).forEach(r=>{const p=getPoloInfo(r),d=mp[p.k]??={polo:p.k,reg:p.r,total:0,ativos:0,cancel:0,paga:0,naoPaga:0,cohortPaid:0,activePaid:0,goalPaid:0,cohortCancel:0,meta:0};
 ['total','ativos','cancel','paga','naoPaga'].forEach(k=>{if(Core.metric(r,k,range,filterMode()))d[k]++;});
 if(goalEligible(r))d.goalPaid++;
 if(Core.inRange(r.DATA_MATRICULA,range)){if(Core.paid(r)&&!Core.cancelled(r))d.activePaid++;if(Core.paid(r))d.cohortPaid++;if(Core.cancelled(r))d.cohortCancel++;}
 });return Object.values(mp);
}
function renderAll(){
 try{getDateRange();document.getElementById('filter-error').textContent='';
 const data=processData(rawRows),acc=cumulative();renderHero(acc);renderKPIs(data,acc);renderMetaBars(acc);renderRankColab(rawRows);renderCursos(rawRows);renderTable(data);if(typeof renderWorkspace==='function')renderWorkspace(data);
 document.getElementById('metric-context').textContent=filterMode()==='events'?'Movimentação: matrícula pela data de entrada; pagamentos pela data do pagamento; cancelamentos pela data do cancelamento. Ativos, não pagantes e cursos referem-se às entradas do período.':'Matrículas do período: todos os indicadores operacionais analisam as mesmas entradas e sua situação atual.';
 document.getElementById('meta-context').textContent='A meta usa o acumulado da campanha. Região e polo também filtram a meta.';
 document.getElementById('campaign-deadline').textContent='Matrículas até '+displayDate(snapshot.campaign.ends_on)+' e pagamentos até '+displayDate(snapshot.campaign.payment_ends_on||snapshot.campaign.ends_on);
 }catch(e){document.getElementById('filter-error').textContent=e.message;}
}
function renderHero(data){
 const pg=sum(data,'paga'),meta=sum(data,'meta'),po=document.getElementById('f-polo').value;
 const visiblePolos=data.map(d=>cap(d.polo));document.getElementById('hero-polo').textContent=po!=='TODOS'?'Polo '+cap(po):visiblePolos.length===1?'Polo '+visiblePolos[0]:currentProfile?.role==='admin'?'Visão da rede':'Polos: '+visiblePolos.join(', ');
 document.getElementById('hero-sub').textContent=(snapshot?.campaign.name||'Campanha')+', '+(po==='TODOS'?'polos autorizados':cap(po));
 document.getElementById('hero-st').innerHTML=[{v:pg+' / '+meta,l:'Pagamentos na meta'},{v:String(Math.max(0,meta-pg)),l:meta-pg>0?'Faltam para a meta ouro':'Meta ouro batida'},{v:snapshot.last_synced_at?new Date(snapshot.last_synced_at).toLocaleString('pt-BR',{timeZone:dashboardSession.zone,day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}):'Sem importação',l:'Relatório atualizado (horário do Acre)'}].map((s,i)=>`<div class="hs"><div class="hs-v">${esc(s.v)}</div><div class="hs-l">${esc(s.l)}</div>${i===0&&meta?`<div class="hero-meta-barra"><span style="width:${Math.min(100,Math.round(pg/meta*100))}%"></span></div>`:''}</div>`).join('');
}
function renderKPIs(data,acc){
 const tot=sum(data,'total'),pg=sum(data,'paga'),at=sum(data,'ativos'),np=sum(data,'naoPaga'),ca=sum(data,'cancel'),cp=sum(data,'cohortPaid'),mt=sum(acc,'meta'),ap=sum(acc,'paga');
 const activePaid=sum(data,'activePaid');const ratio=tot?Math.round(cp/tot*100):0,progress=mt?Math.round(ap/mt*100):0;const cohort=filterMode()==='cohort';
 const best=acc.filter(d=>d.meta>0).sort((a,b)=>b.paga/b.meta-a.paga/a.meta)[0];
 const k=(l,v,s,ic,c,mid,b=null)=>({l,v,s,ic,c,mid,b});
 const first=[k('Matrículas geradas',tot,'no período','','kb','total'),k('Matrículas ativas',at,'dos matriculados no período','','kg2c','ativos'),k('1ª mensalidade paga',pg,'inclui cancelados pagos','','ky','paga'),k('Ativos sem pagamento',np,'sem contar ProUni ou bolsa 100%','','kr','naoPaga'),k('Progresso da meta',progress+'%',ap+' de '+mt+' no acumulado','','ko','meta',progress),k(cohort?'Cancelados das entradas':'Cancelamentos no período',ca,cohort?'dos matriculados no período':'pela data do cancelamento','','kr','cancel')];
 const second=[k('Faltam para meta',Math.max(0,mt-ap),'pagamentos no acumulado','','ko','faltam'),k('Conversão das matrículas',ratio+'%',cp+' pagaram de '+tot+' matriculados','','kg2c','conv',ratio),k('Meta da campanha',mt,'soma dos polos selecionados','','kw','metaT'),k('Polos com pagamentos',data.filter(d=>d.paga>0).length,'de '+data.length+' polos autorizados','','kp','polosPag'),k('Polo destaque',best?cap(best.polo):'Nenhum ainda','por atingimento acumulado','','ky','destaque')];
 const render=(id,items)=>document.getElementById(id).innerHTML=items.map((x,i)=>`<div class="kpi ${x.c}" style="animation-delay:${i*.05}s" tabindex="0" role="button" aria-label="${esc(x.l)}" data-mid="${x.mid}" data-ml="${esc(x.l)}"><div class="kpi-top"><div class="kpi-ic">${metricIcon(x.mid)}</div><span class="kpi-det">Ver detalhes</span></div><div class="kpi-l">${esc(x.l)}</div><div class="kpi-v" style="${typeof x.v==='string'&&x.v.length>7?'font-size:18px':''}">${esc(x.v)}</div><div class="kpi-s">${esc(x.s)}</div>${x.b!==null?`<div class="kpi-bw"><div class="kpi-bf" style="width:${Math.min(x.b,100)}%"></div></div>`:''}</div>`).join('');render('kg1',first.filter(x=>x.mid!=='meta').concat(second.filter(x=>x.mid==='conv')));render('kg2',[]);
}
function statusParts(){const list=rawRows.filter(r=>scope(r)&&noPeriodoEntrada(r));return [list.filter(r=>!Core.cancelled(r)&&Core.paid(r)).length,list.filter(r=>!Core.cancelled(r)&&!Core.paid(r)).length,list.filter(r=>Core.cancelled(r)&&Core.paid(r)).length,list.filter(r=>Core.cancelled(r)&&!Core.paid(r)).length];}
function getColabs(rows){
 const mp=new Map(),po=document.getElementById('f-polo').value,reg=document.getElementById('f-regiao').value;
 if(sellerProduction!==null){
  for(const r of sellerProduction){
   const c=mp.get(r.key)||{nome:r.nome,polo:'Produção em toda a rede',total:0,paga:0};
   const entry={DATA_MATRICULA:r.enrolled_on,DATA_PRIMEIRA_MENSALIDADE_COBRADA_PAGA:r.paid_on,PRIMEIRA_MENSALIDADE_COBRADA_PAGA:r.paid?'S':'N'};
   if(noPeriodoEntrada(entry))c.total+=Number(r.quantity);
   if(pagouNoPeriodo(entry))c.paga+=Number(r.quantity);
   mp.set(r.key,c);
  }
 }else{
  rows.filter(scope).forEach(r=>{const name=r.ESPECIALIZACAO_MATRICULOU;if(!name||SISTEMA.some(s=>name.toLowerCase().includes(s)))return;
   const key=r.ESPECIALIZACAO_MATRICULOU_CODIGO?'code:'+r.ESPECIALIZACAO_MATRICULOU_CODIGO:'name:'+name.trim().toLowerCase().replace(/\s+/g,' ');
   const c=mp.get(key)||{nome:name,polo:'Produção nos polos autorizados',total:0,paga:0};if(noPeriodoEntrada(r))c.total++;if(pagouNoPeriodo(r))c.paga++;mp.set(key,c);
  });
 }
 return [...mp.values()].filter(c=>c.paga>0&&!/(chat[\s_-]*bot|rob[oôó]|robot|sistema|leo[\s_-]*(web|app)|\bbot\b)/i.test(c.nome)).sort((a,b)=>b.paga-a.paga||b.total-a.total||a.nome.localeCompare(b.nome));
}
function TC(){return isDark?'#b5bbc8':'#4b5563';}
function onPeriodChange(){document.getElementById('custom-dates').style.display=document.getElementById('f-period').value==='custom'?'flex':'none';renderAll();}
const oldOpenModal=openModal;
openModal=function(type,title){
 if(['meta','faltam','metaT','destaque','conv','polosPag'].includes(type)){
  const data=type==='conv'||type==='polosPag'?processData(rawRows):cumulative();
  document.getElementById('mbox').className='mbox';document.getElementById('mtitle').textContent=title;
  document.getElementById('mbody').innerHTML=data.filter(d=>type!=='polosPag'||d.paga>0).map(d=>{
   const val=type==='conv'?(d.total?Math.round(d.cohortPaid/d.total*100):0)+'% ('+d.cohortPaid+' de '+d.total+')':type==='metaT'?d.meta:type==='faltam'?Math.max(0,d.meta-d.paga):type==='polosPag'?d.paga:d.paga+'/'+d.meta;
   return '<div class="mrow"><span>'+esc(cap(d.polo))+'</span><strong>'+esc(val)+'</strong></div>';
  }).join('');document.getElementById('modal').style.display='flex';return;
 }
 oldOpenModal(type,title);
};
document.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches('.kpi[data-mid]')){e.preventDefault();e.target.click();}});
function renderTable(data){
 const acc=cumulative(),lookup=new Map(acc.map(d=>[d.polo,d]));
 const pct=d=>d.meta?Math.round(d.paga/d.meta*100):0;
 const medalha=g=>{const ts=goalTiers(g).map(t=>({...t,color:t.key==='gold'?'#FFDD00':t.color})),ok=ts.filter(t=>g.paga>=t.target);return ok.length?ok[ok.length-1]:null;};
 const barra=g=>{if(!g.meta)return '<span class="rk-sem">Sem meta</span>';const m=medalha(g),n=pct(g);return '<div class="rk-barra"><div class="rk-pista"><div class="rk-feito" style="width:'+Math.min(n,100)+'%;background:'+(m?m.color:'#575756')+'"></div></div><strong>'+n+'%</strong></div>';};
 const ranked=[...data].sort((a,b)=>{const x=lookup.get(a.polo)||a,y=lookup.get(b.polo)||b;return (y.meta?y.paga/y.meta:0)-(x.meta?x.paga/x.meta:0)||b.paga-a.paga;});
 const conv=d=>d.total?Math.round(d.cohortPaid/d.total*100)+'%':'sem matrículas';
 const rows=ranked.map((d,i)=>{const g=lookup.get(d.polo)||d,m=medalha(g);
  return '<tr><td><span class="rk-pos'+(i<3?' rk-top':'')+'">'+(i+1)+'º</span></td><td class="rk-polo"><strong>'+esc(cap(d.polo))+'</strong> <small>'+esc(d.reg)+'</small></td><td>'+d.total+'</td><td>'+d.paga+'</td><td>'+(d.naoPaga?'<span class="rk-alerta">'+d.naoPaga+'</span>':'0')+'</td><td>'+d.cancel+'</td><td>'+conv(d)+'</td>'+posVendaCelulas(d.polo)+'</tr>';}).join('');
 const tot={paga:sum(acc,'paga'),meta:sum(acc,'meta')},tt=k=>sum(data,k);
 document.getElementById('polo-table').innerHTML='<thead><tr>'+['','Polo','Matrículas','Pagaram<small>inclui quem pagou e cancelou</small>','Sem pagamento<small>só ativos</small>','Cancelados','Conversão<small>pagaram sobre matrículas</small>','Recepção pendente<small>ninguém falou com o aluno</small>','Retornos atrasados','Promessas vencidas'].map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+rows+'<tr class="tr-tot"><td></td><td><strong>Rede</strong></td><td>'+tt('total')+'</td><td>'+tt('paga')+'</td><td>'+tt('naoPaga')+'</td><td>'+tt('cancel')+'</td><td>'+(tt('total')?Math.round(tt('cohortPaid')/tt('total')*100)+'%':'')+'</td>'+posVendaCelulas(null)+'</tr></tbody>';
}

;
const crm={open:false,dirty:false,edit:null,visible:[],page:0,saving:false,requestId:null,requestBody:null,historyToken:0};
const $c=id=>document.getElementById('crm-'+id);
function crmToday(){return new Intl.DateTimeFormat('sv-SE',{timeZone:dashboardSession?.zone||'America/Rio_Branco',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());}
function crmState(r){return crmStates[r._key]||Core.empty();}
// 'Não concluiu o ensino médio' não está apto: sai das listas de trabalho junto com os cancelados (02/12/2026)
function crmCancelled(r){const st=crmState(r).status;return Core.cancelled(r)||st==='Cancelado'||st==='Não concluiu o ensino médio';}
function crmMatches(r,type,range,mode){
 if(type==='cancel')return crmCancelled(r);
 if(crmCancelled(r))return false;
 return Core.metric(r,type,range,mode);
}
function changeCRMStatusFilter(){if($c('status').value==='Cancelado'){$c('payment').value='cancel';$c('period').value='all';$c('priority').value='';}filterCRM();}
function paymentLabel(r){return (r._missing?'Ausente do relatório, ':'')+(Core.paid(r)?'Pago':'Não pago')+(crmState(r).status==='Cancelado'&&!Core.cancelled(r)?', cancelado no acompanhamento (ativo no relatório)':Core.cancelled(r)?', cancelado no relatório':', ativo');}
function contactTag(s){return '<span class="crm-tag crm-s'+Core.statuses.indexOf(s.status)+'">'+esc(s.status)+'</span>';}
function messageCRM(text){$c('message').textContent=text;const note=$c('editor-message');if(note)note.textContent=text;}
function promiseSituation(r,today){const date=crmState(r).promised;if(!date||!Core.dateValid(date))return '';return Core.paid(r)?'paid':date<today?'overdue':'pending';}
function changePromiseFilter(){
 if($c('promise-month').value||$c('promise-state').value){
  if(!$c('promise-state').value)$c('promise-state').value='all';
  // A data consultada é a promessa, não a entrada da matrícula ou do pagamento.
  $c('period').value='all';$c('payment').value='total';$c('priority').value='';
 }
 filterCRM();
}
function drawPromiseSummary(rows,today){
 const month=$c('promise-month').value,active=month||$c('promise-state').value,el=$c('promise-summary');
 el.hidden=!active;if(!active){el.textContent='';return;}
 const counts={pending:0,overdue:0,paid:0};rows.forEach(r=>{const state=promiseSituation(r,today);if(state)counts[state]++;});
 const total=counts.pending+counts.overdue+counts.paid;
 const label=month?new Intl.DateTimeFormat('pt-BR',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(month+'-01T12:00:00Z')):'todos os meses';
 el.textContent=total+' matrículas com promessa para '+label+': '+counts.pending+' aguardando, '+counts.overdue+' vencidas e '+counts.paid+' já pagas. Totais conforme os demais filtros; a situação da promessa selecionada filtra a lista abaixo. Pagamento conforme o relatório sincronizado.';
}
function openCRM(tipo,all=false){
  if(dataBusy)return;
  if(!dashboardSession){alert('Carregue os dados pelo aplicativo publicado primeiro.');return;}
  crm.open=true;crm.page=0;$c('period').value=all?'all':'selected';['academic','credit','due','promise-month','promise-state'].forEach(id=>$c(id).value='');$c('payment').value=tipo;$c('search').value='';$c('status').value='';$c('priority').value='';
  const polos=[...new Set([...rawRows,...missingRows].map(getPoloKey))].sort();
  $c('polo').innerHTML='<option value="TODOS">Todos dentro do filtro principal</option>'+polos.map(p=>'<option value="'+esc(p)+'">'+esc(cap(p))+'</option>').join('');
  drawCRM();if(!$c('dialog').open)$c('dialog').showModal();
}
async function closeCRM(){if(crm.saving)return;if(crm.dirty&&!(await caixa('Descartar alterações não salvas?',{titulo:'Alterações não salvas',ok:'Descartar',cancelar:'Continuar editando',perigo:true})))return;crm.open=false;crm.dirty=false;crm.edit=null;crm.historyToken++;$c('dialog').close();}
$c('dialog').addEventListener('cancel',e=>{e.preventDefault();closeCRM();});
window.addEventListener('beforeunload',e=>{if(crm.dirty){e.preventDefault();e.returnValue='';}});
function filterCRM(){crm.page=0;drawCRM(false);}
function crmPage(d){crm.page+=d;drawCRM(false);}
function drawCRM(resetEditor=true){
  if(!crm.open)return;
  const tipo=$c('payment').value, query=$c('search').value.trim().toLocaleLowerCase('pt-BR'),polo=$c('polo').value,status=$c('status').value,priority=$c('priority').value;
  const days=Math.max(1,Math.min(3650,Number($c('days').value)||7)),today=crmToday();
  const all=tipo==='cancel'||$c('period').value==='all'||['today','late','welcome','idle','promise','welcome_done','unrecorded','promise_pending','promise_today','welcome_attempt','welcome_sched','rec_check','atendidos'].includes(priority);
  const base=(tipo==='cancel'?[...rawRows,...missingRows]:tipo==='missing'?missingRows:rawRows).filter(r=>scope(r)&&crmMatches(r,tipo,all?{from:null,to:null}:getDateRange(),filterMode()));
  const promiseMonth=$c('promise-month').value,promiseState=$c('promise-state').value;
  const matching=base.filter(r=>{
    const s=crmState(r);
    if((promiseMonth||promiseState)&&!promiseSituation(r,today))return false;
    if(promiseMonth&&!s.promised.startsWith(promiseMonth+'-'))return false;
    if(polo!=='TODOS'&&getPoloKey(r)!==polo)return false;
    if(window.FG&&!FG.okAcomp(r))return false;
    if(query&&!((r.NOME||'')+' '+(r.CODIGO_ALUNO||'')+' '+r._key).toLocaleLowerCase('pt-BR').includes(query))return false;
    if(!matchesLabels(r,today))return false;
    if(status&&s.status!==status)return false;
    if(['welcome_done','unrecorded','promise_pending','promise_today','welcome_attempt','welcome_sched','rec_check','atendidos'].includes(priority)&&!postSaleMatch(r,priority,today))return false;
    if(priority==='welcome'&&!postSaleMatch(r,'welcome',today))return false;
    if(priority==='promise'&&!promiseLate(r,today))return false;
    if(priority==='new'&&s.status!=='Não contatado')return false;
    if(['today','late'].includes(priority)&&Core.due(s,today)!==priority)return false;
    if(priority==='idle'&&(r._missing||Core.paid(r)||Core.cancelled(r)||!Core.idle(s,today,days)))return false;
    return true;
  });
  drawPromiseSummary(matching,today);
  crm.visible=matching.filter(r=>!promiseState||promiseState==='all'||promiseSituation(r,today)===promiseState).sort((a,b)=>($c('order').value==='priority'?Core.priority(crmState(a),crmState(b),today):0)||(a.NOME||'').localeCompare(b.NOME||'','pt-BR'));
  const pages=Math.max(1,Math.ceil(crm.visible.length/50));crm.page=Math.max(0,Math.min(pages-1,crm.page));
  $c('context').textContent=(tipo==='cancel'?'Cancelados no relatório ou no acompanhamento, toda a campanha':all?'Toda a campanha, sem cancelados':periodLabel()+', sem cancelados')+', '+document.getElementById('f-polo').selectedOptions[0].textContent;
  $c('count').textContent=crm.visible.length+' alunos encontrados';
  if(typeof syncCRMView==='function')syncCRMView();
  $c('page').textContent='Página '+(crm.page+1)+' de '+pages;
  $c('rows').innerHTML=crm.visible.slice(crm.page*50,crm.page*50+50).map((r,i)=>{
    const s=crmState(r),due=Core.due(s,today),label=due==='late'?' (atrasado)':due==='today'?' (hoje)':'';
    return '<tr class="linha-abre" tabindex="0" title="Abrir a ficha" onclick="if(!event.target.closest(\'a,button\'))editCRM('+(crm.page*50+i)+')" onkeydown="if(event.key===\'Enter\'&&event.target===this)editCRM('+(crm.page*50+i)+')"><td><strong>'+esc(r.NOME)+'</strong><br>'+esc(r.CODIGO_ALUNO||r._key)+'</td><td>'+esc(r.NOME_DO_CURSO)+'<br>'+esc(r.NOME_DO_POLO)+'</td><td>'+situacaoCelula(r,s,today)+'</td><td>'+esc(displayDate(s.lastContact))+'</td><td style="color:'+(due==='late'?'var(--r)':due==='today'?'var(--o)':'inherit')+'">'+esc(displayDate(s.nextContact)+label)+'</td><td><button class="btn btn-sm btn-gh" onclick="editCRM('+ (crm.page*50+i)+')">Atender</button></td></tr>';
  }).join('')||'<tr><td colspan="6">Nenhum aluno encontrado com estes filtros.</td></tr>';
  if(resetEditor&&!crm.edit)$c('editor').hidden=true;
}
async function editCRM(index){
  if(crm.saving)return;if(crm.dirty&&!(await caixa('Descartar alterações não salvas?',{titulo:'Alterações não salvas',ok:'Descartar',cancelar:'Continuar editando',perigo:true})))return;
  const r=crm.visible[index];crm.edit=r;crm.lastIndex=index;crm.dirty=false;crm.requestId=null;crm.requestBody=null;
  const token=++crm.historyToken;messageCRM('Carregando histórico...');$c('editor').hidden=true;
  try{const history=await rpc('getHistory',r._key);if(token!==crm.historyToken||!crm.open)return;
    if(history.length)crmStates[r._key]=history[0].state;else delete crmStates[r._key];
    drawEditor(r,history);messageCRM('');
  }catch(e){if(token===crm.historyToken)messageCRM(e.message);}
}
function drawEditor(r,history){
  const s=crmState(r);crm.editVersion=s.version;
  $c('editor').hidden=false;
  $c('editor').innerHTML='<div class="ficha-topo"><button class="btn btn-gh drawer-close" onclick="cancelEditCRM()">Fechar ficha (Esc)</button></div><h3 tabindex="-1">'+esc(r.NOME)+'</h3>'+studentLabels(r)+fichaDados(r)+
    lastNotePreview(history)+'<h4 class="ficha-secao">Registrar atendimento</h4>'+botoesRapidos()+'<div id="crm-editor-message" role="status" aria-live="polite"></div><form id="crm-form"><div class="crm-bar crm-status-bar"><label class="crm-status-field">Situação do aluno<select id="crm-edit-status">'+Core.statuses.map(v=>'<option value="'+esc(v)+'"'+(v===s.status?' selected':'')+'>'+esc(v==='Contato inexistente'?'Número inexistente':v)+'</option>').join('')+'</select></label></div><div class="crm-bar"><label>Último contato<input type="date" id="crm-last" max="'+crmToday()+'" value="'+esc(s.lastContact)+'"></label><label>Próximo contato<input type="date" id="crm-next" value="'+esc(s.nextContact)+'"></label></div>'+followupFields(s)+'<label>Observações (atualize a cada atendimento)<textarea id="crm-notes" maxlength="6000" placeholder="O que foi conversado, combinado ou descoberto sobre o aluno">'+esc(s.notes)+'</textarea></label><div class="crm-bar crm-save-bar"><button type="submit" id="crm-save" class="btn">Salvar atendimento</button><button type="button" class="btn btn-gh" onclick="cancelEditCRM()">Fechar</button></div></form><div id="crm-conflict"></div>'+historyHTML(history);
  $c('form').addEventListener('input',()=>{crm.dirty=true;});
  $c('form').addEventListener('submit',e=>{e.preventDefault();saveCRM();});
  $c('editor').scrollTop=0;$c('editor').querySelector('h3').focus();
}
async function cancelEditCRM(){if(crm.saving)return;if(crm.dirty&&!(await caixa('Descartar alterações não salvas?',{titulo:'Alterações não salvas',ok:'Descartar',cancelar:'Continuar editando',perigo:true})))return;crm.dirty=false;crm.edit=null;crm.historyToken++;$c('editor').hidden=true;messageCRM('');}
async function saveCRM(){
  if(crm.saving||!crm.edit)return;
  let draft;try{draft=Core.draft({status:$c('edit-status').value,notes:$c('notes').value,lastContact:$c('last').value,nextContact:$c('next').value,welcome:$c('welcome').value,outcome:$c('outcome').value,promised:$c('promised').value,event:$c('event').value},crmToday());if(draft.outcome==='Prometeu pagamento'&&!draft.promised)throw Error('Informe a data prometida de pagamento.');if(draft.promised&&draft.promised<crmToday()&&draft.promised!==(crmState(crm.edit).promised||''))throw Error('A data que o aluno prometeu pagar não pode ser no passado.');if(draft.event==='contact'&&!draft.lastContact)throw Error('Informe a data do contato');}catch(e){messageCRM(e.message);return;}
  const body=JSON.stringify({key:crm.edit._key,version:crm.editVersion,draft});
  if(body!==crm.requestBody){crm.requestId=crypto.randomUUID();crm.requestBody=body;}
  crm.saving=true;crm.dirty=true;$c('form').querySelectorAll('input,select,textarea,button').forEach(e=>e.disabled=true);messageCRM('Salvando...');
  try{
    if(crm.irProximo){const p=crm.visible.indexOf(crm.edit);adiantarHistorico(p>=0?crm.visible[p+1]?._key:null);}
    const result=await rpc('saveContact',{...JSON.parse(body),requestId:crm.requestId});
    if(!result.ok){
      crmStates[crm.edit._key]=result.state;crm.conflict=result.state;
      $c('conflict').innerHTML='<div class="crm-conflict">Outro colaborador salvou uma alteração. Seu rascunho permanece no formulário. Compare antes de salvar uma nova versão.<br><br>Registro atual: '+esc(result.state.author)+', '+esc(histWhen(result.state.updatedAt))+'<br>Situação: '+esc(result.state.status)+'<br>Último contato: '+esc(histValue('d',result.state.lastContact))+'<br>Retorno: '+esc(result.state.nextContact)+'<br>'+esc(result.state.notes)+'<br><br><button class="btn btn-gh btn-sm" type="button" onclick="reviewConflictCRM()">Revisei: manter meu rascunho para uma nova versão</button></div>';
      messageCRM('Conflito detectado. Nenhuma alteração sua foi gravada.');
    }else{
      crmStates[crm.edit._key]=result.state;crm.editVersion=result.state.version;crm.dirty=false;crm.requestBody=null;if(typeof acceptLocalFollowup==='function')acceptLocalFollowup();
      $c('conflict').innerHTML='';drawCRM(false);setTimeout(()=>{if(snapshot&&dashboardSession)renderAll();},400);const savedName=crm.edit.NOME,savedKey=crm.edit._key;crm.dirty=false;crm.edit=null;crm.historyToken++;$c('editor').hidden=true;
      messageCRM('Atendimento de '+savedName+' salvo e compartilhado com a equipe.');crm.saving=false;proximoAluno(savedKey); // já salvou: sem isto a próxima ficha não abria
    }
  }catch(e){messageCRM('Não foi possível confirmar o salvamento: '+e.message+' Seu rascunho foi mantido. Tente salvar novamente.');}
  finally{crm.saving=false;if($c('form'))$c('form').querySelectorAll('input,select,textarea,button').forEach(e=>e.disabled=false);}
}
function reviewConflictCRM(){crm.editVersion=crm.conflict.version;crm.requestBody=null;$c('conflict').textContent='Rascunho mantido. Ajuste o texto para incorporar as duas alterações e clique em Salvar atendimento.';messageCRM('Revisão habilitada; nada salvo ainda.');}
function exportCRM(format="xlsx"){
  const data=crm.visible.map(r=>{const s=crmState(r);return {'Nome':r.NOME,'Matrícula':r.CODIGO_ALUNO,'Chave':r._key,'Curso':r.NOME_DO_CURSO,'Polo':r.NOME_DO_POLO,'Situação':paymentLabel(r),'Telefone':r.CELULAR||r.TELEFONE,'Indicação de nota':Core.academicNote(r)?'Sim':'Sem indicação no relatório','Aproveitamento':r._credit===true?'S':r._credit===false?'N':'Não informado','Último acesso':r._lastAccess||'','Vencimento previsto':Core.dueState(r,crmToday())==='na'?'':Core.expectedDue(r)||'','Situação vencimento previsto':Core.dueState(r,crmToday()),'Data matrícula':r.DATA_MATRICULA,'Data pagamento':r.DATA_PRIMEIRA_MENSALIDADE_COBRADA_PAGA,'Recepção':s.welcome,'Resultado contato':s.outcome,'Pagamento prometido':s.promised,'Status':s.status,'Observações':s.notes,'Último contato':s.lastContact,'Próximo contato':s.nextContact,'Última alteração por':s.author,'Atualizado em':s.updatedAt};});
  if(!data.length){messageCRM('Nenhum aluno para exportar.');return;}
  if(format==='csv'){
    const cell=v=>'"'+String(v??'').replace(/^[=+@-]/,"'$&").replace(/"/g,'""')+'"';
    const keys=Object.keys(data[0]);const csv='\ufeff'+[keys.map(cell).join(';'),...data.map(r=>keys.map(k=>cell(r[k])).join(';'))].join('\r\n');
    const a=document.createElement('a'),url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));a.href=url;a.download='acompanhamento_'+crmToday()+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);return;
  }
  const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(data),'Acompanhamento');XLSX.writeFile(wb,'acompanhamento_'+crmToday()+'.xlsx');
}

function followupFields(s){const select=(id,label,values,value)=>'<label>'+label+'<select id="crm-'+id+'">'+values.map(x=>'<option'+(x===value?' selected':'')+'>'+esc(x)+'</option>').join('')+'</select></label>';return '<div class="crm-bar">'+select('welcome','Recepção no polo',['Pendente','Tentativa sem resposta','Agendada','Concluído'],s.welcome)+select('outcome','Resultado do contato',['Não informado','Sem resposta','Conversou','Prometeu pagamento','Precisa de suporte'],s.outcome)+'<label>Data que o aluno prometeu pagar<input type="date" id="crm-promised" value="'+esc(s.promised)+'"></label><label>Tipo de registro<select id="crm-event"><option value="record_update">Atualização cadastral / anotação</option><option value="contact">Contato realizado / tentativa</option></select></label></div>';}

function matchesLabels(r,today){const academic=$c('academic').value,credit=$c('credit').value,due=$c('due').value;
 if(academic==='yes'&&!Core.academicNote(r)||academic==='no'&&Core.academicNote(r))return false;
 if(credit==='yes'&&r._credit!==true||credit==='no'&&r._credit!==false||credit==='unknown'&&r._credit!=null)return false;
 return !due||Core.dueState(r,today)===due;
}
function studentLabels(r){const tags=[];const tag=(s,c='')=>'<span class="crm-tag '+c+'">'+esc(s)+'</span>';
 if(Core.academicNote(r))tags.push(tag('Com indicação de nota','tag-academic'));
 if(r._credit===true)tags.push(tag('Com aproveitamento','tag-academic'));
 if(r._lastAccess)tags.push(tag('Último acesso ao AVA: '+r._lastAccess.split('-').reverse().join('/')));
 const dueTag=dueLabel(r);if(dueTag)tags.push(dueTag);
 return tags.length?'<div class="student-labels">'+tags.join(' ')+'</div>':'';
}

// Somente números brasileiros completos; nunca inventar DDD ou nono dígito.
function whatsappNumber(value){
 const raw=String(value||'').trim();if(!raw||!/^[+\d\s().-]+$/.test(raw))return null;
 let n=raw.replace(/\D/g,'');if(n.startsWith('0055'))n=n.slice(2);
 if((n.length===12||n.length===13)&&n.startsWith('55'))n=n.slice(2);
 const ddds=new Set('11 12 13 14 15 16 17 18 19 21 22 24 27 28 31 32 33 34 35 37 38 41 42 43 44 45 46 47 48 49 51 53 54 55 61 62 63 64 65 66 67 68 69 71 73 74 75 77 79 81 82 83 84 85 86 87 88 89 91 92 93 94 95 96 97 98 99'.split(' '));
 if(!ddds.has(n.slice(0,2))||!(/^[1-9]\d[2-9]\d{7}$/.test(n)||/^[1-9]\d9\d{8}$/.test(n)))return null;
 return '55'+n;
}
function whatsappContact(r){
 const n=whatsappNumber(r.CELULAR)||whatsappNumber(r.TELEFONE);
 return n?'<a class="btn whatsapp-contact" href="https://wa.me/'+n+'" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">Chamar no WhatsApp</a>':'<p class="crm-info">WhatsApp indisponível: confira o telefone com DDD no relatório.</p>';
}

function dueLabel(r,today=crmToday()){
 const state=Core.dueState(r,today);if(state==='na')return '';
 const date=displayDate(Core.expectedDue(r));
 const labels={overdue:['Vencido','tag-overdue'],today:['Vence hoje','tag-today'],future:['A vencer','tag-future'],unknown:['Vencimento previsto indisponível','']};
 const [label,style]=labels[state]||labels.unknown;
 return '<span class="crm-tag due-label '+style+'">'+esc(label)+(state==='unknown'?'':'<br><span>Vencimento previsto: '+esc(date)+'</span>')+'</span>';
}

;
let adminData=null,adminBusy=false;
function adminMsg(s){document.getElementById('admin-message').textContent=s;}
function closeAdmin(){if(adminBusy)return;document.getElementById('admin-secret').textContent='';document.getElementById('admin-secret').hidden=true;document.getElementById('admin-dialog').close();}
document.getElementById('admin-dialog').addEventListener('cancel',e=>{e.preventDefault();closeAdmin();});
async function openAdmin(){
 if(currentProfile?.role!=='admin')return;
 document.getElementById('admin-dialog').showModal();await loadAdmin();
}
async function loadAdmin(){
 const epoch=authEpoch;adminMsg('Carregando...');try{const result=await edge('manage-users',{action:'list'});if(epoch!==authEpoch)return;adminData=result;drawAdmin();adminMsg('');}catch(e){adminMsg(e.message);}
}
const adminExpanded=new Set();
function adminSection(id,title,body){return '<details class="admin-section" data-admin-section="'+id+'" '+(adminExpanded.has(id)?'open':'')+'><summary>'+title+'<span class="section-toggle" aria-hidden="true"></span></summary><div class="admin-section-body">'+body+'</div></details>';}
function goalFields(g={}){return '<label>Bronze<input name="bronze" type="number" min="1" max="1000000" step="1" value="'+(g.bronze??'')+'" placeholder="Opcional"></label><label>Prata<input name="silver" type="number" min="1" max="1000000" step="1" value="'+(g.silver??'')+'" placeholder="Opcional"></label><label>Ouro<input name="gold" type="number" min="0" max="1000000" step="1" value="'+(g.target??0)+'" required></label>';}
function drawAdmin(){
 const root=document.getElementById('admin-body'),users=adminData.users;
 root.querySelectorAll('[data-admin-section]').forEach(e=>{if(e.hasAttribute('open'))adminExpanded.add(e.dataset.adminSection);else adminExpanded.delete(e.dataset.adminSection);});
 const accounts='<div class="admin-grid"><section><p class="context">Cada pessoa usa sua própria conta. Administradores veem todos os polos.</p><div class="account-bar"><button class="btn" onclick="editUser()">Novo usuário</button><button class="btn btn-gh" onclick="loadAdmin()">Atualizar</button></div>'+users.map((u,i)=>'<div class="account-bar"><span><strong>'+esc(u.name)+'</strong><br>'+esc(u.email)+'<br>'+esc((u.role==='admin'?'Administrador':'Colaborador')+', '+(u.active?'ativo':'desativado')+(u.must_change_password?', precisa trocar a senha':''))+'</span><button class="btn btn-gh btn-sm" onclick="editUser('+i+')" '+(u.id===currentProfile.id?'disabled':'')+'>Editar</button><button class="btn btn-gh btn-sm" onclick="resetUser('+i+')" '+(u.id===currentProfile.id||!u.active?'disabled':'')+'>Nova senha provisória</button><button class="btn btn-gh btn-sm delete-access" onclick="confirmDeleteUser('+i+')" '+(u.id===currentProfile.id?'disabled':'')+'>Excluir acesso</button></div>').join('')+'</section><section id="admin-editor"><p>Selecione Novo usuário ou Editar.</p></section></div>';
 const goals='<p class="context">A meta geral soma os polos. Ouro mantém a meta atual; bronze e prata são opcionais e devem ficar em ordem crescente.</p><button class="btn" onclick="editNewPolo()">Adicionar polo</button><div id="new-polo-editor"></div>'+snapshot.polos.map(p=>{const g=snapshot.goals.find(g=>g.polo_id===p.id)||{version:0,target:0};return '<form class="admin-goal" onsubmit="saveGoal(event,\''+esc(p.id)+'\','+g.version+')"><strong>'+esc(p.short_name)+'</strong>'+goalFields(g)+'<button class="btn btn-gh">Salvar metas</button></form>';}).join('');
 const imports=adminData.imports.map(b=>'<p class="context">'+esc(b.imported_at)+', '+esc(b.campaign_id)+', '+b.result.rows+' linhas, '+b.result.new+' novos, '+b.result.became_paid+' passaram a pagos, '+b.result.missing+' ausentes</p>').join('')||'<p>Nenhuma importação.</p>';
 const audit=adminData.audit.map(a=>'<p class="context">'+esc(histWhen(a.created_at))+', '+esc(users.find(u=>u.id===a.actor_id)?.name||a.actor_id)+': '+esc(a.action)+' em '+esc(a.target_id)+'</p>').join('')+'<button class="btn btn-gh" onclick="backupData()">Baixar backup dos dados e históricos</button><p class="context">Guarde em local privado. O backup contém dados pessoais; não o envie ao GitHub.</p>';
 root.innerHTML=adminSection('accounts','Acessos ('+users.length+')',accounts)+adminSection('goals','Polos e metas da '+esc(snapshot.campaign.name),goals)+adminSection('imports','Últimas 10 importações',imports)+adminSection('audit','Últimas 50 ações administrativas',audit);
}
function readGoalFields(form){const f=new FormData(form);const number=k=>f.get(k)===''?null:Number(f.get(k));const bronze=number('bronze'),silver=number('silver'),gold=number('gold');if(gold===null||![gold,bronze,silver].filter(x=>x!==null).every(x=>Number.isInteger(x)&&x>=0&&x<=1000000)||(bronze!==null&&(bronze<1||bronze>gold))||(silver!==null&&(silver<1||silver>gold))||(bronze!==null&&silver!==null&&bronze>silver))throw Error('Confira as metas: bronze até prata, prata até ouro.');return {p_bronze:bronze,p_silver:silver,p_gold:gold};}
function editNewPolo(){
 document.getElementById('new-polo-editor').innerHTML='<form id="new-polo-form"><h3>Novo polo</h3><p class="context">Use o código da coluna CODIGO_DO_POLO do relatório. Depois do cadastro, libere os acessos e sincronize o relatório completo.</p><label>Código do polo<input name="id" inputmode="numeric" pattern="[0-9]{1,30}" required></label><label>Nome completo<input name="name" maxlength="200" required></label><label>Nome curto exclusivo<input name="short_name" maxlength="80" required></label><label>Estado<select name="region">'+['AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO'].map(r=>'<option>'+r+'</option>').join('')+'</select></label><div class="new-polo-goals">'+goalFields()+'</div><button class="btn">Cadastrar polo</button><button class="btn btn-gh" type="button" onclick="document.getElementById(\'new-polo-editor\').innerHTML=\'\'">Cancelar</button></form>';
 document.getElementById('new-polo-form').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,f=new FormData(form);await adminAction(async()=>{const {error}=await db.rpc('create_polo',{p_id:f.get('id').trim(),p_name:f.get('name').trim(),p_short_name:f.get('short_name').trim(),p_region:f.get('region'),p_campaign:snapshot.campaign.id,...readGoalFields(form)});if(error)throw error;await fetchData();if(!snapshot)throw Error('Polo salvo. Entre novamente para atualizar a tela.');await loadAdmin();adminMsg('Polo cadastrado. Libere os acessos em Acessos e sincronize o relatório completo para trazer os alunos.');});};
}

function editUser(index){
 const u=index===undefined?null:adminData.users[index],assigned=adminData.memberships.filter(m=>m.user_id===u?.id).map(m=>m.polo_id);
 document.getElementById('admin-editor').innerHTML='<h3>'+(u?'Editar conta':'Cadastrar conta')+'</h3><form id="user-form"><label>Nome<input name="name" maxlength="120" value="'+esc(u?.name||'')+'" required></label><label>E-mail<input name="email" type="email" value="'+esc(u?.email||'')+'" '+(u?'disabled':'required')+'></label><label>Perfil<select name="role"><option value="collaborator">Colaborador</option><option value="admin" '+(u?.role==='admin'?'selected':'')+'>Administrador (todos os polos)</option></select></label><p class="context">Selecione os polos do colaborador. Administradores têm acesso a todos.</p><div class="admin-polos">'+snapshot.polos.map(p=>'<label><input type="checkbox" name="polos" value="'+esc(p.id)+'" '+(assigned.includes(p.id)?'checked':'')+'> '+esc(p.short_name)+'</label>').join('')+'</div>'+(u?'<label><input type="checkbox" name="active" '+(u.active?'checked':'')+'> Conta ativa</label>':'')+'<button class="btn">'+(u?'Salvar alterações':'Criar e gerar senha provisória')+'</button></form>';
 document.getElementById('user-form').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,f=new FormData(form);await adminAction(async()=>{const b={action:u?'edit':'create',id:u?.id,version:u?.version,name:f.get('name'),email:f.get('email'),role:f.get('role'),polos:f.getAll('polos'),active:f.has('active')};const result=await edge('manage-users',b);await loadAdmin();showTemporary(result);adminMsg('Cadastro salvo.');});};
}
function showTemporary(r){if(!r.temporary_password)return;const e=document.getElementById('admin-secret');e.hidden=false;e.textContent='Acesso criado para '+r.email+'\nSenha provisória: '+r.temporary_password+'\nExpira em 24 horas. Copie e entregue de forma privada à pessoa. Ao fechar este painel, a senha deixa de ser exibida.';}
async function adminAction(fn){if(adminBusy)return;adminBusy=true;document.getElementById('admin-body').inert=true;adminMsg('Salvando...');try{await fn();}catch(e){adminMsg(e.message);}finally{adminBusy=false;document.getElementById('admin-body').inert=false;}}
async function resetUser(i){const u=adminData.users[i];if(!(await caixa('Gerar nova senha provisória para '+u.name+'? O acesso atual será bloqueado até a troca.',{titulo:'Nova senha provisória',ok:'Gerar senha'})))return;await adminAction(async()=>{const r=await edge('manage-users',{action:'reset',id:u.id});await loadAdmin();showTemporary(r);adminMsg('Senha provisória gerada.');});}
async function saveGoal(e,polo,version){e.preventDefault();const form=e.currentTarget;await adminAction(async()=>{const {error}=await db.rpc('save_goal_tiers',{p_campaign:snapshot.campaign.id,p_polo:polo,p_version:version,...readGoalFields(form)});if(error)throw error;await fetchData();if(!snapshot)throw Error('Metas salvas. Entre novamente para atualizar a tela.');await loadAdmin();adminMsg('Metas salvas. Os demais usuários verão os valores ao atualizar os dados.');});}
async function allRows(table){let result=[],offset=0;for(;;){let q=db.from(table).select('*');const orders={students:['campaign_id','inscription_id'],followups:['campaign_id','inscription_id'],goals:['campaign_id','polo_id'],user_polos:['user_id','polo_id']};for(const col of orders[table]||['id'])q=q.order(col);const {data,error}=await q.range(offset,offset+499);if(error)throw error;result.push(...data);if(data.length<500)return result;offset+=500;}}
async function backupData(){await adminAction(async()=>{const data={format:'uniasselvi-backup-v1',exported_at:new Date().toISOString()};for(const table of ['campaigns','polos','goals','students','followups','contact_history','profiles','user_polos','import_batches','admin_audit'])data[table]=await allRows(table);data.profiles.forEach(p=>{delete p.password_op;delete p.password_op_at;});const a=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));a.href=url;a.download='backup-dashboard-'+localToday()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);adminMsg('Backup baixado. Contas de autenticação e senhas não fazem parte deste arquivo.');});}
const drawAdminBase=drawAdmin;
drawAdmin=function(){drawAdminBase();document.getElementById('admin-body').insertAdjacentHTML('afterbegin',adminSection('campaign','Campanhas e prazos','<p class="context">A meta geral é a soma das metas dos polos. Uma nova campanha mantém os dados e históricos anteriores separados.</p><div class="account-bar"><button class="btn btn-gh" onclick="editCampaign(false)">Editar campanha atual</button><button class="btn btn-gh" onclick="editCampaign(true)">Nova campanha</button></div><div id="campaign-editor"></div>'));};
function editCampaign(fresh){const c=fresh?{id:'',name:'',starts_on:'',ends_on:'',payment_ends_on:'',version:0,include_cancelled_paid_in_goal:true}:snapshot.campaign;
 document.getElementById('campaign-editor').innerHTML=`<form id="campaign-form"><label>Semestre (ex.: 2027.1)<input name="id" value="${esc(c.id)}" pattern="[0-9]{4}\\.[12]" required ${fresh?'':'readonly'}></label><label>Nome<input name="name" value="${esc(c.name)}" maxlength="120" required></label><label>Início das matrículas<input type="date" name="start" value="${esc(c.starts_on)}" required></label><label>Fim das matrículas<input type="date" name="end" value="${esc(c.ends_on)}" required></label><label>Prazo final dos pagamentos<input type="date" name="payment" value="${esc(c.payment_ends_on)}" required></label><label><input type="checkbox" name="cancelled" ${c.include_cancelled_paid_in_goal?'checked':''}> Contar cancelados pagos na meta (o total de pagos continua incluindo todos)</label><button class="btn">Salvar campanha</button></form>`;
 document.getElementById('campaign-form').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.currentTarget);await adminAction(async()=>{const id=f.get('id');const {error}=await db.rpc('save_campaign',{p_id:id,p_name:f.get('name'),p_start:f.get('start'),p_end:f.get('end'),p_payment_end:f.get('payment'),p_version:c.version,p_include_cancelled:f.has('cancelled')});if(error)throw error;await fetchData();document.getElementById('f-campaign').value=id;await fetchData();drawAdmin();adminMsg(fresh?'Campanha criada. Preencha as metas dos polos. Antes de sincronizar o relatório novo, altere CAMPAIGN_ID nas propriedades do Apps Script para '+id+'.':'Campanha atualizada.');});};
}

function confirmDeleteUser(i){
 const u=adminData.users[i];if(!u||u.id===currentProfile.id||adminBusy)return;
 document.getElementById('admin-editor').innerHTML='<h3>Excluir acesso</h3><p class="context">Excluir o acesso de <strong>'+esc(u.name)+'</strong> ('+esc(u.email)+')? A conta sairá desta lista e não poderá acessar o dashboard. Os atendimentos e a identificação do autor serão preservados. O cadastro será mantido para preservar o histórico, e o e-mail continuará reservado.</p><form id="delete-access-form"><label>Digite delete para confirmar<input name="confirmation" autocomplete="off" spellcheck="false" required pattern="delete"></label><button class="btn delete-access" type="submit">Confirmar exclusão</button><button class="btn btn-gh" type="button" onclick="drawAdmin()">Cancelar</button></form>';
 document.getElementById('delete-access-form').onsubmit=async e=>{e.preventDefault();const confirmation=new FormData(e.currentTarget).get('confirmation');if(confirmation!=='delete'){adminMsg('Digite delete exatamente para confirmar.');return;}await adminAction(async()=>{await edge('manage-users',{action:'delete',id:u.id,version:u.version,confirmation});await loadAdmin();adminMsg('Acesso excluído. Histórico de atendimentos preservado.');});};
 document.getElementById('admin-editor').scrollIntoView({behavior:'smooth',block:'nearest'});
}

;
/* Interface de acompanhamento. A autorização continua no Supabase. */
function metricIcon(type){const paths={"total": "M22 9L12 5L2 9l10 4zv6 M6 10.6V16a6 3 0 0 0 12 0v-5.4", "ativos": "M8 7a4 4 0 1 0 8 0a4 4 0 0 0-8 0M6 21v-2a4 4 0 0 1 4-4h4m1 4l2 2l4-4", "paga": "M5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16l-3-2l-2 2l-2-2l-2 2l-2-2z M14 8h-2.5a1.5 1.5 0 0 0 0 3h1a1.5 1.5 0 0 1 0 3H10m2 0v1.5m0-9V8", "naoPaga": "M12 9v4m-1.637-9.409L2.257 17.125a1.914 1.914 0 0 0 1.636 2.871h16.214a1.914 1.914 0 0 0 1.636-2.87L13.637 3.59a1.914 1.914 0 0 0-3.274 0M12 16h.01", "cancel": "M8 7a4 4 0 1 0 8 0a4 4 0 0 0-8 0M6 21v-2a4 4 0 0 1 4-4h3.5m8.5 7l-5-5m0 5l5-5", "meta": "M11 12a1 1 0 1 0 2 0a1 1 0 1 0-2 0 M12 7a5 5 0 1 0 5 5 M13 3.055A9 9 0 1 0 20.941 11 M15 6v3h3l3-3h-3V3zm0 3l-3 3", "conv": "M4 19h16M4 15l4-6l4 2l4-5l4 4", "faltam": "M6.5 7h11M6 20v-2a6 6 0 1 1 12 0v2a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1 M6 4v2a6 6 0 1 0 12 0V4a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1", "metaT": "M5 5a5 5 0 0 1 7 0a5 5 0 0 0 7 0v9a5 5 0 0 1-7 0a5 5 0 0 0-7 0zm0 16v-7", "polosPag": "m8 9l5 5v7H8v-4m0 4H3v-7l5-5m1 1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17h-8m0-14v.01M17 7v.01M17 11v.01M17 15v.01", "destaque": "M8 21h8m-4-4v4M7 4h10m0 0v8a5 5 0 0 1-10 0V4M3 9a2 2 0 1 0 4 0a2 2 0 1 0-4 0m14 0a2 2 0 1 0 4 0a2 2 0 1 0-4 0"};return '<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="'+(paths[type]||paths.total)+'"/></svg>';}
function promiseLate(r,t){const s=crmState(r);return !r._missing&&!crmCancelled(r)&&!Core.paid(r)&&!!s.promised&&s.promised<t;}
function renderWorkspace(data){
 const one=data.length===1,restricted=snapshot.polos.length===1&&currentProfile.role!=='admin';
 document.getElementById('content').classList.toggle('single-polo',one);
 document.getElementById('f-polo').hidden=restricted;document.getElementById('f-regiao').hidden=restricted;for(const id of ['f-polo','f-regiao']){const label=document.getElementById(id).previousElementSibling;if(label?.classList.contains('fl'))label.hidden=restricted;}
 if(restricted)document.getElementById('session-label').textContent=currentProfile.name+', polo '+snapshot.polos[0].name;
 renderPostSale();
}
const postSaleColumns=[['welcome_done','RECEPÇÃO REALIZADA'],['welcome_sched','RECEPÇÃO AGENDADA'],['welcome','RECEPÇÃO PENDENTE'],['today','RETORNOS HOJE'],['late','RETORNOS VENCIDOS'],['promise_today','PROMESSAS HOJE'],['promise','PROMESSAS VENCIDAS']];
function postSaleMatch(r,key,today){
 if(r._missing||crmCancelled(r))return false;
 const s=crmState(r);
 if(key==='welcome_done')return s.welcome==='Concluído';
 if(key==='welcome_sched')return s.welcome==='Agendada';
 if(key==='welcome')return s.welcome==='Pendente'&&s.status!=='Contato inexistente';
 if(key==='welcome_attempt')return s.welcome==='Tentativa sem resposta'&&s.status!=='Contato inexistente';
 if(key==='today')return Core.due(s,today)==='today';
 if(key==='promise_today')return !Core.paid(r)&&s.promised===today;
 if(key==='unrecorded')return !crmStates[r._key];
 if(key==='late')return Core.due(s,today)==='late';
 if(key==='promise')return promiseLate(r,today);
 if(key==='promise_pending')return !Core.paid(r)&&!!s.promised;
 return false;
}
async function openPostSale(key,index){
 if(dataBusy||crm.saving)return;
 if(crm.dirty&&!(await caixa('Descartar alterações não salvas e abrir esta lista?',{titulo:'Alterações não salvas',ok:'Descartar',cancelar:'Continuar editando',perigo:true})))return;
 crm.dirty=false;crm.edit=null;openCRM('ativos',true);
 $c('polo').value=index<0?'TODOS':snapshot.polos[index].short_name;
 $c('priority').value=key;filterCRM();
}
function renderPostSale(){
 const t=crmToday(),rows=rawRows.filter(r=>scope(r)&&!crmCancelled(r)&&!r._missing);
 const polos=snapshot.polos.map((p,i)=>({...p,index:i})).filter(p=>scope({NOME_DO_POLO:p.name}));
 const button=(key,title,list,index,tile=false)=>{const n=list.filter(r=>postSaleMatch(r,key,t)).length,urgent=['late','promise'].includes(key)&&n>0;return '<button class="'+(tile?'post-sale-tile':'post-sale-count')+(urgent?' post-sale-urgent':'')+'" '+(n?'':'disabled')+' aria-label="'+esc(title+': '+n)+'" title="'+esc(title)+'" onclick="openPostSale(\''+key+'\','+index+')">'+(tile?'<span>'+esc(title)+'</span>':'')+'<strong>'+n+'</strong></button>';};
 if(polos.length===1){const p=polos[0];document.getElementById('work-queue').innerHTML='<div class="post-sale-polo">'+esc(cap(p.short_name))+'</div><div class="post-sale-tiles">'+postSaleColumns.map(([key,title])=>button(key,title,rows,p.index,true)).join('')+'</div>';return;}
 const line=(label,list,index)=>'<tr'+(index<0?' class="post-sale-total"':'')+'><th scope="row">'+esc(label)+'</th>'+postSaleColumns.map(([key,title])=>'<td>'+button(key,title,list,index)+'</td>').join('')+'</tr>';
 document.getElementById('work-queue').innerHTML='<div class="tw"><table class="pt"><thead><tr><th>Polo</th>'+postSaleColumns.map(([key,title])=>'<th>'+title+'</th>').join('')+'</tr></thead><tbody>'+polos.map(p=>line(cap(p.short_name),rows.filter(r=>r.CODIGO_DO_POLO===p.id),p.index)).join('')+(polos.length>1?line('Total',rows,-1):'')+'</tbody></table></div>';

}
function openQueue(key){openCRM('ativos',true);$c('priority').value=key;filterCRM();}
function compactLabels(r){let parts=[];if(Core.academicNote(r))parts.push('Indicação de nota');if(r._credit===true)parts.push('Aproveitamento');return (parts.length?'<small class="academic-line">'+esc(parts.join(', '))+'</small>':'')+'<small class="academic-line last-access">Último acesso ao AVA: '+esc(r._lastAccess?displayDate(r._lastAccess):'não informado no relatório')+'</small>'+dueLabel(r);}
function crmView(key){if(crm.edit){cancelEditCRM();if(crm.edit)return;}if(key!=='cancel'&&$c('status').value==='Cancelado')$c('status').value='';$c('payment').value=key==='welcome'?'ativos':key;$c('priority').value=key==='welcome'?'welcome':'';['academic','credit','due'].forEach(id=>$c(id).value='');filterCRM();}
function resetCRMFilters(){['search','status','priority','academic','credit','due','promise-month','promise-state'].forEach(id=>$c(id).value='');$c('polo').value='TODOS';$c('period').value='all';$c('payment').value='total';$c('order').value='priority';filterCRM();}
function syncCRMView(){const key=$c('priority').value==='welcome'?'welcome':$c('payment').value;document.querySelectorAll('[data-view]').forEach(e=>e.setAttribute('aria-pressed',String(e.dataset.view===key)));const n=['academic','credit','due','priority','promise-month','promise-state'].filter(id=>$c(id).value).length;$c('filter-count').textContent=n?'('+n+(n===1?' ativo)':' ativos)'):'';$c('polo').parentElement.hidden=snapshot.polos.length===1;$c('quick').hidden=$c('payment').value!=='naoPaga';document.querySelectorAll('[data-quick]').forEach(e=>e.setAttribute('aria-pressed',String($c(e.dataset.quick).value===e.dataset.value)));}
function rankJump(end){const el=document.getElementById('rank-scroll');if(end&&!rankExpanded&&document.getElementById('rank-rest').children.length)toggleRankMore();el.scrollTo({top:end?el.scrollHeight:0,behavior:'smooth'});}
const originalRankToggle=toggleRankMore;
toggleRankMore=function(){originalRankToggle();document.getElementById('rank-more-btn').setAttribute('aria-expanded',String(rankExpanded));if(!rankExpanded)rankJump(false);};
const originalRankRender=renderRankColab;
renderRankColab=function(rows){document.getElementById('rank-rest').innerHTML='';originalRankRender(rows);document.getElementById('rank-more-btn').setAttribute('aria-expanded',String(rankExpanded));document.getElementById('rank-rest').classList.toggle('open',rankExpanded);};
let detailPolos=[];
openModal=function(type,title){
 const operational=['total','ativos','paga','naoPaga','cancel'];let data=['meta','faltam','metaT','destaque'].includes(type)?cumulative():processData(rawRows);
 const numeric=d=>operational.includes(type)?d[type]:type==='conv'?(d.total?d.cohortPaid/d.total*100:0):type==='metaT'?d.meta:type==='faltam'?Math.max(0,d.meta-d.paga):type==='polosPag'?d.paga:(d.meta?d.paga/d.meta*100:0);
 data=[...data].sort((a,b)=>numeric(b)-numeric(a));detailPolos=data.map(d=>d.polo);const max=Math.max(...data.map(numeric),1);
 const color={total:'var(--bl)',ativos:'var(--g)',paga:'var(--y)',naoPaga:'var(--r)',cancel:'var(--r)',faltam:'var(--o)',conv:'var(--g)'}[type]||'var(--y)';
 const labels={total:'Matrículas geradas',ativos:'Matrículas ativas',paga:'1ª mensalidade paga',naoPaga:'Ativos sem pagamento',cancel:'Cancelamentos',conv:'Conversão das matrículas',meta:'Progresso da meta',faltam:'Faltam para meta',metaT:'Metas por polo',polosPag:'Polos com pagamentos',destaque:'Atingimento por polo'};
 document.getElementById('mtitle').textContent=labels[type]||title;document.getElementById('mbox').className='mbox';
 const desc=operational.includes(type)||['conv','polosPag'].includes(type)?periodLabel()+(filterMode()==='events'?', pela data de cada acontecimento':', só quem se matriculou no período'):'Acumulado da campanha';
 document.getElementById('mbody').innerHTML='<p class="context">'+esc(desc)+'</p>'+data.map((d,i)=>{if(type==='polosPag'&&!d.paga)return '';let val=operational.includes(type)?d[type]:type==='conv'?(d.total?Math.round(d.cohortPaid/d.total*100):0)+'% ('+d.cohortPaid+' de '+d.total+')':type==='metaT'?d.meta:type==='faltam'?Math.max(0,d.meta-d.paga):type==='polosPag'?d.paga:(d.meta?Math.round(d.paga/d.meta*100):0)+'% ('+d.paga+' de '+d.meta+')';const pct=['meta','conv','destaque'].includes(type)?Math.min(numeric(d),100):Math.round(numeric(d)/max*100);return '<div class="mrow detail-row"><div class="detail-info"><div class="mname">'+esc(cap(d.polo))+'</div><div class="mprog"><div class="mpb"><div class="mpf" style="width:'+pct+'%;background:'+color+'"></div></div></div></div><div class="mval" style="color:'+color+'">'+esc(val)+'</div>'+(operational.includes(type)?'<button class="btn btn-gh btn-sm" onclick="detailStudents(\''+type+'\','+i+')">Ver alunos</button>':'')+'</div>' ;}).join('');document.getElementById('modal').style.display='flex';
};
function detailStudents(type,index){const polo=detailPolos[index];closeModal();openCRM(type);$c('polo').value=polo;filterCRM();}

function displayDate(d){return d?d.split('-').reverse().join('/'):'sem data';}
function quickFilter(id,value){$c(id).value=$c(id).value===value?'':value;filterCRM();}

function crmJump(end){
 const el=$c('dialog');el.scrollTo({top:end?el.scrollHeight:0,behavior:'smooth'});
}

const rankProductionRender=renderRankColab;
renderRankColab=function(rows){
 rankProductionRender(rows);
 if(sellerProductionError)document.getElementById('rank-top').textContent='Não foi possível carregar a produção completa.';
};

;
// Consulta leve de revisões. Nunca recarrega nem descarta um rascunho automaticamente.
const updateNotice={baseline:null,newData:false,error:false,latestReport:null,busy:false,lastCheck:0};
function updateSignature(value){return value?JSON.stringify(Object.keys(value).sort().map(k=>[k,value[k]])):null;}
function reportFreshness(reportAt,now=Date.now(),hours=24){const ms=Date.parse(reportAt);if(!Number.isFinite(ms))return 'missing';return now-ms>=hours*3600000?'stale':'fresh';}
function resetUpdateNotice(){Object.assign(updateNotice,{baseline:null,newData:false,error:false,latestReport:null,busy:false,lastCheck:0});for(const id of ['update-notice','crm-update-notice']){const e=document.getElementById(id);if(e){e.hidden=true;e.textContent='';}}}
function acceptUpdateSnapshot(){updateNotice.baseline=updateSignature(snapshot?.updates);updateNotice.latestReport=snapshot?.last_synced_at;updateNotice.newData=false;updateNotice.error=false;updateNotice.lastCheck=Date.now();renderUpdateNotice();}
function acceptLocalFollowup(){
 if(snapshot?.updates){snapshot.updates.followups=String(Object.values(crmStates).reduce((sum,s)=>sum+(Number(s.version)||0),0));updateNotice.baseline=updateSignature(snapshot.updates);}
}
function renderUpdateNotice(){
 const hours=Number(window.APP_CONFIG?.reportStaleHours)||24,freshness=reportFreshness(updateNotice.latestReport||snapshot?.last_synced_at,Date.now(),hours),messages=[];
 if(!dashboardSession){resetUpdateNotice();return;}
 if(updateNotice.newData)messages.push('Há atualizações disponíveis. Clique em Atualizar dados para carregar a versão mais recente.');
 if(freshness==='stale')messages.push('O relatório está há mais de '+hours+' horas sem sincronizar. '+(currentProfile?.role==='admin'?'Sincronize a nova extração pelo Sheets.':'Solicite uma nova sincronização ao administrador.'));
 if(freshness==='missing')messages.push('Ainda não há relatório sincronizado para esta campanha.');
 const ausentes=(typeof missingRows!=='undefined'?missingRows:[]).filter(r=>scope(r)).length,base=ausentes+rawRows.filter(r=>scope(r)).length;
 if(currentProfile?.role==='admin'&&ausentes&&base&&ausentes/base>=0.1)messages.push('Atenção: '+ausentes+' alunos desta campanha não vieram no último relatório e estão escondidos dos números. Se isso não era esperado, baixe o relatório completo no sistema e sincronize de novo.');
 if(updateNotice.error)messages.push('Não foi possível verificar novas atualizações. Confira sua conexão e tente novamente.');
 for(const id of ['update-notice','crm-update-notice']){const e=document.getElementById(id);if(!e)continue;e.hidden=!messages.length;e.innerHTML=messages.length?'<div>'+messages.map(m=>'<p>'+esc(m)+'</p>').join('')+'</div>'+(updateNotice.newData?'<button class="btn btn-gh" onclick="fetchData()">Atualizar dados</button>':'')+(updateNotice.error?'<button class="btn btn-gh" onclick="checkDashboardUpdates(true)">Verificar novamente</button>':''):'';}
}
async function checkDashboardUpdates(force=false){
 if(!db||!snapshot||!dashboardSession||dataBusy||updateNotice.busy||document.hidden||(!force&&Date.now()-updateNotice.lastCheck<60000))return;
 const epoch=authEpoch,campaign=snapshot.campaign.id;updateNotice.busy=true;updateNotice.lastCheck=Date.now();
 try{const {data,error}=await db.rpc('dashboard_updates',{p_campaign:campaign});if(epoch!==authEpoch||snapshot?.campaign.id!==campaign)return;if(error)throw error;
 updateNotice.error=false;updateNotice.latestReport=data.report_at;updateNotice.newData=updateNotice.baseline!==updateSignature(data);renderUpdateNotice();
 }catch(e){if(epoch===authEpoch&&snapshot?.campaign.id===campaign){updateNotice.error=true;renderUpdateNotice();}}
 finally{if(epoch===authEpoch)updateNotice.busy=false;}
}
setInterval(()=>{if(dashboardSession&&!document.hidden){renderUpdateNotice();checkDashboardUpdates();}},120000);
window.addEventListener('focus',()=>checkDashboardUpdates());
document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkDashboardUpdates();});

// ══════ HISTÓRICO DE ATENDIMENTOS (linha do tempo) ══════
const HIST_FIELDS=[['status','Situação'],['welcome','Recepção'],['outcome','Resultado do contato'],['promised','Pagamento prometido'],['lastContact','Último contato'],['nextContact','Próximo retorno']];
function histWhen(v){if(!v)return 'Data não informada';const d=new Date(v);if(isNaN(d))return String(v);return d.toLocaleString('pt-BR',{timeZone:dashboardSession?.zone||'America/Rio_Branco',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});}
function histValue(k,v){if(!v)return 'não informado';if(/^\d{4}-\d{2}-\d{2}$/.test(v))return v.slice(8,10)+'/'+v.slice(5,7)+'/'+v.slice(0,4);return v;}
function lastNotePreview(history){const e=history.find(h=>h.state&&h.state.notes&&h.state.notes.trim());if(!e)return '';return '<div class="hist-preview"><span>Última observação, '+esc(histWhen(e.state.updatedAt))+', por '+esc(e.state.author||'colaborador')+'</span><p>'+esc(e.state.notes)+'</p>'+(history.length>1?'<a href="#crm-hist" onclick="document.getElementById(\'crm-hist\').scrollIntoView({behavior:\'smooth\'});return false">Ver histórico completo ('+history.length+')</a>':'')+'</div>';}
function historyHTML(history){
 if(!history.length)return '<section class="hist" id="crm-hist"><h4>Histórico de atendimentos</h4><p class="hist-empty">Nenhum atendimento registrado ainda. O primeiro que você salvar aparece aqui.</p></section>';
 return '<section class="hist" id="crm-hist"><h4>Histórico de atendimentos <span class="hist-count">'+history.length+'</span></h4><ol class="hist-list">'+history.map((e,i)=>{
  const s=e.state||{},prev=history[i+1]?.state;
  const changes=prev?HIST_FIELDS.filter(([k])=>(s[k]||'')!==(prev[k]||'')):HIST_FIELDS.filter(([k])=>s[k]&&!['Não informado','Pendente','Não contatado'].includes(s[k]));
  const noteNew=s.notes&&s.notes.trim()&&(!prev||s.notes!==prev.notes);
  return '<li class="hist-item'+(i===0?' hist-latest':'')+'"><div class="hist-head"><strong>'+esc(histWhen(s.updatedAt))+'</strong><span class="hist-author">'+esc(s.author||'Sem autor')+'</span>'+contactTag(s)+'</div>'
   +(changes.length?'<ul class="hist-changes">'+changes.map(([k,l])=>'<li><span>'+l+'</span><b>'+esc(histValue(k,s[k]))+'</b></li>').join('')+'</ul>':'')
   +(noteNew?'<blockquote class="hist-note">'+esc(s.notes)+'</blockquote>':'')
   +(!changes.length&&!noteNew?'<p class="hist-none">Registro salvo sem mudanças nos campos.</p>':'')+'</li>';
 }).join('')+'</ol></section>';
}
// ProUni ou bolsa 100% não conta como não pagante
Core.setExempt(r=>typeof crmState==='function'&&crmState(r).status==='Aluno ProUni ou com bolsa 100%');
// Esc fecha só a ficha do aluno; a lista continua aberta
(function(){const d=document.getElementById('crm-dialog');if(!d)return;d.addEventListener('cancel',e=>{const ed=$c('editor');if(ed&&!ed.hidden){e.preventDefault();cancelEditCRM();}});
 d.addEventListener('keydown',e=>{const ed=$c('editor');if(e.key==='Escape'&&ed&&!ed.hidden){e.preventDefault();e.stopPropagation();cancelEditCRM();}},true);})();

// ══════ FICHA DO ALUNO EM BLOCOS ══════
function fichaDados(r){
 const item=(l,v)=>'<div class="ficha-item"><span>'+l+'</span><strong>'+esc(v||'não informado')+'</strong></div>';
 const situacao=(r._missing?'Ausente do relatório. ':'')+(Core.cancelled(r)?'Cancelado no relatório':crmState(r).status==='Cancelado'?'Cancelado no acompanhamento':Core.paid(r)?'Matrícula efetivada: 1ª mensalidade paga':'Matrícula ainda não efetivada: falta pagar a 1ª mensalidade');
 return '<div class="ficha-situacao'+(Core.paid(r)?' ficha-pago':'')+'">'+esc(situacao)+'</div>'
  +'<h4 class="ficha-secao">Dados do aluno</h4><div class="ficha-grid">'+item('Matrícula',r.CODIGO_ALUNO)+item('Inscrição',r._key)+item('Entrou em',displayDate(Core.dateOnly(r.DATA_MATRICULA)))+item('Pagou em',r.DATA_PRIMEIRA_MENSALIDADE_COBRADA_PAGA?displayDate(Core.dateOnly(r.DATA_PRIMEIRA_MENSALIDADE_COBRADA_PAGA)):'ainda não pagou')+(r.DATA_CANCELAMENTO?item('Cancelou em',displayDate(Core.dateOnly(r.DATA_CANCELAMENTO))):'')+'</div>'
  +'<h4 class="ficha-secao">Contato</h4><div class="ficha-grid">'+item('Telefone',r.CELULAR||r.TELEFONE)+item('E-mail',r.EMAIL)+'</div>'+whatsappContact(r)
  +'<p class="ficha-autor">Este atendimento fica registrado em nome de '+esc(dashboardSession.email)+'.</p>';
}

// ══════ V2: MEU DIA, ATENDIMENTO RÁPIDO, PRÓXIMO ALUNO E WHATSAPP ══════
const MEU_DIA=[['late','Retornos atrasados','urgente'],['promise','Promessas vencidas','urgente'],['today','Retornos de hoje',''],['promise_today','Promessas para hoje',''],['welcome','Recepção pendente','']];
function renderMeuDia(){
 const el=document.getElementById('crm-meudia');if(!el||!crm.open)return;
 const t=crmToday(),polo=$c('polo').value,ativo=$c('priority').value;
 const rows=rawRows.filter(r=>scope(r)&&!r._missing&&!crmCancelled(r)&&(polo==='TODOS'||getPoloKey(r)===polo));
 const itens=MEU_DIA.map(([k,l,u])=>{const n=rows.filter(r=>postSaleMatch(r,k,t)).length;return '<button type="button" class="meudia-item'+(u&&n?' meudia-urgente':'')+(ativo===k?' meudia-ativo':'')+'" '+(n?'':'disabled')+' onclick="abrirMeuDia(\''+k+'\')"><strong>'+n+'</strong><span>'+l+'</span></button>';}).join('');
 el.innerHTML='<div class="meudia-topo"><h3>Meu dia</h3><p>Comece pelos atrasados. Clique num quadro para ver só esses alunos.</p>'+(ativo?'<button type="button" class="btn btn-gh btn-sm" onclick="abrirMeuDia(\'\')">Ver todos os alunos</button>':'')+'</div><div class="meudia-grade">'+itens+'</div>';
}
async function abrirMeuDia(key){
 if(crm.saving)return;if(crm.dirty&&!(await caixa('Descartar alterações não salvas?',{titulo:'Alterações não salvas',ok:'Descartar',cancelar:'Continuar editando',perigo:true})))return;
 const polo=$c('polo').value;crm.dirty=false;crm.edit=null;$c('editor').hidden=true;
 openCRM(key?'ativos':'total',true);$c('polo').value=polo;$c('priority').value=key;filterCRM();
}
const _drawCRMv1=drawCRM;drawCRM=function(...a){_drawCRMv1.apply(this,a);renderMeuDia();};

function proximoAluno(savedKey){
 const pos=crm.visible.findIndex(x=>x._key===savedKey),next=pos>=0?pos+1:(crm.lastIndex||0);
 const box=$c('message');if(!box||next>=crm.visible.length)return;
 const r=crm.visible[next],b=document.createElement('button');
 b.type='button';b.className='btn proximo-aluno';b.textContent='Atender o próximo: '+r.NOME;b.onclick=()=>editCRM(next);
 box.append(' ',b);
}

function preencherRapido(tipo){
 const hoje=crmToday(),amanha=Core.plus(hoje,1),set=(id,v)=>{const e=$c(id);if(e){e.value=v;}};
 set('last',hoje);set('event','contact');
 if(tipo==='naoAtendeu'){if($c('welcome').value==='Pendente')set('welcome','Tentativa sem resposta');set('outcome','Sem resposta');set('edit-status','Aguardando retorno');set('next',amanha);}
 if(tipo==='conversou'){set('outcome','Conversou');set('edit-status','Contatado');}
 if(tipo==='prometeu'){set('outcome','Prometeu pagamento');set('edit-status','Aguardando retorno');$c('promised').focus();}
 if(tipo==='suporte'){set('outcome','Precisa de suporte');set('edit-status','Retornar depois');set('next',amanha);}
 crm.dirty=true;messageCRM('Campos preenchidos. Confira, escreva a observação e salve.');$c('notes').focus();
}
function botoesRapidos(){
 return '<div class="rapido"><span>Atendimento rápido</span><div class="rapido-botoes"><button type="button" class="btn btn-gh" onclick="preencherRapido(\'naoAtendeu\')">Liguei e não atendeu</button><button type="button" class="btn btn-gh" onclick="preencherRapido(\'conversou\')">Conversei com o aluno</button><button type="button" class="btn btn-gh" onclick="preencherRapido(\'prometeu\')">Prometeu pagar</button><button type="button" class="btn btn-gh" onclick="preencherRapido(\'suporte\')">Precisa de suporte</button></div></div>';
}

function mensagemWhatsApp(r){
 const nome=String(r.NOME||'').trim().split(/\s+/)[0]||'tudo bem';
 const aluno=nome.charAt(0).toUpperCase()+nome.slice(1).toLowerCase();
 const colab=String(currentProfile?.name||'').trim().split(/\s+/)[0]||'equipe';
 const polo=cap(getPoloKey(r)||'');
 const pago=Core.paid(r);
 return 'Oi, '+aluno+'! Aqui é '+colab+', do polo UNIASSELVI '+polo+'. '+(pago?'Passando para saber como estão as primeiras aulas e se você conseguiu acessar tudo certinho. Qualquer dúvida, é só me chamar por aqui.':'Vi que a sua primeira mensalidade ainda está em aberto. Quer que eu te mande o boleto ou te ajude com alguma dúvida? Estou por aqui.');
}
whatsappContact=function(r){
 const n=whatsappNumber(r.CELULAR)||whatsappNumber(r.TELEFONE);
 if(!n)return '<p class="crm-info">WhatsApp indisponível: confira o telefone com DDD no relatório.</p>';
 return '<a class="btn whatsapp-contact" href="https://wa.me/'+n+'?text='+encodeURIComponent(mensagemWhatsApp(r))+'" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">Chamar no WhatsApp com mensagem pronta</a>';
};

// ══════ V3: DADOS EXTRAS DO RELATÓRIO, PÓS-VENDA NO RESUMO E ATUALIZAÇÃO AUTOMÁTICA ══════
const MESES={JANEIRO:1,FEVEREIRO:2,'MARÇO':3,MARCO:3,ABRIL:4,MAIO:5,JUNHO:6,JULHO:7,AGOSTO:8,SETEMBRO:9,OUTUBRO:10,NOVEMBRO:11,DEZEMBRO:12};
function vencimentoConvenio(r){
 const c=String(r._extra?.convenio||'').toUpperCase(),m=c.match(/PRIMEIRO PAGAMENTO EM ([A-ZÇ]+)/);if(!m||!MESES[m[1]])return null;
 const d=Core.dateOnly(r.DATA_MATRICULA);if(!d)return null;let y=Number(d.slice(0,4));const mes=MESES[m[1]];if(mes<Number(d.slice(5,7)))y++;
 return y+'-'+String(mes).padStart(2,'0')+'-10';
}
Core.setDue(vencimentoConvenio);
const ehProuni=r=>String(r._extra?.entrada||'').toUpperCase()==='PROUNI';
Core.setExempt(r=>ehProuni(r)||(typeof crmState==='function'&&crmState(r).status==='Aluno ProUni ou com bolsa 100%'));
async function carregarExtras(){
 if(!db||!snapshot)return;const campaign=snapshot.campaign.id,mapa=Object.create(null);let from=0;
 try{for(;;){const {data,error}=await db.from('student_extras').select('inscription_id,extra').eq('campaign_id',campaign).order('inscription_id').range(from,from+999);if(error)throw error;data.forEach(x=>mapa[x.inscription_id]=x.extra||{});if(data.length<1000)break;from+=1000;}}catch(e){console.warn('Dados extras indisponíveis',e);return;}
 [...rawRows,...missingRows].forEach(r=>{r._extra=mapa[r._key]||null;});
}
const _fetchDataV2=fetchData;
fetchData=async function(...a){await _fetchDataV2.apply(this,a);await carregarExtras();if(rawRows.length){renderAll();if(crm.open&&!crm.edit)drawCRM(false);}};
const _studentLabelsV2=studentLabels;
studentLabels=function(r){
 const extras=[];const tag=(s,c='')=>'<span class="crm-tag '+c+'">'+esc(s)+'</span>';
 if(ehProuni(r))extras.push(tag('ProUni pelo relatório','tag-prouni'));
 if(r._extra?.renegociou==='S')extras.push(tag('Renegociou a 1ª mensalidade','tag-reneg'));
 if(r._extra?.aceita_whats==='N')extras.push(tag('Não aceita WhatsApp','tag-nowhats'));
 const base=_studentLabelsV2(r);
 return extras.length?base.replace(/(<div[^>]*class="[^"]*student-labels[^"]*"[^>]*>)/,'$1'+extras.join(''))+(base.includes('student-labels')?'':'<div class="student-labels">'+extras.join('')+'</div>'):base;
};
const _fichaDadosV2=fichaDados;
fichaDados=function(r){
 const x=r._extra||{},item=(l,v)=>v?'<div class="ficha-item"><span>'+l+'</span><strong>'+esc(v)+'</strong></div>':'';
 const oferta=String(x.convenio||'').split(':')[0];
 const venc=vencimentoConvenio(r);
 const mais=item('Forma de entrada',x.entrada)+item('Oferta',oferta)+item('1º vencimento',venc?displayDate(venc):'')+item('Disciplina atual',String(x.disciplina||'').replace(/:\s*$/,''))+item('Turno',x.turno);
 return _fichaDadosV2(r).replace('<h4 class="ficha-secao">Contato</h4>',(mais?'<h4 class="ficha-secao">Matrícula</h4><div class="ficha-grid">'+mais+'</div>':'')+'<h4 class="ficha-secao">Contato</h4>');
};
function posVendaCelulas(polo){
 const t=crmToday(),idx=polo?snapshot.polos.findIndex(p=>p.short_name===polo):-1;
 const rows=rawRows.filter(r=>scope(r)&&!r._missing&&!crmCancelled(r)&&(!polo||getPoloKey(r)===polo));
 return [['welcome',''],['late','urgente'],['promise','urgente']].map(([k,u])=>{const n=rows.filter(r=>postSaleMatch(r,k,t)).length;return '<td>'+(n?'<button type="button" class="rk-acao'+(u?' rk-urgente':'')+'" onclick="openPostSale(\''+k+'\','+idx+')">'+n+'</button>':'0')+'</td>';}).join('');
}
const _renderPostSaleV2=renderPostSale;
renderPostSale=function(...a){_renderPostSaleV2.apply(this,a);const sec=document.querySelector('section.work-queue');if(sec){const varios=snapshot.polos.filter(p=>scope({NOME_DO_POLO:p.name})).length>1;sec.hidden=varios;}};
// Atualização automática: recarrega sozinho quando há dados novos e ninguém está editando
const _checkUpdatesV2=checkDashboardUpdates;
checkDashboardUpdates=async function(force=false){
 await _checkUpdatesV2(force);
 if(updateNotice.newData&&!dataBusy&&!crm.saving&&!crm.dirty&&!crm.edit){updateNotice.newData=false;await fetchData();}
};
// ══════ SITUAÇÃO DO ALUNO NA LISTA: etiquetas numa linha e detalhes embaixo ══════
function situacaoCelula(r,s,today){
 const chip=(txt,cls)=>'<span class="sit-chip '+cls+'">'+esc(txt)+'</span>';
 const curta=d=>{const x=displayDate(d);return x.length===10?x.slice(0,5):x;};
 const chips=[];
 if(r._missing)chips.push(chip('Fora do relatório','sit-neutro'));
 if(Core.cancelled(r))chips.push(chip('Cancelado','sit-neutro'));
 else if(Core.paid(r))chips.push(chip('Pagou','sit-ok'));
 else if(Core.exempt(r))chips.push(chip('ProUni ou bolsa 100%','sit-bolsa'));
 else chips.push(chip('Não pagou','sit-alerta'));
 const ds=Core.dueState(r,today),dd=Core.expectedDue(r);
 if(ds==='overdue')chips.push(chip('Venceu '+curta(dd),'sit-alerta-leve'));
 else if(ds==='today')chips.push(chip('Vence hoje','sit-atencao'));
 else if(ds==='future')chips.push(chip('Vence '+curta(dd),'sit-neutro'));
 if(s.promised&&!Core.paid(r))chips.push(chip('Prometeu pagar '+curta(s.promised),s.promised<today?'sit-alerta-leve':'sit-atencao'));
 const det=['Último acesso ao AVA: '+(r._lastAccess?displayDate(r._lastAccess):'sem registro')];
 if(Core.academicNote(r))det.push('tem nota lançada');if(r._credit===true)det.push('tem aproveitamento');
 if(r._extra?.aceita_whats==='N')det.push('não aceita WhatsApp');
 return '<div class="sit"><div class="sit-chips">'+chips.join('')+contactTag(s)+'</div><div class="sit-det">'+esc(det.join(', '))+'</div></div>';
}

// ══════ CARDS COM DETALHE: barra e números de apoio ══════
const _renderKPIsV3=renderKPIs;
renderKPIs=function(data,acc){
 _renderKPIsV3(data,acc);
 const S=k=>sum(data,k),tot=S('total'),at=S('ativos'),ca=S('cancel'),pg=S('paga'),np=S('naoPaga'),cp=S('cohortPaid'),ap=S('activePaid');
 const hoje=crmToday(),vencidos=rawRows.filter(r=>scope(r)&&!r._missing&&Core.metric(r,'naoPaga',getDateRange(),filterMode())&&Core.dueState(r,hoje)==='overdue').length;
 const pc=(a,b)=>b?Math.round(a/b*100):0;
 const barra=(partes)=>'<div class="kx-barra">'+partes.map(([v,c])=>'<span style="width:'+v+'%;background:'+c+'"></span>').join('')+'</div>';
 const linha=(itens)=>'<div class="kx-itens">'+itens.map(([n,l,c])=>'<div class="kx-item"><strong'+(c?' style="color:'+c+'"':'')+'>'+n+'</strong><span>'+l+'</span></div>').join('')+'</div>';
 const extra={
  total:barra([[pc(at,tot),'#00A6A6'],[pc(ca,tot),'#B3261E']])+linha([[at,'ativas'],[ca,'canceladas']]),
  ativos:barra([[pc(at,tot),'#00A6A6']])+linha([[pc(at,tot)+'%','das matrículas'],[ap,'já pagaram']]),
  paga:barra([[pc(ap,tot),'#231F20'],[pc(cp-ap,tot),'#575756']])+linha([[ap,'ativos'],[Math.max(0,cp-ap),'pagaram e cancelaram']]),
  naoPaga:barra([[pc(np,at),'#B3261E']])+linha([[pc(np,at)+'%','dos ativos'],[vencidos,'já venceram','#B3261E']]),
  cancel:barra([[pc(ca,tot),'#B3261E']])+linha([[pc(ca,tot)+'%','das matrículas'],[Math.max(0,cp-ap),'pagaram antes']]),
  conv:linha([[cp,'pagaram'],[Math.max(0,tot-cp),'não pagaram']])
 };
 document.querySelectorAll('#kg1 .kpi').forEach(k=>{const id=k.dataset.mid;if(extra[id]){k.querySelector('.kpi-bw')?.remove();k.insertAdjacentHTML('beforeend','<div class="kx">'+(id==='conv'?barra([[pc(cp,tot),'#00A6A6']]):'')+extra[id]+'</div>');}});
};

// ══════ SITUAÇÃO DE CADA POLO EM CARTÕES (substitui a tabela) ══════
const _renderTableV3=renderTable;
renderTable=function(data){
 _renderTableV3(data);
 const tab=document.getElementById('polo-table');if(!tab)return;tab.hidden=true;
 let box=document.getElementById('polos-cartoes');if(!box){box=document.createElement('div');box.id='polos-cartoes';box.className='polos-cartoes';tab.parentElement.insertBefore(box,tab);}
 const t=crmToday(),pc=(a,b)=>b?Math.round(a/b*100):0;
 const cards=data.filter(d=>d.total>0).map(d=>{
  const idx=snapshot.polos.findIndex(p=>p.short_name===d.polo);
  const rows=rawRows.filter(r=>scope(r)&&!r._missing&&!crmCancelled(r)&&getPoloKey(r)===d.polo);
  const n=k=>rows.filter(r=>postSaleMatch(r,k,t)).length;
  const pl=(v,s,p)=>v===1?s:p;const tarefas=[['late',pl(n('late'),'retorno atrasado','retornos atrasados'),n('late'),true],['promise',pl(n('promise'),'promessa vencida','promessas vencidas'),n('promise'),true],['welcome',pl(n('welcome'),'recepção pendente','recepções pendentes'),n('welcome'),false]];
  return {d,idx,tarefas,peso:tarefas[0][2]*2+tarefas[1][2]*2+tarefas[2][2]+d.naoPaga*2};
 }).sort((a,b)=>b.peso-a.peso);
 box.innerHTML=cards.map(({d,idx,tarefas})=>{
  const pend=tarefas.filter(x=>x[2]>0);
  return '<article class="pc">'
   +'<header class="pc-topo"><h3>'+esc(cap(d.polo))+'</h3><span class="pc-reg">'+esc(d.reg)+'</span></header>'
   +'<p class="pc-resumo"><strong>'+d.total+'</strong> matrículas, <strong>'+d.paga+'</strong> pagaram ('+pc(d.cohortPaid,d.total)+'%)</p>'
   +'<div class="pc-barra"><span style="width:'+pc(d.cohortPaid,d.total)+'%"></span></div>'
   +'<div class="pc-tags">'+(d.naoPaga?'<span class="sit-chip sit-alerta-leve">'+d.naoPaga+(d.naoPaga===1?' ativo':' ativos')+' sem pagamento</span>':'<span class="sit-chip sit-ok">Todos os ativos pagaram</span>')+'<span class="sit-chip sit-neutro">'+d.cancel+' cancelados</span></div>'
   +'<div class="pc-fazer"><span class="pc-fazer-t">Para fazer</span>'+(pend.length?pend.map(([k,l,v,u])=>'<button type="button" class="pc-acao'+(u?' pc-urgente':'')+'" onclick="openPostSale(\''+k+'\','+idx+')"><strong>'+v+'</strong> '+l+'</button>').join(''):'<span class="pc-ok">Nada pendente</span>')+'</div>'
   +'</article>';
 }).join('');
};

// ══════ ADMINISTRAÇÃO ORGANIZADA: semestres, metas, acessos, histórico ══════
const _drawAdminV3=drawAdmin;
drawAdmin=function(){
 _drawAdminV3();
 const body=document.getElementById('admin-body');if(!body||!snapshot)return;
 const sec=id=>body.querySelector('[data-admin-section="'+id+'"]');
 const ordem=['campaign','goals','accounts','imports','audit'].map(sec).filter(Boolean);
 ordem.forEach(s=>body.appendChild(s));
 const camp=sec('campaign');if(camp){
  camp.querySelector('summary').firstChild.textContent='Semestres e prazos';
  const lista=(snapshot.campaigns||[]).map(c=>'<div class="adm-sem'+(c.id===snapshot.campaign.id?' adm-sem-atual':'')+'"><strong>'+esc(c.name)+'</strong>'+(c.id===snapshot.campaign.id?'<span class="sit-chip sit-atencao">Aberto no painel</span>':'')+'<p>Matrículas de '+displayDate(c.starts_on)+' a '+displayDate(c.ends_on)+'<br>Pagamentos até '+displayDate(c.payment_ends_on||c.ends_on)+'</p></div>').join('');
  const passos='<details class="adm-passos"><summary>Como começar um semestre novo</summary><ol><li>Clique em <b>Novo semestre</b> e preencha as datas.</li><li>Cadastre as metas de cada polo logo abaixo.</li><li>No Apps Script da planilha, troque <b>CAMPAIGN_ID</b> para o semestre novo.</li><li>Cole o relatório novo na aba DADOS e sincronize. O semestre anterior continua guardado.</li></ol></details>';
  const corpo=camp.querySelector('.admin-section-body');corpo.querySelector('p.context')?.remove();
  corpo.insertAdjacentHTML('afterbegin','<div class="adm-sems">'+lista+'</div>'+passos);
  corpo.querySelectorAll('button').forEach(b=>{if(b.textContent.trim()==='Nova campanha')b.textContent='Novo semestre';if(b.textContent.trim()==='Editar campanha atual')b.textContent='Editar semestre aberto';});
 }
 const goals=sec('goals');if(goals){
  const total=(snapshot.goals||[]).reduce((a,g)=>a+(Number(g.gold??g.target)||0),0);
  goals.querySelector('summary').firstChild.textContent='Metas por polo, '+snapshot.campaign.name;
  goals.querySelector('.admin-section-body').insertAdjacentHTML('afterbegin','<div class="adm-total"><span>Meta ouro da rede</span><strong>'+total+' pagamentos</strong><small>É a soma das metas dos polos. Bronze e prata são opcionais.</small></div>');
 }
 if(!body.dataset.abriu){['campaign','goals'].forEach(id=>{const s=sec(id);if(s)s.open=true;});body.dataset.abriu='1';}
};

// ══════ TIPO DE META POR SEMESTRE: medalhas (bronze, prata, ouro) ou meta única ══════
window.modoMeta='tiers';
const metaUnica=()=>window.modoMeta==='single';
async function carregarModoMeta(){
 try{const {data,error}=await db.from('campaign_settings').select('goal_mode').eq('campaign_id',snapshot.campaign.id).maybeSingle();if(error)return;window.modoMeta=data?.goal_mode||'tiers';}catch(e){window.modoMeta='tiers';}
 document.documentElement.classList.toggle('meta-unica',metaUnica());
}
const _goalTiersV3=goalTiers;
goalTiers=function(d){const t=_goalTiersV3(d);return metaUnica()?t.filter(x=>x.key==='gold').map(x=>({...x,label:'Meta',color:'#FFDD00'})):t;};
const _fetchDataV3=fetchData;
fetchData=async function(...a){await _fetchDataV3.apply(this,a);if(snapshot){await carregarModoMeta();if(rawRows.length||snapshot)renderAll();}};
const _renderMetaBarsV3=renderMetaBars;
renderMetaBars=function(data){
 _renderMetaBarsV3(data);if(!metaUnica())return;
 const box=document.getElementById('meta-bars');if(!box)return;
 box.querySelectorAll('.corrida-selo').forEach(s=>{if(/Bateu a meta/.test(s.textContent))s.textContent='Bateu a meta';else s.remove();});
 box.querySelectorAll('.corrida-marca b,.corrida-zona').forEach(x=>x.remove());
 box.querySelectorAll('.corrida-num').forEach(s=>{s.innerHTML=s.innerHTML.replace(/ \((\d+%) do ouro\)/,' <em>$1</em>');});
 box.querySelectorAll('.corrida-proximo').forEach(s=>{s.innerHTML=s.innerHTML.replace(/ pagamentos? para a meta .*$/,'').replace('meta ouro','meta');});
 box.querySelectorAll('.corrida-chips').forEach(c=>c.remove());
};
const _renderHeroV3=renderHero;
renderHero=function(data){_renderHeroV3(data);if(!metaUnica())return;document.querySelectorAll('#hero-st .hs-l').forEach(l=>{l.textContent=l.textContent.replace('Faltam para a meta ouro','Faltam para a meta').replace('Meta ouro batida','Meta batida');});};
const _drawAdminV4=drawAdmin;
drawAdmin=function(){
 _drawAdminV4();
 const goals=document.querySelector('[data-admin-section="goals"]');if(!goals||!snapshot)return;
 const unica=metaUnica();
 goals.querySelector('summary').firstChild.textContent=(unica?'Meta por polo, ':'Metas por polo, ')+snapshot.campaign.name;
 const tot=goals.querySelector('.adm-total');if(tot){tot.querySelector('span').textContent=unica?'Meta da rede':'Meta ouro da rede';tot.querySelector('small').textContent=unica?'Soma das metas dos polos. Este semestre usa meta única, sem bronze e prata.':'É a soma das metas dos polos. Bronze e prata são opcionais.';}
 const chave='<div class="adm-modo" role="radiogroup" aria-label="Tipo de meta deste semestre"><span>Tipo de meta deste semestre</span><label class="'+(!unica?'ativo':'')+'"><input type="radio" name="modo-meta" value="tiers" '+(!unica?'checked':'')+'> Bronze, prata e ouro</label><label class="'+(unica?'ativo':'')+'"><input type="radio" name="modo-meta" value="single" '+(unica?'checked':'')+'> Meta única</label></div>';
 goals.querySelector('.admin-section-body').insertAdjacentHTML('afterbegin',chave);
 goals.querySelectorAll('input[name="modo-meta"]').forEach(r=>r.onchange=async()=>{const {error}=await db.rpc('set_goal_mode',{p_campaign:snapshot.campaign.id,p_mode:r.value});if(error){adminMsg(error.message);return;}window.modoMeta=r.value;document.documentElement.classList.toggle('meta-unica',metaUnica());renderAll();drawAdmin();adminMsg(r.value==='single'?'Este semestre agora usa meta única.':'Este semestre agora usa bronze, prata e ouro.');});
 if(unica)goals.querySelectorAll('form label').forEach(l=>{if(/^\s*Ouro/.test(l.textContent))l.firstChild.textContent='Meta';});
};
// agrupa as duas opções num só botão
const _drawAdminV5=drawAdmin;drawAdmin=function(){_drawAdminV5();const m=document.querySelector('#admin-dialog .adm-modo');if(m&&!m.querySelector('.adm-grupo')){const g=document.createElement('div');g.className='adm-grupo';m.querySelectorAll('label').forEach(l=>g.appendChild(l));m.appendChild(g);}};

// ══════ SEM BOTÃO "ATUALIZAR DADOS" NO TOPO: o painel se atualiza sozinho ══════
// A hora só muda quando a conferência aconteceu de verdade (antes mudava mesmo quando ela era pulada).
function marcarConferencia(){
 const acoes=document.querySelector('.hero-actions');if(!acoes)return;
 [...acoes.querySelectorAll('button')].forEach(b=>{if(/Atualizar dados/.test(b.textContent))b.hidden=true;});
 let n=document.getElementById('auto-nota');if(!n){n=document.createElement('span');n.id='auto-nota';n.className='auto-nota';acoes.prepend(n);}
 if(updateNotice.error){n.textContent='Sem conexão para conferir. Tentando de novo...';return;}
 if(updateNotice.newData){n.textContent='Dados novos chegaram. Atualiza quando você fechar a ficha.';return;}
 const h=new Date(updateNotice.lastCheck||Date.now()).toLocaleTimeString('pt-BR',{timeZone:dashboardSession?.zone||'America/Rio_Branco',hour:'2-digit',minute:'2-digit'});
 n.textContent='Atualiza sozinho. Última conferência às '+h;
}
const _checkUpdatesV4=checkDashboardUpdates;
checkDashboardUpdates=async function(force=false){const antes=updateNotice.lastCheck;await _checkUpdatesV4(force);if(updateNotice.lastCheck!==antes||updateNotice.newData)marcarConferencia();};
// confere a cada minuto (era a cada 2) e, se havia dado novo esperando, atualiza ao fechar a ficha
setInterval(()=>{if(dashboardSession&&!document.hidden)checkDashboardUpdates();},60000);
setInterval(()=>{if(updateNotice.newData&&!dataBusy&&!crm.saving&&!crm.dirty&&!crm.edit){updateNotice.newData=false;fetchData().then(marcarConferencia,()=>{});}},5000);
const _fetchDataV4=fetchData;
fetchData=async function(...a){await _fetchDataV4.apply(this,a);marcarConferencia();try{window.crmRecarregar?.();}catch{}};

// ══════ ACOMPANHAMENTO PARA O COLABORADOR: polo certo no subtítulo e sem botão de atualizar ══════
const _drawCRMv3=drawCRM;
drawCRM=function(...a){
 _drawCRMv3.apply(this,a);
 const ctx=document.getElementById('crm-context');
 if(ctx&&snapshot?.polos?.length===1)ctx.textContent=ctx.textContent.replace(/Todos os polos|Todos dentro do filtro principal/,'Polo '+cap(snapshot.polos[0].short_name));
 document.querySelectorAll('#crm-dialog button').forEach(b=>{if(b.textContent.trim()==='Atualizar dados')b.hidden=true;});
};

// ══════ FICHA ENXUTA E ATENDIMENTO RÁPIDO POR TIPO DE ALUNO ══════
function tipoAluno(r){
 if(Core.cancelled(r)||crmState(r).status==='Cancelado')return 'cancelado';
 if(Core.paid(r))return 'pago';
 if(ehProuni(r))return 'prouni';
 return 'naoPagou';
}
fichaDados=function(r){
 const item=(l,v)=>v?'<div class="ficha-item"><span>'+l+'</span><strong>'+esc(v)+'</strong></div>':'';
 const tipo=tipoAluno(r),venc=Core.expectedDue(r);
 const faixa={cancelado:['Cancelou a matrícula','ficha-cancelado'],pago:['Matrícula efetivada: 1ª mensalidade paga','ficha-pago'],prouni:['Aluno ProUni (identificado pelo relatório)','ficha-bolsa'],naoPagou:['Matrícula ainda não efetivada: falta pagar a 1ª mensalidade','']}[tipo];
 const alertas=[];
 if(tipo==='naoPagou'&&Core.academicNote(r))alertas.push('Já tem nota lançada e ainda não pagou a 1ª mensalidade.');
 if(r._extra?.renegociou==='S')alertas.push('Renegociou a 1ª mensalidade.');
 if(r._extra?.aceita_whats==='N')alertas.push('Não aceita WhatsApp: prefira ligar.');
 return '<div class="ficha-situacao '+faixa[1]+'">'+esc(faixa[0])+'</div>'
  +(alertas.length?'<ul class="ficha-alertas">'+alertas.map(a=>'<li>'+esc(a)+'</li>').join('')+'</ul>':'')
  +'<h4 class="ficha-secao">Dados do aluno</h4><div class="ficha-grid">'
  +item('Matrícula',r.CODIGO_ALUNO)+item('Entrou em',displayDate(Core.dateOnly(r.DATA_MATRICULA)))
  +(Core.paid(r)?item('Pagou em',displayDate(Core.dateOnly(r.DATA_PRIMEIRA_MENSALIDADE_COBRADA_PAGA))):tipo==='naoPagou'&&venc?item('1ª mensalidade cobrada vence em',displayDate(venc)):'')
  +(r.DATA_CANCELAMENTO?item('Cancelou em',displayDate(Core.dateOnly(r.DATA_CANCELAMENTO))):'')
  +item('Último acesso ao AVA',r._lastAccess?displayDate(r._lastAccess):'sem registro')+'</div>'
  +'<h4 class="ficha-secao">Contato</h4><div class="ficha-grid">'+item('Telefone',r.CELULAR||r.TELEFONE)+item('E-mail',r.EMAIL)+'</div>'+whatsappContact(r);
};
const RAPIDOS={
 naoAtendeu:'Liguei e não atendeu',conversou:'Conversei com o aluno',vaiPagar:'Prometeu pagamento',agendouRecepcao:'Agendei a recepção no polo',recepcaoFeita:'Recepção realizada',convalidacao:'Aguardando convalidação',
 bolsa:'Bolsa 100%',querCancelar:'Quer cancelar',voltar:'Quer voltar a estudar',confirmouCancel:'Confirmou o cancelamento',boasVindas:'Boas-vindas feitas',numeroInexistente:'Número inexistente',ensinoMedio:'Não concluiu o ensino médio'
};
botoesRapidos=function(){
 const r=crm.edit;const tipo=r?tipoAluno(r):'naoPagou';
 const lista={naoPagou:['naoAtendeu','vaiPagar','agendouRecepcao','recepcaoFeita','convalidacao','bolsa','querCancelar','conversou','ensinoMedio','numeroInexistente'],prouni:['naoAtendeu','boasVindas','agendouRecepcao','recepcaoFeita','ensinoMedio','numeroInexistente'],pago:['naoAtendeu','boasVindas','agendouRecepcao','recepcaoFeita','ensinoMedio','numeroInexistente'],cancelado:['naoAtendeu','voltar','confirmouCancel','numeroInexistente']}[tipo];
 return '<div class="rapido"><span>Atendimento rápido</span><div class="rapido-botoes">'+lista.map(k=>'<button type="button" class="btn btn-gh" onclick="preencherRapido(\''+k+'\')">'+RAPIDOS[k]+'</button>').join('')+'</div><small>O botão preenche a ficha. Confira, escreva a observação e salve.</small></div>';
};
const _preencherV1=preencherRapido;
preencherRapido=function(tipo){
 const hoje=crmToday(),amanha=Core.plus(hoje,1),set=(id,v)=>{const e=$c(id);if(e)e.value=v;};
 const extra={
  vaiPagar:()=>{set('last',hoje);set('event','contact');set('outcome','Prometeu pagamento');set('edit-status','Aguardando retorno');$c('promised').focus();},
  convalidacao:()=>{set('last',hoje);set('event','contact');set('outcome','Conversou');set('edit-status','Aguardando convalidação');set('next',Core.plus(hoje,7));},
  bolsa:()=>{set('last',hoje);set('event','contact');set('outcome','Conversou');set('edit-status','Aluno ProUni ou com bolsa 100%');set('next','');},
  querCancelar:()=>{set('last',hoje);set('event','contact');set('outcome','Conversou');set('edit-status','Solicitou cancelamento');},
  voltar:()=>{set('last',hoje);set('event','contact');set('outcome','Conversou');set('edit-status','Retornar depois');set('next',amanha);},
  confirmouCancel:()=>{set('last',hoje);set('event','contact');set('outcome','Conversou');set('edit-status','Cancelado');set('next','');},
  agendouRecepcao:()=>{set('last',hoje);set('event','contact');set('welcome','Agendada');if($c('outcome').value==='Não informado')set('outcome','Conversou');set('edit-status','Retornar depois');set('next',amanha);$c('next').focus();},
  recepcaoFeita:()=>{set('last',hoje);set('event','contact');set('welcome','Concluído');set('outcome','Conversou');set('edit-status','Contatado');set('next','');},
  boasVindas:()=>{set('last',hoje);set('event','contact');set('outcome','Conversou');set('edit-status','Contatado');set('next','');},
  numeroInexistente:()=>{set('last',hoje);set('edit-status','Contato inexistente');set('next','');},
  ensinoMedio:()=>{set('last',hoje);set('event','contact');set('outcome','Conversou');set('edit-status','Não concluiu o ensino médio');set('next','');}
 };
 if(extra[tipo]){extra[tipo]();crm.dirty=true;messageCRM('Campos preenchidos. Confira, escreva a observação e salve.');$c('notes').focus();}
 else _preencherV1(tipo);
};

// ══════ HISTÓRICO COM A ETAPA DO ALUNO (28/11/2026) ══════
// Cada atendimento ganha um título com a etapa em que o aluno ficou, e entram na linha do tempo
// os marcos que vêm do relatório: matrícula, pagamento da 1ª mensalidade e cancelamento.
function etapaAtendimento(s,prev){
 const mudou=k=>!prev||(s[k]||'')!==(prev[k]||'');
 const dm=v=>v?String(v).slice(8,10)+'/'+String(v).slice(5,7):'';
 if(s.status==='Cancelado'&&mudou('status'))return ['Cancelamento confirmado','et-alerta'];
 if(s.welcome==='Concluído'&&mudou('welcome'))return ['Recepção concluída: veio ao polo','et-ok'];
 if(s.welcome==='Agendada'&&mudou('welcome'))return ['Recepção agendada: aguardando vir ao polo','et-espera'];
 if(s.status==='Aguardando convalidação'&&mudou('status'))return ['Aguardando convalidação','et-espera'];
 if(s.status==='Aluno ProUni ou com bolsa 100%'&&mudou('status'))return ['ProUni ou bolsa 100%','et-ok'];
 if(s.status==='Solicitou cancelamento'&&mudou('status'))return ['Pediu para cancelar','et-alerta'];
 if(s.outcome==='Prometeu pagamento'&&(mudou('outcome')||mudou('promised')))return ['Prometeu pagar'+(s.promised?' em '+dm(s.promised):''),'et-espera'];
 if(s.outcome==='Sem resposta'||s.welcome==='Tentativa sem resposta')return ['Tentou contato, sem resposta','et-neutro'];
 if(s.outcome==='Conversou')return ['Conversou com o aluno','et-neutro'];
 if(s.welcome==='Agendada')return ['Recepção agendada: aguardando vir ao polo','et-espera'];
 const porSituacao={'Aguardando retorno':['Aguardando retorno do aluno','et-espera'],'Retornar depois':['Retornar em '+(dm(s.nextContact)||'outra data'),'et-espera'],'Contatado':['Contato feito','et-neutro'],'Contato inexistente':['Número inexistente','et-alerta'],'Não concluiu o ensino médio':['Não concluiu o ensino médio','et-alerta']};
 if(porSituacao[s.status])return porSituacao[s.status];
 if(s.notes&&(!prev||s.notes!==prev.notes))return ['Anotação','et-neutro'];
 return ['Atendimento registrado','et-neutro'];
}
const _historyHTMLv1=historyHTML;
historyHTML=function(history){
 const r=crm.edit,marcos=[];
 if(r){
  const d=v=>Core.dateOnly(v);
  if(r.DATA_MATRICULA)marcos.push({data:d(r.DATA_MATRICULA),t:'Fez a matrícula',c:'et-neutro'});
  if(Core.paid(r))marcos.push({data:d(r.DATA_PRIMEIRA_MENSALIDADE_COBRADA_PAGA),t:'Matrícula efetivada: 1ª mensalidade paga',c:'et-ok'});
  if(r.DATA_CANCELAMENTO)marcos.push({data:d(r.DATA_CANCELAMENTO),t:'Cancelou a matrícula (relatório)',c:'et-alerta'});
 }
 let html=_historyHTMLv1(history);
 const box=document.createElement('div');box.innerHTML=html;
 const itens=[...box.querySelectorAll('.hist-item')];
 itens.forEach((li,i)=>{const [t,c]=etapaAtendimento(history[i].state||{},history[i+1]?.state);li.insertAdjacentHTML('afterbegin','<p class="hist-etapa '+c+'">'+esc(t)+'</p>');li.dataset.quando=String(history[i].state?.updatedAt||'').slice(0,10);});
 let lista=box.querySelector('.hist-list');
 if(!lista&&marcos.length){box.querySelector('.hist-empty')?.remove();box.querySelector('.hist').insertAdjacentHTML('beforeend','<ol class="hist-list"></ol>');lista=box.querySelector('.hist-list');}
 // marcos do relatório entram na posição da data (lista do mais novo para o mais antigo)
 marcos.filter(m=>m.data).forEach(m=>{
  const li=document.createElement('li');li.className='hist-item hist-marco';li.dataset.quando=m.data;
  li.innerHTML='<p class="hist-etapa '+m.c+'">'+esc(m.t)+'</p><div class="hist-head"><strong>'+esc(displayDate(m.data))+'</strong><span class="hist-author">pelo relatório da UNIASSELVI</span></div>';
  const depois=[...lista.children].find(x=>(x.dataset.quando||'')<m.data);
  lista.insertBefore(li,depois||null);
 });
 return box.innerHTML;
};

// ══════ CAMINHO ATÉ O 1º PAGAMENTO (topo da ficha) ══════
function jornadaHTML(r){
 const s=crmState(r);
 if(crmCancelled(r))return '';
 const pago=Core.paid(r)||tipoAluno(r)==='prouni';
 const passos=[
  ['Matriculou',true],
  ['1º contato',!!s.lastContact||s.outcome!=='Não informado'],
  ['Recepção agendada',s.welcome==='Agendada'||s.welcome==='Concluído'],
  ['Veio ao polo',s.welcome==='Concluído'],
  [tipoAluno(r)==='prouni'?'ProUni':'Matrícula efetivada',pago]
 ];
 const agora=passos.findIndex(p=>!p[1]);
 const dicas=['','Faça o primeiro contato: apresente-se e confira se o aluno conseguiu acessar o AVA.','Convide o aluno para a recepção no polo e marque o dia.','Lembre o aluno da visita ao polo na véspera.','Falta o pagamento da 1ª mensalidade para efetivar a matrícula'+(Core.expectedDue(r)?' (vence em '+displayDate(Core.expectedDue(r))+')':'')+'.'];
 const li=passos.map(([t,ok],i)=>'<li class="'+(ok?'ok':i===agora?'agora':'')+(i===4?' meta':'')+'"><span class="jd" aria-hidden="true">'+(ok?'✓':i+1)+'</span>'+esc(t)+'<span class="sr-only">'+(ok?' (feito)':i===agora?' (próximo passo)':'')+'</span></li>').join('');
 const dica=pago?'Meta cumprida: o aluno pagou. Agora é garantir a recepção e o acesso às aulas.':(dicas[agora]||'');
 return '<ol class="jornada" aria-label="Caminho até o 1º pagamento">'+li+'</ol>'+(dica?'<p class="jornada-dica"><strong>Próximo passo:</strong> '+esc(dica)+'</p>':'');
}
const _fichaDadosJ=fichaDados;
fichaDados=function(r){
 const h=_fichaDadosJ(r);
 const i=h.indexOf('</div>');
 return i>0?h.slice(0,i+6)+jornadaHTML(r)+h.slice(i+6):jornadaHTML(r)+h;
};

// ══════ CORREÇÕES 28/11/2026 ══════
// Marcou "sem resposta" à mão: o retorno vai para amanhã (antes podia ficar para hoje e já aparecer como retorno do dia).
document.addEventListener('change',e=>{
 const id=e.target&&e.target.id;if(id!=='crm-outcome'&&id!=='crm-welcome')return;
 const v=e.target.value;if(v!=='Sem resposta'&&v!=='Tentativa sem resposta')return;
 const hoje=crmToday(),n=$c('next'),l=$c('last');
 if(l&&!l.value)l.value=hoje;
 if(n&&(!n.value||n.value<=hoje))n.value=Core.plus(hoje,1);
},true);

// Filtros ligados aparecem como etiquetas ao lado de "Mais filtros", com ✕ para tirar (28/11/2026)
const FILTROS_EXTRAS=[['academic','Acadêmico'],['credit','Crédito'],['due','Retorno'],['priority','Prioridade'],['promise-month','Mês da promessa'],['promise-state','Promessa']];
function limparFiltro(id){const e=$c(id);if(!e)return;e.value='';e.dispatchEvent(new Event('change',{bubbles:true}));if(typeof filterCRM==='function')filterCRM();}
function limparFiltros(){FILTROS_EXTRAS.forEach(([id])=>{const e=$c(id);if(e)e.value='';});if(typeof filterCRM==='function')filterCRM();}
const _syncCRMViewV1=syncCRMView;
syncCRMView=function(){
 _syncCRMViewV1.apply(this,arguments);
 const det=document.getElementById('crm-more');if(!det)return;
 let box=document.getElementById('crm-filtros-ativos');
 if(!box){box=document.createElement('div');box.id='crm-filtros-ativos';box.className='filtros-ativos';det.after(box);}
 const ativos=FILTROS_EXTRAS.filter(([id])=>$c(id)&&$c(id).value).map(([id,nome])=>{const e=$c(id),txt=e.selectedOptions?.[0]?.textContent||e.value;return '<button type="button" class="filtro-chip" onclick="limparFiltro(\''+id+'\')" aria-label="Tirar o filtro '+esc(nome)+': '+esc(txt)+'">'+esc(txt)+' <span aria-hidden="true">✕</span></button>';});
 box.innerHTML=ativos.join('')+(ativos.length>1?'<button type="button" class="filtro-limpar" onclick="limparFiltros()">Limpar filtros</button>':'');
 box.hidden=!ativos.length;
};

// ══════ PERÍODO: escolha à vista no lugar de "Como funciona o período?" (28/11/2026) ══════
(function(){
 const MODOS={
  events:{t:'O que aconteceu no período',d:'Cada número conta pela data em que aconteceu: matrícula pela data da matrícula, pagamento pela data do pagamento, cancelamento pela data do cancelamento.',ex:'Ex.: em novembro, conta quem pagou em novembro, mesmo que tenha se matriculado em outubro.'},
  cohort:{t:'Quem se matriculou no período',d:'Pega só os alunos que se matricularam nas datas escolhidas e mostra como cada um está hoje.',ex:'Ex.: dos matriculados em novembro, quantos já pagaram e quantos cancelaram até agora.'}
 };
 function montar(){
  const det=document.querySelector('details.period-help'),sel=document.getElementById('f-mode');
  if(!det||!sel||document.getElementById('periodo-modo'))return;
  const box=document.createElement('section');box.id='periodo-modo';box.className='periodo-modo';box.setAttribute('aria-label','Como contar o período');
  box.innerHTML='<span class="periodo-titulo" id="periodo-rot">Contar por</span><div class="periodo-opcoes" role="radiogroup" aria-labelledby="periodo-rot">'+
   Object.entries(MODOS).map(([v,m])=>'<button type="button" role="radio" class="periodo-op" data-modo="'+v+'">'+m.t+'</button>').join('')+
   '</div><p class="periodo-explica"></p>';
  det.replaceWith(box);
  // os parágrafos antigos continuam existindo (o painel escreve neles), só escondidos
  const guarda=document.createElement('div');guarda.hidden=true;guarda.append(sel,...[ 'metric-context','meta-context'].map(id=>det.querySelector('#'+id)).filter(Boolean));box.append(guarda);
  const marcar=()=>{box.querySelectorAll('.periodo-op').forEach(b=>b.setAttribute('aria-checked',String(b.dataset.modo===sel.value)));const m=MODOS[sel.value]||MODOS.events;box.querySelector('.periodo-explica').textContent=m.ex.replace(/^Ex\.: /,'Exemplo: ')+' A meta não muda com o período.';box.querySelector('.periodo-explica').title=m.d;};
  box.addEventListener('click',e=>{const b=e.target.closest('.periodo-op');if(!b||sel.value===b.dataset.modo)return;sel.value=b.dataset.modo;marcar();renderAll();});
  box.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;const bs=[...box.querySelectorAll('.periodo-op')],i=bs.indexOf(document.activeElement);if(i<0)return;e.preventDefault();const n=bs[(i+1)%bs.length];n.focus();n.click();});
  marcar();
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',montar);else montar();
})();

// ══════ FICHA ENXUTA (28/11/2026, só no /novo/) ══════
// Mesma ficha, menos rolagem: dados numa linha, campos recolhidos, salvar fixo no rodapé, histórico curto.
function fichaEnxuta(){
 const ed=document.getElementById('crm-editor');if(!ed||ed.hidden||ed.dataset.enxuta)return;
 const form=ed.querySelector('#crm-form');if(!form)return;ed.dataset.enxuta='1';
 // 1. dados e contato numa faixa só
 const grids=[...ed.querySelectorAll(':scope > .ficha-grid')];
 if(grids.length){
  const itens=grids.flatMap(g=>[...g.querySelectorAll('.ficha-item')]).map(i=>[i.querySelector('span')?.textContent.trim()||'',i.querySelector('strong')?.textContent.trim()||'']);
  const v=k=>(itens.find(([a])=>a.startsWith(k))||[])[1]||'';
  const tel=v('Telefone'),mail=v('E-mail'),dig=tel.replace(/\D/g,'');
  const linha=document.createElement('div');linha.className='ficha-linha';
  const r=crm.edit||{},cp=(rot,val)=>val&&val!=='não informado'?'<button type="button" class="ficha-copia" data-v="'+esc(val)+'" onclick="fichaCopiar(this)" aria-label="Copiar '+rot+'"><span>'+rot+'</span> <strong>'+esc(val)+'</strong></button>':'';
  linha.innerHTML='<p class="ficha-contato">'+(tel?'<a href="tel:'+esc(dig)+'">'+esc(tel)+'</a>':'')+(mail&&mail!=='-'?'<a href="mailto:'+esc(mail)+'">'+esc(mail)+'</a>':'')+'</p>'+
   '<div class="ficha-copias">'+cp('Matrícula',r.CODIGO_ALUNO||v('Matrícula'))+cp('CPF',r.CPF||r.NUMERO_CPF||'')+cp('Inscrição',r._key||v('Inscrição'))+cp('Telefone',tel)+cp('E-mail',mail&&mail!=='-'?mail:'')+'</div>'+
   '<p class="ficha-mini">'+[['Entrou',v('Entrou em')],['1ª vence',v('1ª mensalidade')],['AVA',v('Último acesso')]].filter(x=>x[1]).map(([a,b])=>'<span>'+a+' <strong>'+esc(b)+'</strong></span>').join('')+'</p>';
  grids[0].before(linha);
  grids.forEach(g=>{const h=g.previousElementSibling;if(h&&h.matches('h4.ficha-secao'))h.remove();g.remove();});
 }
 // etiquetas que repetem a faixa de dados
 ed.querySelectorAll('.student-labels .crm-tag').forEach(t=>{if(/^Último acesso ao AVA|Vencimento previsto/.test(t.textContent.trim()))t.remove();});
 const lab=ed.querySelector('.student-labels');if(lab&&!lab.children.length)lab.remove();
 // 2. mensagem: sem a dica longa, texto mais baixo
 ed.querySelectorAll('.cc-msgdica').forEach(e=>e.remove());
 ed.querySelectorAll('.pv-txt').forEach(t=>t.rows=3);
 ed.querySelector('.rapido small')?.remove();
 // 3. campos do formulário recolhidos (os botões rápidos já preenchem)
 const notas=form.querySelector('#crm-notes')?.closest('label'),salvar=form.querySelector('.crm-save-bar');
 const campos=[...form.children].filter(c=>c!==notas&&c!==salvar);
 if(campos.length){
  const det=document.createElement('details');det.className='ficha-ajustes';
  const resumo=()=>{const g=id=>form.querySelector('#crm-'+id)?.value||'';const dm=x=>x?x.slice(8,10)+'/'+x.slice(5,7):'';return [g('edit-status'),g('next')?'retorno '+dm(g('next')):'',g('promised')?'prometeu '+dm(g('promised')):''].filter(Boolean).join(' · ');};
  det.open=true;det.innerHTML='<summary>Situação e datas <span class="ficha-ajustes-dica">confira e atualize a cada atendimento</span> <span class="ficha-ajustes-resumo"></span></summary>';
  const corpo=document.createElement('div');corpo.className='ficha-ajustes-corpo';campos.forEach(c=>corpo.append(c));det.append(corpo);
  form.prepend(det);
  const at=()=>{det.querySelector('.ficha-ajustes-resumo').textContent=resumo();};at();
  form.addEventListener('input',at);form.addEventListener('change',at);
  // botões que pedem uma data abrem os campos
  ed.querySelector('.rapido')?.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;setTimeout(()=>{at();if(/Prometeu|Agendei/.test(b.textContent)){det.open=true;(b.textContent.includes('Prometeu')?form.querySelector('#crm-promised'):form.querySelector('#crm-next'))?.focus();}},0);});
  form.addEventListener('submit',()=>setTimeout(()=>{const m=document.getElementById('crm-editor-message');if(m&&m.textContent.trim()&&!/salv/i.test(m.textContent))det.open=true;},50),true);
 }
 // salvar fica preso no rodapé da ficha inteira (fora do formulário, mas ligado a ele)
 if(salvar){salvar.classList.add('ficha-salvar-fixo');salvar.querySelectorAll('button[type=submit]').forEach(x=>x.setAttribute('form','crm-form'));ed.append(salvar);}
 // 4. histórico: só os 2 últimos, o resto num botão
 const itensH=[...ed.querySelectorAll('#crm-hist .hist-list > li')];
 if(itensH.length>2){itensH.slice(2).forEach(li=>li.hidden=true);const b=document.createElement('button');b.type='button';b.className='btn btn-gh btn-sm hist-mais';b.textContent='Ver todo o histórico ('+itensH.length+')';b.onclick=()=>{itensH.forEach(li=>li.hidden=false);b.remove();};ed.querySelector('#crm-hist .hist-list').after(b);}
}
const _drawEditorEnxuta=drawEditor;
drawEditor=function(){const r=_drawEditorEnxuta.apply(this,arguments);const ed=document.getElementById('crm-editor');if(ed)delete ed.dataset.enxuta;setTimeout(fichaEnxuta,0);return r;};

function copiarAntigo(v,perto){const t=document.createElement('textarea');t.value=v;t.setAttribute('readonly','');t.style.cssText='position:fixed;top:0;left:0;opacity:0;pointer-events:none';(perto||document.body).append(t);t.focus();t.select();let ok=false;try{ok=document.execCommand('copy');}catch{}t.remove();perto?.focus?.();return ok;}
async function fichaCopiar(b){const v=b.dataset.v;let ok=false;
 // dentro da ficha (janela modal) o jeito antigo funciona melhor; o novo fica de reserva
 ok=copiarAntigo(v,b.parentElement);
 if(!ok){try{await navigator.clipboard.writeText(v);ok=true;}catch{}}
 if(!ok){if(typeof aviso==='function')aviso('Não consegui copiar','Selecione e copie: '+v,{tipo:'erro',tempo:15000});return;}
 b.classList.add('copiado');const s=b.querySelector('span'),t=s.textContent;s.textContent='✓ Copiado';clearTimeout(b._t);b._t=setTimeout(()=>{s.textContent=t;b.classList.remove('copiado');},1800);}

// ══════ SALVAR E IR PARA O PRÓXIMO + OBSERVAÇÃO ANTIGA EM DESTAQUE (29/11/2026) ══════
const _fichaEnxutaV1=fichaEnxuta;
fichaEnxuta=function(){
 const ed=document.getElementById('crm-editor');const ja=ed&&ed.dataset.enxuta;
 _fichaEnxutaV1();if(!ed||ja||!ed.dataset.enxuta)return;
 // observação do último atendimento logo abaixo do nome, para ler antes de chamar
 const prev=ed.querySelector('.hist-preview'),h3=ed.querySelector('h3');
 if(prev&&h3){prev.classList.add('obs-antiga');prev.setAttribute('role','note');const sp=prev.querySelector('span');if(sp)sp.textContent='Leia antes de chamar. '+sp.textContent;prev.querySelector('a')?.remove();(ed.querySelector('.student-labels')||h3).after(prev);}
 // dois botões: seguir para o próximo (principal) ou só salvar
 const bar=ed.querySelector('.ficha-salvar-fixo'),salva=bar&&bar.querySelector('#crm-save');
 if(salva){
  const pos=crm.visible.indexOf(crm.edit),tem=crm.fila||(pos>=0&&pos+1<crm.visible.length);
  if(tem){salva.textContent='Salvar e ir para o próximo';salva.dataset.proximo='1';
   const so=document.createElement('button');so.type='submit';so.setAttribute('form','crm-form');so.className='btn btn-gh';so.textContent='Só salvar';salva.after(so);}
 }
};
document.addEventListener('submit',e=>{if(e.target.id==='crm-form')crm.irProximo=!!(e.submitter&&e.submitter.dataset.proximo);},true);
const _proximoAlunoV1=proximoAluno;
proximoAluno=function(savedKey){
 if(crm.irProximo){crm.irProximo=false;const pos=crm.visible.findIndex(x=>x._key===savedKey),next=pos>=0?pos+1:(crm.lastIndex||0);
  if(next<crm.visible.length){editCRM(next);return;}}
 return _proximoAlunoV1(savedKey);
};

// ══════ MEU DIA NOVO + COMEÇAR ATENDIMENTO NO ACOMPANHAMENTO (29/11/2026) ══════
const FILA_ACOMP=[['late','Retornos atrasados','combinados que passaram',true],['promise','Promessas vencidas','prometeu e não pagou',true],['today','Retornos de hoje','combinados para hoje',false],['promise_today','Promessas de hoje','prometeu pagar hoje',false],['welcome','Recepção pendente','convidar para vir ao polo',false]];
function linhasDoDia(todos){const polo=$c('polo').value,hj=crmToday();return rawRows.filter(r=>(todos||crmState(r).lastContact!==hj)&&scope(r)&&!r._missing&&!crmCancelled(r)&&(polo==='TODOS'||getPoloKey(r)===polo)&&(!window.FG||FG.okAcomp(r))&&meuOuLivre(r));}
// Meu dia (30/11/2026): só o que é da pessoa logada (ela marcou o último registro) ou o que ninguém pegou ainda. As listas continuam mostrando todos.
function meuOuLivre(r){if(currentProfile?.role==='admin')return true;const a=crmState(r).author;return !a||(currentProfile&&String(a).trim().toLowerCase()===String(currentProfile.name||'').trim().toLowerCase());}
renderMeuDia=function(){
 const el=document.getElementById('crm-meudia');if(!el||!crm.open||!window.DIA)return;
 const t=crmToday(),ativo=$c('priority').value,rows=linhasDoDia();
 const cont=FILA_ACOMP.map(([k])=>rows.filter(r=>postSaleMatch(r,k,t)).length);
 const total=cont.reduce((a,b)=>a+b,0);
 const feitos=linhasDoDia(true).filter(r=>crmState(r).lastContact===t).length;
 const pct=total+feitos?Math.round(feitos*100/(total+feitos)):100;
 el.innerHTML=DIA.html({rotulo:'Meu dia',n:total,unidade:total===1?'aluno para atender hoje':'alunos para atender hoje',vazio:'Tudo em dia! Nenhum retorno, promessa ou recepção esperando.',
  pct,feitos:'<strong>'+feitos+'</strong> '+(feitos===1?'aluno atendido':'alunos atendidos')+(currentProfile?.role==='admin'?' hoje pela equipe':' hoje por você'),
  acao:'comecarAcomp()',dica:'Começa pelos atrasados. Depois de salvar, o próximo abre sozinho.',
  passos:FILA_ACOMP.map(([k,tt,d,u],i)=>({n:cont[i],t:tt,d,urgente:u,ativo:ativo===k,onclick:"abrirMeuDia('"+(ativo===k?'':k)+"')"})),
  extra:ativo?'<button type="button" class="dia-todos" onclick="abrirMeuDia(\'\')">Ver todos os alunos</button>':''});
};
function proximoGrupo(depoisDe){
 const t=crmToday(),rows=linhasDoDia(),ord=FILA_ACOMP.map(x=>x[0]),i=depoisDe?ord.indexOf(depoisDe):-1;
 return ord.slice(i+1).find(k=>rows.some(r=>postSaleMatch(r,k,t)));
}
async function comecarAcomp(){
 const k=proximoGrupo('');if(!k)return;
 await abrirMeuDia(k);crm.fila=true;if(crm.visible.length)editCRM(0);
}
// na fila: salvou, abre o próximo; acabou um grupo, passa para o seguinte
const _proximoAlunoFila=proximoAluno;
proximoAluno=function(savedKey){
 if(crm.fila&&!crm.irProximo){crm.fila=false;}
 if(crm.fila){
  crm.irProximo=false;
  const pos=crm.visible.findIndex(x=>x._key===savedKey),next=pos>=0?pos+1:(crm.lastIndex||0);
  if(next<crm.visible.length){editCRM(next);return;}
  const k=proximoGrupo($c('priority').value);
  if(k){abrirMeuDia(k).then(()=>{crm.fila=true;if(crm.visible.length)editCRM(0);});return;}
  crm.fila=false;messageCRM('Fila do dia concluída! Bom trabalho.');return;
 }
 return _proximoAlunoFila(savedKey);
};
// fechar a ficha na mão sai da fila
const _cancelEditFila=cancelEditCRM;
cancelEditCRM=function(...a){crm.fila=false;return _cancelEditFila.apply(this,a);};

// ══════ AVISOS ANTES DE SALVAR NO ACOMPANHAMENTO (30/11/2026) ══════
// Não obriga nada: avisa o que parece esquecido ou estranho e pede confirmação.
const _saveCRMAvisos=saveCRM;
saveCRM=async function(){
 if(crm.saving||!crm.edit||crm._conferido)return _saveCRMAvisos();
 const t=crmToday(),ant=crmState(crm.edit),v=id=>($c(id)?.value||'');
 const br=d=>d?d.slice(8,10)+'/'+d.slice(5,7)+'/'+d.slice(0,4):'';
 const status=v('edit-status'),last=v('last'),next=v('next'),notes=v('notes').trim(),welcome=v('welcome'),outcome=v('outcome');
 const fechado=['Contato inexistente','Solicitou cancelamento','Cancelado','Aluno ProUni ou com bolsa 100%','Não concluiu o ensino médio'].includes(status)||welcome==='Concluído';
 const mudou=status!==ant.status||notes!==(ant.notes||'').trim()||next!==(ant.nextContact||'')||welcome!==(ant.welcome||'')||(outcome&&outcome!==(ant.outcome||''));
 // 1) último contato antigo: o caso mais comum de esquecimento
 if(mudou&&last!==t&&!['Não contatado'].includes(status)){
  const r=await caixa(last?'O "Último contato" está em '+br(last)+'. Você falou (ou tentou falar) com o aluno hoje?':'O "Último contato" está vazio. Você falou (ou tentou falar) com o aluno hoje?',{titulo:'Confira a data do contato',ok:'Sim, foi hoje',cancelar:'Não, manter a data'});
  if(r){$c('last').value=t;$c('last').dispatchEvent(new Event('input',{bubbles:true}));}
 }
 const L=$c('last').value,av=[];
 if(L===t&&notes===(ant.notes||'').trim())av.push('A observação é a mesma do atendimento anterior. Vale escrever o que foi conversado hoje.');
 if(!fechado&&!next)av.push('Está sem data de próximo contato. O aluno pode ficar esquecido.');
 else if(!fechado&&next&&next<t)av.push('O próximo contato ('+br(next)+') já passou. O aluno vai aparecer como atrasado.');
 else if(!fechado&&next===t&&L===t)av.push('O próximo contato está para hoje mesmo. Se já falou com ele hoje, o normal é marcar outro dia.');
 if(status==='Não contatado'&&L)av.push('A situação está "Não contatado", mas há data de contato. Confira a situação.');
 if(outcome==='Prometeu pagamento'&&v('promised')&&next&&next>v('promised'))av.push('O próximo contato ('+br(next)+') é depois da data prometida ('+br(v('promised'))+'). O normal é retornar até o dia da promessa.');
 if(av.length&&!(await caixa('• '+av.join('\n• '),{titulo:'Antes de salvar, confira',ok:'Está certo, salvar',cancelar:'Voltar e corrigir'})))return;
 crm._conferido=true;try{return await _saveCRMAvisos();}finally{crm._conferido=false;}
};


// ══════ SEM PISCAR (16/12/2026): uma atualização desenha a tela uma vez só ══════
// Antes cada dado novo escondia a tela inteira e redesenhava tudo 4 vezes.
let desenhoPendente=false,ultimoDesenho=null;
const filtrosNaTela=()=>['f-polo','f-regiao','f-period','f-mode','f-from','f-to'].map(i=>document.getElementById(i)?.value).join('|');
const _renderAllSP=renderAll;
renderAll=function(...a){
 if(segurando){desenhoPendente=true;return;}
 ultimoDesenho={snap:snapshot,filtros:filtrosNaTela()};return _renderAllSP.apply(this,a);
};
window.painelJaDesenhado=()=>!!ultimoDesenho&&ultimoDesenho.snap===snapshot&&ultimoDesenho.filtros===filtrosNaTela();
const _fetchDataSP=fetchData;
fetchData=async function(...a){
 segurando++;
 try{return await _fetchDataSP.apply(this,a);}
 finally{if(!--segurando){hideLoading();if(snapshot){showContent();if(desenhoPendente)renderAll();}desenhoPendente=false;}}
};
