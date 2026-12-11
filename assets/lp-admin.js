// Administração > Página de inscrição e promotores: links dos promotores e WhatsApp de cada polo.
(function(){
'use strict';
const LP_URL=window.APP_CONFIG?.lpUrl||'https://rede-ac-centro.pages.dev';
let dados=null,msgT='';
const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fone=w=>{const d=String(w||'').replace(/\D/g,'').replace(/^55/,'');return d.length===11?'('+d.slice(0,2)+') '+d.slice(2,7)+'-'+d.slice(7):d;};
const link=c=>LP_URL+'/promotor.html?p='+encodeURIComponent(c);
const polos=()=>(snapshot?.polos||[]);

function corpo(){
  if(!dados)return '<p class="context">Carregando...</p>';
  const opt=sel=>'<option value="">Sem polo fixo</option>'+polos().map(p=>'<option value="'+e(p.id)+'"'+(p.id===sel?' selected':'')+'>'+e(p.name)+'</option>').join('');
  return '<p class="context">Endereço da página dos anúncios: <a href="'+e(LP_URL)+'" target="_blank" rel="noopener">'+e(LP_URL.replace(/^https?:\/\//,''))+'</a>. Os leads entram direto no CRM Comercial, na hora.</p>'+
   '<h4 class="lpa-t">Promotores de rua</h4><p class="context">Cada promotor tem um link próprio. O lead que ele cadastrar chega no CRM com o nome dele.</p>'+
   '<form class="lpa-novo" onsubmit="lpaSalvar(event)"><div class="lpa-campo"><span>Nome do promotor</span><input name="nome" required placeholder="Ex.: João Pedro"></div>'+
   '<div class="lpa-campo"><span>Código do link</span><input name="codigo" required placeholder="Ex.: joao" pattern="[A-Za-z0-9]{2,30}" title="Só letras e números, sem espaço"><small>Só letras e números. Vira o final do link.</small></div>'+
   '<div class="lpa-campo"><span>Polo</span><select name="polo">'+opt('')+'</select></div><button class="btn btn-pt lpa-cad" type="submit">+ Cadastrar promotor</button></form>'+
   (dados.promotores.length?'<div class="lpa-lista">'+
     dados.promotores.map(p=>'<div class="lpa-card'+(p.ativo?'':' lpa-off')+'"><div class="lpa-quem"><strong>'+e(p.nome)+(p.ativo?'':' · desativado')+'</strong><small>'+e((polos().find(x=>x.id===p.polo_id)||{}).name||'Sem polo fixo')+' · '+p.leads+' lead'+(p.leads==1?'':'s')+' no semestre</small></div>'+
       '<div class="lpa-link"><code>'+e(link(p.codigo).replace(/^https?:\/\//,''))+'</code><button type="button" class="btn btn-pt btn-sm" data-l="'+e(link(p.codigo))+'" onclick="lpaCopiar(this)">Copiar link</button></div>'+
       '<span class="lpa-acoes"><button type="button" class="btn btn-gh btn-sm" onclick="lpaAtivo(\''+e(p.codigo)+'\','+!p.ativo+')">'+(p.ativo?'Desativar':'Reativar')+'</button>'+(p.leads?'':'<button type="button" class="btn btn-gh btn-sm lpa-apagar" onclick="lpaApagar(\''+e(p.codigo)+'\')">Apagar</button>')+'</span></div>').join('')+'</div>'
     :'<p class="context">Nenhum promotor cadastrado ainda.</p>')+
   '<p class="lpa-msg" role="status">'+e(msgT)+'</p>'+
   '<h4 class="lpa-t">WhatsApp de cada polo</h4><p class="context">Número do botão "Falar com o polo" que aparece depois que a pessoa se inscreve, na página dos anúncios e na dos promotores. Mudou aqui, vale na hora nas duas.</p>'+
   '<div class="lpa-polos">'+dados.polos.map(p=>'<label>'+e(p.nome)+'<span><input value="'+e(fone(p.whatsapp))+'" inputmode="numeric" data-polo="'+e(p.polo_id)+'"><button type="button" class="btn btn-gh btn-sm" onclick="lpaZap(this)">Salvar</button></span></label>').join('')+'</div>'+'';
}
function desenha(){const b=document.querySelector('[data-admin-section="lp"] .admin-section-body');if(b)b.innerHTML=corpo();}
async function carrega(){const {data,error}=await db.rpc('lp_admin_lista');if(error){msgT=error.message;}else dados=data;desenha();}
const ok=t=>{msgT=t;carrega();};
window.lpaSalvar=async ev=>{ev.preventDefault();const f=ev.target;const {error}=await db.rpc('lp_promotor_salvar',{p_codigo:f.codigo.value,p_nome:f.nome.value,p_polo:f.polo.value,p_ativo:true});
  if(error){msgT=error.message;desenha();return;}ok(f.nome.value.trim()+' cadastrado. Copie o link e mande pelo WhatsApp.');};
window.lpaAtivo=async(c,at)=>{const p=dados.promotores.find(x=>x.codigo===c);const {error}=await db.rpc('lp_promotor_salvar',{p_codigo:c,p_nome:p.nome,p_polo:p.polo_id||'',p_ativo:at});
  if(error){msgT=error.message;desenha();return;}ok(p.nome+(at?' reativado.':' desativado. O link dele parou de funcionar.'));};
window.lpaApagar=async c=>{const p=dados.promotores.find(x=>x.codigo===c);let ok;try{ok=await caixa('Apagar o link de '+p.nome+'? O link para de funcionar e some da lista. Isso não pode ser desfeito.',{titulo:'Apagar promotor',ok:'Apagar',cancelar:'Cancelar',perigo:true});}catch{ok=confirm('Apagar o link de '+p.nome+'?');}if(!ok)return;
  const {error}=await db.rpc('lp_promotor_apagar',{p_codigo:c});if(error){msgT=error.message;desenha();return;}ok2(p.nome+' apagado.');};
const ok2=t=>ok(t);
window.lpaCopiar=b=>{navigator.clipboard?.writeText(b.dataset.l);b.textContent='✓ Copiado';setTimeout(()=>b.textContent='Copiar link',1800);};
window.lpaZap=async b=>{const i=b.previousElementSibling,d=i.value.replace(/\D/g,'').replace(/^55/,'');
  if(d.length!==11){msgT='O WhatsApp precisa de DDD + 9 dígitos.';desenha();return;}
  const {error}=await db.rpc('lp_polo_salvar',{p_polo:i.dataset.polo,p_whatsapp:'55'+d,p_ativo:true});if(error){msgT=error.message;desenha();return;}ok('WhatsApp do polo salvo.');};

const original=window.drawAdmin;
if(typeof original==='function'){
  window.drawAdmin=function(){
    original.apply(this,arguments);
    if(currentProfile?.role!=='admin')return;
    const root=document.getElementById('admin-body');if(!root||root.querySelector('[data-admin-section="lp"]'))return;
    const d=document.createElement('details');d.className='admin-section';d.dataset.adminSection='lp';
    d.innerHTML='<summary>Página de inscrição e promotores<span class="section-toggle" aria-hidden="true"></span></summary><div class="admin-section-body">'+corpo()+'</div>';
    const env=root.querySelector('.env-secao');env?env.after(d):root.prepend(d);
    d.addEventListener('toggle',()=>{if(d.open)carrega();});
  };
}
const css=document.createElement('style');css.textContent=`
.lpa-t{font-size:17px;font-weight:700;margin:22px 0 4px}
[data-admin-section="lp"] .context{margin:0 0 12px}
.lpa-novo{display:grid;grid-template-columns:1.3fr 1fr 1.2fr auto;gap:12px;align-items:start;background:#F6F6F5;border-radius:12px;padding:16px}
.lpa-campo{display:flex;flex-direction:column;gap:6px;font-size:13px;font-weight:600}
.lpa-campo small{font-weight:400;color:#575756;font-size:12px}
.lpa-campo input,.lpa-campo select,.lpa-polos input{font:inherit;width:100%;min-height:44px;padding:8px 12px;border:1px solid rgba(35,31,32,.2);border-radius:8px;background:#fff;box-sizing:border-box}
.lpa-cad{margin-top:25px;min-height:44px;white-space:nowrap}
.lpa-lista{display:grid;gap:8px;margin-top:12px}
.lpa-card{display:grid;grid-template-columns:minmax(180px,1fr) minmax(0,2fr) auto;gap:14px;align-items:center;padding:12px 14px;border:1px solid rgba(35,31,32,.12);border-radius:12px}
.lpa-quem small{display:block;color:#575756;font-size:13px}
.lpa-link{display:flex;gap:8px;align-items:center;min-width:0}
.lpa-link code{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;background:#F6F6F5;border-radius:6px;padding:8px 10px;font-size:13px}
.lpa-off{opacity:.55}
.lpa-acoes{display:flex;gap:6px}
.lpa-apagar{color:var(--r,#B42318);border-color:currentColor}
.lpa-polos{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px}
.lpa-polos label{display:flex;flex-direction:column;gap:6px;font-size:13px;font-weight:600}
.lpa-polos span{display:flex;gap:6px}.lpa-polos input{flex:1}
.lpa-msg{margin-top:10px;font-weight:600;min-height:1em}
@media(max-width:900px){.lpa-novo,.lpa-card{grid-template-columns:1fr}.lpa-cad{margin-top:0}}`;
document.head.appendChild(css);
})();
