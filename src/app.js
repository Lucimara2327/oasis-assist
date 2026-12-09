/* ===================== Oásis Assist — app (login, sincronização, telas) ===================== */
var TZ="America/Bahia",ME=null,CQ=null,VIEW="home",QFILTER="todos",AFILTER="prox";
var DB=null,OUT=[],CONFLICTS=[],SYNCING=false,ONLINE=navigator.onLine,LASTSYNC=0,TIMER=null,PRICE_T=null;
var CACHE_KEY="oa_cache_v1",OUT_KEY="oa_outbox_v1",ME_KEY="oa_me";
var QF=["sloc","sobs","cli","fone","pg","av","fcli","ftel","fend","fbai","fcid","fcep","fcon","fmail","fven","ffpc","ffre","fouv","fav","tp","msg","dtipo","dsv","dst"];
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
function waLink(phone,text){var d=dig(phone);if(d.length===10||d.length===11)d="55"+d;return"https://api.whatsapp.com/send?"+(d.length>=12?"phone="+d+"&":"")+"text="+encodeURIComponent(text||"")}
function toast(m,err){var t=$("toast");t.textContent=m;t.className="toast on"+(err?" err":"");clearTimeout(t._h);t._h=setTimeout(function(){t.className="toast"},err?5000:2600)}

/* ---------- API ---------- */
function api(path,method,data){method=method||"GET";
 return fetch(path,{method:method,credentials:"same-origin",headers:method!=="GET"?{"Content-Type":"application/json","X-Oasis":"1"}:{},body:data!==undefined?JSON.stringify(data):undefined})
 .then(function(r){return r.json().catch(function(){return{}}).then(function(j){if(!r.ok){var e=new Error(j.error||("Erro "+r.status));e.status=r.status;e.data=j;throw e}return j})})}

/* ---------- cache local ---------- */
function emptyDB(){return{uid:ME?ME.id:null,since:0,clients:{},quotes:{},settings:{},users:{},events:{},payments:{}}}
function persist(){try{localStorage.setItem(CACHE_KEY,JSON.stringify(DB));localStorage.setItem(OUT_KEY,JSON.stringify({uid:ME&&ME.id,out:OUT,conf:CONFLICTS}))}catch(e){}}
function loadCache(){DB=emptyDB();OUT=[];CONFLICTS=[];
 try{var d=JSON.parse(localStorage.getItem(CACHE_KEY));if(d&&d.uid===ME.id)DB=d}catch(e){}
 if(!DB.events){DB.events={};DB.since=0}
 if(!DB.payments){DB.payments={};DB.since=0}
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
 if(typeof syncCustom==="function")syncCustom();var a=document.activeElement;if(!(a&&a.closest&&a.closest("#cG,#cP,#cC")))cfgRows();if(typeof renderSvc==="function")renderSvc();render()}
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
   ["clients","quotes","settings","events","payments"].forEach(function(t){(r[t]||[]).forEach(function(row){var id=t==="settings"?row.k:row.id;if(!pend[t+":"+id])merge(t,row)})});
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
 /* o card do cliente é um só: vai junto para a página de PDFs e volta para o orçamento */
 var cc=$("cli-card"),tb=document.querySelector("#v-calc .tabs");if(cc){if(v==="pdf"&&cc.parentNode.id!=="pdf-cli")$("pdf-cli").appendChild(cc);else if(v==="calc"&&tb&&cc.nextElementSibling!==tb)tb.parentNode.insertBefore(cc,tb)}
 document.querySelectorAll(".view").forEach(function(e){e.classList.toggle("on",e.id==="v-"+v)});
 document.querySelectorAll(".nav button,.hdr [data-v]").forEach(function(b){var d=b.dataset.v;b.classList.toggle("on",d===v||(d==="more"&&(v==="pre"||v==="settings"||v==="fin"||v==="wa"))||(b.id==="fab"&&(v==="calc"||v==="pdf")))});
 if(!noHash&&location.hash!=="#/"+v)history.pushState(null,"","#/"+v);
 window.scrollTo(0,0);refresh(true);if(v==="pdf"&&typeof render==="function")render();if(v==="pre")loadHistory();if(v==="settings"&&typeof renderWaCfg==="function")renderWaCfg();if(v==="wa"&&typeof waLoad==="function")waLoad(true)}
function go(g){var a=g.split(":");
 if(a[0]==="newquote")return newQuote();
 if(a[0]==="newclient")return clientForm(null);
 if(a[0]==="newevent")return eventForm(null);
 if(a[0]==="newpay")return payForm(null);
 if(a[0]==="quotes"){QFILTER=a[1]||"todos";return show("quotes")}
 if(a[0]==="settings"&&a[1]){show("settings");var sd=$("set-"+a[1]);if(sd&&!sd.hidden){sd.open=true;setTimeout(function(){sd.scrollIntoView({block:"start",behavior:"smooth"})},50)}return}
 show(a[0])}

/* ---------- atualização das telas ---------- */
var RF=0;function refresh(now){if(!DB)return;if(now){RF=0;doRefresh();return}if(RF)return;RF=requestAnimationFrame(function(){RF=0;doRefresh()})}
function doRefresh(){status();fillDatalist();qbar();
 if(VIEW==="home")renderHome();if(VIEW==="quotes")renderQuotes();if(VIEW==="clients")renderClients();if(VIEW==="agenda")renderAgenda();if(VIEW==="fin")renderFin();if(VIEW==="wa"&&typeof renderWA==="function")renderWA();if(typeof waTick==="function")waTick();if(VIEW==="settings")renderSettings();if(VIEW==="more"&&$("more-me"))$("more-me").textContent="Conectado(a) como "+ME.name+(ME.role==="owner"?" (administrador)":" (membro)")+". Para trocar de pessoa: Ajustes → Sair.";if(VIEW==="pre"&&typeof renderSvc==="function")renderSvc();if(VIEW==="pre")$("pre-role").textContent=canEditPrices()?"Você é administrador(a): as alterações valem para todos os aparelhos e ficam no histórico.":"Somente administradores alteram os preços. Você pode consultar e rodar os testes de conferência."}

function banners(){var h="";
 CONFLICTS.forEach(function(c,i){var o=c.op,nm=o.t==="clients"?((o.payload&&o.payload.name)||"cliente"):o.t==="events"?"compromisso "+((o.payload&&o.payload.client_name)||""):o.t==="payments"?"pagamento "+((o.payload&&o.payload.client_name)||""):o.t==="quotes"?"orçamento "+((o.payload&&o.payload.client_name)||""):"tabela de preços";
  h+='<div class="banner err"><b>'+esc(c.msg||"Conflito")+"</b><br>"+esc(nm)+'<div class="actions">'+
  (c.dup?'<button data-cf="'+i+'" data-ch="theirs">Usar o cadastro existente</button><button class="s" data-cf="'+i+'" data-ch="mine">Cadastrar mesmo assim</button>':
   (c.current&&!c.current.deleted?'<button data-cf="'+i+'" data-ch="mine">Manter a minha versão</button>':"")+'<button class="s" data-cf="'+i+'" data-ch="theirs">'+(c.current&&!c.current.deleted?"Usar a do outro aparelho":"Entendi")+"</button>")+"</div></div>"});
 if(!ONLINE)h+='<div class="banner">Sem internet. Você pode continuar trabalhando: '+(OUT.length?OUT.length+" alteração(ões) serão enviadas":"as alterações serão enviadas")+" quando a conexão voltar.</div>";
 return h}

function qAgo(ms){var d=Math.floor((Date.now()-ms)/864e5);return d<=0?"hoje":d===1?"ontem":"há "+d+" dias"}
function qRow(q){var n=(q.data&&q.data.items||[]).length+(q.data&&q.data.fx||[]).length,st=q.status;
 return'<div class="row f-row q-row" data-q="'+esc(q.id)+'"><div class="dt q-no st-'+esc(st)+'"><b>'+(q.number?"#"+q.number:"—")+'</b></div><div class="main"><div class="t1">'+esc(q.client_name||"Sem nome")+'</div><div class="t2">'+(st==="enviado"?"enviado "+qAgo(q.updated_at||q.created_at):fD(q.created_at))+" · "+n+(n===1?" item":" itens")+(q.created_by&&DB.users[q.created_by]?" · "+esc(String(DB.users[q.created_by]).split(" ")[0]):"")+(q._p?' · <span class="badge b-pend">não enviado</span>':"")+'</div></div><div class="f-val"><b>'+brl(q.total||0)+'</b><span class="ftag st-'+esc(st)+'">'+esc(st==="enviado"?"Aguardando":ST[st]||st)+"</span></div></div>"}
function approvedAt(q){var h=(q.data&&q.data.hist)||[],t=0;h.forEach(function(x){if(x.s==="aprovado")t=x.at});return t||q.updated_at}

