/* ===== Tela de Preços: só organização visual. Os campos (ids, data-k, data-g, data-cx) e o cálculo não mudam. ===== */
(function(){
 var P=$("p-pre"),V=$("v-pre");if(!P||!V)return;
 var SV='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';
 var card=P.querySelector(".card"),G=$("cG"),K=$("cP"),X=$("cC"),T=$("tst"),TR=$("tr"),R=$("rst");
 var hs=card.querySelectorAll("h2"),notes=card.querySelectorAll(":scope > p.note");
 function mk(id,ic,col,title,sub){var d=document.createElement("section");d.className="card pr-card";d.id=id;d.innerHTML='<div class="pr-hd"><span class="set-ic" style="--ic:'+col+'" aria-hidden="true">'+SV+ic+'</svg></span><div><h2>'+title+"</h2>"+(sub?'<p class="note">'+sub+"</p>":"")+"</div></div>";return d}
 var cV=mk("pr-vid",'<rect x="4" y="3" width="16" height="18" rx="1.5"/><path d="m8 9 4-4M8 14l8-8M12 17l4-4"/>',"#4fc3f7","Vidros","R$ por m², por cor e espessura");
 var cK=mk("pr-kit",'<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z"/>',"#a77bff","Kits, ferragens e regras","Box, portas, janelas, espelhos, acréscimo e desconto");
 var cC=mk("pr-cat",'<path d="M4 6h16M4 12h16M4 18h10"/>',"#ff9f43","Catálogo","Itens sem regra pronta: com preço, passam a calcular");
 var cT=mk("pr-tools",'<path d="M9 12l2 2 4-4"/><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',"#25b37a","Conferência","Confere se as contas batem com a tabela inicial");
 if(notes[0])cV.querySelector(".pr-hd div").appendChild(notes[0]);
 cV.appendChild(G);cK.appendChild(K);
 if(notes[1]){notes[1].classList.add("pr-cnote");cC.appendChild(notes[1])}
 cC.appendChild(X);var H=$("cC-hid");if(H)cC.appendChild(H);
 cT.appendChild(T);cT.appendChild(TR);cT.appendChild(R);
 hs.forEach(function(h){h.remove()});
 [cV,cK,cC,cT].forEach(function(c){P.appendChild(c)});card.remove();
 var sc=$("svc-card");if(sc){sc.classList.add("pr-card");var h2=sc.querySelector("h2");if(h2){var hd=document.createElement("div");hd.className="pr-hd";hd.innerHTML='<span class="set-ic" style="--ic:#25d366" aria-hidden="true">'+SV+'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg></span><div><h2>Serviços da equipe</h2></div>';var n=sc.querySelector(":scope > p.note");if(n)hd.lastChild.appendChild(n);h2.replaceWith(hd)}}
 var ph=$("ph-box");if(ph){ph.classList.add("pr-card","pr-hist");var su=ph.querySelector("summary");if(su)su.innerHTML='<span class="set-ic" style="--ic:#7f8c9a" aria-hidden="true">'+SV+'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg></span><span class="set-tx"><b>Histórico de alterações</b><small>Quem mudou qual preço e quando</small></span><span class="set-ch" aria-hidden="true">›</span>'}
 /* topo: título, busca e atalhos */
 var h1=V.querySelector("h1"),role=$("pre-role");
 var top=document.createElement("div");top.className="wa-hd";h1.textContent="Preços";h1.replaceWith(top);var tw=document.createElement("div");tw.appendChild(h1);if(role){role.classList.add("c-sub");tw.appendChild(role)}top.appendChild(tw);
 var nav=document.createElement("div");nav.innerHTML='<label class="wa-srch">'+SV+'<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input id="pre-q" type="search" placeholder="Buscar preço (ex.: puxador, espelho)" aria-label="Buscar preço"></label><div class="chips wa-chips f-chips" id="pre-jump"><button data-pj="pr-vid">Vidros</button><button data-pj="pr-kit">Kits e regras</button><button data-pj="pr-cat">Catálogo</button><button data-pj="svc-card">Serviços</button><button data-pj="ph-box">Histórico</button></div>';
 top.after(nav);
 $("pre-jump").addEventListener("click",function(e){var b=e.target.closest("[data-pj]");if(!b)return;var t=$(b.dataset.pj);if(t){if(t.tagName==="DETAILS")t.open=true;t.scrollIntoView({behavior:"smooth",block:"start"})}});
 $("pre-q").addEventListener("input",preFilter);
 V.querySelector("main").classList.add("pr-page");
})();
/* agrupa os campos de "Demais preços" por produto (os mesmos campos, só lado a lado em grupos) */
var PRG=[["Box",/^Box/],["Porta de abrir",/^Porta de abrir|^Puxador/],["Porta de correr e alumínio",/^Porta de correr|^Alumínio/],["Janelas e pia",/^Janela|^Basculante|^Fechamento/],["Espelho",/^Espelho|^Botão/],["Margem e acabamento",/./]];
function preGroup(){var K=$("cP");if(!K||K.querySelector(".pr-g"))return;var kids=[].slice.call(K.children),pairs=[];
 for(var i=0;i<kids.length;i++){if(kids[i].tagName==="LABEL"&&kids[i+1]&&kids[i+1].tagName==="INPUT"){pairs.push([kids[i],kids[i+1]]);i++}}
 if(!pairs.length)return;var groups=PRG.map(function(g){var d=document.createElement("div");d.className="pr-g";d.innerHTML='<h3 class="pr-gt">'+g[0]+"</h3>";return d});
 pairs.forEach(function(p){var t=p[0].textContent,gi=0;for(;gi<PRG.length;gi++)if(PRG[gi][1].test(t))break;
  var r=document.createElement("div");r.className="pr-row";r.dataset.s=normS(t);var w=document.createElement("span");w.className="pr-in"+(/\(m\)|\(%\)/.test(t)?/\(%\)/.test(t)?" pct":" un-m":"");
  r.appendChild(p[0]);w.appendChild(p[1]);r.appendChild(w);groups[gi].appendChild(r)});
 K.innerHTML="";groups.forEach(function(g){if(g.children.length>1)K.appendChild(g)});K.classList.add("pr-grouped");preFilter()}
