/* ===== Tela de PDF: só organização visual. Campos, ids e geração dos PDFs não mudam. ===== */
(function(){
 var V=$("v-pdf"),M=V&&V.querySelector("main"),sel=$("dtipo"),pane=$("p-for");if(!M||!sel||!pane)return;
 var SV='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';
 M.classList.add("pdf-page");
 /* topo */
 var h1=M.querySelector("h1"),sub=M.querySelector("p.sub"),top=document.createElement("div");top.className="wa-hd";h1.replaceWith(top);var tw=document.createElement("div");h1.textContent="Documento em PDF";tw.appendChild(h1);if(sub){sub.classList.add("c-sub");sub.textContent="Orçamento, pedido concluído ou recibo";tw.appendChild(sub)}top.appendChild(tw);
 /* 1. tipo do documento (botões grandes; o seletor original continua e manda) */
 var tc=sel.closest(".card"),tnote=tc&&tc.querySelector("p.note");
 var seg=document.createElement("div");seg.className="pdf-seg";seg.setAttribute("role","radiogroup");seg.setAttribute("aria-label","Tipo de documento");
 var IC={orc:'<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>',ped:'<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',rec:'<path d="M6 2.5h12v19l-3-2-3 2-3-2-3 2z"/><path d="M9 7.5h6M9 11.5h6M9 15.5h3"/>'};
 seg.innerHTML=[].map.call(sel.options,function(o){return'<button type="button" role="radio" data-dt="'+o.value+'">'+SV+(IC[o.value]||IC.orc)+"</svg><span>"+o.textContent+"</span></button>"}).join("");
 top.after(seg);sel.classList.add("sr");sel.tabIndex=-1;sel.setAttribute("aria-hidden","true");seg.appendChild(sel);
 seg.addEventListener("click",function(e){var b=e.target.closest("[data-dt]");if(!b||sel.value===b.dataset.dt)return;sel.value=b.dataset.dt;sel.dispatchEvent(new Event("change",{bubbles:true}));pdfSegSync()});
 sel.addEventListener("change",pdfSegSync);
 if(tc)tc.remove();
 /* 2. card da IA com cabeçalho e texto mais curto */
 var fx=$("fx-card");if(fx){var h2=fx.querySelector("h2");if(h2){var hd=document.createElement("div");hd.className="pr-hd";hd.innerHTML='<span class="set-ic" style="--ic:#8b6cff" aria-hidden="true">'+SV+'<path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/></svg></span><div><h2>Escreva e a IA monta o PDF</h2><p class="note">Serviços com os valores e, se quiser, cliente, endereço e forma de pagamento (ex.: 4x no cartão). Não precisa fazer o cálculo.</p></div>';h2.replaceWith(hd);var n=fx.querySelector(":scope > p.note");if(n)n.remove()}}
 /* 3. detalhes: formal e simples viram "opções", com os campos lado a lado */
 function sum(d,ic,col,t,s){var su=d.querySelector("summary");if(su)su.innerHTML='<span class="set-ic" style="--ic:'+col+'" aria-hidden="true">'+SV+ic+'</svg></span><span class="set-tx"><b>'+t+"</b><small>"+s+'</small></span><span class="set-ch" aria-hidden="true">›</span>';d.classList.add("pdf-opt")}
 var df=$("dform"),ds=$("dsimp");
 if(df){sum(df,'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',"#4fc3f7","Dados do PDF formal","Endereço, condições, vendedor, frete e desconto");
  var body=document.createElement("div");body.className="pdf-fields";[].slice.call(df.children).forEach(function(c){if(c.tagName!=="SUMMARY"&&c.id!=="gformal")body.appendChild(c)});df.appendChild(body);
  var kids=[].slice.call(body.children);body.innerHTML="";for(var i=0;i<kids.length;i++){if(kids[i].tagName==="LABEL"&&kids[i+1]&&/INPUT|SELECT/.test(kids[i+1].tagName)){var w=document.createElement("div");w.className="pdf-f"+(/fend|fcon|fmail/.test(kids[i+1].id)?" wide":"");w.appendChild(kids[i]);w.appendChild(kids[i+1]);body.appendChild(w);i++}else body.appendChild(kids[i])}}
 if(ds){sum(ds,'<path d="M4 7h16M4 12h10M4 17h7"/>',"#ff9f43","Opções do PDF simples","Forma de pagamento e preço à vista");var nn=ds.querySelector(":scope > p.note");if(nn)nn.remove();
  var b2=document.createElement("div");b2.className="pdf-fields";[].slice.call(ds.children).forEach(function(c){if(c.tagName!=="SUMMARY"&&c.id!=="gsimples")b2.appendChild(c)});ds.appendChild(b2);
  var k2=[].slice.call(b2.children);b2.innerHTML="";for(var j=0;j<k2.length;j++){if(k2[j].tagName==="LABEL"&&k2[j+1]&&/INPUT|SELECT/.test(k2[j+1].tagName)){var w2=document.createElement("div");w2.className="pdf-f";w2.appendChild(k2[j]);w2.appendChild(k2[j+1]);b2.appendChild(w2);j++}else b2.appendChild(k2[j])}}
 var opt=document.createElement("div");opt.className="card set-grp pdf-opts";if(df)opt.appendChild(df);if(ds)opt.appendChild(ds);pane.appendChild(opt);
 /* 4. gerar: os dois botões juntos no fim */
 var gen=document.createElement("div");gen.className="card pdf-gen";gen.innerHTML='<h2 class="pdf-gt">Gerar PDF</h2><div class="pdf-gb"><div><button type="button" class="pdf-b" data-slot="f"></button><small>Completo: endereço, condições e frete</small></div><div><button type="button" class="pdf-b s" data-slot="s"></button><small>Direto ao ponto: cliente e itens</small></div></div>'+(tnote?'<p class="note">'+tnote.textContent+"</p>":"");
 pane.appendChild(gen);
 var gf=$("gformal"),gs=$("gsimples");if(gf){gf.textContent="📑 PDF formal";gf.className="pdf-b";gen.querySelector('[data-slot="f"]').replaceWith(gf)}if(gs){gs.textContent="📄 PDF simples";gs.className="pdf-b s";gen.querySelector('[data-slot="s"]').replaceWith(gs)}
 pdfSegSync();
})();
function pdfSegSync(){var v=($("dtipo")||{}).value||"orc";document.querySelectorAll(".pdf-seg [data-dt]").forEach(function(b){var on=b.dataset.dt===v;b.classList.toggle("on",on);b.setAttribute("aria-checked",on?"true":"false")})}
if(typeof pdfSum==="function"){var _pdfSum2=pdfSum;pdfSum=function(r){_pdfSum2(r);pdfSegSync()}}
