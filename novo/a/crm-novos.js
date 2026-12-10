// CRM Comercial: colaboradores lançam leads. "+ Novo lead" (um por vez) e "Importar lista" (CSV ou Excel).
(function(){
'use strict';
const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const CANAIS=['Indicação','Balcão do polo','Ligação recebida','Instagram ou Facebook (direct)','WhatsApp do polo','Evento ou palestra','Escola ou empresa parceira','Outro'];
const polos=()=>{try{return (snapshot?.polos||[]).filter(p=>typeof scope!=='function'||scope({NOME_DO_POLO:p.name}));}catch{return snapshot?.polos||[];}};
const cursos=()=>{try{return [...new Set((cc.rows||[]).map(r=>r.course).filter(Boolean))].sort();}catch{return [];}};
const fone=v=>{const d=String(v||'').replace(/\D/g,'').replace(/^55(?=\d{11}$)/,'');return d;};
const tira=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().trim();

function dialogo(id,html){
  let d=document.getElementById(id);if(d)d.remove();
  d=document.createElement('dialog');d.id=id;d.className='cn-dlg';d.innerHTML=html;document.body.appendChild(d);
  d.addEventListener('close',()=>d.remove());d.showModal();return d;
}
const optPolos=sel=>{const ps=polos();return (ps.length>1?'<option value="">Escolha o polo</option>':'')+ps.map(p=>'<option value="'+e(p.id)+'"'+(p.id===sel?' selected':'')+'>'+e(p.name)+'</option>').join('');};

// ---------- + Novo lead ----------
window.cnNovo=function(){
  const d=dialogo('cn-novo','<form method="dialog" class="cn-form" novalidate><header><h3>Novo lead</h3><button type="button" class="cn-x" aria-label="Fechar" onclick="this.closest(\'dialog\').close()">✕</button></header>'+
   '<label>Nome completo<input name="nome" required autocomplete="off"></label>'+
   '<label>WhatsApp com DDD<input name="whatsapp" inputmode="numeric" placeholder="(68) 99999-9999" required autocomplete="off"></label>'+
   '<label>Curso de interesse<input name="curso" list="cn-cursos" autocomplete="off" placeholder="Pode deixar em branco"></label><datalist id="cn-cursos">'+cursos().map(c=>'<option value="'+e(c)+'">').join('')+'</datalist>'+
   '<label>Polo<select name="polo_id" required>'+optPolos()+'</select></label>'+
   '<label>De onde veio<select name="canal" required><option value="">Escolha</option>'+CANAIS.map(c=>'<option>'+e(c)+'</option>').join('')+'</select></label>'+
   '<label>Anotação (opcional)<input name="obs" maxlength="300" placeholder="Ex.: indicada pela aluna Joana"></label>'+
   '<label class="cn-aceite"><input type="checkbox" name="consentimento"> A pessoa autorizou receber contato pelo WhatsApp.</label>'+
   '<p class="cn-msg" role="status"></p><footer><button type="button" class="btn btn-gh" onclick="this.closest(\'dialog\').close()">Cancelar</button><button class="btn" type="submit">Salvar lead</button></footer></form>');
  const f=d.querySelector('form'),msg=d.querySelector('.cn-msg');
  f.whatsapp.addEventListener('input',()=>{const x=fone(f.whatsapp.value).slice(0,11);f.whatsapp.value=x.length>6?'('+x.slice(0,2)+') '+x.slice(2,7)+'-'+x.slice(7):x.length>2?'('+x.slice(0,2)+') '+x.slice(2):x;});
  f.nome.focus();
  f.addEventListener('submit',async ev=>{ev.preventDefault();
    const erro=(t,el)=>{msg.textContent=t;msg.className='cn-msg cn-erro';el?.focus();};
    if(f.nome.value.trim().split(/\s+/).length<2)return erro('Escreva nome e sobrenome.',f.nome);
    if(fone(f.whatsapp.value).length!==11)return erro('WhatsApp precisa de DDD + 9 dígitos.',f.whatsapp);
    if(!f.polo_id.value)return erro('Escolha o polo.',f.polo_id);
    if(!f.canal.value)return erro('Diga de onde a pessoa veio.',f.canal);
    if(!f.consentimento.checked)return erro('Confirme que a pessoa autorizou o contato.',f.consentimento);
    const b=f.querySelector('[type=submit]');b.disabled=true;b.textContent='Salvando...';
    const {data,error}=await db.rpc('crm_lead_novo',{p:{nome:f.nome.value,whatsapp:f.whatsapp.value,curso:f.curso.value,polo_id:f.polo_id.value,canal:f.canal.value,obs:f.obs.value,consentimento:true}});
    if(error){b.disabled=false;b.textContent='Salvar lead';return erro(error.message);}
    d.close();
    const txt=data.resultado==='juntou'?'Esse número já estava no CRM. Juntei a nova origem na pessoa que já existe.':'Lead salvo. Ele já está na lista do CRM.';
    try{aviso('Novo lead',txt,{tipo:'ok'});}catch{alert(txt);}
    window.crmRecarregar?.();
  });
};

// ---------- Importar lista (CSV ou Excel) ----------
async function lerArquivo(file){
  if(/\.xlsx?$/i.test(file.name)){
    if(!window.XLSX)await new Promise((ok,falha)=>{const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js';s.onload=ok;s.onerror=()=>falha(Error('Não consegui abrir o leitor de Excel. Salve como CSV e tente de novo.'));document.head.appendChild(s);});
    const wb=XLSX.read(await file.arrayBuffer(),{type:'array'});
    return XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{header:1,raw:false,defval:''});
  }
  const b=await file.arrayBuffer();let t=new TextDecoder('utf-8').decode(b);if(t.includes('�'))t=new TextDecoder('windows-1252').decode(b);
  t=t.replace(/^﻿/,'');const sep=(t.split('\n')[0].match(/;/g)||[]).length>=(t.split('\n')[0].match(/,/g)||[]).length?';':',';
  const L=[];let l=[],c='',q=false;
  for(let i=0;i<t.length;i++){const ch=t[i];
    if(q){if(ch==='"'){if(t[i+1]==='"'){c+='"';i++;}else q=false;}else c+=ch;}
    else if(ch==='"')q=true;else if(ch===sep){l.push(c);c='';}else if(ch==='\n'){l.push(c);L.push(l);l=[];c='';}else if(ch!=='\r')c+=ch;}
  if(c||l.length){l.push(c);L.push(l);}
  return L.filter(x=>x.some(v=>String(v).trim()));
}
function adivinha(cab,palavras){return cab.findIndex(h=>palavras.some(p=>tira(h).includes(p)));}
function poloDaCelula(v){const t=tira(v);if(!t)return '';const p=polos().find(p=>tira(p.name).includes(t)||t.includes(tira(p.short_name||p.name.split('/')[0])));return p?p.id:'';}

window.cnLista=function(){
  const d=dialogo('cn-lista','<div class="cn-form"><header><h3>Importar lista de leads</h3><button type="button" class="cn-x" aria-label="Fechar" onclick="this.closest(\'dialog\').close()">✕</button></header>'+
   '<p class="cn-ajuda">Aceita planilha do Excel (.xlsx) ou CSV. Precisa ter pelo menos uma coluna com o nome e outra com o telefone. Curso e polo são opcionais.</p>'+
   '<label class="cn-arq"><input type="file" accept=".csv,.xlsx,.xls,text/csv"><span>Escolher arquivo</span></label><div id="cn-passo2"></div></div>');
  d.querySelector('input[type=file]').addEventListener('change',async ev=>{
    const file=ev.target.files[0];if(!file)return;const box=d.querySelector('#cn-passo2');box.innerHTML='<p class="cn-ajuda">Lendo...</p>';
    let linhas;try{linhas=await lerArquivo(file);}catch(err){box.innerHTML='<p class="cn-msg cn-erro">'+e(err.message)+'</p>';return;}
    if(linhas.length<2){box.innerHTML='<p class="cn-msg cn-erro">A planilha está vazia.</p>';return;}
    const cab=linhas[0].map(String),dados=linhas.slice(1);
    const col=(nome,idx,obrig)=>'<label>'+nome+'<select data-col="'+nome+'">'+(obrig?'':'<option value="-1">Não tem</option>')+cab.map((h,i)=>'<option value="'+i+'"'+(i===idx?' selected':'')+'>'+e(h||'Coluna '+(i+1))+'</option>').join('')+'</select></label>';
    const iN=adivinha(cab,['nome']),iT=adivinha(cab,['whats','celular','telefone','fone','contato']),iC=adivinha(cab,['curso','interesse']),iP=adivinha(cab,['polo','cidade','unidade']);
    box.innerHTML='<p class="cn-ajuda"><strong>'+e(file.name)+'</strong>: '+dados.length+' linhas. Confira qual coluna é cada coisa:</p><div class="cn-grade">'+
      col('Nome',iN<0?0:iN,true)+col('Telefone',iT<0?Math.min(1,cab.length-1):iT,true)+col('Curso',iC)+col('Polo',iP)+'</div>'+
      '<label>Polo para quem não tem polo na planilha<select id="cn-polo">'+optPolos()+'</select></label>'+
      '<label>De onde veio essa lista<input id="cn-canal" placeholder="Ex.: Feira de profissões da Escola X" maxlength="80"></label>'+
      '<div id="cn-previa"></div>'+
      '<label class="cn-aceite"><input type="checkbox" id="cn-ok"> As pessoas desta lista autorizaram receber contato da Rede AC Centro.</label>'+
      '<p class="cn-msg" role="status"></p><footer><button type="button" class="btn btn-gh" onclick="this.closest(\'dialog\').close()">Cancelar</button><button type="button" class="btn" id="cn-importar">Importar</button></footer>';
    const pega=()=>{const s=k=>+box.querySelector('[data-col="'+k+'"]').value;const n=s('Nome'),t=s('Telefone'),c=s('Curso'),p=s('Polo'),pad=box.querySelector('#cn-polo').value;
      return dados.map(r=>({nome:String(r[n]||'').trim(),whatsapp:fone(r[t]),curso:c>=0?String(r[c]||'').trim():'',polo_id:(p>=0?poloDaCelula(r[p]):'')||pad}));};
    const previa=()=>{const rs=pega(),bons=rs.filter(r=>r.nome.split(/\s+/).length>=1&&r.nome.length>=3&&r.whatsapp.length===11&&r.polo_id),
      tels=new Set(),rep=bons.filter(r=>tels.has(r.whatsapp)||!tels.add(r.whatsapp)).length;
      box.querySelector('#cn-previa').innerHTML='<div class="cn-previa"><strong>'+(bons.length-rep)+'</strong> prontos para entrar'+(rs.length-bons.length?' · <strong>'+(rs.length-bons.length)+'</strong> com telefone ou polo faltando (ficam de fora)':'')+(rep?' · '+rep+' repetidos na planilha':'')+
        '<table><tr><th>Nome</th><th>WhatsApp</th><th>Curso</th></tr>'+bons.slice(0,4).map(r=>'<tr><td>'+e(r.nome)+'</td><td>'+e(r.whatsapp)+'</td><td>'+e(r.curso||'—')+'</td></tr>').join('')+'</table></div>';};
    box.addEventListener('change',previa);previa();
    box.querySelector('#cn-importar').onclick=async()=>{
      const msg=box.querySelector('.cn-msg');
      if(!box.querySelector('#cn-ok').checked){msg.textContent='Confirme que as pessoas autorizaram o contato.';msg.className='cn-msg cn-erro';return;}
      const rs=pega(),b=box.querySelector('#cn-importar');b.disabled=true;b.textContent='Importando...';
      const {data,error}=await db.rpc('crm_lead_lista',{p_rows:rs,p_arquivo:file.name,p_canal:box.querySelector('#cn-canal').value,p_polo:box.querySelector('#cn-polo').value||null,p_consent:true});
      if(error){b.disabled=false;b.textContent='Importar';msg.textContent=error.message;msg.className='cn-msg cn-erro';return;}
      d.close();
      const txt=data.novos+' leads novos'+(data.juntados?', '+data.juntados+' já estavam no CRM (juntei a origem)':'')+(data.ignorados?', '+data.ignorados+' ficaram de fora por falta de telefone ou polo':'')+(data.bloqueados?', '+data.bloqueados+' na lista negra':'')+'.';
      try{aviso('Lista importada',txt,{tipo:'ok',tempo:12000});}catch{alert(txt);}
      window.crmRecarregar?.();
    };
  });
};

// botões no topo da lista do CRM
function poeBotoes(){
  const alvo=document.getElementById('cc-modos')||document.getElementById('cc-tabs');if(!alvo)return;const ja=document.getElementById('cn-botoes');if(ja){if(ja.parentNode===alvo||alvo.id!=='cc-modos')return;ja.remove();}
  const b=document.createElement('div');b.id='cn-botoes';b.className='cn-botoes';
  b.innerHTML='<button type="button" class="cn-b cn-b1" onclick="cnNovo()">+ Novo lead</button><button type="button" class="cn-b cn-b2" onclick="cnLista()">Importar lista</button>';
  if(alvo.id==='cc-modos')alvo.appendChild(b);else alvo.before(b);
}
new MutationObserver(poeBotoes).observe(document.body,{childList:true,subtree:true});poeBotoes();

const css=document.createElement('style');css.textContent=`
.cn-botoes{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 12px}
#cc-modos{display:flex;flex-wrap:wrap;align-items:center}
#cc-modos .cn-botoes{margin:0 0 0 auto}
#cc-modos .cn-b,.cn-b{font:inherit;font-weight:700;font-size:15px;min-height:42px;padding:0 16px;border-radius:8px;cursor:pointer;border:1.5px solid #231F20}
#cc-modos .cn-b1,.cn-b1{background:#FFDD00;color:#231F20;border-color:#FFDD00}
#cc-modos .cn-b2,.cn-b2{background:transparent;color:inherit;border-color:currentColor}
.cn-b:hover{filter:brightness(.95)}
.cn-dlg{margin:auto;border:0;border-radius:16px;padding:0;width:min(560px,94vw);max-height:92vh;box-shadow:0 24px 60px rgba(35,31,32,.3)}
.cn-dlg::backdrop{background:rgba(35,31,32,.55)}
.cn-form{display:grid;gap:12px;padding:20px 22px}
.cn-form header{display:flex;justify-content:space-between;align-items:center}
.cn-form h3{font-size:22px;margin:0}
.cn-x{border:0;background:none;font-size:20px;cursor:pointer;min-width:44px;min-height:44px}
.cn-form label{display:grid;gap:4px;font-weight:600;font-size:14px}
.cn-form input:not([type=checkbox]):not([type=file]),.cn-form select{font:inherit;font-weight:400;min-height:44px;padding:8px 12px;border:1.5px solid rgba(35,31,32,.2);border-radius:8px}
.cn-form input:focus,.cn-form select:focus{outline:none;border-color:#00A6A6;box-shadow:0 0 0 3px rgba(0,166,166,.2)}
.cn-aceite{display:flex!important;grid-template-columns:none;align-items:flex-start;gap:10px!important;font-weight:400!important}
.cn-aceite input{width:20px;height:20px;flex:none;accent-color:#231F20}
.cn-form footer{display:flex;justify-content:flex-end;gap:10px;margin-top:4px}
.cn-msg{min-height:1em;margin:0;font-weight:600}.cn-erro{color:#B42318}
.cn-ajuda{margin:0;color:#575756;font-size:14px}
.cn-arq input{position:absolute;opacity:0;width:1px;height:1px}
.cn-arq span{display:flex;align-items:center;justify-content:center;min-height:72px;border:2px dashed rgba(35,31,32,.25);border-radius:12px;font-weight:700;cursor:pointer}
.cn-arq:hover span,.cn-arq:focus-within span{border-color:#00A6A6;background:rgba(0,166,166,.06)}
.cn-grade{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.cn-previa{background:#F6F6F5;border-radius:10px;padding:10px 12px;font-size:14px}
.cn-previa table{width:100%;margin-top:8px;border-collapse:collapse;font-size:13px}
.cn-previa th{text-align:left;color:#575756;font-weight:600}.cn-previa td,.cn-previa th{padding:4px 6px;border-bottom:1px solid rgba(35,31,32,.08)}`;
document.head.appendChild(css);
})();