function renderHome(){var hr=+new Intl.DateTimeFormat("en-US",{timeZone:TZ,hour:"numeric",hour12:false}).format(new Date());
 $("hi").textContent=(hr<12?"Bom dia":hr<18?"Boa tarde":"Boa noite")+", Equipe Oásis!";
 $("banners").innerHTML=banners()+bkBanner();
 var Q=quotesArr(),mo=ym(Date.now()),td=todayISO(),ap=Q.filter(function(q){return q.status==="aprovado"&&ym(approvedAt(q))===mo}),env=Q.filter(function(q){return q.status==="enviado"}),rs=Q.filter(function(q){return q.status==="rascunho"});
 var sold=ap.reduce(function(s,q){return s+(q.total||0)},0),P=typeof paymentsArr==="function"?paymentsArr():[],sum=function(L){return L.reduce(function(a,p){return a+(p.amount||0)},0)};
 var rec=P.filter(function(p){return p.status==="pendente"&&p.due_date>=td&&p.due_date<=addDays(td,7)}),late=P.filter(function(p){return payState(p)==="atrasado"});
 var mes=new Date().toLocaleDateString("pt-BR",{timeZone:TZ,month:"long"});
 $("kpis").innerHTML='<button class="hk" data-go="quotes:aprovado"><b>'+brl(sold)+"</b><span>Vendido em "+esc(mes)+"</span><small>"+ap.length+(ap.length===1?" orçamento aprovado":" orçamentos aprovados")+"</small></button>"+
  '<button class="hk" data-ff="receber" data-gofin="1"><b class="w">'+brl(sum(rec))+"</b><span>A receber em 7 dias</span><small>"+rec.length+(rec.length===1?" parcela":" parcelas")+"</small></button>";
 /* agenda: hoje; se não houver nada hoje, os próximos */
 var open=function(e){return e.status==="agendado"||e.status==="confirmado"},E=eventsArr().filter(open),hj=E.filter(function(e){return e.date===td}),nx=hj.concat(E.filter(function(e){return e.date>td}).slice(0,Math.max(0,3-hj.length)));
 $("h-ag-t").textContent=hj.length?"Hoje":"Próximos compromissos";
 $("h-agenda").innerHTML=nx.length?nx.map(function(e){var who=e.assigned_to&&DB.users[e.assigned_to];
  return'<div class="row hr" data-e="'+esc(e.id)+'"><span class="tm">'+(e.date===td?esc(e.time||"—"):'<small>'+esc(fDay(e.date))+"</small>"+esc(e.time||""))+'</span><div class="main"><div class="t1">'+esc(EK[e.kind]+(e.client_name?" · "+e.client_name:e.title?" · "+e.title:""))+'</div><div class="t2">'+esc([e.address,who].filter(Boolean).join(" · ")||"sem endereço")+'</div></div><span class="chev" aria-hidden="true">›</span></div>'}).join(""):'<p class="empty">Nada agendado. Toque em <b>+</b> para agendar.</p>';
 /* precisa de você */
 var N=[],ic=function(k){return'<span class="hic '+k+'" aria-hidden="true">'+{wa:"💬",q:"⏳",pay:"💰",rs:"📝",ev:"📅"}[k]+"</span>"},row=function(attr,k,t1,t2,pill,pc){N.push('<div class="row hr" '+attr+">"+ic(k)+'<div class="main"><div class="t1">'+t1+'</div><div class="t2">'+t2+'</div></div><span class="hpl '+(pc||"")+'">'+pill+"</span></div>")};
 if(typeof WA!=="undefined"&&WA.connected){var W=WA.threads.filter(waPend);if(W.length)row('data-v="wa"',"wa",W.length+(W.length===1?" conversa":" conversas")+" no WhatsApp",esc(waName(W[0]))+": “"+esc((W[0].last_body||"").slice(0,60))+"”",W.length)}
 if(late.length)row('data-ff="atr" data-gofin="1"',"pay",late.length+(late.length===1?" pagamento atrasado":" pagamentos atrasados"),esc(late[0].client_name||"Sem cliente")+(late.length>1?" e mais "+(late.length-1):"")+" · "+brl(sum(late)),"Cobrar","r");
 var lt=E.filter(isLate);if(lt.length)row('data-v="agenda"',"ev",lt.length+(lt.length===1?" compromisso ficou para trás":" compromissos ficaram para trás"),"Marque como concluído ou remarque",lt.length,"w");
 if(env.length){var old=Math.min.apply(null,env.map(function(q){var h=(q.data&&q.data.hist)||[],t=0;h.forEach(function(x){if(x.s==="enviado")t=x.at});return t||q.updated_at||Date.now()})),dd=Math.floor((Date.now()-old)/864e5);
  row('data-go="quotes:enviado"',"q",env.length+(env.length===1?" orçamento aguardando":" orçamentos aguardando")+" resposta",dd<1?"Enviado hoje":"O mais antigo há "+dd+(dd===1?" dia":" dias"),env.length,"w")}
 if(rs.length)row('data-go="quotes:rascunho"',"rs",rs.length+(rs.length===1?" rascunho para terminar":" rascunhos para terminar"),"Orçamentos salvos sem enviar",rs.length);
 $("h-need").innerHTML=N.join("")||'<p class="empty">Tudo em dia! 👍</p>';
 $("today").textContent=new Date().toLocaleDateString("pt-BR",{timeZone:TZ,weekday:"long",day:"numeric",month:"long"})+(N.length?" · "+N.length+(N.length===1?" coisa pede":" coisas pedem")+" atenção":"");
 $("recent").innerHTML=Q.slice(0,4).map(qRow).join("")||'<p class="empty">Nenhum orçamento salvo ainda.</p>'}

/* botão + (Criar) */
var SHEET_RET=null;
function sheetOpen(){var s=$("sheet"),n=items.length+FX.length,c=$("sheet-cont");c.hidden=!(n||CQ);
 if(!c.hidden){var q=CQ&&DB.quotes[CQ.id],nm=(q&&q.client_name)||$("cli").value;$("sheet-cont-s").textContent=(nm?nm+" · ":"")+n+(n===1?" item":" itens")}
 SHEET_RET=document.activeElement;s.hidden=false;document.body.classList.add("noscroll");setTimeout(function(){var f=s.querySelector(".opt:not([hidden])");if(f)f.focus()},40)}
function sheetClose(){var s=$("sheet");if(s.hidden)return;s.hidden=true;document.body.classList.remove("noscroll");if(SHEET_RET&&SHEET_RET.focus)try{SHEET_RET.focus({preventScroll:true})}catch(e){}}
$("fab").onclick=sheetOpen;
$("sheet").addEventListener("click",function(e){if(e.target===this||e.target.closest(".opt"))sheetClose()});
document.addEventListener("keydown",function(e){if(e.key==="Escape")sheetClose()});
$("bell").onclick=function(){if(typeof pushDlg==="function")pushDlg()};

function renderQuotes(){var Q=quotesArr(),cnt={todos:Q.length},m=todayISO().slice(0,7),mk=function(ms){return new Date(ms).toLocaleDateString("en-CA",{timeZone:TZ}).slice(0,7)};Q.forEach(function(q){cnt[q.status]=(cnt[q.status]||0)+1});
 var E=Q.filter(function(q){return q.status==="enviado"}),Ap=Q.filter(function(q){return q.status==="aprovado"&&mk(approvedAt(q))===m}),R=Q.filter(function(q){return q.status==="rascunho"}),sum=function(L){return L.reduce(function(a,q){return a+(q.total||0)},0)};
 $("q-sub").textContent=Q.length?Q.length+(Q.length===1?" orçamento salvo":" orçamentos salvos"):"Todos os orçamentos salvos, compartilhados entre os aparelhos.";
 $("q-kpis").innerHTML='<button class="kpi" data-qf="enviado"><b>'+brl(sum(E))+"</b><span>Aguardando ("+E.length+')</span></button><button class="kpi q-ok" data-qf="aprovado"><b>'+brl(sum(Ap))+"</b><span>Aprovado em "+esc(new Date().toLocaleDateString("pt-BR",{timeZone:TZ,month:"long"}))+'</span></button><button class="kpi" data-qf="rascunho"><b>'+R.length+"</b><span>"+(R.length===1?"Rascunho":"Rascunhos")+"</span></button>";
 $("q-chips").innerHTML=["todos","enviado","aprovado","rascunho","recusado","cancelado"].map(function(s){return'<button data-qf="'+s+'" class="'+(QFILTER===s?"on":"")+'">'+(s==="todos"?"Todos":s==="enviado"?"Aguardando":ST[s])+" ("+(cnt[s]||0)+")</button>"}).join("");
 var s=normS($("q-search").value),d=dig($("q-search").value);
 var L=Q.filter(function(q){return(QFILTER==="todos"||q.status===QFILTER)&&(!s||normS(q.client_name).indexOf(s)>-1||(d&&(dig(q.phone).indexOf(d)>-1||String(q.number)===d)))});
 var last="",h=L.map(function(q){var k=mk(q.created_at),x="";if(k!==last){last=k;var nm=new Date(q.created_at).toLocaleDateString("pt-BR",{timeZone:TZ,month:"long",year:"numeric"});x='<div class="f-sec">'+(k===m?"Este mês":esc(nm))+"</div>"}return x+qRow(q)}).join("");
 $("q-list").innerHTML=banners()+(h||'<p class="empty f-empty">'+(s?"Nenhum orçamento encontrado.":"Nenhum orçamento aqui.")+"</p>")}

