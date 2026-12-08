/* ===================== Serviços da equipe (catálogo próprio) + IA para entender mensagens ===================== */
/* Os serviços ficam na tabela de preços compartilhada (C.cxc) e entram no catálogo da calculadora (CX) sem mexer no motor. */
var SVC_T={m2:"por m²",un:"por unidade",srv:"valor do serviço"};
function cxHidden(id){return(C.cxh||[]).indexOf(id)>=0}
function syncCustom(){for(var i=CX.length-1;i>=0;i--)if(CX[i].u)CX.splice(i,1);
 CX.forEach(function(x){if(!x._kw)x._kw=x.kw;x.kw=cxHidden(x.id)?[]:x._kw;x.off=cxHidden(x.id)});
 /* serviços da equipe vêm PRIMEIRO: têm prioridade sobre os itens genéricos (ex.: "Manutenção / conserto") */
 (C.cxc||[]).slice().reverse().forEach(function(x){CX.unshift({id:x.id,nome:x.nome,g:"Serviços da equipe",t:x.t,ic:x.t==="srv"?"ferragem":"vidro",kw:x.off?[]:(x.kw||[]).filter(Boolean),acr:!!x.acr,off:!!x.off,u:1})});
 buildProdSelect()}
function buildProdSelect(){var s=$("mp");if(!s)return;var v=s.value,cu=CX.filter(function(x){return x.u&&!x.off});
 s.innerHTML=Object.keys(PR).map(function(k){return'<option value="'+k+'">'+PR[k]+"</option>"}).join("")+
  '<optgroup label="Catálogo (sem regra pronta)">'+CX.filter(function(x){return!x.u&&!x.off}).map(function(x){return'<option value="cx:'+x.id+'">'+esc(x.nome)+"</option>"}).join("")+"</optgroup>"+
  (cu.length?'<optgroup label="Serviços da equipe">'+cu.map(function(x){return'<option value="cx:'+x.id+'">'+esc(x.nome)+"</option>"}).join("")+"</optgroup>":"");
 if(v&&s.querySelector('option[value="'+v.replace(/"/g,"")+'"]'))s.value=v}
/* entende o serviço mesmo escrito de outro jeito: "manutenção no box", "fazer a manutenção do meu box"
   (todas as palavras principais do nome aparecem na frase, em qualquer ordem) */
var SVC_STOP={de:1,do:1,da:1,dos:1,das:1,em:1,no:1,na:1,nos:1,nas:1,para:1,pra:1,com:1,uma:1,meu:1,minha:1};
function svcGen(){return svcGen.v||(svcGen.v=svcStems("box blindex porta portas janela vidro vidros espelho espelhos temperado incolor verde fume jateado basculante fechamento pia correr abrir folha folhas metro metros"))}
function svcStems(n){return normS(n).split(/[^a-z0-9]+/).filter(function(w){return w.length>=3&&!SVC_STOP[w]}).map(function(w){return w.slice(0,Math.max(3,Math.min(6,w.length-1)))})}
function svcHit(seg){var t=normS(seg),ws=t.split(/[^a-z0-9]+/).filter(Boolean),hit=null;
 CX.forEach(function(x){if(hit||!x.u||x.off||!x.kw.length)return;
  if(x.kw.some(function(k){return t.indexOf(k)>-1})){hit=x;return}
  [x.nome].concat(x.kw).some(function(ph){var st=svcStems(ph);if(!st.length||st.length>5||st.every(function(w){return svcGen().indexOf(w)>=0}))return false;
   if(st.every(function(s){return ws.some(function(w){return w.indexOf(s)===0})})){hit=x;return true}return false})});
 return hit}
var SVC_SPLIT=/\n+|;|\s+\+\s+|(?:\s+(?:e|mais)\s+|,\s*|[.!?]\s+)(?=(?:\d+|um|uma|dois|duas|tres)?\s*(?:box|portas?\b|espelhos?|janela|fecha[\s-]*pia|fechamento|basculante|seteira|guarda|sacada|divis|fachada|tampo|pivot|maxim|troca|conserto|manuten))/i;
var _parse0=parse;parse=function(txt){
 var segs=String(txt||"").split(SVC_SPLIT).map(function(s){var x=s&&svcHit(s);return x&&!x.kw.some(function(k){return normS(s).indexOf(k)>-1})?s+" "+x.kw[0]:s});
 return _parse0(segs.join("\n"))};
/* serviço da equipe: sem o aviso "confirmar com o dono" e, se o valor já é o final, sem o acréscimo */
var _calc0=calc;calc=function(it,c){var o=_calc0(it,c);if(it&&it.prod==="cx"){var ci=cxItem(it.cx);if(ci&&ci.u)o.iss=o.iss.map(function(s){return s.indexOf("sem preço cadastrado")===0?"sem preço cadastrado: "+ci.nome+" — um administrador pode colocar o preço em Preços › Serviços da equipe":s});if(ci&&ci.u&&!o.iss.length){o.pend=false;o.warn=[];if(!ci.acr){o.venda=o.custo;o.acr=0}}}return o};

function renderSvc(){var el=$("svc-list");if(!el)return;var L=(C.cxc||[]).slice().sort(function(a,b){return(a.off?1:0)-(b.off?1:0)||(a.nome<b.nome?-1:1)}),ed=canEditPrices();
 $("svc-add").hidden=!ed;$("svc-ro").hidden=ed;
 el.innerHTML=L.length?L.map(function(x){var pr=C.cx[x.id];return'<div class="row'+(x.off?" done":"")+'"'+(ed?' data-svc="'+esc(x.id)+'"':"")+'><div class="main"><div class="t1">'+esc(x.nome)+(x.off?" (removido)":"")+'</div><div class="t2">'+(pr==null?"sem preço":brl(pr)+" "+SVC_T[x.t])+(pr!=null?(x.acr?" · custo (soma "+C.p.acr+"%)":" · preço final"):"")+((x.kw||[]).length>1?" · também entende: "+esc(x.kw.slice(1).join(", ")):"")+"</div></div>"+(ed?"<span>›</span>":"")+"</div>"}).join(""):'<p class="empty">Nenhum serviço adicionado ainda.</p>'}
function newSvcId(){var a="abcdefghijklmnopqrstuvwxyz0123456789",s="u_",r=crypto.getRandomValues(new Uint8Array(10));for(var i=0;i<10;i++)s+=a[r[i]%36];return s}
function svcForm(id){if(!canEditPrices()){toast("Somente administradores adicionam serviços.",1);return}
 var x=id?(C.cxc||[]).filter(function(s){return s.id===id})[0]:{t:"m2",acr:false,kw:[]},pr=id?C.cx[id]:null;if(!x)return;
 dlg(id?"Editar serviço":"Adicionar serviço",'<form id="sf"><label for="sf-nome">Nome do serviço *</label><input id="sf-nome" maxlength="80" required placeholder="Ex.: Película fumê, Box de vidro 10 mm, Instalação de espelho" value="'+esc(x.nome||"")+'">'+
  '<div class="f2"><div><label for="sf-t">Como cobra</label><select id="sf-t">'+Object.keys(SVC_T).map(function(k){return'<option value="'+k+'"'+(x.t===k?" selected":"")+">"+({m2:"Por m² (pede largura e altura)",un:"Por unidade",srv:"Valor fixo do serviço"})[k]+"</option>"}).join("")+'</select></div><div><label for="sf-pr">Preço (R$)</label><input id="sf-pr" inputmode="decimal" placeholder="deixe vazio se ainda não sabe" value="'+(pr==null?"":String(pr).replace(".",","))+'"></div></div>'+
  '<label for="sf-acr">Esse preço é</label><select id="sf-acr"><option value="0"'+(x.acr?"":" selected")+'>Preço final para o cliente</option><option value="1"'+(x.acr?" selected":"")+">Preço de custo (o sistema soma "+C.p.acr+"% de acréscimo)</option></select>"+
  '<label for="sf-kw">Outras palavras que o cliente usa (opcional)</label><p class="note" style="margin:0 0 4px">Como o cliente escreve no WhatsApp, separado por vírgula. Não é a descrição do serviço.</p><input id="sf-kw" maxlength="300" placeholder="Ex.: regular o box, roldana do box, box pesado" value="'+esc((x.kw||[]).slice(1).join(", "))+'">'+
  '<p class="note">Depois de salvo, o serviço aparece na aba Manual, é reconhecido na mensagem do cliente e entra nos PDFs. Sem preço, ele aparece no orçamento mas avisa e não soma.</p>'+
  '<button type="submit">Salvar serviço</button>'+(id?'<div class="actions">'+(x.off?'<button type="button" class="s" id="sf-on">Reativar</button>':'<button type="button" class="danger" id="sf-off">Remover da lista</button>')+"</div>":"")+'<p class="err" id="sf-err"></p></form>',
  function(b){var g=function(k){return b.querySelector("#sf-"+k)};
   function put(o){C.cxc=(C.cxc||[]).filter(function(s){return s.id!==o.id}).concat([o]);afterSvc()}
   b.querySelector("#sf").onsubmit=function(e){e.preventDefault();var nome=g("nome").value.trim().replace(/\s+/g," "),pv=g("pr").value.trim(),p=pv===""?null:nm(pv);
    if(nome.length<3)return g("err").textContent="Escreva o nome do serviço.";
    if(pv!==""&&!(p>=0))return g("err").textContent="Preço inválido (ex.: 120,00).";
    var key=normS(nome);if(CX.some(function(c){return c.id!==id&&!c.off&&normS(c.nome)===key}))return g("err").textContent="Já existe um item com esse nome.";
    var kw=[key].concat(g("kw").value.split(",").map(normS).filter(function(k){return k.length>=3})).filter(function(k,i,a){return a.indexOf(k)===i}).slice(0,12);
    var nid=id||newSvcId();C.cx[nid]=p;put({id:nid,nome:nome,t:g("t").value,kw:kw,acr:g("acr").value==="1",off:!!x.off,g:"Serviços da equipe",ic:g("t").value==="srv"?"ferragem":"vidro",u:1});
    closeDlg();toast(id?"Serviço atualizado.":"Serviço adicionado: "+nome+".")};
   var off=g("off");if(off)off.onclick=function(){if(confirm("Remover "+x.nome+" da lista? Orçamentos antigos com ele continuam abrindo normalmente.")){var o=Object.assign({},x,{off:true});put(o);closeDlg();toast("Serviço removido da lista.")}};
   var on=g("on");if(on)on.onclick=function(){put(Object.assign({},x,{off:false}));closeDlg();toast("Serviço reativado.")}})}
function afterSvc(){syncCustom();cxRows();lockPrices();save();renderSvc();render()}

/* ---------- IA: entender a mensagem do cliente ---------- */
var AI_PASS=false,AI_BUSY=false;
function aiOn(){var c=$("ai-on");return!!(c&&c.checked)}
function runParse(text){var m=$("msg"),orig=m.value;AI_PASS=true;try{m.value=text;$("ler").click()}finally{m.value=orig;AI_PASS=false}}
function aiBox(res,lines){var b=$("ai-box");if(!res){b.hidden=true;b.innerHTML="";return}
 b.hidden=false;b.innerHTML='<div class="ai-h">🤖 A IA entendeu assim <span class="note">(confira; o preço é sempre da tabela oficial)</span></div><textarea id="ai-txt" aria-label="O que a IA entendeu" style="min-height:70px">'+esc(lines)+"</textarea>"+
  (res.duvidas&&res.duvidas.length?'<div class="note">❓ '+res.duvidas.map(esc).join("<br>❓ ")+"</div>":"")+
  '<div class="actions"><button type="button" class="s" id="ai-redo">Recalcular com este texto</button><button type="button" class="s" id="ai-plain">Entender sem IA</button></div>';
 $("ai-redo").onclick=function(){runParse($("ai-txt").value);addDoubts(res.duvidas)};
 $("ai-plain").onclick=function(){aiBox(null);runParse($("msg").value)}}
function addDoubts(D){if(!D||!D.length)return;D.forEach(function(d){var q=d.slice(-1)==="?"?d:d+"?";if(extraQ.indexOf(q)<0)extraQ.push(q)});render()}
function aiInterpret(){var txt=$("msg").value.trim(),btn=$("ler"),t0=btn.textContent;
 AI_BUSY=true;btn.disabled=true;btn.textContent="🤖 Entendendo a mensagem…";
 function done(){AI_BUSY=false;btn.disabled=false;btn.textContent=t0}
 api("/api/ai/interpret","POST",{text:txt}).then(function(r){done();
   var lines=(r.itens||[]).join("\n");
   if(!lines){aiBox(r,"");$("notas").innerHTML='<span class="warn">A IA não encontrou itens de vidraçaria nesta mensagem.</span>';addDoubts(r.duvidas);return}
   runParse(lines);aiBox(r,lines);addDoubts(r.duvidas)},
  function(e){done();aiBox(null);runParse(txt);$("notas").insertAdjacentHTML("afterbegin",'<span class="warn">'+esc(e.status?e.message:"Sem internet")+" — usei o leitor normal.</span><br>")})}
document.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest("#ler");if(!b||AI_PASS)return;
 if(AI_BUSY){e.stopImmediatePropagation();e.preventDefault();return}
 if(!aiOn()||!ONLINE||!$("msg").value.trim()){aiBox(null);return}
 if(items.some(function(i){return i.src==="msg"&&i.edited})&&!confirm("Você editou itens na mão. Entender novamente vai refazer esses itens a partir da mensagem. Continuar?")){e.stopImmediatePropagation();e.preventDefault();return}
 items.forEach(function(i){if(i.src==="msg")i.edited=false});
 e.stopImmediatePropagation();e.preventDefault();aiInterpret()},true);

/* ---------- início ---------- */
(function(){var n=$("notas");if(n){n.insertAdjacentHTML("beforebegin",'<label class="chk" style="margin-top:8px"><input type="checkbox" id="ai-on"> 🤖 Usar a IA para entender a mensagem</label>');n.insertAdjacentHTML("afterend",'<div id="ai-box" class="ai-box" hidden></div>')}
 var c=$("ai-on");if(c){var v=null;try{v=localStorage.getItem("oa_ai")}catch(e){}c.checked=v!=="0";c.onchange=function(){try{localStorage.setItem("oa_ai",c.checked?"1":"0")}catch(e){}if(!c.checked)aiBox(null)}}
 var a=$("svc-add");if(a)a.onclick=function(){svcForm(null)};
 var l=$("svc-list");if(l)l.onclick=function(e){var r=e.target.closest("[data-svc]");if(r)svcForm(r.dataset.svc)};
 syncCustom();cxRows();})();

/* ---------- tema claro / escuro ---------- */
function themePref(){try{return localStorage.getItem("oa_theme")||"dark"}catch(e){return"dark"}}
function applyTheme(){var t=themePref(),l=t==="light"||(t==="auto"&&window.matchMedia&&matchMedia("(prefers-color-scheme: light)").matches);
 if(l)document.documentElement.dataset.theme="light";else delete document.documentElement.dataset.theme;
 var m=document.querySelector('meta[name="theme-color"]');if(m)m.content=l?"#eef6f5":"#04292c";var s=$("theme-sel");if(s)s.value=t}
function setTheme(t){try{localStorage.setItem("oa_theme",t)}catch(e){}applyTheme()}
(function(){var b=$("theme-btn");if(b)b.onclick=function(){setTheme(document.documentElement.dataset.theme==="light"?"dark":"light")};
 var s=$("theme-sel");if(s)s.onchange=function(){setTheme(s.value)};
 if(window.matchMedia){var mq=matchMedia("(prefers-color-scheme: light)");var f=function(){if(themePref()==="auto")applyTheme()};if(mq.addEventListener)mq.addEventListener("change",f);else if(mq.addListener)mq.addListener(f)}
 applyTheme()})();

/* ---------- catálogo: remover itens que a Oásis não faz ---------- */
cxRows=function(){var ed=canEditPrices(),V=CX.filter(function(x){return!x.u&&!cxHidden(x.id)}),H=CX.filter(function(x){return!x.u&&cxHidden(x.id)});
 $("cC").innerHTML=V.map(function(x){var v=C.cx[x.id];return'<label for="cx_'+x.id+'">'+esc(x.nome)+' <span class="note">('+(x.t==="m2"?"R$ por m²":x.t==="un"?"R$ por unidade":"R$ do serviço")+')</span></label><div class="cx-in"><input id="cx_'+x.id+'" data-cx="'+x.id+'" inputmode="decimal" placeholder="sem preço" value="'+(v==null?"":String(v).replace(".",","))+'">'+(ed?'<button type="button" class="cx-rm" data-cxh="'+x.id+'" title="Remover '+esc(x.nome)+'" aria-label="Remover '+esc(x.nome)+'">✕</button>':"")+"</div>"}).join("")||'<p class="empty">Todos os itens do catálogo foram removidos.</p>';
 var h=$("cC-hid");if(!h){h=document.createElement("div");h.id="cC-hid";$("cC").insertAdjacentElement("afterend",h)}
 h.innerHTML=H.length?'<details class="cx-hid"><summary>Itens removidos ('+H.length+')</summary>'+H.map(function(x){return'<div class="row"><div class="main"><div class="t1">'+esc(x.nome)+"</div></div>"+(ed?'<button type="button" class="s btn-inline" data-cxs="'+x.id+'">Trazer de volta</button>':"")+"</div>"}).join("")+"</details>":""};
document.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest("[data-cxh],[data-cxs]");if(!b)return;if(!canEditPrices()){toast("Somente administradores alteram o catálogo.",1);return}
 var id=b.dataset.cxh||b.dataset.cxs,it=cxItem(id);if(!it)return;
 if(b.dataset.cxh){if(!confirm("Remover \""+it.nome+"\" do catálogo? Ele some da aba Manual e da leitura das mensagens. Orçamentos antigos continuam abrindo, e dá para trazer de volta depois."))return;C.cxh=(C.cxh||[]).filter(function(x){return x!==id}).concat([id]);toast("Removido: "+it.nome+".")}
 else{C.cxh=(C.cxh||[]).filter(function(x){return x!==id});toast("De volta: "+it.nome+".")}
 afterSvc()});
syncCustom();cxRows();lockPrices();
