/* ===== Calculadora: visual novo (prévia aprovada). Só aparência: cálculo, campos e ids continuam os mesmos. ===== */
(function(){var V=$("v-calc"),M=V&&V.querySelector("main"),fl=$("flow");if(!M||!fl)return;V.classList.add("c3");
 function SV(p){return'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+p+"</svg>"}
 /* 1. topo: título + situação + lixeira (o mesmo botão "Novo orçamento") */
 var h1=M.querySelector(":scope > h1"),nv=$("novo");
 if(h1){var hd=document.createElement("div");hd.className="wa-hd c3-hd";h1.replaceWith(hd);var tw=document.createElement("div");tw.appendChild(h1);tw.insertAdjacentHTML("beforeend",'<p class="c3-st" id="c3-st"></p>');hd.appendChild(tw);if(nv){nv.className="wa-ib c3-new";hd.appendChild(nv)}}
 /* 2. cliente com iniciais */
 var cic=document.querySelector("#cli-card .cli-ic"),cli=$("cli");if(cli)cli.addEventListener("input",c3Cli);
 /* 3. local/observações + desconto como linhas de um cartão */
 var mo=$("c2-more"),dc=$("dsc-card"),av=$("avs");
 if(mo||dc){var g=document.createElement("div");g.className="card set-grp c3-ex";var fc=fl.querySelector(".card");fc.after(g);
  if(mo){g.appendChild(mo);var su=mo.querySelector("summary");if(su)su.innerHTML='<span class="set-ic" style="--ic:#ff9f43" aria-hidden="true">'+SV('<path d="M12 21s-7-6.1-7-11.5a7 7 0 0 1 14 0C19 14.9 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>')+'</span><span class="set-tx"><b>Local e observações</b><small id="c3-loc">Ex.: banheiro da suíte</small></span><span class="set-ch" aria-hidden="true">›</span>';
   ["sloc","sobs"].forEach(function(i){var e=$(i);if(e)e.addEventListener("input",c3Loc)})}
  if(dc){g.appendChild(dc);var lb=dc.querySelector(".dsc-row label");if(lb){lb.textContent="Desconto";lb.insertAdjacentHTML("beforebegin",'<span class="set-ic" style="--ic:#e0a800" aria-hidden="true">'+SV('<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.5"/>')+"</span>")}}
  if(av)g.after(av)}
 /* 4. barra do total: "Gerar" curto */
 var tb=fl.querySelector(".c2-tot"),gr=$("ger");if(gr){var sp=gr.querySelector("span");if(sp)sp.textContent="Gerar"}
 if(tb){var ex=$("flow").querySelector(".c3-ex");if(ex)ex.after(tb);tb.classList.add("c3-bar")}
 /* 5. perguntas para o cliente: título com a contagem, mensagem recolhida, enviar no WhatsApp */
 var qc=$("qc");if(qc){var h2=qc.querySelector("h2"),nt=qc.querySelector("p.note"),pre=$("qt"),cp=$("qcp"),cl=$("qclr");
  var top=document.createElement("div");top.className="pr-hd";top.innerHTML='<span class="set-ic" style="--ic:#ffc94d;color:#062a2a" aria-hidden="true">'+SV('<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6M12 17h0"/>')+'</span><div><h2 id="c3-qn">Perguntas para o cliente</h2><p class="note">Faltam informações para o orçamento ficar certo. A mensagem já está pronta.</p></div>';
  if(h2)h2.replaceWith(top);if(nt)nt.remove();
  if(pre){var d=document.createElement("details");d.className="c3-qd";d.innerHTML="<summary>Ver a mensagem</summary>";pre.before(d);d.appendChild(pre)}
  var bb=document.createElement("div");bb.className="c3-qb";if(cp){cp.textContent="Copiar perguntas";bb.appendChild(cp)}
  var wa=document.createElement("button");wa.type="button";wa.className="s";wa.id="c3-qwa";wa.textContent="Enviar no WhatsApp";bb.appendChild(wa);qc.appendChild(bb);
  wa.onclick=function(){window.open(waLink($("fone").value,($("qt")||{}).textContent||""),"_blank")};
  if(cl){cl.className="link c3-qclr";qc.appendChild(cl)}}
 /* 6. resultado da leitura: "Entendi N itens" + o que foi suposto; o texto completo continua em "ver detalhes" */
 var no=$("notas");if(no){var busy=false,mob=new MutationObserver(function(){if(!busy)c3Notas()});c3Notas.o=mob;c3Notas.busy=function(b){busy=b};mob.observe(no,{childList:true,characterData:true,subtree:true})}
 var r0=render;render=function(){var r=r0();c3Sync(r);return r};
 c3Notas();render()})();
var C3A=[];
function c3Ini(n){var p=String(n||"").replace(/[^A-Za-zÀ-ÿ0-9 ]/g," ").trim().split(/\s+/);return p[0]?((p[0][0]||"")+(p.length>1?p[p.length-1][0]:"")).toUpperCase():""}
function c3Cli(){var c=document.querySelector("#cli-card .cli-ic"),n=($("cli")||{}).value||"",i=c3Ini(n);if(!c)return;
 if(i){var h=0;n.split("").forEach(function(x){h=(h*31+x.charCodeAt(0))%360});if(c.dataset.i!==i){c.dataset.i=i;c.classList.add("wa-av");c.style.setProperty("--h",h);c.textContent=i}}
 else if(c.dataset.i){delete c.dataset.i;c.classList.remove("wa-av");c.removeAttribute("style");c.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>'}}
function c3Loc(){var e=$("c3-loc");if(!e)return;var l=($("sloc").value||"").trim(),o=($("sobs").value||"").trim();e.textContent=l||o?[l,o].filter(Boolean).join(" · "):"Ex.: banheiro da suíte"}
var C3I={box:['#3f7fd6','<rect x="5" y="3" width="14" height="18" rx="1.5"/><path d="M12 3v18"/>'],abrir:['#8a63d2','<rect x="4" y="3" width="16" height="18" rx="1.5"/><path d="M12 3v18M9.5 12h.01M14.5 12h.01"/>'],correr:['#d0782f','<rect x="3" y="4" width="18" height="16" rx="1.5"/><path d="M10 4v16M14 4v16M6 12h2M16 12h2"/>'],janela:['#2e9d6b','<rect x="3" y="5" width="18" height="14" rx="1.5"/><path d="M12 5v14"/>'],espelho:['#4aa8c0','<ellipse cx="12" cy="11" rx="6.5" ry="8"/><path d="M9 20h6"/>'],vidro:['#5c8aa8','<rect x="5" y="3" width="14" height="18" rx="1"/><path d="m8 9 4-4M8 14l8-8"/>'],fecha:['#b5893a','<path d="M3 14h18M5 14V6h14v8M7 18h10"/>']};
function c3Ic(p){var x=C3I[p]||['#6b7f8a','<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z"/>'];return'<span class="c3-ic" style="background:'+x[0]+'" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+x[1]+"</svg></span>"}
function c3Items(){var M=items.filter(function(z){return z.src==="msg"}),ok=C3A.length===M.length;
 document.querySelectorAll("#its .it").forEach(function(it){if(it.classList.contains("fx-it"))return;var b=it.querySelector(".r b");if(!b)return;var m=b.textContent.match(/^(\d+)\./),x=m&&items[+m[1]-1];if(!x)return;
  if(!it.querySelector(".c3-ic")){it.classList.add("c3-it");it.insertAdjacentHTML("afterbegin",c3Ic(x.prod));var sm=it.querySelector(".r small"),q=x.q||1;if(sm&&!/ · \d+x$/.test(sm.textContent))sm.textContent=sm.textContent+" · "+q+"x";else if(!sm)b.insertAdjacentHTML("afterend","<small>"+q+"x</small>");
   var tg=it.querySelector(".it-tg span");if(tg&&tg.textContent==="Ver cálculo")tg.textContent="Cálculo"}
  var k=M.indexOf(x),w=ok&&k>=0?C3A[k]:"",v=it.querySelector(".r > span:last-child"),t=it.querySelector(".c3-cf");
  if(w&&!t&&v)v.insertAdjacentHTML("beforeend",'<small class="c3-cf" title="'+esc(w)+'">confirmar</small>');else if(!w&&t)t.remove()})}
function c3Notas(){var no=$("notas");if(!no)return;var o=c3Notas.o;if(o&&c3Notas.busy)c3Notas.busy(true);
 try{var raw=no.querySelector(".c3-raw");var html=raw?raw.innerHTML:no.innerHTML;var parts=html.split(/<br\s*\/?>/i),okL=[],rest=[];C3A=[];
  parts.forEach(function(p){var tx=p.replace(/<[^>]+>/g,"").trim();if(!tx)return;if(/^✅/.test(tx)){okL.push(p);var mm=tx.match(/\(([^()]*(?:assumi|não informado|confirme)[^()]*)\)\s*$/i);C3A.push(mm?mm[1]:"")}else rest.push(p)});
  if(!okL.length){if(raw){no.innerHTML=html}c3Items();return}
  var sup=[];okL.forEach(function(p,i){if(C3A[i]){var nm=p.replace(/<[^>]+>/g,"").replace(/^✅\s*/,"").split(" — ")[0];sup.push("<b>"+nm+":</b> "+C3A[i].replace(/</g,"&lt;"))}});
  no.innerHTML=(rest.length?'<div class="c3-rest">'+rest.join("<br>")+"</div>":"")+'<details class="c3-ok"><summary>✓ Entendi '+okL.length+(okL.length===1?" item":" itens")+' da mensagem</summary><div class="c3-raw">'+html+"</div></details>"+(sup.length?'<div class="c3-sup">⚠️ <span>Confira com o cliente — '+sup.join(" · ")+"</span></div>":"")}
 finally{if(o&&c3Notas.busy)setTimeout(function(){c3Notas.busy(false)},0)}c3Items()}
function c3Sync(r){var st=$("c3-st"),h=document.querySelector(".c3-hd h1"),q=CQ&&DB.quotes[CQ.id];
 if(h)h.textContent=q&&q.number?"Orçamento #"+q.number:CQ?"Orçamento salvo":"Novo orçamento";
 if(st)st.innerHTML=q?'<span class="ftag st-'+esc(q.status)+'">'+esc(q.status==="enviado"?"Aguardando":ST[q.status]||q.status)+"</span> "+esc(q.client_name||""):'<span class="ftag">Rascunho</span> ainda não salvo';
 var n=items.length+(typeof FX!=="undefined"?FX.length:0),tl=document.querySelector(".c3-bar .tot > span:first-child");if(tl)tl.textContent=n?"Total · "+n+(n===1?" item":" itens"):"Total";
 var qn=$("c3-qn"),qt=$("qt");if(qn&&qt){var k=(qt.textContent.match(/^\s*\d+\)/gm)||[]).length;qn.textContent=k?k+(k===1?" pergunta para o cliente":" perguntas para o cliente"):"Perguntas para o cliente"}
 c3Cli();c3Loc();c3Items()}
