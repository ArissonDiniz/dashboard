// Meu dia (29/11/2026): mesmo cartão no CRM e no acompanhamento.
// Número grande, progresso do dia, botão "Começar atendimento" e os passos da fila em ordem.
window.DIA={html(o){
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const hoje=new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Rio_Branco',weekday:'long',day:'2-digit',month:'2-digit'}).format(new Date());
  const passos=(o.passos||[]).map((p,i)=>'<button type="button" class="dia-passo'+(p.ativo?' dia-ativo':'')+(p.urgente&&p.n?' dia-urgente':'')+'" '+(p.n?'':'disabled ')+'onclick="'+p.onclick+'" aria-pressed="'+!!p.ativo+'">'+
    '<span class="dia-ordem">'+(i+1)+'</span><span class="dia-pn">'+p.n+'</span><span class="dia-pt">'+esc(p.t)+'</span><span class="dia-pd">'+esc(p.d||'')+'</span></button>').join('');
  const nova=!(DIA._vistos||(DIA._vistos=new Set())).has(o.acao);DIA._vistos.add(o.acao);
  return '<div class="dia'+(nova?' dia-entra':'')+'">'+
    '<div class="dia-topo"><div class="dia-frase"><p class="dia-rot">'+esc(o.rotulo)+' <span>'+esc(hoje)+'</span></p>'+
      (o.n?'<p class="dia-grande"><strong>'+o.n+'</strong> '+esc(o.unidade)+'</p>':'<p class="dia-grande dia-ok">'+esc(o.vazio)+'</p>')+
      (o.pct!=null?'<div class="dia-prog" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+o.pct+'" aria-label="Progresso do dia"><span style="width:'+o.pct+'%"></span></div>':'')+
      (o.feitos?'<p class="dia-feitos">'+o.feitos+'</p>':'')+'</div>'+
    (o.n&&o.acao?'<div class="dia-acao"><button type="button" class="dia-comecar" onclick="'+o.acao+'"><span>Começar atendimento</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button><p>'+esc(o.dica)+'</p></div>':'')+
    '</div>'+(passos?'<div class="dia-passos" role="group" aria-label="Fila em ordem">'+passos+'</div>':'')+(o.extra||'')+'</div>';
}};