var CFILTER="all";
function cAv(c,cls){var n=String(c.name||"?").replace(/[^A-Za-zÀ-ÿ0-9 ]/g," ").trim().split(/\s+/),ini=((n[0]||"?")[0]+(n.length>1?n[n.length-1][0]:"")).toUpperCase(),h=0;String(c.name||c.id).split("").forEach(function(x){h=(h*31+x.charCodeAt(0))%360});return'<span class="wa-av'+(cls?" "+cls:"")+'" style="--h:'+h+'" aria-hidden="true">'+esc(ini)+"</span>"}
function cInfo(c){var Q=quotesArr().filter(function(q){return q.client_id===c.id}),owe=typeof quoteFin!=="function"?0:Q.filter(function(q){return q.status==="aprovado"}).reduce(function(s,q){return s+quoteFin(q).rest},0);return{n:Q.length,owe:R2c(owe)}}
function cRow(c){var I=c._i||cInfo(c);
 return'<div class="row f-row c-row" data-c="'+esc(c.id)+'">'+cAv(c)+'<div class="main"><div class="t1">'+esc(c.name)+'</div><div class="t2">'+esc([c.whatsapp||c.phone,c.district,c.city].filter(Boolean).join(" · ")||"sem telefone")+(c._p?' · <span class="badge b-pend">não enviado</span>':"")+'</div></div><div class="f-val">'+(I.owe>0.009?'<span class="ftag w">falta '+brl(I.owe)+"</span>":"")+'<span class="ftag">'+(I.n?I.n+(I.n===1?" orçamento":" orçamentos"):"sem orçamento")+"</span></div></div>"}
function renderClients(){var s=normS($("c-search").value),d=dig($("c-search").value),A=clientsArr(),m=todayISO().slice(0,7);
 A.forEach(function(c){c._i=cInfo(c)});
 var F={all:["Todos",function(){return true}],owe:["Falta receber",function(c){return c._i.owe>0.009}],new:["Novos no mês",function(c){return(c.first_contact||"").slice(0,7)===m}],none:["Sem orçamento",function(c){return!c._i.n}]};
 if(!F[CFILTER])CFILTER="all";
 $("c-chips").innerHTML=Object.keys(F).map(function(k){return'<button data-cf="'+k+'" class="'+(CFILTER===k?"on":"")+'">'+F[k][0]+" ("+A.filter(F[k][1]).length+")</button>"}).join("");
 $("c-sub").textContent=A.length?A.length+(A.length===1?" cliente cadastrado":" clientes cadastrados"):"Cadastro e histórico de cada cliente.";
 var L=A.filter(F[CFILTER][1]).filter(function(c){return!s||normS(c.name+" "+(c.district||"")+" "+(c.city||"")).indexOf(s)>-1||(d.length>=3&&(dig(c.phone)+" "+dig(c.whatsapp)).indexOf(d)>-1)}).sort(function(a,b){return normS(a.name)<normS(b.name)?-1:1});
 var last="",h=L.map(function(c){var l=(normS(c.name).charAt(0)||"#").toUpperCase();if(!/[A-Z]/.test(l))l="#";var x=(l!==last?'<div class="f-sec c-let">'+l+"</div>":"")+cRow(c);last=l;return x}).join("");
 A.forEach(function(c){delete c._i});
 $("c-list").innerHTML=banners()+(h||'<p class="empty f-empty">'+(s?"Nenhum cliente encontrado.":CFILTER!=="all"?"Nenhum cliente neste filtro.":"Nenhum cliente cadastrado ainda.")+"</p>")}
(function(){var ch=$("c-chips");if(ch)ch.addEventListener("click",function(e){var b=e.target.closest("[data-cf]");if(b){CFILTER=b.dataset.cf;renderClients()}})})();

function fillDatalist(){var dl=$("dl-cli");if(!dl)return;var h=clientsArr().sort(function(a,b){return normS(a.name)<normS(b.name)?-1:1}).map(function(c){return'<option value="'+esc(c.name)+'">'+esc(c.phone||c.whatsapp||"")+"</option>"}).join("");if(dl._h!==h){dl.innerHTML=h;dl._h=h}}
function qbar(){var b=$("qbar");if(!CQ){b.hidden=true;return}var q=DB.quotes[CQ.id];b.hidden=false;
 $("qbar-t").textContent="✏️ Editando "+(q&&q.number?"orçamento #"+q.number:"orçamento salvo")+(q&&q.client_name?" — "+q.client_name:"")+(q?" ("+(ST[q.status]||q.status)+")":"")}

/* ---------- diálogos ---------- */
function dlg(title,html,bind){$("dlg").classList.remove("wa-dlg");if(typeof WA!=="undefined")WA.open=null;$("dlg-t").textContent=title;$("dlg-b").innerHTML=html;var d=$("dlg");if(!d.open)d.showModal();if(bind)bind($("dlg-b"))}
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
 if(!items.length&&!FX.length){toast("Adicione pelo menos um item (ou um serviço no card Serviços para o PDF) antes de salvar.",1);return}
 if(!draft){if(r.iss.length){alert("Há itens incompletos. Corrija antes de salvar, ou use Salvar rascunho.");return}var keepT=lastTxt;lastTxt="";gerar();if(!lastTxt){lastTxt=keepT;return}r=render()}
 var cl=$("cli").value.trim(),ph=$("fone").value.trim();
 if(!cl&&!confirm("O orçamento está sem nome de cliente. Salvar assim mesmo?"))return;
 var cid=linkClient(cl,ph),st=draft?(CQ&&CQ.status||"rascunho"):$("q-status").value;
 var cost=0;items.forEach(function(it){var o=calc(it,C);if(!o.iss.length)cost+=o.custo});
 var id=CQ?CQ.id:uid(),prev=DB.quotes[id],hist=(prev&&prev.data&&prev.data.hist)||[];
 if(!prev||prev.status!==st)hist=hist.concat([{s:st,at:Date.now(),by:ME.name}]);
 var data={items:clone(items),nid:nid,fields:quoteFields(),extraQ:extraQ,qOff:qOff,fx:clone(FX),pricing:clone(C),hist:hist,wa:lastWa,incompleto:r.iss.length>0};
 queue("quotes",id,{client_id:cid,client_name:cl,phone:ph,status:st,data:data,total:r.T,cost_total:R2(cost),text:lastTxt||""});
 CQ={id:id,status:st,client_id:cid};qbar();toast(draft?"Rascunho salvo.":"Orçamento salvo.")}
function onNovo(){CQ=null;FX=[];if($("fx-txt"))$("fx-txt").value="";fxRender();fxMsg("");render();$("sloc").value=$("sobs").value="";$("q-status").value="enviado";$("dtipo").value="orc";HOJE=new Date().toLocaleDateString("pt-BR",{timeZone:TZ});qbar()}
function newQuote(c){show("calc");
 if(items.length||CQ||FX.length){$("novo").click();if(items.length||FX.length)return}else onNovo();
 tab("txt");if(c){$("cli").value=$("fcli").value=c.name;$("fone").value=$("ftel").value=c.phone||c.whatsapp||"";fillFromClient(c)}}
function fillFromClient(c){$("fend").value=c.address||"";$("fbai").value=c.district||"";$("fcid").value=c.city||"";$("fcep").value=c.cep||"";$("fmail").value=c.email||""}
function openQuote(id,dup){var q=DB.quotes[id];if(!q)return;var d=q.data||{};closeDlg();
 if(items.length&&!(CQ&&CQ.id===id)&&!confirm("Abrir este orçamento vai substituir os itens que estão na calculadora agora. Continuar?"))return;
 items=clone(d.items||[]);nid=Math.max(d.nid||1,items.reduce(function(m,i){return Math.max(m,(i.id||0)+1)},1));extraQ=d.extraQ||[];qOff=!!d.qOff;FX=fxClean(d.fx);fxRender();edId=null;
 QF.forEach(function(k){if($(k))$(k).value=d.fields&&d.fields[k]!==undefined?d.fields[k]:""});if(!$("dtipo").value)$("dtipo").value="orc";
 lastTxt=lastWa="";$("out").style.display="none";$("notas").innerHTML="";$("eb").classList.add("hid");$("addm").textContent="Adicionar item";
 CQ=dup?null:{id:id,status:q.status,client_id:q.client_id};$("q-status").value=dup?"enviado":q.status;
 show("calc");tab("txt");var r=render();qbar();
 if(dup)toast("Cópia criada. Ajuste e salve como um novo orçamento.");
 else if(Math.abs(r.T-(q.total||0))>0.009)toast("Atenção: com a tabela de preços atual o total ficou "+brl(r.T)+" (estava "+brl(q.total||0)+" quando foi salvo).",1)}
