// CRM > Painel: matrículas pelo CRM por colaborador (11/12/2026).
// Conta para quem fez a matrícula no portal; pago ou não vem do relatório. Colaborador vê só as dele.
(function(){
'use strict';
const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const br=d=>d?String(d).slice(0,10).split('-').reverse().join('/'):'';
let dados=null,carregando=false,aberto=null,ultimo=0;
const camp=()=>{try{return snapshot?.campaign?.id;}catch{return null;}};
const semConsultor=s=>/^sistema/i.test(s||'');
const hoje=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Rio_Branco'}).format(new Date());
const menos=(t,n)=>{const d=new Date(t+'T12:00:00');d.setDate(d.getDate()-n);return d.toISOString().slice(0,10);};
const perAtual=()=>document.querySelector('#cc-painel .cc-per [aria-pressed="true"]')?.dataset.p||'mes';
function faixa(){const k=perAtual(),t=hoje();if(k==='hoje')return [t,t,'hoje'];if(k==='7')return [menos(t,6),t,'nos últimos 7 dias'];if(k==='mes')return [t.slice(0,8)+'01',t,'neste mês'];return ['0000',t,'no semestre'];}
const grupo=r=>r.colab||(semConsultor(r.seller)?'Pelo site ou app (sem consultor)':(r.seller||'Sem consultor')+' (sem acesso no painel)');

async function carrega(){
  if(carregando||Date.now()-ultimo<60000&&dados)return;carregando=true;
  const {data,error}=await db.rpc('crm_matriculas',{p_campaign:camp()});carregando=false;ultimo=Date.now();
  dados=error?{erro:error.message}:data||[];desenha();equipeCols();window.ccMatPronta?.();
}
// usado pela aba "Matrículas feitas" e pelo Meu dia do CRM: semestre todo, no filtro "Mostrando"
window.CMATR={pronto:()=>Array.isArray(dados),lista:()=>lista(['0000',hoje()]),carrega,abre:(i,n)=>abre(i,n)};
function lista(per){
  if(!Array.isArray(dados))return [];
  const fg=window.FG||{};const [de,ate]=per||faixa();let l=dados.filter(r=>!r.cancelled&&String(r.enrolled_on||'').slice(0,10)>=de&&String(r.enrolled_on||'').slice(0,10)<=ate);
  if(fg.polo)l=l.filter(r=>r.polo_id===fg.polo);
  if(fg.colab&&FG.mesmo)l=l.filter(r=>FG.mesmo(grupo(r),fg.colab));
  return l;
}
let pintando=false;
function poe(box,h){if(box.innerHTML!==h)box.innerHTML=h;}
function desenha(){
  if(pintando)return;pintando=true;try{desenha0();}finally{pintando=false;}
}
function desenha0(){
  const box=document.getElementById('cm-box');if(!box)return;
  if(!dados){poe(box,'<h4>Matrículas pelo CRM</h4><p class="cc-muted">Carregando...</p>');return;}
  if(dados.erro){poe(box,'<h4>Matrículas pelo CRM</h4><p class="cc-muted">Não consegui carregar: '+e(dados.erro)+'</p>');return;}
  const l=lista(),g={};l.forEach(r=>(g[grupo(r)]=g[grupo(r)]||[]).push(r));
  const nomes=Object.keys(g).sort((a,b)=>g[b].length-g[a].length||a.localeCompare(b));
  const adm=currentProfile?.role==='admin';kpi(l);
  box.innerHTML='<h4>Matrículas pelo CRM '+e(faixa()[2])+'</h4><p class="cc-muted">'+(adm?'Pessoas que passaram pelo CRM e se matricularam, contadas para quem fez a matrícula no portal.':'Pessoas que passaram pelo CRM e você matriculou no portal.')+' Clique para ver quem pagou.</p>'+
   (nomes.length?'<ul class="cm-lista">'+nomes.map(n=>{const rs=g[n],p=rs.filter(r=>r.paid).length;
     return '<li><button type="button" class="cm-linha'+(aberto===n?' cm-on':'')+'" data-n="'+e(n)+'" aria-expanded="'+(aberto===n)+'"><span class="cm-nome">'+e(n)+'</span><span class="cm-num"><strong>'+rs.length+'</strong> '+(rs.length===1?'matrícula':'matrículas')+'</span><span class="cm-num cm-pg"><strong>'+p+'</strong> '+(p===1?'paga':'pagas')+'</span><span class="cm-num cm-np"><strong>'+(rs.length-p)+'</strong> sem pagar</span></button>'+
      (aberto===n?det(rs):'')+'</li>';}).join('')+'</ul>':'<p class="cc-muted">Nenhuma matrícula pelo CRM ainda'+(window.FG?.polo?' neste polo':'')+'.</p>');
  box.querySelectorAll('.cm-linha').forEach(b=>b.onclick=()=>{aberto=aberto===b.dataset.n?null:b.dataset.n;desenha();});
  box.querySelectorAll('[data-insc]').forEach(b=>b.onclick=()=>abre(b.dataset.insc,b.dataset.nome));
}
function det(rs){
  const bloco=(t,xs,cls)=>'<div class="cm-bloco"><h5 class="'+cls+'">'+t+' ('+xs.length+')</h5>'+(xs.length?xs.map(r=>'<button type="button" class="cm-pessoa" data-insc="'+e(r.inscription_id)+'" data-nome="'+e(r.name)+'"><strong>'+e(r.name)+'</strong><small>'+e(r.course||'')+' · matrícula '+br(r.enrolled_on)+(r.paid?' · pagou '+br(r.paid_on):'')+(r.atendeu_crm?' · atendido no CRM por '+e(r.atendeu_crm):'')+'</small><span class="cm-abrir">Abrir no acompanhamento →</span></button>').join(''):'<p class="cc-muted">Ninguém.</p>')+'</div>';
  return '<div class="cm-det">'+bloco('Ainda não pagaram',rs.filter(r=>!r.paid),'cm-t-np')+bloco('Pagaram',rs.filter(r=>r.paid),'cm-t-pg')+'</div>';
}
function kpi(l){const pn=document.getElementById('cc-painel');if(!pn)return;const k=pn.querySelector('.cc-kpis .cc-kpi');
  // colaborador: o número grande é do polo; aqui entra só a parte dele
  if(k&&currentProfile?.role!=='admin'){if(!k.dataset.cm){k.dataset.cm='1';const sm=k.querySelector('small');if(sm)sm.textContent+=' · '+l.length+(l.length===1?' sua':' suas');}}
  else if(k){const p=l.filter(r=>r.paid).length;k.querySelector('strong').textContent=l.length;k.querySelector('span').textContent=l.length===1?'matrícula pelo CRM':'matrículas pelo CRM';const sm=k.querySelector('small');if(sm)sm.textContent=p+(p===1?' paga':' pagas')+' · '+(l.length-p)+' sem pagar';k.dataset.cm='1';}}
// abre a ficha do aluno no acompanhamento
async function abre(insc,nome){
  try{
    openCRM('total',true);
    await new Promise(r=>setTimeout(r,250));
    let i=crm.visible.findIndex(r=>String(r.CODIGO_DA_INSCRICAO)===String(insc));
    if(i<0){$c('search').value=nome;drawCRM();await new Promise(r=>setTimeout(r,150));i=crm.visible.findIndex(r=>String(r.CODIGO_DA_INSCRICAO)===String(insc));}
    if(i>=0)editCRM(i);
  }catch(err){try{aviso('Acompanhamento','Não consegui abrir a ficha: '+err.message);}catch{alert(err.message);}}
}
// Equipe: matrículas pelo CRM e pagas de cada consultor, no período escolhido
const nn=x=>String(x||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
function faixaEq(){const k=document.querySelector('#cc-equipe .cc-per [aria-pressed="true"]')?.dataset.p||'hoje',t=hoje();
  if(k==='hoje')return [t,t];if(k==='ontem'){const y=menos(t,1);return [y,y];}if(k==='7')return [menos(t,6),t];return [t.slice(0,8)+'01',t];}
function equipeCols(){
  const tb=document.querySelector('#cc-equipe table.cc-eq');if(!tb||tb.dataset.cm||!Array.isArray(dados))return;
  tb.dataset.cm='1';
  const [de,ate]=faixaEq(),pol=window.FG?.polo;
  const cb=window.FG?.colab,vistos=new Set();
  const l=dados.filter(r=>!r.cancelled&&(!cb||FG.mesmo(grupo(r),cb))&&String(r.enrolled_on||'').slice(0,10)>=de&&String(r.enrolled_on||'').slice(0,10)<=ate&&(!pol||r.polo_id===pol));
  const ths=tb.querySelectorAll('thead th'),ult=ths[ths.length-1];
  ult.textContent='Matrículas';ult.title='Pessoas que passaram pelo CRM e este consultor matriculou no portal';
  const thp=document.createElement('th');thp.textContent='Pagas';ult.after(thp);
  tb.querySelectorAll('tbody tr').forEach(tr=>{
    const nome=nn(tr.querySelector('.cc-eq-nome')?.textContent),rs=l.filter(r=>nn(r.colab)===nome),p=rs.filter(r=>r.paid).length;
    const tds=tr.querySelectorAll('td'),td=tds[tds.length-1];td.innerHTML='<strong>'+rs.length+'</strong>';
    const tp=document.createElement('td');tp.innerHTML='<strong class="cm-eq-pg">'+p+'</strong>'+(rs.length-p?'<span class="cc-sub">'+(rs.length-p)+' sem pagar</span>':'');td.after(tp);rs.forEach(r=>vistos.add(r));
  });
  // quem matriculou no portal sem registrar contato no período, site/app e o total: assim a Equipe fecha com o Painel
  const resto=l.filter(r=>!vistos.has(r)),n0=ths.length-2,vazias='<td></td>'.repeat(n0);
  if(resto.length){const p=resto.filter(r=>r.paid).length,g={};resto.forEach(r=>g[grupo(r)]=(g[grupo(r)]||0)+1);
    tb.querySelector('tbody').insertAdjacentHTML('beforeend','<tr class="cm-eq-resto"><td>Matriculados por outras pessoas<span class="cc-sub">'+e(Object.entries(g).map(x=>x[0]+': '+x[1]).join(' · '))+'</span></td>'+vazias+'<td><strong>'+resto.length+'</strong></td><td><strong class="cm-eq-pg">'+p+'</strong>'+(resto.length-p?'<span class="cc-sub">'+(resto.length-p)+' sem pagar</span>':'')+'</td></tr>');}
  const soma=i=>[...tb.querySelectorAll('tbody tr')].reduce((a,tr)=>a+(parseInt(tr.children[i]?.textContent,10)||0),0);
  let tot='';for(let i=1;i<=n0;i++)tot+='<td><strong>'+soma(i)+'</strong></td>';
  tb.insertAdjacentHTML('beforeend','<tfoot><tr><td><strong>Total</strong></td>'+tot+'<td><strong>'+l.length+'</strong></td><td><strong>'+l.filter(r=>r.paid).length+'</strong></td></tr></tfoot>');
}
new MutationObserver(()=>{const tb=document.querySelector('#cc-equipe table.cc-eq');if(!tb||tb.dataset.cm)return;if(Array.isArray(dados))equipeCols();else carrega().then?.(equipeCols);}).observe(document.body,{childList:true,subtree:true});
// coloca o bloco no Painel do CRM sempre que ele é desenhado
new MutationObserver(()=>{
  const pn=document.getElementById('cc-painel');if(!pn||pn.hidden)return;
  const kp=pn.querySelector('.cc-kpis');if(!kp)return;if(document.getElementById('cm-box')){const k=kp.querySelector('.cc-kpi');if(Array.isArray(dados)&&k&&!k.dataset.cm)desenha();return;}
  const s=document.createElement('section');s.id='cm-box';s.className='cc-p-card cm-box';kp.after(s);desenha();carrega();
}).observe(document.body,{childList:true,subtree:true});

const css=document.createElement('style');css.textContent=`
.cm-box{margin:16px 0}
.cm-box>h4{margin:0 0 4px}
.cm-lista{list-style:none;margin:10px 0 0;padding:0;display:grid;gap:6px}
.cm-linha{width:100%;display:grid;grid-template-columns:minmax(160px,1.6fr) repeat(3,minmax(90px,1fr));gap:10px;align-items:center;text-align:left;font:inherit;color:inherit;background:#fff;border:1px solid rgba(35,31,32,.14);border-radius:10px;padding:10px 14px;cursor:pointer;min-height:48px}
.cm-linha:hover,.cm-on{border-color:#231F20}
.cm-on{background:#FFDD00}
.cm-nome{font-weight:700}
.cm-num strong{font-size:18px}
.cm-pg strong{color:#00A6A6}.cm-on .cm-pg strong{color:#231F20}
.cm-det{display:grid;grid-template-columns:1fr 1fr;gap:12px;padding:12px 4px 6px}
.cm-bloco h5{margin:0 0 6px;font-size:14px}
.cm-t-pg{color:#00A6A6}
.cm-eq-pg{color:#00A6A6}
.cm-pessoa{display:block;width:100%;text-align:left;font:inherit;color:inherit;background:#fff;border:1px solid rgba(35,31,32,.12);border-radius:8px;padding:8px 10px;margin-bottom:6px;cursor:pointer}
.cm-pessoa:hover{border-color:#231F20}
.cm-pessoa small{display:block;font-size:13px}
.cm-abrir{display:block;font-size:13px;font-weight:700;margin-top:2px}
@media(max-width:760px){.cm-linha{grid-template-columns:1fr 1fr}.cm-nome{grid-column:1/-1}.cm-det{grid-template-columns:1fr}}`;
document.head.appendChild(css);
})();
