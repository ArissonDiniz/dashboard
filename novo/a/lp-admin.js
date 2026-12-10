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
   '<h4 class="lpa-t">Promotores de rua</h4>'+
   '<form class="lpa-novo" onsubmit="lpaSalvar(event)"><label>Nome<input name="nome" required placeholder="Ex.: João Pedro"></label>'+
   '<label>Código do link<input name="codigo" required placeholder="joao" pattern="[A-Za-z0-9]{2,30}" title="Só letras e números"></label>'+
   '<label>Polo<select name="polo">'+opt('')+'</select></label><button class="btn btn-pt" type="submit">Cadastrar</button></form>'+
   (dados.promotores.length?'<table class="lpa-tab"><thead><tr><th>Promotor</th><th>Leads no semestre</th><th>Link</th><th></th></tr></thead><tbody>'+
     dados.promotores.map(p=>'<tr class="'+(p.ativo?'':'lpa-off')+'"><td><strong>'+e(p.nome)+'</strong><small>'+e((polos().find(x=>x.id===p.polo_id)||{}).name||'Sem polo fixo')+'</small></td><td>'+p.leads+'</td>'+
       '<td><button type="button" class="btn btn-gh btn-sm" data-l="'+e(link(p.codigo))+'" onclick="lpaCopiar(this)">Copiar link</button></td>'+
       '<td><button type="button" class="btn btn-gh btn-sm" onclick="lpaAtivo(\''+e(p.codigo)+'\','+!p.ativo+')">'+(p.ativo?'Desativar':'Reativar')+'</button></td></tr>').join('')+'</tbody></table>'
     :'<p class="context">Nenhum promotor cadastrado ainda.</p>')+
   '<h4 class="lpa-t">WhatsApp de cada polo</h4><p class="context">É o número do botão que a pessoa vê depois de enviar o formulário.</p>'+
   '<div class="lpa-polos">'+dados.polos.map(p=>'<label>'+e(p.nome)+'<span><input value="'+e(fone(p.whatsapp))+'" inputmode="numeric" data-polo="'+e(p.polo_id)+'"><button type="button" class="btn btn-gh btn-sm" onclick="lpaZap(this)">Salvar</button></span></label>').join('')+'</div>'+
   '<p class="lpa-msg" role="status">'+e(msgT)+'</p>';
}
function desenha(){const b=document.querySelector('[data-admin-section="lp"] .admin-section-body');if(b)b.innerHTML=corpo();}
async function carrega(){const {data,error}=await db.rpc('lp_admin_lista');if(error){msgT=error.message;}else dados=data;desenha();}
const ok=t=>{msgT=t;carrega();};
window.lpaSalvar=async ev=>{ev.preventDefault();const f=ev.target;const {error}=await db.rpc('lp_promotor_salvar',{p_codigo:f.codigo.value,p_nome:f.nome.value,p_polo:f.polo.value,p_ativo:true});
  if(error){msgT=error.message;desenha();return;}ok(f.nome.value.trim()+' cadastrado. Copie o link e mande pelo WhatsApp.');};
window.lpaAtivo=async(c,at)=>{const p=dados.promotores.find(x=>x.codigo===c);const {error}=await db.rpc('lp_promotor_salvar',{p_codigo:c,p_nome:p.nome,p_polo:p.polo_id||'',p_ativo:at});
  if(error){msgT=error.message;desenha();return;}ok(p.nome+(at?' reativado.':' desativado. O link dele parou de funcionar.'));};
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
.lpa-t{font-size:16px;font-weight:700;margin:18px 0 8px}
.lpa-novo{display:grid;grid-template-columns:1fr 1fr 1fr auto;gap:10px;align-items:end}
.lpa-novo label,.lpa-polos label{display:grid;gap:4px;font-size:13px;font-weight:600}
.lpa-novo input,.lpa-novo select,.lpa-polos input{font:inherit;min-height:40px;padding:6px 10px;border:1px solid rgba(35,31,32,.2);border-radius:8px}
.lpa-tab{width:100%;border-collapse:collapse;margin-top:12px;font-size:14px}
.lpa-tab th{text-align:left;font-size:12px;color:#575756;padding:6px 8px;border-bottom:1px solid rgba(35,31,32,.14)}
.lpa-tab td{padding:8px;border-bottom:1px solid rgba(35,31,32,.08)}
.lpa-tab small{display:block;color:#575756}
.lpa-off{opacity:.5}
.lpa-polos{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:10px}
.lpa-polos span{display:flex;gap:6px}.lpa-polos input{flex:1}
.lpa-msg{margin-top:10px;font-weight:600;min-height:1em}
@media(max-width:720px){.lpa-novo{grid-template-columns:1fr}}`;
document.head.appendChild(css);
})();
