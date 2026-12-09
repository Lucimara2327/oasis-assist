/* ===== Tela do orçamento mais curta (visual aprovado): cliente em uma linha, abas com ícone,
   IA e "Entender" na mesma linha, itens com "Ver cálculo", local/observações recolhidos e total grande ===== */
(function(){var V=$("v-calc");if(!V||!$("flow"))return;V.classList.add("c2");
 function SV(p,c){return'<svg class="'+(c||"")+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+p+"</svg>"}
 var IC={msg:'<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',rul:'<path d="M21.3 8.7 8.7 21.3a1 1 0 0 1-1.4 0l-4.6-4.6a1 1 0 0 1 0-1.4L15.3 2.7a1 1 0 0 1 1.4 0l4.6 4.6a1 1 0 0 1 0 1.4z"/><path d="m7.5 10.5 2 2M10.5 7.5l2 2M13.5 4.5l2 2M4.5 13.5l2 2"/>',
  chev:'<path d="m9 18 6-6-6-6"/>',send:'<path d="m22 2-7 20-4-9-9-4z"/><path d="M22 2 11 13"/>',save:'<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-8H7v8M7 3v5h8"/>',trash:'<path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/>',user:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'};
 var tt=document.querySelector('.tabs [data-t="txt"]'),tm=document.querySelector('.tabs [data-t="man"]');
 if(tt)tt.innerHTML=SV(IC.msg)+"<span>Mensagem</span>";if(tm)tm.innerHTML=SV(IC.rul)+"<span>Manual</span>";
 var cc=$("cli-card");if(cc){cc.classList.add("cli1");var fo=$("fone");if(fo)fo.placeholder="Telefone";var ic=document.createElement("span");ic.className="cli-ic";ic.innerHTML=SV(IC.user);cc.insertBefore(ic,cc.firstChild)}
 /* IA + Entender na mesma linha, logo abaixo da mensagem */
 var ler=$("ler"),ai=$("ai-on"),msg=$("msg");
 if(ler&&msg){var row=document.createElement("div");row.className="ai-row";if(ai){var lab=ai.closest("label");lab.classList.add("sw-l");[].slice.call(lab.childNodes).forEach(function(n){if(n.nodeType===3)n.remove()});lab.insertAdjacentHTML("beforeend","<span>Usar a IA</span>");lab.title="Usar a IA para entender a mensagem";row.appendChild(lab)}row.appendChild(ler);msg.insertAdjacentElement("afterend",row)}
 /* itens: título "Itens" com "+ Adicionar item" */
 var fc=$("flow").querySelector(".card"),h2=fc&&fc.querySelector("h2");
 if(fc){var sec=document.createElement("div");sec.className="sec";sec.innerHTML='<span>Itens</span><button type="button" class="link" id="c2-add">+ Adicionar item</button>';fc.parentNode.insertBefore(sec,fc);if(h2)h2.remove();
  $("c2-add").onclick=function(){tab("man");var p=$("mp");if(p){p.scrollIntoView({block:"center",behavior:"smooth"});setTimeout(function(){p.focus()},250)}}}
 /* local e observações: recolhidos (abrem sozinhos se tiverem algo) */
 var sd=fc&&fc.querySelector(".svcd");
 if(sd){var dt=document.createElement("details");dt.className="c2-more";dt.id="c2-more";dt.innerHTML='<summary><span>+ Local de instalação e observações</span>'+SV(IC.chev,"chv")+"</summary>";sd.parentNode.insertBefore(dt,sd);dt.appendChild(sd)}
 /* total e botões */
 var tot=fc&&fc.querySelector(".tot"),g=$("ger"),s=$("sdraft"),n=$("novo");
 if(tot&&g&&s&&n){var w=document.createElement("div");w.className="c2-tot";tot.parentNode.insertBefore(w,tot);w.appendChild(tot);
  var tv=$("tt");tv.insertAdjacentHTML("beforebegin",'<s id="c2-sub" class="c2-sub"></s>');var vv=document.createElement("span");vv.className="c2-tv";tv.parentNode.insertBefore(vv,$("c2-sub"));vv.appendChild($("c2-sub"));vv.appendChild(tv);
  var b=document.createElement("div");b.className="c2-btns";w.appendChild(b);b.appendChild(g);b.appendChild(s);b.appendChild(n);
  g.innerHTML=SV(IC.send)+"<span>Gerar orçamento</span>";
  s.innerHTML=SV(IC.save)+'<span class="sr">Salvar rascunho</span>';s.title="Salvar rascunho";s.setAttribute("aria-label","Salvar rascunho");
  n.innerHTML=SV(IC.trash)+'<span class="sr">Novo orçamento (limpar tudo)</span>';n.title="Novo orçamento (limpar tudo)";n.setAttribute("aria-label","Novo orçamento (limpar tudo)")}
 /* itens com "Ver cálculo" (a conta completa continua lá, só fica recolhida) */
 var OPEN={};
 function items2(){document.querySelectorAll("#its .it").forEach(function(it){if(it.classList.contains("fx-it")||it.querySelector(".it-act"))return;
  var r=it.querySelector(".r"),sp=r&&r.children[0];if(!sp)return;var e=it.querySelector("[data-e]"),d=it.querySelector("[data-d]"),id=e?e.getAttribute("data-e"):"";
  var t=sp.textContent,m=t.match(/^(\d+)\.\s([\s\S]*)$/),P=(m?m[2]:t).split(" — "),sub=P.slice(1).filter(function(x){return!/^qtd 1$/.test(x)}).join(" · ");
  sp.innerHTML="<b>"+esc((m?m[1]+". ":"")+P[0])+"</b>"+(sub?"<small>"+esc(sub)+"</small>":"");
  var a=document.createElement("div");a.className="it-act";a.innerHTML='<button type="button" class="it-tg" aria-expanded="false">'+SV(IC.chev,"chv")+"<span>Ver cálculo</span></button>";
  r.insertAdjacentElement("afterend",a);var g2=e&&e.parentNode;if(e){e.className="it-sm";a.appendChild(e)}if(d){d.className="it-sm";a.appendChild(d)}if(g2&&!g2.children.length)g2.remove();
  var tg=a.querySelector(".it-tg");function set(o){it.classList.toggle("open",o);tg.setAttribute("aria-expanded",o?"true":"false");tg.lastChild.textContent=o?"Ocultar cálculo":"Ver cálculo"}
  set(!!OPEN[id]);tg.onclick=function(){OPEN[id]=!OPEN[id];set(OPEN[id])}})}
 var r0=render;render=function(){var r=r0();items2();var lr=$("ler");if(lr)lr.textContent=items.some(function(z){return z.src==="msg"})?"Entender de novo":"Entender ›";var sb=$("c2-sub");if(sb)sb.textContent=r.dsc?brl(r.sub):"";
  var mo=$("c2-more");if(mo&&!mo.open&&($("sloc").value||$("sobs").value))mo.open=true;return r};
 render()})();
