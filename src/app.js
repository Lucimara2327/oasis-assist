/* ===================== Oásis Assist — app (login, sincronização, telas) ===================== */
var TZ="America/Bahia",ME=null,CQ=null,VIEW="home",QFILTER="todos";
var DB=null,OUT=[],CONFLICTS=[],SYNCING=false,ONLINE=navigator.onLine,LASTSYNC=0,TIMER=null,PRICE_T=null;
var CACHE_KEY="oa_cache_v1",OUT_KEY="oa_outbox_v1",ME_KEY="oa_me";
var QF=["sloc","sobs","cli","fone","pg","av","fcli","ftel","fend","fbai","fcid","fcep","fcon","fmail","fven","ffpc","ffre","fouv","fav","tp","msg"];
var ST={rascunho:"Rascunho",enviado:"Aguardando aprovação",aprovado:"Aprovado",recusado:"Recusado",cancelado:"Cancelado"};

function canEditPrices(){return !!(ME&&ME.role==="owner")}
/* Dados do serviço: local de instalação e observações (vão no texto, no WhatsApp e nos PDFs) */
function svcTxt(){var a=[],l=$("sloc").value.trim(),o=$("sobs").value.trim();if(l)a.push("Local de instalação: "+l);if(o)a.push("Observações: "+o);return a}
function svcPdf(){function c(t,n){return t.length>n?t.slice(0,n-3)+"...":t}var a=[],l=$("sloc").value.trim(),o=$("sobs").value.trim();if(l)a.push([c("Local: "+l,70),0]);if(o)a.push([c(o,100),0]);return a}
function lockPrices(){var ro=!canEditPrices();document.querySelectorAll("#cG input,#cP input,#cC input").forEach(function(i){i.disabled=ro});var r=$("rst");if(r)r.hidden=ro}
function dig(s){return String(s||"").replace(/\D/g,"")}
function normS(s){return String(s||"").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/\s+/g," ").trim()}
function clone(o){return JSON.parse(JSON.stringify(o))}
function fD(ms){return new Date(ms).toLocaleDateString("pt-BR",{timeZone:TZ})}
function fDT(ms){return new Date(ms).toLocaleString("pt-BR",{timeZone:TZ,day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit"})}
function ym(ms){return new Intl.DateTimeFormat("en-CA",{timeZone:TZ,year:"numeric",month:"2-digit"}).format(new Date(ms))}
function todayISO(){return new Intl.DateTimeFormat("en-CA",{timeZone:TZ}).format(new Date())}
function uid(){return crypto.randomUUID?crypto.randomUUID():"10000000-1000-4000-8000-100000000000".replace(/[018]/g,function(c){return(c^crypto.getRandomValues(new Uint8Array(1))[0]&15>>c/4).toString(16)})}
function waLink(phone,text){var d=dig(phone);if(d.length===10||d.length===11)d="55"+d;return"https://wa.me/"+(d.length>=12?d:"")+"?text="+encodeURIComponent(text||"")}
function toast(m,err){var t=$("toast");t.textContent=m;t.className="toast on"+(err?" err":"");clearTimeout(t._h);t._h=setTimeout(function(){t.className="toast"},err?5000:2600)}

/* ---------- API ---------- */
function api(path,method,data){method=method||"GET";
 return fetch(path,{method:method,credentials:"same-origin",headers:method!=="GET"?{"Content-Type":"application/json","X-Oasis":"1"}:{},body:data!==undefined?JSON.stringify(data):undefined})
 .then(function(r){return r.json().catch(function(){return{}}).then(function(j){if(!r.ok){var e=new Error(j.error||("Erro "+r.status));e.status=r.status;e.data=j;throw e}return j})})}

/* ---------- cache local ---------- */
function emptyDB(){return{uid:ME?ME.id:null,since:0,clients:{},quotes:{},settings:{},users:{}}}
function persist(){try{localStorage.setItem(CACHE_KEY,JSON.stringify(DB));localStorage.setItem(OUT_KEY,JSON.stringify({uid:ME&&ME.id,out:OUT,conf:CONFLICTS}))}catch(e){}}
function loadCache(){DB=emptyDB();OUT=[];CONFLICTS=[];
 try{var d=JSON.parse(localStorage.getItem(CACHE_KEY));if(d&&d.uid===ME.id)DB=d}catch(e){}
 try{var o=JSON.parse(localStorage.getItem(OUT_KEY));if(o&&o.uid===ME.id){OUT=o.out||[];CONFLICTS=o.conf||[]}}catch(e){}}
function clearLocal(){try{[CACHE_KEY,OUT_KEY,ME_KEY,"oasis_cfg_v2"].forEach(function(k){localStorage.removeItem(k)})}catch(e){}}
function norm(t,row){row=Object.assign({},row);if(t==="quotes"&&typeof row.data==="string"){try{row.data=JSON.parse(row.data)}catch(e){row.data={}}}if(t==="settings"&&typeof row.value==="string"){try{row.value=JSON.parse(row.value)}catch(e){}}return row}
function merge(t,row){var id=t==="settings"?row.k:row.id;DB[t][id]=norm(t,row);if(t==="settings"&&id==="pricing")applyPricing()}
function clientsArr(){return Object.keys(DB.clients).map(function(k){return DB.clients[k]}).filter(function(c){return!c.deleted})}
function quotesArr(){return Object.keys(DB.quotes).map(function(k){return DB.quotes[k]}).filter(function(q){return!q.deleted}).sort(function(a,b){return b.created_at-a.created_at})}

/* ---------- tabela de preços compartilhada ---------- */
function applyPricing(){var s=DB.settings.pricing;if(!s||!s.value||!s.value.g||!s.value.p)return;
 if(OUT.some(function(o){return o.key==="settings:pricing"}))return;
 C=clone(s.value);Object.keys(INI.p).forEach(function(k){if(C.p[k]===undefined)C.p[k]=INI.p[k]});if(!C.cx)C.cx={};
 try{localStorage.setItem("oasis_cfg_v2",JSON.stringify(C))}catch(e){}
 var a=document.activeElement;if(!(a&&a.closest&&a.closest("#cG,#cP,#cC")))cfgRows();render()}
function onCfgSaved(){if(!ME||!canEditPrices())return;clearTimeout(PRICE_T);PRICE_T=setTimeout(function(){queue("settings","pricing",{value:clone(C)})},900)}

/* ---------- fila de alterações (funciona sem internet) ---------- */
function queue(t,id,payload,del){var key=t+":"+id,ex=OUT.filter(function(o){return o.key===key})[0],cur=DB[t][id];
 if(ex){if(del&&ex.base===0){OUT=OUT.filter(function(o){return o!==ex});delete DB[t][id];persist();refresh();return}ex.del=!!del;ex.payload=del?null:payload}
 else OUT.push({key:key,t:t,id:id,payload:del?null:payload,del:!!del,base:cur&&!cur._new?cur.version:0});
 if(del){if(cur){cur.deleted=1;cur._p=1}}
 else DB[t][id]=Object.assign({},cur||{id:id,k:t==="settings"?id:undefined,created_at:Date.now(),version:0,_new:1},payload,{_p:1,updated_at:Date.now()});
 persist();refresh();push()}
function push(){if(SYNCING||!OUT.length||!ONLINE||!ME)return Promise.resolve();SYNCING=true;status();
 var op=OUT[0],p;
 if(op.t==="settings")p=api("/api/settings/pricing","PUT",{base_version:op.base,value:op.payload.value});
 else if(op.del)p=api("/api/"+op.t+"/"+op.id,"DELETE",{base_version:op.base});
 else p=api("/api/"+op.t+"/"+op.id,"PUT",Object.assign({},op.payload,{base_version:op.base}));
 return p.then(function(row){OUT.shift();SYNCING=false;
   if(row&&(row.id||row.k))merge(op.t,row);else if(op.del&&DB[op.t][op.id]){DB[op.t][op.id].deleted=1;delete DB[op.t][op.id]._p}
   LASTSYNC=Date.now();persist();refresh();return push()},
  function(e){SYNCING=false;
   if(!e.status){ONLINE=false;status();return}
   if(e.status===401){sessionExpired();return}
   OUT.shift();
   if(e.status===409&&e.data&&(e.data.conflict||e.data.duplicate)){CONFLICTS.push({op:op,current:e.data.current?norm(op.t,e.data.current):null,dup:e.data.duplicate||null,msg:e.data.error});toast("Atenção: "+e.data.error,1)}
   else{toast("Não foi possível salvar: "+e.message,1);if(DB[op.t][op.id]&&DB[op.t][op.id]._new)delete DB[op.t][op.id];DB.since=0}
   persist();refresh();return pull().then(push)})}
function pull(){if(!ME)return Promise.resolve();
 return api("/api/sync?since="+(DB.since||0)).then(function(r){ONLINE=true;var pend={};OUT.forEach(function(o){pend[o.key]=1});CONFLICTS.forEach(function(c){pend[c.op.key]=1});
   ["clients","quotes","settings"].forEach(function(t){(r[t]||[]).forEach(function(row){var id=t==="settings"?row.k:row.id;if(!pend[t+":"+id])merge(t,row)})});
   DB.users={};(r.users||[]).forEach(function(u){DB.users[u.id]=u.name});DB.since=r.now;LASTSYNC=Date.now();
   if(!DB.settings.pricing&&canEditPrices()&&!OUT.some(function(o){return o.key==="settings:pricing"}))queue("settings","pricing",{value:clone(C)});
   persist();refresh()},
  function(e){if(!e.status)ONLINE=false;else if(e.status===401)sessionExpired();status()})}
function syncNow(){return push().then(pull).then(push)}
function resolveConflict(i,choice){var c=CONFLICTS[i];if(!c)return;CONFLICTS.splice(i,1);var op=c.op;
 if(c.dup){if(choice==="mine"){op.payload.allow_duplicate=true;OUT.unshift(op)}
  else{delete DB.clients[op.id];quotesArr().forEach(function(q){if(q.client_id===op.id){var pl=quotePayload(q);pl.client_id=c.dup.id;queue("quotes",q.id,pl)}});merge("clients",c.dup)}}
 else if(choice==="mine"&&c.current&&!c.current.deleted){op.base=c.current.version;OUT.unshift(op)}
 else{if(c.current)merge(op.t,c.current);else delete DB[op.t][op.id];if(op.t==="settings")applyPricing()}
 persist();refresh();syncNow()}
function sessionExpired(){var keep=ME;ME=null;clearInterval(TIMER);$("app").hidden=true;showAuth("login");
 $("l-err").textContent="Sua sessão terminou. Entre de novo"+(OUT.length?": suas "+OUT.length+" alteração(ões) pendente(s) foram mantidas neste aparelho.":".");if(keep)$("l-email").value=keep.email}

/* ---------- status ---------- */
function status(){var s=$("sync"),i=s.querySelector("span"),cls="",t;
 if(CONFLICTS.length){cls="bad";t="Conflito ("+CONFLICTS.length+")"}
 else if(!ONLINE){cls="off";t="Sem internet"+(OUT.length?" · "+OUT.length+" pendente(s)":"")}
 else if(SYNCING||OUT.length){cls="busy";t=OUT.length?OUT.length+" enviando…":"Sincronizando…"}
 else t="Sincronizado";
 s.className="pill "+cls;i.textContent=t}

/* ---------- navegação ---------- */
function show(v,noHash){if(!$("v-"+v))v="home";VIEW=v;
 document.querySelectorAll(".view").forEach(function(e){e.classList.toggle("on",e.id==="v-"+v)});
 document.querySelectorAll(".nav button").forEach(function(b){var d=b.dataset.v;b.classList.toggle("on",d===v||(d==="more"&&(v==="pre"||v==="settings")&&innerWidth<960))});
 if(!noHash&&location.hash!=="#/"+v)history.pushState(null,"","#/"+v);
 window.scrollTo(0,0);refresh(true);if(v==="pre")loadHistory()}
function go(g){var a=g.split(":");
 if(a[0]==="newquote")return newQuote();
 if(a[0]==="newclient")return clientForm(null);
 if(a[0]==="quotes"){QFILTER=a[1]||"todos";return show("quotes")}
 show(a[0])}

/* ---------- atualização das telas ---------- */
var RF=0;function refresh(now){if(!DB)return;if(now){RF=0;doRefresh();return}if(RF)return;RF=requestAnimationFrame(function(){RF=0;doRefresh()})}
function doRefresh(){status();fillDatalist();qbar();
 if(VIEW==="home")renderHome();if(VIEW==="quotes")renderQuotes();if(VIEW==="clients")renderClients();if(VIEW==="settings")renderSettings();if(VIEW==="pre")$("pre-role").textContent=canEditPrices()?"Você é administrador(a): as alterações valem para todos os aparelhos e ficam no histórico.":"Somente administradores alteram os preços. Você pode consultar e rodar os testes de conferência."}

function banners(){var h="";
 CONFLICTS.forEach(function(c,i){var o=c.op,nm=o.t==="clients"?((o.payload&&o.payload.name)||"cliente"):o.t==="quotes"?"orçamento "+((o.payload&&o.payload.client_name)||""):"tabela de preços";
  h+='<div class="banner err"><b>'+esc(c.msg||"Conflito")+"</b><br>"+esc(nm)+'<div class="actions">'+
  (c.dup?'<button data-cf="'+i+'" data-ch="theirs">Usar o cadastro existente</button><button class="s" data-cf="'+i+'" data-ch="mine">Cadastrar mesmo assim</button>':
   (c.current&&!c.current.deleted?'<button data-cf="'+i+'" data-ch="mine">Manter a minha versão</button>':"")+'<button class="s" data-cf="'+i+'" data-ch="theirs">'+(c.current&&!c.current.deleted?"Usar a do outro aparelho":"Entendi")+"</button>")+"</div></div>"});
 if(!ONLINE)h+='<div class="banner">Sem internet. Você pode continuar trabalhando: '+(OUT.length?OUT.length+" alteração(ões) serão enviadas":"as alterações serão enviadas")+" quando a conexão voltar.</div>";
 return h}

function qRow(q){var n=(q.data&&q.data.items||[]).length;
 return'<div class="row" data-q="'+esc(q.id)+'"><div class="main"><div class="t1">'+(q.number?"#"+q.number+" · ":"")+esc(q.client_name||"Sem nome")+'</div><div class="t2">'+fD(q.created_at)+" · "+n+(n===1?" item":" itens")+(q.created_by&&DB.users[q.created_by]?" · "+esc(DB.users[q.created_by]):"")+(q._p?' · <span class="badge b-pend">não enviado</span>':"")+'</div></div><div style="text-align:right"><div class="val">'+brl(q.total||0)+'</div><span class="badge b-'+esc(q.status)+'">'+esc(ST[q.status]||q.status)+"</span></div></div>"}
function approvedAt(q){var h=(q.data&&q.data.hist)||[],t=0;h.forEach(function(x){if(x.s==="aprovado")t=x.at});return t||q.updated_at}

function renderHome(){var hr=+new Intl.DateTimeFormat("en-US",{timeZone:TZ,hour:"numeric",hour12:false}).format(new Date());
 $("hi").textContent=(hr<12?"Bom dia":hr<18?"Boa tarde":"Boa noite")+(ME?", "+ME.name.split(" ")[0]:"")+"!";
 $("today").textContent=new Date().toLocaleDateString("pt-BR",{timeZone:TZ,weekday:"long",day:"numeric",month:"long",year:"numeric"});
 $("banners").innerHTML=banners();
 var Q=quotesArr(),mo=ym(Date.now()),ap=Q.filter(function(q){return q.status==="aprovado"&&ym(approvedAt(q))===mo}),env=Q.filter(function(q){return q.status==="enviado"}),rs=Q.filter(function(q){return q.status==="rascunho"});
 var sold=ap.reduce(function(s,q){return s+(q.total||0)},0);
 $("kpis").innerHTML='<button class="kpi" data-go="quotes:enviado"><b>'+env.length+"</b><span>Aguardando aprovação</span></button>"+
  '<button class="kpi" data-go="quotes:aprovado"><b>'+ap.length+"</b><span>Aprovados no mês</span></button>"+
  '<button class="kpi money" data-go="quotes:aprovado"><b>'+brl(sold)+"</b><span>Vendido no mês (orçamentos aprovados, não é lucro)</span></button>"+
  '<button class="kpi" data-go="quotes:rascunho"><b>'+rs.length+"</b><span>Rascunhos</span></button>";
 $("recent").innerHTML=Q.slice(0,6).map(qRow).join("")||'<p class="empty">Nenhum orçamento salvo ainda.</p>'}

function renderQuotes(){var Q=quotesArr(),cnt={todos:Q.length};Q.forEach(function(q){cnt[q.status]=(cnt[q.status]||0)+1});
 $("q-chips").innerHTML=["todos","rascunho","enviado","aprovado","recusado","cancelado"].map(function(s){return'<button data-qf="'+s+'" class="'+(QFILTER===s?"on":"")+'">'+(s==="todos"?"Todos":ST[s])+" ("+(cnt[s]||0)+")</button>"}).join("");
 var s=normS($("q-search").value),d=dig($("q-search").value);
 var L=Q.filter(function(q){return(QFILTER==="todos"||q.status===QFILTER)&&(!s||normS(q.client_name).indexOf(s)>-1||(d&&(dig(q.phone).indexOf(d)>-1||String(q.number)===d)))});
 $("q-list").innerHTML=banners()+(L.map(qRow).join("")||'<p class="empty">Nenhum orçamento encontrado.</p>')}

function cRow(c){var n=quotesArr().filter(function(q){return q.client_id===c.id}).length;
 return'<div class="row" data-c="'+esc(c.id)+'"><div class="main"><div class="t1">'+esc(c.name)+'</div><div class="t2">'+esc([c.phone||c.whatsapp,c.district,c.city].filter(Boolean).join(" · ")||"sem telefone")+(c._p?' · <span class="badge b-pend">não enviado</span>':"")+'</div></div><span class="t2">'+n+" orç.</span></div>"}
function renderClients(){var s=normS($("c-search").value),d=dig($("c-search").value);
 var L=clientsArr().filter(function(c){return!s||normS(c.name).indexOf(s)>-1||(d.length>=3&&(dig(c.phone)+" "+dig(c.whatsapp)).indexOf(d)>-1)}).sort(function(a,b){return normS(a.name)<normS(b.name)?-1:1});
 $("c-list").innerHTML=banners()+(L.map(cRow).join("")||'<p class="empty">'+(s?"Nenhum cliente encontrado.":"Nenhum cliente cadastrado ainda.")+"</p>")}

function fillDatalist(){var dl=$("dl-cli");if(!dl)return;var h=clientsArr().sort(function(a,b){return normS(a.name)<normS(b.name)?-1:1}).map(function(c){return'<option value="'+esc(c.name)+'">'+esc(c.phone||c.whatsapp||"")+"</option>"}).join("");if(dl._h!==h){dl.innerHTML=h;dl._h=h}}
function qbar(){var b=$("qbar");if(!CQ){b.hidden=true;return}var q=DB.quotes[CQ.id];b.hidden=false;
 $("qbar-t").textContent="✏️ Editando "+(q&&q.number?"orçamento #"+q.number:"orçamento salvo")+(q&&q.client_name?" — "+q.client_name:"")+(q?" ("+(ST[q.status]||q.status)+")":"")}

/* ---------- diálogos ---------- */
function dlg(title,html,bind){$("dlg-t").textContent=title;$("dlg-b").innerHTML=html;var d=$("dlg");if(!d.open)d.showModal();if(bind)bind($("dlg-b"))}
function closeDlg(){var d=$("dlg");if(d.open)d.close()}

/* ---------- orçamentos ---------- */
function quotePayload(q){return{client_id:q.client_id||null,client_name:q.client_name||"",phone:q.phone||"",status:q.status,data:q.data||{},total:q.total||0,cost_total:q.cost_total||0,text:q.text||""}}
function quoteFields(){var f={};QF.forEach(function(k){var e=$(k);if(e)f[k]=e.value});return f}
function linkClient(name,ph){var d=dig(ph),L=clientsArr(),m=null;
 if(CQ&&CQ.client_id){var c0=DB.clients[CQ.client_id];if(c0&&!c0.deleted&&(normS(c0.name)===normS(name)||(d&&(dig(c0.phone)===d||dig(c0.whatsapp)===d))))m=c0}
 if(!m&&d.length>=8)m=L.filter(function(c){return dig(c.phone)===d||dig(c.whatsapp)===d})[0];
 if(!m&&name)m=L.filter(function(c){return normS(c.name)===normS(name)&&(!d||(!dig(c.phone)&&!dig(c.whatsapp)))})[0];
 if(m)return m.id;if(!name)return null;
 var id=uid();queue("clients",id,{name:name,phone:ph,whatsapp:ph,email:$("fmail").value.trim(),doc:"",address:$("fend").value.trim(),district:$("fbai").value.trim(),city:$("fcid").value.trim(),cep:$("fcep").value.trim(),notes:"",first_contact:todayISO()});
 toast("Cliente "+name+" cadastrado.");return id}
function saveQuote(draft){if(!ME)return;var r=render();
 if(!items.length){toast("Adicione pelo menos um item antes de salvar.",1);return}
 if(!draft){if(r.iss.length){alert("Há itens incompletos. Corrija antes de salvar, ou use Salvar rascunho.");return}var keepT=lastTxt;lastTxt="";gerar();if(!lastTxt){lastTxt=keepT;return}r=render()}
 var cl=$("cli").value.trim(),ph=$("fone").value.trim();
 if(!cl&&!confirm("O orçamento está sem nome de cliente. Salvar assim mesmo?"))return;
 var cid=linkClient(cl,ph),st=draft?(CQ&&CQ.status||"rascunho"):$("q-status").value;
 var cost=0;items.forEach(function(it){var o=calc(it,C);if(!o.iss.length)cost+=o.custo});
 var id=CQ?CQ.id:uid(),prev=DB.quotes[id],hist=(prev&&prev.data&&prev.data.hist)||[];
 if(!prev||prev.status!==st)hist=hist.concat([{s:st,at:Date.now(),by:ME.name}]);
 var data={items:clone(items),nid:nid,fields:quoteFields(),extraQ:extraQ,qOff:qOff,pricing:clone(C),hist:hist,wa:lastWa,incompleto:r.iss.length>0};
 queue("quotes",id,{client_id:cid,client_name:cl,phone:ph,status:st,data:data,total:r.T,cost_total:R2(cost),text:lastTxt||""});
 CQ={id:id,status:st,client_id:cid};qbar();toast(draft?"Rascunho salvo.":"Orçamento salvo.")}
function onNovo(){CQ=null;$("sloc").value=$("sobs").value="";$("q-status").value="enviado";HOJE=new Date().toLocaleDateString("pt-BR",{timeZone:TZ});qbar()}
function newQuote(c){show("calc");
 if(items.length||CQ){$("novo").click();if(items.length)return}else onNovo();
 tab("txt");if(c){$("cli").value=$("fcli").value=c.name;$("fone").value=$("ftel").value=c.phone||c.whatsapp||"";fillFromClient(c)}}
function fillFromClient(c){$("fend").value=c.address||"";$("fbai").value=c.district||"";$("fcid").value=c.city||"";$("fcep").value=c.cep||"";$("fmail").value=c.email||""}
function openQuote(id,dup){var q=DB.quotes[id];if(!q)return;var d=q.data||{};closeDlg();
 if(items.length&&!(CQ&&CQ.id===id)&&!confirm("Abrir este orçamento vai substituir os itens que estão na calculadora agora. Continuar?"))return;
 items=clone(d.items||[]);nid=Math.max(d.nid||1,items.reduce(function(m,i){return Math.max(m,(i.id||0)+1)},1));extraQ=d.extraQ||[];qOff=!!d.qOff;edId=null;
 QF.forEach(function(k){if($(k))$(k).value=d.fields&&d.fields[k]!==undefined?d.fields[k]:""});
 lastTxt=lastWa="";$("out").style.display="none";$("notas").innerHTML="";$("eb").classList.add("hid");$("addm").textContent="Adicionar item";
 CQ=dup?null:{id:id,status:q.status,client_id:q.client_id};$("q-status").value=dup?"enviado":q.status;
 show("calc");tab("txt");var r=render();qbar();
 if(dup)toast("Cópia criada. Ajuste e salve como um novo orçamento.");
 else if(Math.abs(r.T-(q.total||0))>0.009)toast("Atenção: com a tabela de preços atual o total ficou "+brl(r.T)+" (estava "+brl(q.total||0)+" quando foi salvo).",1)}
function setStatus(id,st){var q=DB.quotes[id];if(!q||q.status===st)return;var pl=quotePayload(q);pl.status=st;pl.data=clone(pl.data);pl.data.hist=(pl.data.hist||[]).concat([{s:st,at:Date.now(),by:ME.name}]);queue("quotes",id,pl);if(CQ&&CQ.id===id)CQ.status=st;toast("Situação: "+ST[st])}
function quoteDlg(id){var q=DB.quotes[id];if(!q)return;var d=q.data||{},P=d.pricing||C,c=q.client_id&&DB.clients[q.client_id];
 var it=(d.items||[]).map(function(x,i){var o=calc(x,P);return'<div class="row"><div class="main"><div class="t2" style="color:var(--ink)">'+(i+1)+") "+esc(desc(x))+'</div></div><div class="val">'+(o.iss.length?"—":brl(o.venda))+"</div></div>"}).join("");
 var hist=(d.hist||[]).map(function(h){return fDT(h.at)+" — "+esc(ST[h.s]||h.s)+(h.by?" ("+esc(h.by)+")":"")}).join("<br>");
 dlg((q.number?"Orçamento #"+q.number:"Orçamento (aguardando envio)"),
  '<dl class="kv" style="margin-top:10px"><dt>Cliente</dt><dd>'+(c?'<button class="link" data-oc="'+esc(c.id)+'">'+esc(q.client_name||c.name)+"</button>":esc(q.client_name||"—"))+"</dd><dt>Telefone</dt><dd>"+esc(q.phone||"—")+"</dd><dt>Criado</dt><dd>"+fDT(q.created_at)+(q.created_by&&DB.users[q.created_by]?" por "+esc(DB.users[q.created_by]):"")+"</dd>"+(d.fields&&d.fields.sloc?"<dt>Local</dt><dd>"+esc(d.fields.sloc)+"</dd>":"")+(d.fields&&d.fields.sobs?"<dt>Observações</dt><dd>"+esc(d.fields.sobs)+"</dd>":"")+"<dt>Total</dt><dd><b>"+brl(q.total||0)+"</b></dd></dl>"+
  '<label for="qd-st">Situação</label><select id="qd-st">'+Object.keys(ST).map(function(s){return'<option value="'+s+'"'+(q.status===s?" selected":"")+">"+ST[s]+"</option>"}).join("")+"</select>"+
  '<div class="sec">Itens</div><div>'+(it||'<p class="note">Sem itens.</p>')+"</div>"+(hist?'<div class="sec">Histórico</div><p class="note">'+hist+"</p>":"")+
  '<div class="actions"><button id="qd-open">Abrir para editar</button><button class="s" id="qd-dup">Duplicar</button>'+(d.wa||q.text?'<button class="s" id="qd-wa">WhatsApp</button>':"")+(ME.role==="owner"?'<button class="danger" id="qd-del">Excluir</button>':"")+"</div>",
  function(b){b.querySelector("#qd-st").onchange=function(){setStatus(id,this.value)};b.querySelector("#qd-open").onclick=function(){openQuote(id)};b.querySelector("#qd-dup").onclick=function(){openQuote(id,true)};
   var w=b.querySelector("#qd-wa");if(w)w.onclick=function(){window.open(waLink(q.phone,d.wa||q.text),"_blank")};
   var x=b.querySelector("#qd-del");if(x)x.onclick=function(){if(confirm("Excluir este orçamento? Ele some de todos os aparelhos (fica guardado no backup).")){queue("quotes",id,null,true);if(CQ&&CQ.id===id)CQ=null;closeDlg();toast("Orçamento excluído.")}};
   var oc=b.querySelector("[data-oc]");if(oc)oc.onclick=function(){clientDlg(oc.dataset.oc)}})}

/* ---------- clientes ---------- */
var CF=[["name","Nome completo *","text"],["phone","Telefone","tel"],["whatsapp","WhatsApp","tel"],["email","E-mail","email"],["doc","CPF/CNPJ (só se precisar)","text"],["address","Endereço","text"],["district","Bairro","text"],["city","Cidade","text"],["cep","CEP","text"],["first_contact","Primeiro contato","date"],["notes","Observações","area"]];
function clientForm(id){var c=id?DB.clients[id]:{first_contact:todayISO()};
 dlg(id?"Editar cliente":"Novo cliente",'<form id="cf">'+CF.map(function(f){var v=esc(c[f[0]]||"");return'<label for="cf-'+f[0]+'">'+f[1]+"</label>"+(f[2]==="area"?'<textarea id="cf-'+f[0]+'" maxlength="2000">'+v+"</textarea>":'<input id="cf-'+f[0]+'" type="'+(f[2]==="tel"?"text":f[2])+'"'+(f[2]==="tel"?' inputmode="tel"':"")+(f[0]==="cep"?' inputmode="numeric"':"")+' value="'+v+'"'+(f[0]==="name"?" required maxlength=\"200\"":"")+">")}).join("")+
  '<p class="note">Dados pessoais: guarde só o necessário para o atendimento (LGPD).</p><button type="submit">Salvar cliente</button><p class="err" id="cf-err"></p></form>',
  function(b){b.querySelector("#cf").onsubmit=function(e){e.preventDefault();var p={};CF.forEach(function(f){p[f[0]]=b.querySelector("#cf-"+f[0]).value.trim()});
   if(!p.name){b.querySelector("#cf-err").textContent="Informe o nome.";return}
   if(p.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email)){b.querySelector("#cf-err").textContent="E-mail inválido.";return}
   if(!p.whatsapp&&p.phone)p.whatsapp=p.phone;
   var d=dig(p.phone)||dig(p.whatsapp);
   if(!id&&d){var dup=clientsArr().filter(function(x){return dig(x.phone)===d||dig(x.whatsapp)===d})[0];if(dup){if(!confirm("Já existe um cliente com este telefone: "+dup.name+". Cadastrar mesmo assim?"))return;p.allow_duplicate=true}}
   var nid_=id||uid();queue("clients",nid_,p);closeDlg();toast("Cliente salvo.");if(!id)setTimeout(function(){clientDlg(nid_)},50)}})}
function clientDlg(id){var c=DB.clients[id];if(!c)return;var Q=quotesArr().filter(function(q){return q.client_id===id});
 var ap=Q.filter(function(q){return q.status==="aprovado"}).reduce(function(s,q){return s+(q.total||0)},0);
 var addr=[c.address,c.district,c.city,c.cep].filter(Boolean).join(", ");
 dlg(c.name,'<dl class="kv" style="margin-top:10px">'+[["Telefone",c.phone],["WhatsApp",c.whatsapp],["E-mail",c.email],["CPF/CNPJ",c.doc],["Endereço",addr],["Primeiro contato",c.first_contact?c.first_contact.split("-").reverse().join("/"):""],["Observações",c.notes]].filter(function(x){return x[1]}).map(function(x){return"<dt>"+x[0]+"</dt><dd>"+esc(x[1])+"</dd>"}).join("")+"</dl>"+
  '<div class="actions">'+(c.whatsapp||c.phone?'<button id="cd-wa">WhatsApp</button>':"")+(addr?'<button class="s" id="cd-map">Ver no mapa</button>':"")+'<button class="s" id="cd-new">Novo orçamento</button><button class="s" id="cd-edit">Editar</button>'+(ME.role==="owner"?'<button class="danger" id="cd-del">Excluir</button>':"")+"</div>"+
  '<div class="sec">Histórico ('+Q.length+" orçamento"+(Q.length===1?"":"s")+(ap?" · aprovado: "+brl(ap):"")+')</div><div class="list" id="cd-q">'+(Q.map(qRow).join("")||'<p class="note">Nenhum orçamento ainda.</p>')+"</div>",
  function(b){var w=b.querySelector("#cd-wa");if(w)w.onclick=function(){window.open(waLink(c.whatsapp||c.phone,"Olá, "+c.name.split(" ")[0]+"! Aqui é da Oásis Vidros."),"_blank")};
   var mp=b.querySelector("#cd-map");if(mp)mp.onclick=function(){window.open("https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(addr),"_blank")};
   b.querySelector("#cd-new").onclick=function(){closeDlg();newQuote(c)};b.querySelector("#cd-edit").onclick=function(){clientForm(id)};
   var x=b.querySelector("#cd-del");if(x)x.onclick=function(){if(confirm("Excluir "+c.name+"? Os orçamentos dele continuam salvos.")){queue("clients",id,null,true);closeDlg();toast("Cliente excluído.")}};
   b.querySelector("#cd-q").onclick=function(e){var r=e.target.closest("[data-q]");if(r)quoteDlg(r.dataset.q)}})}

/* ---------- preços: histórico ---------- */
function fieldLabel(f){var a=f.split(".");if(a[0]==="g")return"Vidro "+(COR[a[1]]||a[1])+" "+a[2]+" mm (R$/m²)";if(a[0]==="p"){var g=GL.filter(function(x){return x[0]===a[1]})[0];return g?g[1]:a[1]}if(a[0]==="cx"){var c=cxItem(a[1]);return"Catálogo: "+(c?c.nome:a[1])}return f}
function loadHistory(){if(!ONLINE){$("ph").textContent="Disponível com internet.";return}
 api("/api/price-history").then(function(L){$("ph").innerHTML=L.length?L.map(function(h){return fDT(h.at)+" — <b>"+esc(h.user_name||"?")+"</b>: "+esc(fieldLabel(h.field))+(h.old_value!==null||h.new_value!==null?": "+esc(h.old_value===null?"(vazio)":h.old_value)+" → "+esc(h.new_value===null?"(vazio)":h.new_value):"")}).join("<br>"):"Nenhuma alteração registrada."},function(){$("ph").textContent="Não foi possível carregar agora."})}

/* ---------- ajustes ---------- */
function renderSettings(){$("me-kv").innerHTML="<dt>Nome</dt><dd>"+esc(ME.name)+"</dd><dt>E-mail</dt><dd>"+esc(ME.email)+"</dd><dt>Papel</dt><dd>"+(ME.role==="owner"?"Administrador":"Membro")+"</dd>";
 $("dev-info").textContent=(OUT.length?OUT.length+" alteração(ões) aguardando envio. ":"Tudo enviado. ")+(LASTSYNC?"Última sincronização: "+fDT(LASTSYNC)+".":"");
 $("owner-area").hidden=ME.role!=="owner";if(ME.role==="owner"&&!$("users")._loaded)loadUsers()}
function loadUsers(){$("users")._loaded=1;api("/api/users").then(function(L){$("users").innerHTML=L.map(function(u){var me=u.id===ME.id;
  return'<div class="row"><div class="main"><div class="t1">'+esc(u.name)+(me?" (você)":"")+'</div><div class="t2">'+esc(u.email)+" · "+(u.role==="owner"?"Administrador":"Membro")+(u.active?"":" · desativado")+"</div></div>"+(me?"":'<div class="actions" style="margin:0"><button class="s" data-ur="'+u.id+'" data-r="'+(u.role==="owner"?"member":"owner")+'">'+(u.role==="owner"?"Tornar membro":"Tornar administrador")+'</button><button class="'+(u.active?"danger":"s")+'" data-ua="'+u.id+'" data-a="'+(u.active?0:1)+'">'+(u.active?"Desativar":"Reativar")+"</button></div>")+"</div>"}).join("")},function(e){$("users").innerHTML='<p class="err">'+esc(e.message)+"</p>";$("users")._loaded=0})}

/* ---------- login ---------- */
function showAuth(which){$("auth").hidden=false;["login","setup","reg"].forEach(function(k){$("f-"+k).hidden=k!==which})}
function authSubmit(form,path,fields,errId){form.addEventListener("submit",function(e){e.preventDefault();var d={},b=form.querySelector("button[type=submit]");Object.keys(fields).forEach(function(k){d[k]=$(fields[k]).value});
 b.disabled=true;$(errId).textContent="";
 api(path,"POST",d).then(function(){return api("/api/status")}).then(function(s){b.disabled=false;form.querySelectorAll("input[type=password]").forEach(function(i){i.value=""});if(!s.user)throw new Error("Não foi possível entrar");ME=s.user;startApp()})
 .catch(function(e){b.disabled=false;$(errId).textContent=e.status?e.message:"Sem conexão com a internet."})})}
function startApp(){try{localStorage.setItem(ME_KEY,JSON.stringify(ME))}catch(e){}
 if(location.hash.indexOf("convite=")>-1)history.replaceState(null,"","#/home");
 loadCache();applyPricing();cfgRows();render();
 $("auth").hidden=true;$("app").hidden=false;
 var v=(location.hash.match(/^#\/(\w+)/)||[])[1];show(v||"home",true);
 syncNow();clearInterval(TIMER);TIMER=setInterval(function(){if(document.visibilityState==="visible")syncNow()},15000)}
function boot(){var inv=(location.hash.match(/convite=([A-Za-z0-9_-]+)/)||[])[1];
 api("/api/status").then(function(s){if(s.user){ME=s.user;startApp()}else if(inv){showAuth("reg");$("r-code").value=inv}else if(s.setup_needed)showAuth("setup");else showAuth("login")},
  function(){var me=null;try{me=JSON.parse(localStorage.getItem(ME_KEY))}catch(e){}ONLINE=false;if(me){ME=me;startApp()}else{showAuth("login");$("l-err").textContent="Sem conexão com a internet."}})}

/* ---------- eventos ---------- */
document.addEventListener("click",function(e){var t=e.target.closest("[data-go],[data-v],[data-q],[data-c],[data-qf],[data-cf],[data-ur],[data-ua]");if(!t)return;var d=t.dataset;
 if(d.v)show(d.v);else if(d.go)go(d.go);else if(d.q&&!t.closest("#dlg"))quoteDlg(d.q);else if(d.c)clientDlg(d.c);
 else if(d.qf){QFILTER=d.qf;renderQuotes()}else if(d.cf!==undefined)resolveConflict(+d.cf,d.ch);
 else if(d.ur)api("/api/users/"+d.ur,"PATCH",{role:d.r}).then(loadUsers,function(x){toast(x.message,1)});
 else if(d.ua){if(d.a==="0"&&!confirm("Desativar este usuário? Ele perde o acesso na hora."))return;api("/api/users/"+d.ua,"PATCH",{active:d.a==="1"}).then(loadUsers,function(x){toast(x.message,1)})}});
$("dlg").addEventListener("click",function(e){var r=e.target.closest("[data-q]");if(r&&this.contains(r)&&r.closest("#cd-q")===null)quoteDlg(r.dataset.q);if(e.target===this)closeDlg()});
$("dlg-x").onclick=closeDlg;
$("ph-box").addEventListener("toggle",function(){if(this.open)loadHistory()});
$("q-search").addEventListener("input",renderQuotes);$("c-search").addEventListener("input",renderClients);
$("sync").onclick=function(){if(CONFLICTS.length)show("home");ONLINE=true;syncNow()};
$("qbar-new").onclick=function(){$("novo").click()};
$("sdraft").onclick=function(){saveQuote(true)};
$("cli").addEventListener("change",function(){var v=normS(this.value),c=clientsArr().filter(function(x){return normS(x.name)===v})[0];if(c){if(!$("fone").value)$("fone").value=$("ftel").value=c.phone||c.whatsapp||"";fillFromClient(c)}});
$("logout").onclick=function(){if(OUT.length&&!confirm("Há "+OUT.length+" alteração(ões) que ainda não foram enviadas. Se sair agora, elas serão perdidas. Sair mesmo assim?"))return;
 api("/api/logout","POST",{}).catch(function(){}).then(function(){clearLocal();location.hash="";location.reload()})};
$("pw-open").onclick=function(){dlg("Trocar senha",'<form id="pwf"><label for="pw-o">Senha atual</label><input id="pw-o" type="password" autocomplete="current-password" required><label for="pw-n">Nova senha (mínimo 8)</label><input id="pw-n" type="password" autocomplete="new-password" minlength="8" required><button type="submit">Salvar nova senha</button><p class="err" id="pw-e"></p></form>',
 function(b){b.querySelector("#pwf").onsubmit=function(e){e.preventDefault();api("/api/password","POST",{old:b.querySelector("#pw-o").value,new:b.querySelector("#pw-n").value}).then(function(){closeDlg();toast("Senha alterada. Os outros aparelhos precisarão entrar de novo.")},function(x){b.querySelector("#pw-e").textContent=x.message})}})};
$("inv-new").onclick=function(){var b=this;b.disabled=true;api("/api/invites","POST",{role:$("inv-role").value,note:$("inv-note").value}).then(function(r){b.disabled=false;var link=location.origin+"/#convite="+r.code;$("inv-link").textContent=link;$("inv-out").hidden=false;
 $("inv-copy").onclick=function(){cpy(link,$("inv-copy"),"Copiar link",$("inv-link"))};$("inv-wa").onclick=function(){window.open(waLink("","Olá! Este é o seu convite para o sistema da Oásis Vidros (vale 7 dias, uso único): "+link),"_blank")}},function(e){b.disabled=false;toast(e.message,1)})};
$("backup").onclick=function(){if(!ONLINE){toast("Precisa de internet para baixar o backup.",1);return}location.href="/api/backup"};
$("go-login").onclick=function(){history.replaceState(null,"","#");showAuth("login")};
window.addEventListener("online",function(){ONLINE=true;syncNow()});window.addEventListener("offline",function(){ONLINE=false;status();refresh()});
window.addEventListener("focus",function(){if(ME)syncNow()});
window.addEventListener("popstate",function(){var v=(location.hash.match(/^#\/(\w+)/)||[])[1];if(ME&&v)show(v,true)});
authSubmit($("f-login"),"/api/login",{email:"l-email",password:"l-pass"},"l-err");
authSubmit($("f-setup"),"/api/setup",{code:"s-code",name:"s-name",email:"s-email",password:"s-pass"},"s-err");
authSubmit($("f-reg"),"/api/register",{invite:"r-code",name:"r-name",email:"r-email",password:"r-pass"},"r-err");
if("serviceWorker"in navigator&&location.protocol==="https:")navigator.serviceWorker.register("/sw.js").catch(function(){});
boot();