function setStatus(id,st){var q=DB.quotes[id];if(!q||q.status===st)return;var pl=quotePayload(q);pl.status=st;pl.data=clone(pl.data);pl.data.hist=(pl.data.hist||[]).concat([{s:st,at:Date.now(),by:ME.name}]);queue("quotes",id,pl);if(CQ&&CQ.id===id)CQ.status=st;toast("Situação: "+ST[st])}
function quoteDlg(id){var q=DB.quotes[id];if(!q)return;var qf=quoteFin(q);var d=q.data||{},P=d.pricing||C,c=q.client_id&&DB.clients[q.client_id];
 var it=(d.items||[]).map(function(x,i){var o=calc(x,P);return'<div class="row"><div class="main"><div class="t2" style="color:var(--ink)">'+(i+1)+") "+esc(desc(x))+'</div></div><div class="val">'+(o.iss.length?"—":brl(o.venda))+"</div></div>"}).join("");
 var hist=(d.hist||[]).map(function(h){return fDT(h.at)+" — "+esc(ST[h.s]||h.s)+(h.by?" ("+esc(h.by)+")":"")}).join("<br>");
 var SV='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">',act=function(id,ic,t){return'<button type="button" class="cd-a" id="'+id+'">'+SV+ic+"</svg><span>"+t+"</span></button>"};
 dlg((q.number?"Orçamento #"+q.number:"Orçamento (aguardando envio)"),
  '<div class="qd-hd"><div class="qd-v"><b>'+brl(q.total||0)+'</b><span class="ftag st-'+esc(q.status)+'">'+esc(ST[q.status]||q.status)+"</span></div>"+
  '<div class="qd-c">'+(c?cAv(c):"")+'<div><div class="t1">'+(c?'<button class="link" data-oc="'+esc(c.id)+'">'+esc(q.client_name||c.name)+"</button>":esc(q.client_name||"Sem nome"))+'</div><div class="t2">'+esc(q.phone||"sem telefone")+"</div></div></div>"+
  (qf.list.length||q.status==="aprovado"?'<div class="qd-pay"><i class="f-bar"><i style="width:'+(qf.total>0?Math.min(100,Math.round(qf.paid/qf.total*100)):0)+'%"></i></i><small><span>Recebido '+brl(qf.paid)+"</span><span>"+(qf.rest>0.009?"falta "+brl(qf.rest):"quitado ✅")+"</span></small></div>":"")+"</div>"+
  '<div class="cd-acts">'+act("qd-open",'<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',"Editar")+(d.wa||q.text?act("qd-wa",'<path d="M21 11.5a8.4 8.4 0 0 1-12.3 7.4L3 21l2.1-5.6A8.4 8.4 0 1 1 21 11.5z"/>',"WhatsApp"):"")+act("qd-ag",'<rect x="3" y="4.5" width="18" height="16" rx="2.5"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/>',q.status==="aprovado"?"Instalação":"Medição")+(qf.list.length||q.status==="aprovado"?act("qd-fin",'<rect x="2.5" y="6" width="19" height="13" rx="2.5"/><circle cx="12" cy="12.5" r="2.5"/>',"Financeiro"):"")+act("qd-dup",'<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',"Duplicar")+"</div>"+
  '<label for="qd-st">Situação</label><select id="qd-st">'+Object.keys(ST).map(function(s){return'<option value="'+s+'"'+(q.status===s?" selected":"")+">"+ST[s]+"</option>"}).join("")+"</select>"+
  '<div class="sec">Itens</div><div>'+(it||'<p class="note">Sem itens.</p>')+"</div>"+
  '<dl class="kv cd-kv" style="margin-top:12px"><dt>Criado</dt><dd>'+fDT(q.created_at)+(q.created_by&&DB.users[q.created_by]?" por "+esc(DB.users[q.created_by]):"")+"</dd>"+(d.fields&&d.fields.sloc?"<dt>Local</dt><dd>"+esc(d.fields.sloc)+"</dd>":"")+(d.fields&&d.fields.sobs?"<dt>Observações</dt><dd>"+esc(d.fields.sobs)+"</dd>":"")+"</dl>"+
  (hist?'<div class="sec">Histórico</div><p class="note">'+hist+"</p>":"")+
  (ME.role==="owner"?'<div class="actions cd-foot"><button class="danger" id="qd-del">Excluir orçamento</button></div>':""),
  function(b){b.querySelector("#qd-st").onchange=function(){setStatus(id,this.value)};b.querySelector("#qd-open").onclick=function(){openQuote(id)};b.querySelector("#qd-dup").onclick=function(){openQuote(id,true)};
   var w=b.querySelector("#qd-wa");if(w)w.onclick=function(){window.open(waLink(q.phone,d.wa||q.text),"_blank")};
   b.querySelector("#qd-ag").onclick=function(){eventForm(null,evFromQuote(q))};
   var fb=b.querySelector("#qd-fin");if(fb)fb.onclick=function(){finQuoteDlg(id)};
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
function clientDlg(id){var c=DB.clients[id];if(!c)return;var Q=quotesArr().filter(function(q){return q.client_id===id}),E=eventsArr().filter(function(e){return e.client_id===id&&e.date>=todayISO()&&e.status!=="cancelado"});
 var ap=Q.filter(function(q){return q.status==="aprovado"}).reduce(function(s,q){return s+(q.total||0)},0),owe=Q.filter(function(q){return q.status==="aprovado"}).reduce(function(s,q){return s+quoteFin(q).rest},0);
 var addr=[c.address,c.district,c.city,c.cep].filter(Boolean).join(", "),tel=c.phone||c.whatsapp,SV='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';
 var act=function(id,ic,t){return'<button type="button" class="cd-a" id="'+id+'">'+SV+ic+"</svg><span>"+t+"</span></button>"};
 dlg("Cliente",'<div class="cd-hd">'+cAv(c,"lg")+'<div><b class="cd-n">'+esc(c.name)+"</b>"+(tel?'<span class="t2">'+esc(tel)+"</span>":"")+"</div></div>"+
  '<div class="cd-acts">'+(c.whatsapp||c.phone?act("cd-wa",'<path d="M21 11.5a8.4 8.4 0 0 1-12.3 7.4L3 21l2.1-5.6A8.4 8.4 0 1 1 21 11.5z"/>',"WhatsApp"):"")+(tel?'<a class="cd-a" id="cd-tel" href="tel:'+esc(dig(tel))+'">'+SV+'<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/></svg><span>Ligar</span></a>':"")+act("cd-new",'<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M12 11v6M9 14h6"/>',"Orçamento")+act("cd-ag",'<rect x="3" y="4.5" width="18" height="16" rx="2.5"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/>',"Agendar")+(addr?act("cd-map",'<path d="M12 21s-7-6.1-7-11.5a7 7 0 0 1 14 0C19 14.9 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',"Mapa"):"")+"</div>"+
  '<div class="cd-st"><div><b>'+Q.length+"</b><span>"+(Q.length===1?"orçamento":"orçamentos")+'</span></div><div><b>'+brl(ap)+'</b><span>aprovado</span></div><div class="'+(owe>0.009?"w":"")+'"><b>'+(owe>0.009?brl(owe):ap?"✓":"—")+"</b><span>"+(owe>0.009?"falta receber":ap?"tudo recebido":"a receber")+"</span></div></div>"+
  '<dl class="kv cd-kv">'+[["WhatsApp",c.whatsapp&&c.whatsapp!==c.phone?c.whatsapp:""],["Telefone",c.phone&&tel!==c.phone?c.phone:""],["E-mail",c.email],["CPF/CNPJ",c.doc],["Endereço",addr],["Primeiro contato",c.first_contact?c.first_contact.split("-").reverse().join("/"):""],["Observações",c.notes]].filter(function(x){return x[1]}).map(function(x){return"<dt>"+x[0]+"</dt><dd>"+esc(x[1])+"</dd>"}).join("")+"</dl>"+
  '<div class="sec">Histórico ('+Q.length+" orçamento"+(Q.length===1?"":"s")+')</div><div class="list" id="cd-q">'+(Q.map(qRow).join("")||'<p class="note">Nenhum orçamento ainda.</p>')+"</div>"+
  (E.length?'<div class="sec">Agenda</div><div class="list">'+eventList(E)+"</div>":"")+
  '<div class="actions cd-foot"><button class="s" id="cd-edit">✏️ Editar cliente</button>'+(ME.role==="owner"?'<button class="danger" id="cd-del">Excluir</button>':"")+"</div>",
  function(b){var w=b.querySelector("#cd-wa");if(w)w.onclick=function(){window.open(waLink(c.whatsapp||c.phone,"Olá, "+c.name.split(" ")[0]+"! Aqui é da Oásis Vidros."),"_blank")};
   var mp=b.querySelector("#cd-map");if(mp)mp.onclick=function(){window.open("https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(addr),"_blank")};
   b.querySelector("#cd-new").onclick=function(){closeDlg();newQuote(c)};b.querySelector("#cd-ag").onclick=function(){eventForm(null,evFromClient(c))};b.querySelector("#cd-edit").onclick=function(){clientForm(id)};
   var x=b.querySelector("#cd-del");if(x)x.onclick=function(){delClientDlg(id)};
   b.querySelector("#cd-q").onclick=function(e){var r=e.target.closest("[data-q]");if(r)quoteDlg(r.dataset.q)}})}


/* ---------- agenda ---------- */
var EK={medicao:"Medição",instalacao:"Instalação",entrega:"Entrega",manutencao:"Manutenção",visita:"Visita",outro:"Outro"};
var EKI={medicao:"📏",instalacao:"🔧",entrega:"🚚",manutencao:"🛠️",visita:"👋",outro:"📌"};
var ES={agendado:"Agendado",confirmado:"Confirmado",concluido:"Concluído",cancelado:"Cancelado"};
function addDays(iso,n){var d=new Date(iso+"T12:00:00Z");d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)}
function fDay(iso,long){var t=todayISO();if(iso===t)return"Hoje";if(iso===addDays(t,1))return"Amanhã";if(iso===addDays(t,-1))return"Ontem";
 return new Date(iso+"T12:00:00Z").toLocaleDateString("pt-BR",{timeZone:"UTC",weekday:long?"long":"short",day:"2-digit",month:"2-digit",year:iso.slice(0,4)!==t.slice(0,4)?"numeric":undefined})}
function eventsArr(){return Object.keys(DB.events).map(function(k){return DB.events[k]}).filter(function(e){return!e.deleted}).sort(function(a,b){return a.date<b.date?-1:a.date>b.date?1:((a.time||"99")<(b.time||"99")?-1:(a.time||"99")>(b.time||"99")?1:0)})}
function isLate(e){return e.date<todayISO()&&(e.status==="agendado"||e.status==="confirmado")}
function evTitle(e){return EKI[e.kind]+" "+EK[e.kind]+(e.client_name?" · "+e.client_name:e.title?" · "+e.title:"")}
function eRow(e){var who=e.assigned_to&&DB.users[e.assigned_to],late=isLate(e),st=late?"atrasado":e.status;
 return'<div class="row f-row ev-row k-'+esc(e.kind)+(e.status==="concluido"||e.status==="cancelado"?" done":"")+'" data-e="'+esc(e.id)+'"><div class="ev-tm"><b>'+esc(e.time||"—")+'</b><span>'+esc(EK[e.kind]||"")+'</span></div><div class="main"><div class="t1">'+esc(e.client_name||e.title||EK[e.kind])+'</div><div class="t2">'+esc([EKI[e.kind]+" "+EK[e.kind]+(e.title&&e.client_name?": "+e.title:""),e.address,who?"👤 "+who:""].filter(Boolean).join(" · "))+(e._p?' · <span class="badge b-pend">não enviado</span>':"")+'</div></div><div class="f-val"><span class="ftag st-'+esc(st)+'">'+esc(late?"Atrasado":ES[e.status]||e.status)+"</span></div></div>"}
function eventList(L){var h="",last="";L.forEach(function(e){if(e.date!==last){last=e.date;h+='<div class="day f-sec'+(isLate(e)?" late":"")+'">'+esc(fDay(e.date,true))+(isLate(e)?" · atrasado":"")+"</div>"}h+=eRow(e)});return h}
var AWK=null,ADAY=null,WD=["dom","seg","ter","qua","qui","sex","sáb"];
function renderAgenda(){var t=todayISO(),wk=addDays(t,7),A=eventsArr(),open=function(e){return e.status==="agendado"||e.status==="confirmado"};
 if(!AWK)AWK=t;
 var F={prox:["Próximos",function(e){return e.date>=t&&open(e)}],hoje:["Hoje",function(e){return e.date===t}],sem:["Próximos 7 dias",function(e){return e.date>=t&&e.date<wk}],
  atr:["Atrasados",isLate],conc:["Concluídos",function(e){return e.status==="concluido"}],todos:["Todos",function(){return true}]};
 if(AFILTER==="dia"&&!ADAY)AFILTER="prox";
 var cnt={};A.forEach(function(e){if(e.status!=="cancelado")cnt[e.date]=(cnt[e.date]||0)+1});
 var dh="";for(var i=0;i<7;i++){var d=addDays(AWK,i),dt=new Date(d+"T12:00:00Z");dh+='<button type="button" data-ad="'+d+'" class="'+(d===t?"today ":"")+(AFILTER==="dia"&&ADAY===d?"on":"")+'" aria-label="'+esc(fDay(d,true))+(cnt[d]?", "+cnt[d]+(cnt[d]===1?" compromisso":" compromissos"):"")+'"><span>'+WD[dt.getUTCDay()]+"</span><b>"+d.slice(8,10)+"</b><i"+(cnt[d]?"":" hidden")+">"+(cnt[d]>1?cnt[d]:"")+"</i></button>"}
 $("a-days").innerHTML=dh;
 var nh=A.filter(F.hoje[1]).filter(open).length,nl=A.filter(isLate).length;
 $("a-sub").textContent=(nh?nh+(nh===1?" compromisso hoje":" compromissos hoje"):"Nada marcado para hoje")+(nl?" · "+nl+(nl===1?" atrasado":" atrasados"):"");
 $("a-chips").innerHTML=Object.keys(F).map(function(k){var n=A.filter(F[k][1]).length;return'<button data-af="'+k+'" class="'+(AFILTER===k?"on":"")+'">'+F[k][0]+" ("+n+")</button>"}).join("");
 var fn=AFILTER==="dia"?function(e){return e.date===ADAY}:F[AFILTER][1];
 var s=normS($("a-search").value),L=A.filter(fn).filter(function(e){return!s||normS([e.client_name,e.address,e.title,e.notes,e.phone].join(" ")).indexOf(s)>-1});
 if(AFILTER==="conc"||AFILTER==="todos")L.reverse();
 $("a-list").innerHTML=banners()+(L.length?(AFILTER==="dia"?"":"")+eventList(L):(AFILTER==="dia"?'<div class="day f-sec">'+esc(fDay(ADAY,true))+"</div>":"")+'<p class="empty f-empty">'+(s?"Nada encontrado.":AFILTER==="atr"?"Nenhum compromisso atrasado. 👍":AFILTER==="dia"?"Nenhum compromisso neste dia.":"Nenhum compromisso aqui.")+"</p>")}
(function(){var w=$("a-days");if(!w)return;w.addEventListener("click",function(e){var b=e.target.closest("[data-ad]");if(!b)return;if(AFILTER==="dia"&&ADAY===b.dataset.ad){AFILTER="prox";ADAY=null}else{AFILTER="dia";ADAY=b.dataset.ad}renderAgenda()});
 [["a-wprev",-7],["a-wnext",7]].forEach(function(x){$(x[0]).addEventListener("click",function(){AWK=addDays(AWK||todayISO(),x[1]);renderAgenda()})})})();
function evFromClient(c){return{kind:"medicao",client_id:c.id,client_name:c.name,phone:c.whatsapp||c.phone||"",address:[c.address,c.district,c.city].filter(Boolean).join(", ")}}
function evFromQuote(q){var d=q.data||{},f=d.fields||{},c=q.client_id&&DB.clients[q.client_id],o=c?evFromClient(c):{client_name:q.client_name||"",phone:q.phone||""};
 o.kind=q.status==="aprovado"?"instalacao":"medicao";o.quote_id=q.id;o.client_id=q.client_id||null;o.client_name=q.client_name||o.client_name;o.phone=q.phone||o.phone;
 if(!o.address)o.address=[f.fend,f.fbai,f.fcid].filter(Boolean).join(", ");
 o.title=(q.number?"Orçamento #"+q.number:"")+(f.sloc?(q.number?" — ":"")+f.sloc:"");return o}
function eventPayload(e){var o={};["kind","status","date","time","title","client_id","quote_id","client_name","phone","address","assigned_to","notes"].forEach(function(k){o[k]=e[k]===undefined?(k==="client_id"||k==="quote_id"?null:""):e[k]});return o}
function eventForm(id,pre){var e=id?DB.events[id]:Object.assign({kind:"medicao",status:"agendado",date:todayISO(),time:"",assigned_to:ME.id},pre||{});
 var opt=function(M,v){return Object.keys(M).map(function(k){return'<option value="'+k+'"'+(k===v?" selected":"")+">"+(M===EK?EKI[k]+" ":"")+M[k]+"</option>"}).join("")};
 var us=Object.keys(DB.users).sort(function(a,b){return DB.users[a]<DB.users[b]?-1:1}).map(function(u){return'<option value="'+esc(u)+'"'+(u===e.assigned_to?" selected":"")+">"+esc(DB.users[u])+"</option>"}).join("");
 dlg(id?"Editar compromisso":"Agendar",'<form id="ef"><div class="f2"><div><label for="ef-kind">Tipo</label><select id="ef-kind">'+opt(EK,e.kind)+'</select></div><div><label for="ef-status">Situação</label><select id="ef-status">'+opt(ES,e.status)+"</select></div>"+
  '<div><label for="ef-date">Data *</label><input id="ef-date" type="date" required value="'+esc(e.date)+'"></div><div><label for="ef-time">Hora</label><input id="ef-time" type="time" value="'+esc(e.time||"")+'"></div></div>'+
  '<label for="ef-cli">Cliente</label><input id="ef-cli" list="dl-cli" autocomplete="off" maxlength="200" value="'+esc(e.client_name||"")+'">'+
  '<label for="ef-phone">Telefone / WhatsApp</label><input id="ef-phone" type="text" inputmode="tel" maxlength="40" value="'+esc(e.phone||"")+'">'+
  '<label for="ef-addr">Endereço</label><input id="ef-addr" type="text" maxlength="300" value="'+esc(e.address||"")+'">'+
  '<label for="ef-title">Descrição</label><input id="ef-title" type="text" maxlength="200" placeholder="Ex.: box do banheiro social" value="'+esc(e.title||"")+'">'+
  '<label for="ef-who">Responsável</label><select id="ef-who"><option value="">— ninguém definido —</option>'+us+"</select>"+
  '<label for="ef-notes">Observações</label><textarea id="ef-notes" maxlength="2000">'+esc(e.notes||"")+"</textarea>"+
  '<button type="submit">Salvar compromisso</button><p class="err" id="ef-err"></p></form>',
  function(b){var cid=e.client_id||null,cli=b.querySelector("#ef-cli");
   cli.addEventListener("change",function(){var v=normS(this.value),c=clientsArr().filter(function(x){return normS(x.name)===v})[0];cid=c?c.id:null;
    if(c){var p=evFromClient(c);if(!b.querySelector("#ef-phone").value)b.querySelector("#ef-phone").value=p.phone;if(!b.querySelector("#ef-addr").value)b.querySelector("#ef-addr").value=p.address}});
   b.querySelector("#ef").onsubmit=function(ev){ev.preventDefault();var g=function(k){return b.querySelector("#ef-"+k).value.trim()};
    var p={kind:g("kind"),status:g("status"),date:g("date"),time:g("time"),client_name:g("cli"),phone:g("phone"),address:g("addr"),title:g("title"),assigned_to:g("who"),notes:g("notes"),client_id:cid,quote_id:e.quote_id||null};
    if(!/^\d{4}-\d{2}-\d{2}$/.test(p.date)){b.querySelector("#ef-err").textContent="Informe a data.";return}
    if(!p.client_name&&!p.title){b.querySelector("#ef-err").textContent="Informe o cliente ou uma descrição.";return}
    if(p.client_name&&cid&&DB.clients[cid]&&normS(DB.clients[cid].name)!==normS(p.client_name))p.client_id=null;
    var nid_=id||uid();queue("events",nid_,eventPayload(p));closeDlg();toast(id?"Compromisso atualizado.":"Agendado para "+fDay(p.date).toLowerCase()+(p.time?" às "+p.time:"")+".")}})}
function remindText(e){var nm=(e.client_name||"").split(" ")[0];
 return"Olá"+(nm?", "+nm:"")+"! Aqui é da Oásis Vidros. Passando para confirmar a "+EK[e.kind].toLowerCase()+" "+(e.date===todayISO()?"hoje":e.date===addDays(todayISO(),1)?"amanhã":"no dia "+e.date.split("-").reverse().join("/")+" ("+fDay(e.date,true).split(",")[0]+")")+(e.time?" às "+e.time:"")+(e.address?", no endereço: "+e.address:"")+". Podemos confirmar?"}
function setEventStatus(id,st){var e=DB.events[id];if(!e||e.status===st)return;var p=eventPayload(e);p.status=st;queue("events",id,p);toast("Situação: "+ES[st])}
function eventDlg(id){var e=DB.events[id];if(!e)return;var q=e.quote_id&&DB.quotes[e.quote_id],who=e.assigned_to&&DB.users[e.assigned_to];
 dlg(EKI[e.kind]+" "+EK[e.kind],'<dl class="kv" style="margin-top:10px"><dt>Quando</dt><dd>'+esc(fDay(e.date,true))+" · "+e.date.split("-").reverse().join("/")+(e.time?" às "+esc(e.time):" (sem hora)")+(isLate(e)?' <span class="badge b-recusado">atrasado</span>':"")+"</dd>"+
  [["Cliente",e.client_name],["Telefone",e.phone],["Endereço",e.address],["Descrição",e.title],["Responsável",who],["Observações",e.notes]].filter(function(x){return x[1]}).map(function(x){return"<dt>"+x[0]+"</dt><dd>"+esc(x[1])+"</dd>"}).join("")+
  (q?'<dt>Orçamento</dt><dd><button class="link" id="ed-q">'+(q.number?"#"+q.number:"ver")+" · "+brl(q.total||0)+"</button></dd>":"")+"</dl>"+
  '<label for="ed-st">Situação</label><select id="ed-st">'+Object.keys(ES).map(function(s){return'<option value="'+s+'"'+(e.status===s?" selected":"")+">"+ES[s]+"</option>"}).join("")+"</select>"+
  '<div class="actions">'+(e.phone?'<button id="ed-wa">Lembrete no WhatsApp</button>':"")+(e.address?'<button class="s" id="ed-map">Ver no mapa</button>':"")+'<button class="s" id="ed-edit">Editar</button>'+(e.client_id&&DB.clients[e.client_id]?'<button class="s" id="ed-c">Cliente</button>':"")+(ME.role==="owner"?'<button class="danger" id="ed-del">Excluir</button>':"")+"</div>"+
  (ME.role==="owner"?"":'<p class="note">Para desmarcar, mude a situação para Cancelado.</p>'),
  function(b){b.querySelector("#ed-st").onchange=function(){setEventStatus(id,this.value)};
   var w=b.querySelector("#ed-wa");if(w)w.onclick=function(){window.open(waLink(e.phone,remindText(e)),"_blank")};
   var mp=b.querySelector("#ed-map");if(mp)mp.onclick=function(){window.open("https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(e.address),"_blank")};
   b.querySelector("#ed-edit").onclick=function(){eventForm(id)};
   var qq=b.querySelector("#ed-q");if(qq)qq.onclick=function(){quoteDlg(q.id)};
   var cc=b.querySelector("#ed-c");if(cc)cc.onclick=function(){clientDlg(e.client_id)};
   var x=b.querySelector("#ed-del");if(x)x.onclick=function(){if(confirm("Excluir este compromisso? (Fica guardado no backup.)")){queue("events",id,null,true);closeDlg();toast("Compromisso excluído.")}}})}

/* ---------- preços: histórico ---------- */
function fieldLabel(f){var a=f.split(".");if(a[0]==="g")return"Vidro "+(COR[a[1]]||a[1])+" "+a[2]+" mm (R$/m²)";if(a[0]==="p"){var g=GL.filter(function(x){return x[0]===a[1]})[0];return g?g[1]:a[1]}if(a[0]==="cx"){var c=cxItem(a[1]);return(c&&c.u?"Serviço: ":"Catálogo: ")+(c?c.nome:a[1])}if(a[0]==="cxc")return"Serviços da equipe (lista)";return f}
function loadHistory(){if(!ONLINE){$("ph").textContent="Disponível com internet.";return}
 api("/api/price-history").then(function(L){$("ph").innerHTML=L.length?L.map(function(h){return fDT(h.at)+" — <b>"+esc(h.user_name||"?")+"</b>: "+esc(fieldLabel(h.field))+(h.old_value!==null||h.new_value!==null?": "+esc(h.old_value===null?"(vazio)":h.old_value)+" → "+esc(h.new_value===null?"(vazio)":h.new_value):"")}).join("<br>"):"Nenhuma alteração registrada."},function(){$("ph").textContent="Não foi possível carregar agora."})}

/* ---------- ajustes ---------- */
function renderSettings(){$("me-kv").innerHTML="<dt>Nome</dt><dd>"+esc(ME.name)+"</dd><dt>E-mail</dt><dd>"+esc(ME.email)+"</dd><dt>Papel</dt><dd>"+(ME.role==="owner"?"Administrador":"Membro")+"</dd>";
 $("dev-info").textContent=(OUT.length?OUT.length+" alteração(ões) aguardando envio. ":"Tudo enviado. ")+(LASTSYNC?"Última sincronização: "+fDT(LASTSYNC)+".":"");
 document.querySelectorAll("#v-settings .own-only").forEach(function(el){el.hidden=ME.role!=="owner"});
 $("set-conta-n").textContent=ME.name||"Minha conta";$("set-conta-s").textContent=(ME.role==="owner"?"Administrador":"Membro")+(ME.email?" · "+ME.email:"");$("set-av").outerHTML=cAv({name:ME.name||"?",id:ME.email||""},"lg set-av").replace('<span class="','<span id="set-av" class="');
 var ws=$("set-wa-st");if(ws&&typeof WA!=="undefined"&&WA.connected!==null){ws.textContent=WA.connected?"Ligado":"Desligado";ws.className="set-st "+(WA.connected?"on":"off")}
 var sv=$("set-ver");if(sv)sv.textContent="Oásis Assist · versão "+String(typeof APPV!=="undefined"?APPV:"").slice(0,7);bkLast();sessCount();if(ME.role==="owner")audLoad(true);if(ME.role==="owner"&&!$("users")._loaded)loadUsers()}
function loadUsers(){$("users")._loaded=1;api("/api/users").then(function(L){audUsers(L);$("users").innerHTML=L.map(function(u){var me=u.id===ME.id;
  return'<div class="row urow"><div class="main"><div class="t1">'+esc(u.name)+(me?" (você)":"")+'</div><div class="t2">'+esc(u.email)+" · "+(u.role==="owner"?"Administrador":"Membro")+(u.active?"":" · desativado")+"</div></div>"+(me?"":'<div class="actions" style="margin:0"><button class="s" data-ur="'+u.id+'" data-r="'+(u.role==="owner"?"member":"owner")+'">'+(u.role==="owner"?"Tornar membro":"Tornar administrador")+'</button><button class="s" data-uo="'+u.id+'" data-un="'+esc(u.name)+'">Desconectar aparelhos</button><button class="'+(u.active?"danger":"s")+'" data-ua="'+u.id+'" data-a="'+(u.active?0:1)+'">'+(u.active?"Desativar":"Reativar")+"</button></div>")+"</div>"}).join("")},function(e){$("users").innerHTML='<p class="err">'+esc(e.message)+"</p>";$("users")._loaded=0})}

/* ---------- login ---------- */
function showAuth(which){$("auth").hidden=false;["login","setup","reg","switch"].forEach(function(k){$("f-"+k).hidden=k!==which})}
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
 api("/api/status").then(function(s){if(s.user&&inv){ME=s.user;inviteSwitch(inv)}else if(s.user){ME=s.user;startApp()}else if(inv){showAuth("reg");$("r-code").value=inv}else if(s.setup_needed)showAuth("setup");else showAuth("login")},
  function(){var me=null;try{me=JSON.parse(localStorage.getItem(ME_KEY))}catch(e){}ONLINE=false;if(me){ME=me;startApp()}else{showAuth("login");$("l-err").textContent="Sem conexão com a internet."}})}

/* convite aberto num aparelho onde outra pessoa já está conectada */
function inviteSwitch(inv){showAuth("switch");$("sw-name").textContent=$("sw-name2").textContent=ME.name;
 $("sw-new").onclick=function(){var b=this;if(OUT.length&&!confirm("Há alterações de "+ME.name+" que ainda não foram enviadas. Se continuar, elas serão perdidas. Continuar?"))return;b.disabled=true;
  api("/api/logout","POST",{}).catch(function(){}).then(function(){clearLocal();ME=null;showAuth("reg");$("r-code").value=inv;b.disabled=false;$("r-name").focus()})};
 $("sw-keep").onclick=function(){history.replaceState(null,"","#/home");startApp()}}
/* ---------- eventos ---------- */
document.addEventListener("click",function(e){var t=e.target.closest("[data-go],[data-v],[data-q],[data-c],[data-e],[data-qf],[data-af],[data-cf],[data-ur],[data-ua],[data-uo]");if(!t)return;var d=t.dataset;
 if(d.v)show(d.v);else if(d.go)go(d.go);else if(d.e)eventDlg(d.e);else if(d.af){AFILTER=d.af;renderAgenda()}else if(d.q&&!t.closest("#dlg"))quoteDlg(d.q);else if(d.c)clientDlg(d.c);
 else if(d.qf){QFILTER=d.qf;renderQuotes()}else if(d.cf!==undefined)resolveConflict(+d.cf,d.ch);
 else if(d.ur)api("/api/users/"+d.ur,"PATCH",{role:d.r}).then(loadUsers,function(x){toast(x.message,1)});
 else if(d.uo){if(!confirm("Desconectar "+(d.un||"esta pessoa")+" de todos os aparelhos? Ela continua na equipe, mas precisa entrar de novo com a senha."))return;api("/api/users/"+d.uo,"PATCH",{logout:true}).then(function(){toast("Aparelhos desconectados.")},function(x){toast(x.message,1)})}
 else if(d.ua){if(d.a==="0"&&!confirm("Desativar este usuário? Ele perde o acesso na hora."))return;api("/api/users/"+d.ua,"PATCH",{active:d.a==="1"}).then(loadUsers,function(x){toast(x.message,1)})}});
$("dlg").addEventListener("click",function(e){var r=e.target.closest("[data-q]");if(r&&this.contains(r)&&r.closest("#cd-q")===null)quoteDlg(r.dataset.q);if(e.target===this)closeDlg()});
$("dlg-x").onclick=closeDlg;
$("ph-box").addEventListener("toggle",function(){if(this.open)loadHistory()});
$("q-search").addEventListener("input",renderQuotes);$("a-search").addEventListener("input",renderAgenda);$("c-search").addEventListener("input",renderClients);
$("sync").onclick=function(){if(CONFLICTS.length)show("home");ONLINE=true;syncNow()};
$("qbar-new").onclick=function(){$("novo").click()};
$("sdraft").onclick=function(){saveQuote(true)};
$("cli").addEventListener("change",function(){var v=normS(this.value),c=clientsArr().filter(function(x){return normS(x.name)===v})[0];if(c){if(!$("fone").value)$("fone").value=$("ftel").value=c.phone||c.whatsapp||"";fillFromClient(c)}});
$("logout").onclick=function(){if(OUT.length&&!confirm("Há "+OUT.length+" alteração(ões) que ainda não foram enviadas. Se sair agora, elas serão perdidas. Sair mesmo assim?"))return;
 (typeof pushOff==="function"?pushOff():Promise.resolve()).then(function(){return api("/api/logout","POST",{})}).catch(function(){}).then(function(){clearLocal();location.hash="";location.reload()})};
$("pw-open").onclick=function(){dlg("Trocar senha",'<form id="pwf"><label for="pw-o">Senha atual</label><input id="pw-o" type="password" autocomplete="current-password" required><label for="pw-n">Nova senha (mínimo 8)</label><input id="pw-n" type="password" autocomplete="new-password" minlength="8" required><button type="submit">Salvar nova senha</button><p class="err" id="pw-e"></p></form>',
 function(b){b.querySelector("#pwf").onsubmit=function(e){e.preventDefault();api("/api/password","POST",{old:b.querySelector("#pw-o").value,new:b.querySelector("#pw-n").value}).then(function(){closeDlg();toast("Senha alterada. Os outros aparelhos precisarão entrar de novo.")},function(x){b.querySelector("#pw-e").textContent=x.message})}})};
$("inv-new").onclick=function(){var b=this;b.disabled=true;api("/api/invites","POST",{role:$("inv-role").value,note:$("inv-note").value}).then(function(r){b.disabled=false;var link=location.origin+"/#convite="+r.code;$("inv-link").textContent=link;$("inv-out").hidden=false;
 $("inv-copy").onclick=function(){cpy(link,$("inv-copy"),"Copiar link",$("inv-link"))};$("inv-wa").onclick=function(){window.open(waLink("","Olá! Este é o seu convite para o sistema da Oásis Vidros (vale 7 dias, uso único): "+link),"_blank")}},function(e){b.disabled=false;toast(e.message,1)})};
$("backup").onclick=doBackup;$("backup-cli").onclick=clientsCsv;
$("go-login").onclick=function(){history.replaceState(null,"","#");showAuth("login")};
$("go-reg").onclick=function(){showAuth("reg");$("r-code").focus()};
window.addEventListener("online",function(){ONLINE=true;syncNow()});window.addEventListener("offline",function(){ONLINE=false;status();refresh()});
window.addEventListener("focus",function(){if(ME)syncNow()});
window.addEventListener("popstate",function(){var v=(location.hash.match(/^#\/(\w+)/)||[])[1];if(ME&&v)show(v,true)});
authSubmit($("f-login"),"/api/login",{email:"l-email",password:"l-pass"},"l-err");
authSubmit($("f-setup"),"/api/setup",{code:"s-code",name:"s-name",email:"s-email",password:"s-pass"},"s-err");
authSubmit($("f-reg"),"/api/register",{invite:"r-code",name:"r-name",email:"r-email",password:"r-pass"},"r-err");
if("serviceWorker"in navigator&&(location.protocol==="https:"||location.hostname==="localhost"))navigator.serviceWorker.register("/sw.js").catch(function(){});
boot();

/* Excluir cliente: o dinheiro recebido é histórico do caixa, então por padrão os pagamentos ficam.
   Só apaga junto se a pessoa escolher (ex.: cliente de teste ou cadastrado por engano). */
function delClientDlg(id){var c=DB.clients[id];if(!c)return;
 var Q=quotesArr().filter(function(q){return q.client_id===id}),qi={};Q.forEach(function(q){qi[q.id]=1});
 var P=paymentsArr().filter(function(p){return p.client_id===id||(p.quote_id&&qi[p.quote_id])}),pg=P.filter(function(p){return p.status==="pago"}).reduce(function(a,p){return a+p.amount},0);
 if(!Q.length&&!P.length){if(confirm("Excluir "+c.name+"?")){queue("clients",id,null,true);closeDlg();toast("Cliente excluído.")}return}
 dlg("Excluir "+c.name,'<p>Este cliente tem <b>'+Q.length+" orçamento"+(Q.length===1?"":"s")+"</b> e <b>"+P.length+" pagamento"+(P.length===1?"":"s")+"</b>"+(pg?" (já recebido: <b>"+brl(pg)+"</b>)":"")+'.</p>'+
  '<p class="note">Excluir o cliente apaga só o <b>cadastro</b> (nome, telefone, endereço). O dinheiro que entrou continua no Financeiro e no relatório do mês, porque ele realmente entrou no caixa.</p>'+
  '<p class="note">Só apague tudo se foi um <b>teste</b> ou um cadastro feito por engano.</p>'+
  '<div class="actions"><button id="dc-only">Excluir só o cadastro</button><button class="danger" id="dc-all">Apagar tudo (teste/engano)</button><button class="s" id="dc-no">Cancelar</button></div>',
 function(b){b.querySelector("#dc-no").onclick=closeDlg;
  b.querySelector("#dc-only").onclick=function(){queue("clients",id,null,true);closeDlg();toast("Cadastro excluído. Os pagamentos continuam no Financeiro.")};
  b.querySelector("#dc-all").onclick=function(){if(!confirm("Apagar "+c.name+", "+Q.length+" orçamento(s) e "+P.length+" pagamento(s)? Os valores saem do Financeiro e dos relatórios."))return;
   P.forEach(function(p){queue("payments",p.id,null,true)});Q.forEach(function(q){queue("quotes",q.id,null,true)});queue("clients",id,null,true);closeDlg();toast("Cliente, orçamentos e pagamentos apagados.")}})}

/* aviso no início: parcelas atrasadas, com atalho para cobrar */
function lateBanner(){if(typeof paymentsArr!=="function")return"";var L=paymentsArr().filter(function(p){return payState(p)==="atrasado"});if(!L.length)return"";
 var t=L.reduce(function(a,p){return a+p.amount},0),nc=L.filter(function(p){return p.last_charge!==todayISO()&&canCharge(p)}).length;
 return'<div class="banner warn"><b>⚠️ '+L.length+(L.length===1?" parcela atrasada":" parcelas atrasadas")+" · "+brl(t)+"</b>"+(nc?"<br>"+nc+(nc===1?" ainda não foi cobrada hoje.":" ainda não foram cobradas hoje."):"<br>Todas já foram cobradas hoje. 👍")+'<div class="actions"><button data-ff="atr" data-gofin="1">Ver e cobrar</button></div></div>'}

/* ---------- cópia de segurança ---------- */
function bkInfo(){var s=DB.settings.last_backup,v=s&&s.value;return v&&v.at?v:null}
function bkDays(){var v=bkInfo();return v?Math.floor((Date.now()-v.at)/864e5):null}
function bkLast(){var el=$("bk-last");if(!el)return;var v=bkInfo(),d=bkDays(),ss=$("set-dados-s");
 if(ss)ss.innerHTML=v?(d>=30?'<span class="warn-t">⚠️ Última cópia há '+d+" dias</span>":"Última cópia: "+esc(fD(v.at))+" ✅"):'<span class="warn-t">⚠️ Nenhuma cópia feita ainda</span>';
 el.innerHTML=v?"Última cópia: <b>"+esc(fDT(v.at))+"</b>"+(v.by?" por "+esc(v.by):"")+(d>=30?' · <span style="color:var(--warn)">já passou de 30 dias, faça uma nova</span>':" ✅"):'<span style="color:var(--warn)">Nenhuma cópia feita ainda.</span>'}
function bkBanner(){if(!ME||ME.role!=="owner")return"";var d=bkDays();if(d!==null&&d<30)return"";
 return'<div class="banner"><b>💾 '+(d===null?"Faça a primeira cópia de segurança":"Faz "+d+" dias desde a última cópia de segurança")+"</b><br>Leva 2 segundos e protege os dados se algo der errado. Guarde o arquivo no Google Drive ou no e-mail."+'<div class="actions"><button data-bk="1">Baixar cópia agora</button></div></div>'}
function doBackup(){if(!ONLINE){toast("Precisa de internet para baixar a cópia.",1);return}
 var a=document.createElement("a");a.href="/api/backup";a.download="";document.body.appendChild(a);a.click();setTimeout(function(){a.remove()},1000);
 toast("Cópia baixada. Guarde em local seguro: tem dados dos clientes.");setTimeout(function(){if(typeof syncNow==="function")syncNow()},2500)}
document.addEventListener("click",function(e){if(e.target.closest("[data-bk]"))doBackup()});
function clientsCsv(){var c=function(v){v=String(v==null?"":v);if(/^[=+\-@\t\r]/.test(v))v="'"+v;return/[;"\n\r]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v};
 var L=[["Nome","Telefone","WhatsApp","E-mail","CPF/CNPJ","Endereço","Bairro","Cidade","CEP","Primeiro contato","Orçamentos","Total aprovado (R$)","Observações"]];
 clientsArr().sort(function(a,b){return normS(a.name)<normS(b.name)?-1:1}).forEach(function(x){var Q=quotesArr().filter(function(q){return q.client_id===x.id}),ap=Q.filter(function(q){return q.status==="aprovado"}).reduce(function(a,q){return a+(q.total||0)},0);
  L.push([x.name,x.phone,x.whatsapp,x.email,x.doc,x.address,x.district,x.city,x.cep,x.first_contact?x.first_contact.split("-").reverse().join("/"):"",Q.length,(Math.round(ap*100)/100).toFixed(2).replace(".",","),x.notes])});
 var s="\ufeff"+L.map(function(r){return r.map(c).join(";")}).join("\r\n"),u=URL.createObjectURL(new Blob([s],{type:"text/csv;charset=utf-8"})),a=document.createElement("a");
 a.href=u;a.download="Clientes-Oasis-"+todayISO()+".csv";document.body.appendChild(a);a.click();setTimeout(function(){a.remove();URL.revokeObjectURL(u)},4000);toast("Planilha de clientes baixada.")}

/* ---------- histórico de atividades ---------- */
var AUD={last:0,busy:false,t:0};
var AUD_IC={"criou modelo de mensagem":"📝","enviou mensagem no WhatsApp":"📤","conectou":"📱","desconectou":"📴","criou":"➕","alterou":"✏️","excluiu":"🗑️","entrou":"🔑","senha errada":"⚠️","cobrou no WhatsApp":"📲","alterou preços":"💲","baixou a cópia de segurança":"💾","criou convite":"✉️","criou a conta":"👤","desativou":"⛔","reativou":"✅","trocou a senha":"🔒","saiu de todos os aparelhos":"🚪","desconectou os aparelhos":"🚪"};
function audRow(x){return'<div class="row aud"><span class="ev-time">'+esc(fD(x.at).slice(0,5))+"<br>"+esc(new Date(x.at).toLocaleTimeString("pt-BR",{timeZone:TZ,hour:"2-digit",minute:"2-digit"}))+'</span><div class="main"><div class="t1">'+(AUD_IC[x.action]||"•")+" "+esc(String(x.user_name||"—").split(" ")[0])+" "+esc(x.action)+'</div><div class="t2">'+esc(x.summary||"")+"</div></div></div>"}
/* compacto: mostra 5; "Ver mais" mostra +10 (busca mais no servidor quando precisa); "Ver menos" volta a 5 */
var AUD_MIN=5,AUD_STEP=10;
function audDraw(){var R=AUD.rows||[],n=Math.min(AUD.show,R.length);
 $("aud-list").innerHTML=R.length?R.slice(0,n).map(audRow).join(""):'<p class="empty">Nada registrado ainda.</p>';
 var more=n<R.length||AUD.hasMore;$("aud-more").hidden=!more;$("aud-less").hidden=AUD.show<=AUD_MIN||R.length<=AUD_MIN;
 $("aud-count").textContent=R.length?"Mostrando "+n+(more?" das mais recentes":" de "+R.length):""}
function audFetch(){var u=$("aud-user").value;AUD.busy=true;
 return api("/api/audit?"+(AUD.last?"before="+AUD.last+"&":"")+(u?"user="+encodeURIComponent(u):"")).then(function(L){
  AUD.rows=(AUD.rows||[]).concat(L);if(L.length)AUD.last=L[L.length-1].id;AUD.hasMore=L.length>=60})
 .catch(function(e){$("aud-list").innerHTML='<p class="err">'+esc(e.message)+"</p>";throw e}).then(function(){AUD.busy=false},function(){AUD.busy=false})}
function audLoad(reset){if(AUD.busy||!$("aud-list"))return;if(reset&&Date.now()-AUD.t<15000&&AUD.rows)return audDraw();
 if(reset){AUD.last=0;AUD.rows=[];AUD.hasMore=false;AUD.show=AUD_MIN;AUD.t=Date.now();return audFetch().then(audDraw)}
 AUD.show+=AUD_STEP;if(AUD.show>AUD.rows.length&&AUD.hasMore)return audFetch().then(audDraw);audDraw()}
$("aud-more").onclick=function(){audLoad(false)};
$("aud-less").onclick=function(){AUD.show=AUD_MIN;audDraw();$("aud-card").scrollIntoView({block:"nearest"})};
$("aud-user").onchange=function(){AUD.t=0;audLoad(true)};
function audUsers(L){var sel=$("aud-user"),v=sel.value;sel.innerHTML='<option value="">Todas</option>'+L.map(function(u){return'<option value="'+esc(u.id)+'">'+esc(u.name)+"</option>"}).join("");sel.value=v}

/* ---------- sair de todos os aparelhos ---------- */
function sessCount(){if(!ONLINE||!$("sess-n"))return;api("/api/sessions").then(function(r){var n=r.count||0;$("sess-n").textContent="Sua conta está conectada em "+n+(n===1?" aparelho (este).":" aparelhos (contando este).")}).catch(function(){})}
$("logout-all").onclick=function(){if(!ONLINE){toast("Precisa de internet para isso.",1);return}
 if(!confirm("Sair de TODOS os aparelhos, inclusive deste?\n\nUse se perdeu o celular ou entrou num aparelho de outra pessoa. Depois é só entrar de novo com seu e-mail e senha."))return;
 if(OUT.length&&!confirm("Há "+OUT.length+" alteração(ões) ainda não enviadas. Elas serão perdidas. Continuar?"))return;
 api("/api/logout-all","POST",{}).then(function(r){alert("Pronto! "+(r.count||0)+" aparelho(s) desconectado(s). Entre de novo com sua senha.")},function(e){toast(e.message,1);throw e}).then(function(){clearLocal();location.hash="";location.reload()},function(){})};

/* ---------- página própria de PDFs (abre pelo +): usa o mesmo cliente, itens e serviços do orçamento aberto ---------- */
(function(){var pf=$("p-for"),pp=$("pdf-pane"),tb=document.querySelector('.tabs [data-t="for"]');if(pf&&pp){pp.appendChild(pf);pf.classList.add("on");if($("fx-card"))pf.insertBefore($("fx-card"),pf.firstChild)}if(tb)tb.remove();
 var t0=tab;tab=function(n){if(n==="for"){show("pdf");return}t0(n);if($("p-for"))$("p-for").classList.add("on")}})();
function pdfSum(r){var e=$("pdf-sum");if(!e||VIEW!=="pdf"||!r)return;var n=items.length,f=FX.length,h;
 if(!n&&!f)h="";
 else h='<span><b>'+(n?n+(n===1?" item calculado":" itens calculados"):"")+(n&&f?" + ":"")+(f?f+(f===1?" serviço":" serviços"):"")+"</b> · Total <b>"+brl(r.T)+"</b></span>"+(n?'<button type="button" class="link" data-v="calc">Ver orçamento</button>':"");
 if(e._h!==h){e.innerHTML=h;e._h=h}}
/* ---------- versão nova do app: avisa para atualizar (o app pode ficar aberto por dias no celular) ---------- */
var APPV="__APPVER__",VCHK=0;
function verCheck(){if(APPV.indexOf("__")===0||!ME||Date.now()-VCHK<3*60e3)return;VCHK=Date.now();
 fetch("/version",{cache:"no-store"}).then(function(r){return r.json()}).then(function(j){if(j&&j.v&&j.v!==APPV)verBar()}).catch(function(){})}
function verBar(){if($("upd"))return;var d=document.createElement("div");d.id="upd";d.className="upd";d.setAttribute("role","status");
 d.innerHTML='<span>✨ Nova versão do app disponível</span><button type="button" id="upd-go">Atualizar</button>';document.body.appendChild(d);
 $("upd-go").onclick=function(){if((items.length||FX.length)&&!CQ&&!confirm("Há um orçamento aberto que ainda não foi salvo. Se atualizar agora, ele será perdido. Salve como rascunho antes.\n\nAtualizar mesmo assim?"))return;location.reload()}}
document.addEventListener("visibilitychange",function(){if(!document.hidden)verCheck()});window.addEventListener("focus",verCheck);setInterval(verCheck,10*60e3);