function preFilter(){var q=normS(($("pre-q")||{}).value||"");
 document.querySelectorAll("#cP .pr-row").forEach(function(r){r.hidden=!!q&&r.dataset.s.indexOf(q)<0});
 document.querySelectorAll("#cP .pr-g").forEach(function(g){g.hidden=!!q&&!g.querySelector(".pr-row:not([hidden])")});
 var cl=[].slice.call(document.querySelectorAll("#cC > label"));cl.forEach(function(l){var hide=!!q&&normS(l.textContent).indexOf(q)<0;l.hidden=hide;var n=l.nextElementSibling;if(n)n.hidden=hide});
 document.querySelectorAll("#svc-list [data-svc],#svc-list .row").forEach(function(r){r.hidden=!!q&&normS(r.textContent).indexOf(q)<0});
 var gl=$("cG");if(gl){var hitG=!q||/vidro|incolor|fume|verde|mm/.test(q);$("pr-vid").hidden=!hitG}
 ["pr-kit","pr-cat","svc-card"].forEach(function(id){var c=$(id);if(!c)return;c.hidden=!!q&&!c.querySelector(".pr-row:not([hidden]),#cC > label:not([hidden]),#svc-list .row:not([hidden])")});
 var pt=$("pr-tools"),ph=$("ph-box");if(pt)pt.hidden=!!q;if(ph)ph.hidden=!!q;
 var e=$("pre-empty");if(q&&!document.querySelector("#p-pre .pr-card:not([hidden]),#svc-card:not([hidden])")){if(!e){e=document.createElement("p");e.id="pre-empty";e.className="empty f-empty";$("p-pre").before(e)}e.hidden=false;e.textContent="Nenhum preço encontrado para “"+$("pre-q").value+"”."}else if(e)e.hidden=true}
var _cfgRowsPre=cfgRows;cfgRows=function(){_cfgRowsPre.apply(this,arguments);preGroup();if(typeof lockPrices==="function")lockPrices()};
var _cxRowsPre=cxRows;cxRows=function(){_cxRowsPre.apply(this,arguments);var h=$("cC-hid"),c=$("pr-cat");if(h&&c&&h.parentNode!==c)c.appendChild(h);preFilter()};
preGroup();
