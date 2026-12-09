// Telefones da pessoa (09/12/2026): mostra todos os números conhecidos (relatório, inscrição, lead
// e os cadastrados pela equipe), marca o principal e deixa escolher para qual mandar a mensagem.
// Uso: TEL.montar(caixa, ref, {principal, aoEscolher(numero)})  ref = 'I:<inscrição>' ou pkey do lead.
(function(){
'use strict';
const fmt=m=>m&&m.length>=10?m.replace(/^(\d{2})(\d{4,5})(\d{4})$/,'($1) $2-$3'):m;
const esc2=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function desenhar(box,lista,o){
  const atual=box.dataset.atual||'',varios=lista.length>1,aberto=box.dataset.form==='1';
  box.innerHTML='<div class="tel-topo"><strong>Telefone'+(varios?'s':'')+'</strong>'+(varios?'<span>'+lista.length+' números. Se um não responder, tente o outro.</span>':'')+'</div>'+
   '<ul class="tel-lista">'+lista.map((t,i)=>'<li class="'+(varios&&t.phone===atual?'tel-ativo':'')+'"><div class="tel-num"><strong>'+esc2(fmt(t.phone))+'</strong>'+(i===0&&varios?'<em class="tel-principal">principal</em>':'')+'<small>'+esc2(t.fonte)+'</small></div>'+
     '<div class="tel-acoes">'+(varios?(t.phone===atual?'<span class="tel-usando">✓ Mensagem vai para este</span>':'<button type="button" class="tel-btn" data-usar="'+esc2(t.phone)+'">Usar este</button>'):'')+
     '<a class="tel-btn" href="tel:+55'+esc2(t.phone)+'">Ligar</a></div></li>').join('')+'</ul>'+
   (aberto?'<form class="tel-novo"><label>Outro número (achou no Gioconda ou com o aluno)<input type="tel" inputmode="tel" placeholder="(68) 99999-9999" maxlength="20" required></label><button type="submit" class="tel-btn tel-btn-forte">Salvar número</button><button type="button" class="tel-btn" data-fechar="1">Cancelar</button></form>':'<button type="button" class="tel-mais" data-abrir="1">+ Adicionar outro número</button>')+
   '<p class="tel-msg" role="status" aria-live="polite"></p>';
}
async function montar(box,ref,o={}){
  if(!box||!ref||typeof db==='undefined'||!db||typeof snapshot==='undefined'||!snapshot)return;
  const camp=snapshot.campaign.id;box.classList.add('tel-box');box.innerHTML='<p class="tel-msg">Carregando telefones...</p>';
  let lista=[];
  try{const {data,error}=await db.rpc('phones_of',{p_campaign:camp,p_ref:ref});if(error)throw error;lista=data||[];}
  catch(e){box.innerHTML='<p class="tel-msg">Não consegui carregar os outros números ('+esc2(e.message)+').</p>';return;}
  if(o.principal&&!lista.some(t=>t.phone===o.principal))lista.unshift({phone:o.principal,fonte:'Celular do cadastro'});
  if(!box.dataset.atual)box.dataset.atual=(lista[0]||{}).phone||'';
  desenhar(box,lista,o);
  box.onclick=e=>{if(e.target.closest('[data-abrir]')){box.dataset.form='1';desenhar(box,lista,o);box.querySelector('.tel-novo input').focus();return;}if(e.target.closest('[data-fechar]')){box.dataset.form='';desenhar(box,lista,o);return;}const b=e.target.closest('[data-usar]');if(!b)return;box.dataset.atual=b.dataset.usar;desenhar(box,lista,o);o.aoEscolher?.(b.dataset.usar);};
  box.onsubmit=async e=>{e.preventDefault();const inp=box.querySelector('.tel-novo input'),msg=box.querySelector('.tel-msg');msg.textContent='Salvando...';
    try{const {data,error}=await db.rpc('phone_add',{p_campaign:camp,p_ref:ref,p_phone:inp.value});if(error)throw error;lista=data||lista;const novo=String(inp.value).replace(/\D/g,'').replace(/^55(?=\d{10,11}$)/,'');box.dataset.atual=lista.some(t=>t.phone===novo)?novo:box.dataset.atual;box.dataset.form='';desenhar(box,lista,o);o.aoEscolher?.(box.dataset.atual);box.querySelector('.tel-msg').textContent='Número salvo. A equipe toda passa a ver.';}
    catch(err){msg.textContent=err.message||'Não consegui salvar.';}};
  if(lista[0])o.aoEscolher?.(box.dataset.atual);
}
window.TEL={montar,fmt};
})();
