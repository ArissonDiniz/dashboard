// Administração: "Página de inscrição" (quem abriu, quem preencheu, de onde veio) e "Promotores" (leads e matrículas de cada um).
// Refeito em 16/12/2026. Números: lp_funil e lp_promotores_resultado (sql/lp_medicao.sql).
(function(){
'use strict';
const LP_URL=window.APP_CONFIG?.lpUrl||'https://rede-ac-centro.pages.dev';
const ETIQUETAS='utm_source=meta&utm_medium=pago&utm_campaign={{campaign.name}}&utm_term={{adset.name}}&utm_content={{ad.name}}&placement={{placement}}';
const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fone=w=>{const d=String(w||'').replace(/\D/g,'').replace(/^55/,'');return d.length===11?'('+d.slice(0,2)+') '+d.slice(2,7)+'-'+d.slice(7):d;};
const link=c=>LP_URL+'/promotor.html?p='+encodeURIComponent(c);
const polos=()=>(snapshot?.polos||[]);
const nomePolo=id=>String((polos().find(p=>p.id===id)||{}).name||'').replace(/\/(AC|RO|AM)\b/,'').trim();
const n=v=>Number(v||0).toLocaleString('pt-BR');
const pc=(a,b)=>b?Math.round(a/b*100):0;
const pl=(v,s,p)=>n(v)+' '+(Number(v)===1?s:p);
const DT=new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Rio_Branco',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
const quando=d=>d?DT.format(new Date(d)).replace(',',''):'';
const DIA=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Rio_Branco'});

const ST={lp:{per:'30',msg:''},prom:{per:'semestre',msg:'',aberto:null,novo:false}};
let lista=null;
const PER=[['hoje','Hoje'],['7','7 dias'],['30','30 dias'],['semestre','Semestre']];
function faixa(k){const t=DIA.format(new Date());if(k==='hoje')return [t,t];
  if(k==='semestre')return [snapshot?.campaign?.starts_on||'2026-01-01',t];
  const d=new Date(t+'T12:00:00Z');d.setUTCDate(d.getUTCDate()-(+k-1));return [d.toISOString().slice(0,10),t];}
const periodo=s=>'<div class="lpa-per" role="group" aria-label="Período">'+PER.map(([k,t])=>'<button type="button" aria-pressed="'+(ST[s].per===k)+'" onclick="lpaPer(\''+s+'\',\''+k+'\')">'+t+'</button>').join('')+'</div>';
const cartao=(v,t,x,cls)=>'<div class="lpa-num'+(cls?' '+cls:'')+'"><strong>'+v+'</strong><span>'+t+'</span>'+(x?'<small>'+x+'</small>':'')+'</div>';
const aviso=s=>'<p class="lpa-msg" role="status">'+e(ST[s].msg)+'</p>';

// ---------- promotores ----------
function situ(l){
  if(l.pagou)return ['Matrícula efetivada','ok'];
  if(l.matriculou)return ['Matriculou, falta pagar','meio'];
  return [l.situacao||'Sem contato',l.situacao&&l.situacao!=='Sem contato'?'':'falta'];
}
function leadsDe(cod){
  const ls=ST.prom.dados.leads.filter(l=>l.codigo===cod);
  if(!ls.length)return '<p>Nenhum lead neste período.</p>';
  return '<ul class="lpa-leads">'+ls.map(l=>{const [t,c]=situ(l);return '<li><div><strong>'+e(l.nome||'Sem nome')+'</strong><span>'+e([l.curso,nomePolo(l.polo_id)].filter(Boolean).join(', '))+'</span></div><div><span>'+quando(l.em)+'</span>'+(l.acao?'<span>'+e(l.acao)+'</span>':'')+'</div><b class="lpa-sit '+c+'">'+e(t)+'</b></li>';}).join('')+'</ul>';
}
function corpoProm(){
  const s=ST.prom;
  if(s.erro)return '<p class="lpa-msg">Não consegui carregar: '+e(s.erro)+'</p>';
  if(!s.dados||!lista)return '<div class="lpa-espera" aria-label="Carregando"></div>';
  const t=s.dados.total,por=s.dados.por,vazio={leads:0,novos:0,contatados:0,matriculas:0,pagas:0};
  const ps=lista.promotores.map(p=>({...p,r:por[p.codigo]||vazio})).sort((a,b)=>b.r.pagas-a.r.pagas||b.r.matriculas-a.r.matriculas||b.r.leads-a.r.leads||b.ativo-a.ativo||a.nome.localeCompare(b.nome));
  const dado=(rot,v,sub)=>'<div class="lpa-d"><span>'+rot+'</span><strong>'+v+'</strong>'+(sub?'<small>'+sub+'</small>':'')+'</div>';
  return '<div class="lpa-topo">'+periodo('prom')+'<button type="button" class="btn btn-pt" onclick="lpaNovo()">'+(s.novo?'Cancelar cadastro':'Cadastrar promotor')+'</button></div>'+
   (s.novo?'<form class="lpa-novo" onsubmit="lpaSalvar(event)"><label>Nome do promotor<input name="nome" required maxlength="80" placeholder="João Pedro"></label>'+
     '<label>Código do link<input name="codigo" required placeholder="joao" pattern="[A-Za-z0-9]{2,30}" title="Só letras e números, sem espaço"></label>'+
     '<label>Polo<select name="polo"><option value="">Sem polo fixo</option>'+polos().map(p=>'<option value="'+e(p.id)+'">'+e(nomePolo(p.id))+'</option>').join('')+'</select></label><button class="btn btn-pt" type="submit">Criar link</button></form>':'')+
   aviso('prom')+
   '<div class="lpa-nums">'+cartao(n(t.leads),t.leads===1?'lead trazido':'leads trazidos','','principal')+cartao(n(t.contatados),'já chamados',t.leads?pc(t.contatados,t.leads)+'% dos leads':'')+cartao(n(t.matriculas),'matricularam',t.leads?pc(t.matriculas,t.leads)+'% dos leads':'')+cartao(n(t.pagas),'matrículas efetivadas','Pagaram a 1ª mensalidade')+'</div>'+
   (ps.length?'<div class="lpa-proms">'+ps.map(p=>{const r=p.r,ab=s.aberto===p.codigo;return '<article class="lpa-prom'+(p.ativo?'':' off')+'">'+
     '<header><div><h4>'+e(p.nome)+'</h4><p>'+e(nomePolo(p.polo_id)||'Sem polo fixo')+'</p></div>'+(p.ativo?'':'<b class="lpa-sit falta">Link desativado</b>')+'</header>'+
     '<div class="lpa-ds">'+dado('Leads',n(r.leads),r.leads?pl(r.novos,'pessoa nova','pessoas novas'):'')+dado('Chamados',n(r.contatados),r.leads?pc(r.contatados,r.leads)+'%':'')+dado('Matricularam',n(r.matriculas),r.leads?pc(r.matriculas,r.leads)+'%':'')+dado('Efetivaram',n(r.pagas),r.leads?pc(r.pagas,r.leads)+'%':'')+dado('Último lead',r.ultimo?quando(r.ultimo).slice(0,5):'Nenhum',r.ultimo?quando(r.ultimo).slice(6):'')+'</div>'+
     '<footer>'+(r.leads?'<button type="button" class="btn btn-sm" aria-expanded="'+ab+'" onclick="lpaVer(\''+e(p.codigo)+'\')">'+(ab?'Esconder leads':'Ver leads')+'</button>':'')+
       (p.ativo?'<button type="button" class="btn btn-gh btn-sm" data-l="'+e(link(p.codigo))+'" onclick="lpaCopiar(this)">Copiar link</button>':'')+
       '<button type="button" class="btn btn-gh btn-sm" onclick="lpaAtivo(\''+e(p.codigo)+'\','+!p.ativo+')">'+(p.ativo?'Desativar':'Reativar')+'</button>'+
       (Number(p.leads)?'':'<button type="button" class="btn btn-gh btn-sm lpa-apagar" onclick="lpaApagar(\''+e(p.codigo)+'\')">Apagar</button>')+'</footer>'+
     (ab?leadsDe(p.codigo):'')+'</article>';}).join('')+'</div>'
    :'<p>Nenhum promotor cadastrado. Cadastre o primeiro para gerar o link dele.</p>');
}

// ---------- página de inscrição ----------
const CAMPO={nome:'Nome',whatsapp:'WhatsApp',curso:'Curso',polo:'Polo',polo_id:'Polo',consentimento:'Autorização'};
const APAR={celular:'Celular',tablet:'Tablet',computador:'Computador',outro:'Outro'};
function corpoLp(){
  const s=ST.lp;
  if(s.erro)return '<p class="lpa-msg">Não consegui carregar: '+e(s.erro)+'</p>';
  if(!s.dados||!lista)return '<div class="lpa-espera" aria-label="Carregando"></div>';
  const d=s.dados,v=+d.visitas,etapas=[['Abriram a página',v],['Viram o formulário',+d.viram],['Começaram a preencher',+d.comecaram],['Enviaram',+d.enviaram]];
  const funil='<ol class="lpa-funil">'+etapas.map(([t,q],i)=>'<li title="'+e(t+': '+n(q)+(v?' ('+pc(q,v)+'% de quem abriu)':''))+'"><span>'+t+'</span><div class="lpa-barra"><i style="width:'+Math.min(100,v?q/v*100:0)+'%"></i></div><strong>'+n(q)+'</strong><em>'+(i&&v?pc(q,v)+'%':'')+'</em></li>').join('')+'</ol>';
  const sem=Math.max(0,v-d.enviaram),parou=Object.entries(d.parou||{}).sort((a,b)=>b[1]-a[1]),ap=Object.entries(d.aparelhos||{}).sort((a,b)=>b[1].visitas-a[1].visitas);
  const quadro=(t,linhas,vz)=>'<section class="lpa-quadro"><h4>'+t+'</h4>'+(linhas.length?'<dl>'+linhas.map(x=>'<div><dt>'+e(x[0])+'</dt><dd>'+x[1]+'</dd></div>').join('')+'</dl>':'<p>'+vz+'</p>')+'</section>';
  const or=d.origens||[];
  return '<div class="lpa-topo">'+periodo('lp')+'<div class="lpa-acoes"><a class="btn btn-gh" href="'+e(LP_URL)+'" target="_blank" rel="noopener">Abrir a página</a><button type="button" class="btn btn-gh" data-l="'+e(LP_URL)+'" onclick="lpaCopiar(this)">Copiar link</button></div></div>'+aviso('lp')+
   '<div class="lpa-nums">'+cartao(n(v),v===1?'pessoa abriu':'pessoas abriram',v&&d.segundos?'Ficam cerca de '+n(d.segundos)+' s':'')+cartao(n(sem),'saíram sem preencher',v?pc(sem,v)+'% de quem abriu':'')+cartao(n(d.leads),d.leads===1?'lead no CRM':'leads no CRM',v?pc(d.enviaram,v)+'% de quem abriu':'','principal')+cartao(n(d.matriculas),'matricularam',pl(d.pagas,'pagou a 1ª','pagaram a 1ª'))+'</div>'+
   (d.desde?'<p class="lpa-desde">Visitas contadas desde '+quando(d.desde)+'.</p>':'<p class="lpa-desde">Nenhuma visita contada ainda. A contagem começa quando a versão nova da página estiver no ar.</p>')+
   (+d.bloqueados?'<p class="lpa-alerta">'+pl(d.bloqueados,'lead da página está','leads da página estão')+' na lista negra e por isso não '+(+d.bloqueados===1?'aparece':'aparecem')+' no CRM.</p>':'')+
   '<section class="lpa-quadro"><h4>Da visita ao envio</h4>'+funil+'</section>'+
   '<div class="lpa-dois">'+quadro('Onde param de preencher',parou.map(([c,q])=>[CAMPO[c]||c,pl(q,'pessoa','pessoas')]),'Ninguém parou no meio.')+
     quadro('Aparelho',ap.map(([c,x])=>[APAR[c]||c,pl(x.visitas,'visita','visitas')+', '+pl(x.enviaram,'envio','envios')]),'Sem visitas neste período.')+'</div>'+
   '<section class="lpa-quadro"><h4>De onde vieram</h4>'+(or.length?'<div class="lpa-rolar"><table class="lpa-tab"><thead><tr><th>Campanha e anúncio</th><th>Visitas</th><th>Começaram</th><th>Leads</th><th>Matricularam</th><th>Pagaram</th></tr></thead><tbody>'+or.map(o=>'<tr><td><strong>'+e(o.campanha)+'</strong>'+(o.anuncio?'<span>'+e(o.anuncio)+'</span>':'')+'</td><td>'+n(o.visitas)+'</td><td>'+n(o.comecaram)+'</td><td>'+n(o.leads)+'</td><td>'+n(o.matriculas)+'</td><td>'+n(o.pagas)+'</td></tr>').join('')+'</tbody></table></div>':'<p>Sem visitas neste período.</p>')+'</section>'+
   '<section class="lpa-quadro"><h4>Ligar aos anúncios do Meta</h4><div class="lpa-liga"><form onsubmit="lpaPixel(event)"><label>Número do Pixel<input name="pixel" inputmode="numeric" pattern="[0-9]{10,20}" title="Só números, de 10 a 20 dígitos" value="'+e(lista.pixel||'')+'" placeholder="Só números"></label><button class="btn" type="submit">Salvar</button><b class="lpa-sit '+(lista.pixel?'ok':'falta')+'">'+(lista.pixel?'Pixel ligado':'Pixel desligado')+'</b></form>'+
     '<div><p><strong>Parâmetros de URL do anúncio</strong></p><code>'+e(ETIQUETAS)+'</code><button type="button" class="btn btn-gh btn-sm" data-l="'+e(ETIQUETAS)+'" onclick="lpaCopiar(this)">Copiar parâmetros</button></div></div></section>'+
   '<section class="lpa-quadro"><h4>WhatsApp de cada polo</h4><p>Botão "Falar com o polo", depois do envio.</p><div class="lpa-polos">'+lista.polos.map(p=>'<label>'+e(String(p.nome).replace(/\/(AC|RO|AM)\b/,''))+'<span><input value="'+e(fone(p.whatsapp))+'" inputmode="numeric" data-polo="'+e(p.polo_id)+'"><button type="button" class="btn btn-gh btn-sm" onclick="lpaZap(this)">Salvar</button></span></label>').join('')+'</div></section>';
}

// ---------- carregar e desenhar ----------
function desenha(s){const b=document.querySelector('[data-admin-section="'+s+'"] .admin-section-body');if(b)b.innerHTML=s==='lp'?corpoLp():corpoProm();}
async function carrega(s){
  const st=ST[s],k=st.per,[a,b]=faixa(k),pede=st.pede=(st.pede||0)+1;st.erro='';
  try{
    const [r,l]=await Promise.all([db.rpc(s==='lp'?'lp_funil':'lp_promotores_resultado',{p_from:a,p_to:b}),db.rpc('lp_admin_lista')]);
    if(pede!==st.pede)return;if(r.error)throw r.error;if(l.error)throw l.error;
    st.dados=r.data;lista=l.data;
  }catch(x){if(pede!==st.pede)return;st.erro=x.message||String(x);}
  desenha(s);
}
const diz=(s,t)=>{ST[s].msg=t;desenha(s);};
window.lpaPer=(s,k)=>{ST[s].per=k;ST[s].msg='';document.querySelectorAll('[data-admin-section="'+s+'"] .lpa-per button').forEach((b,i)=>b.setAttribute('aria-pressed',String(PER[i][0]===k)));carrega(s);};
window.lpaVer=c=>{ST.prom.aberto=ST.prom.aberto===c?null:c;desenha('prom');};
window.lpaNovo=()=>{ST.prom.novo=!ST.prom.novo;ST.prom.msg='';desenha('prom');if(ST.prom.novo)document.querySelector('.lpa-novo input')?.focus();};
window.lpaSalvar=async ev=>{ev.preventDefault();const f=new FormData(ev.currentTarget),c=String(f.get('codigo')).trim().toLowerCase(),nome=String(f.get('nome')).trim();
  if(lista?.promotores.some(p=>p.codigo===c))return diz('prom','O código "'+c+'" já é de outro promotor. Escolha outro.');
  const {error}=await db.rpc('lp_promotor_salvar',{p_codigo:c,p_nome:nome,p_polo:f.get('polo')||null,p_ativo:true});
  if(error)return diz('prom',error.message);ST.prom.novo=false;ST.prom.msg=nome+' cadastrado. Copie o link e mande para essa pessoa.';carrega('prom');};
window.lpaAtivo=async(c,at)=>{const p=lista.promotores.find(x=>x.codigo===c);if(!p)return;
  if(!at&&!(await caixa('O link de '+p.nome+' para de aceitar cadastros. Os leads que já chegaram continuam no CRM.',{titulo:'Desativar o link?',ok:'Desativar'})))return;
  const {error}=await db.rpc('lp_promotor_salvar',{p_codigo:c,p_nome:p.nome,p_polo:p.polo_id,p_ativo:at});
  if(error)return diz('prom',error.message);ST.prom.msg='Link de '+p.nome+(at?' reativado.':' desativado.');carrega('prom');};
window.lpaApagar=async c=>{const p=lista.promotores.find(x=>x.codigo===c);if(!p||!(await caixa('O link de '+p.nome+' para de funcionar e some da lista. Isso não pode ser desfeito.',{titulo:'Apagar promotor?',ok:'Apagar',perigo:true})))return;
  const {error}=await db.rpc('lp_promotor_apagar',{p_codigo:c});if(error)return diz('prom',error.message);ST.prom.msg=p.nome+' apagado.';carrega('prom');};
window.lpaCopiar=async b=>{const t=b.dataset.t||(b.dataset.t=b.textContent);let ok=true;try{await navigator.clipboard.writeText(b.dataset.l);}catch{ok=false;}b.textContent=ok?'Copiado':'Não copiou';setTimeout(()=>b.textContent=t,1800);};
window.lpaPixel=async ev=>{ev.preventDefault();const id=String(new FormData(ev.currentTarget).get('pixel')).replace(/\D/g,'');
  const {error}=await db.rpc('lp_pixel_salvar',{p_id:id});if(error)return diz('lp',error.message);ST.lp.msg=id?'Pixel ligado na página.':'Pixel desligado.';carrega('lp');};
window.lpaZap=async b=>{const i=b.previousElementSibling,d=i.value.replace(/\D/g,'').replace(/^55(?=\d{11}$)/,'');
  if(d.length!==11){i.setCustomValidity('Use DDD e 9 dígitos.');i.reportValidity();i.oninput=()=>i.setCustomValidity('');return;}
  const {error}=await db.rpc('lp_polo_salvar',{p_polo:i.dataset.polo,p_whatsapp:'55'+d,p_ativo:true});
  if(error){i.setCustomValidity(error.message);i.reportValidity();i.oninput=()=>i.setCustomValidity('');return;}
  i.value=fone(d);b.textContent='Salvo';setTimeout(()=>b.textContent='Salvar',1800);};

const original=window.drawAdmin;
if(typeof original==='function')window.drawAdmin=function(){
  original.apply(this,arguments);
  if(currentProfile?.role!=='admin')return;
  const root=document.getElementById('admin-body');if(!root)return;
  for(const [id,t] of [['lp','Página de inscrição'],['prom','Promotores']]){
    if(root.querySelector('[data-admin-section="'+id+'"]'))continue;
    const d=document.createElement('details');d.className='admin-section';d.dataset.adminSection=id;
    d.innerHTML='<summary>'+t+'<span class="section-toggle" aria-hidden="true"></span></summary><div class="admin-section-body"></div>';
    root.append(d);desenha(id);
    d.addEventListener('toggle',()=>{if(d.open)carrega(id);});
  }
};
})();
