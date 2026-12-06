/* ===================== Financeiro: entradas, parcelas, recebimentos e recibos ===================== */
var FFILTER="receber";
var PM={pix:"PIX",dinheiro:"Dinheiro",cartao_credito:"Cartão de crédito",cartao_debito:"Cartão de débito",transferencia:"Transferência",boleto:"Boleto",cheque:"Cheque",outro:"Outro"};
var PK={entrada:"Entrada",parcela:"Parcela",pagamento:"Pagamento"};
var PS={pendente:"A receber",pago:"Pago",cancelado:"Cancelado",atrasado:"Atrasado"};
function R2c(n){return Math.round((+n||0)*100)/100}
function fISO(iso){return iso?iso.split("-").reverse().join("/"):""}
function paymentsArr(){return Object.keys(DB.payments||{}).map(function(k){return DB.payments[k]}).filter(function(p){return!p.deleted})}
function payState(p){if(p.status==="pago"||p.status==="cancelado")return p.status;return p.due_date<todayISO()?"atrasado":"pendente"}
function payTitle(p){return(PK[p.kind]||"Pagamento")+(p.installment?" "+p.installment:"")}
function quoteNo(q){return q?(q.number?"#"+q.number:"(sem número)"):""}
/* resumo financeiro de um orçamento */
function quoteFin(q){var L=paymentsArr().filter(function(p){return p.quote_id===q.id&&p.status!=="cancelado"}),paid=0,pend=0,late=0;
 L.forEach(function(p){if(p.status==="pago")paid+=p.amount;else{pend+=p.amount;if(payState(p)==="atrasado")late+=p.amount}});
 var total=R2c(q.total||0);paid=R2c(paid);pend=R2c(pend);
 return{total:total,paid:paid,pend:pend,late:R2c(late),rest:R2c(Math.max(0,total-paid)),free:R2c(Math.max(0,total-paid-pend)),list:L}}
/* pedidos aprovados que ainda têm saldo */
function openOrders(){return quotesArr().filter(function(q){return q.status==="aprovado"}).map(function(q){return{q:q,f:quoteFin(q)}}).filter(function(x){return x.f.rest>0.009})}
function finTotals(month){var t=todayISO(),m=month||t.slice(0,7),rec=0,pend=0,late=0,nl=0;
 paymentsArr().forEach(function(p){if(p.status==="pago"&&(p.paid_date||"").slice(0,7)===m)rec+=p.amount;else if(p.status==="pendente"){pend+=p.amount;if(p.due_date<t){late+=p.amount;nl++}}});
 var free=openOrders().reduce(function(s,x){return s+x.f.free},0);
 return{rec:R2c(rec),pend:R2c(pend),late:R2c(late),nlate:nl,free:R2c(free)}}

function pRow(p){var st=payState(p),q=p.quote_id&&DB.quotes[p.quote_id],d=st==="pago"?p.paid_date:p.due_date;
 return'<div class="row'+(st==="cancelado"?" done":"")+'" data-pay="'+esc(p.id)+'"><span class="ev-time">'+esc(fISO(d).slice(0,5))+'</span><div class="main"><div class="t1">'+esc(p.client_name||"Sem cliente")+'</div><div class="t2">'+esc([payTitle(p),q?"Orçamento "+quoteNo(q):"",p.method?PM[p.method]:"",st==="pago"?"pago em "+fISO(p.paid_date):"vence "+fISO(p.due_date)].filter(Boolean).join(" · "))+(p._p?' · <span class="badge b-pend">não enviado</span>':"")+'</div></div><div style="text-align:right"><div class="val">'+brl(p.amount)+'</div><span class="badge b-'+st+'">'+PS[st]+"</span></div></div>"}
function oRow(x){var q=x.q,f=x.f;
 return'<div class="row" data-fq="'+esc(q.id)+'"><div class="main"><div class="t1">'+esc(quoteNo(q)+" · "+(q.client_name||"Sem nome"))+'</div><div class="t2">Recebido '+brl(f.paid)+" de "+brl(f.total)+(f.late?' · <span style="color:var(--err)">atrasado '+brl(f.late)+"</span>":"")+(f.free>0.009?" · sem parcela definida: "+brl(f.free):"")+'</div></div><div style="text-align:right"><div class="val">'+brl(f.rest)+'</div><span class="t2">falta</span></div></div>'}

function renderFin(){if(!$("v-fin"))return;var t=todayISO(),mi=$("f-month");if(!mi.value)mi.value=t.slice(0,7);var m=mi.value,T=finTotals(m),P=paymentsArr();
 $("f-kpis").innerHTML='<button class="kpi money" data-ff="mes"><b>'+brl(T.rec)+"</b><span>Recebido em "+esc(monthName(m))+'</span></button><button class="kpi money" data-ff="receber"><b>'+brl(T.pend)+'</b><span>A receber (parcelas combinadas)</span></button><button class="kpi money'+(T.late?" warn":"")+'" data-ff="atr"><b>'+brl(T.late)+"</b><span>Atrasado ("+T.nlate+')</span></button><button class="kpi money" data-ff="pedidos"><b>'+brl(T.free)+"</b><span>Pedidos aprovados sem parcela definida</span></button>";
 var F={receber:["A receber",function(p){return p.status==="pendente"}],atr:["Atrasados",function(p){return payState(p)==="atrasado"}],mes:["Recebidos no mês",function(p){return p.status==="pago"&&(p.paid_date||"").slice(0,7)===m}],pedidos:["Por pedido",null],todos:["Todos",function(){return true}]};
 var OO=openOrders();
 $("f-chips").innerHTML=Object.keys(F).map(function(k){var n=F[k][1]?P.filter(F[k][1]).length:OO.length;return'<button data-ff="'+k+'" class="'+(FFILTER===k?"on":"")+'">'+F[k][0]+" ("+n+")</button>"}).join("");
 $("f-month-w").hidden=FFILTER!=="mes";
 var s=normS($("f-search").value),h;
 if(FFILTER==="pedidos"){var L2=OO.filter(function(x){return!s||normS([x.q.client_name,x.q.phone,x.q.number].join(" ")).indexOf(s)>-1});
  h=L2.length?L2.map(oRow).join(""):'<p class="empty">'+(s?"Nada encontrado.":"Nenhum pedido aprovado com saldo a receber. 👍")+"</p>"}
 else{var L=P.filter(F[FFILTER][1]).filter(function(p){return!s||normS([p.client_name,p.phone,p.notes,p.number].join(" ")).indexOf(s)>-1});
  L.sort(function(a,b){var da=FFILTER==="mes"||a.status==="pago"?a.paid_date:a.due_date,db=FFILTER==="mes"||b.status==="pago"?b.paid_date:b.due_date;return da<db?-1:da>db?1:0});
  if(FFILTER==="mes"||FFILTER==="todos")L.reverse();
  var tot=L.reduce(function(a,p){return a+(p.status==="cancelado"?0:p.amount)},0);
  h=L.length?L.map(pRow).join("")+'<div class="tot" style="margin-top:6px"><span>Total</span><span>'+brl(R2c(tot))+"</span></div>":'<p class="empty">'+(s?"Nada encontrado.":FFILTER==="atr"?"Nenhuma parcela atrasada. 👍":FFILTER==="mes"?"Nenhum recebimento neste mês.":"Nada a receber no momento.")+"</p>"}
 $("f-list").innerHTML=banners()+h}
function monthName(m){var d=new Date(m+"-15T12:00:00Z");return d.toLocaleDateString("pt-BR",{timeZone:"UTC",month:"long",year:"numeric"})}

function payPayload(p){var o={};["kind","status","method","amount","installment","due_date","paid_date","quote_id","client_id","client_name","phone","notes"].forEach(function(k){o[k]=p[k]===undefined||p[k]===null?(k==="quote_id"||k==="client_id"||k==="paid_date"?null:k==="amount"?0:""):p[k]});return o}
function payFromQuote(q){var c=q.client_id&&DB.clients[q.client_id];return{quote_id:q.id,client_id:q.client_id||null,client_name:q.client_name||(c&&c.name)||"",phone:q.phone||(c&&(c.whatsapp||c.phone))||""}}
function parseMoney(v){v=String(v||"").trim().replace(/[R$\s]/g,"");if(v.indexOf(",")>-1)v=v.replace(/\./g,"").replace(",",".");var n=parseFloat(v);return isFinite(n)?R2c(n):NaN}
function mfmt(n){return(+n||0).toFixed(2).replace(".",",")}
function opts(M,v,blank){return(blank?'<option value="">'+blank+"</option>":"")+Object.keys(M).map(function(k){return'<option value="'+k+'"'+(k===v?" selected":"")+">"+M[k]+"</option>"}).join("")}
function quoteOpts(sel){return'<option value="">— sem orçamento —</option>'+quotesArr().filter(function(q){return q.status==="aprovado"||q.status==="enviado"||q.id===sel}).map(function(q){return'<option value="'+esc(q.id)+'"'+(q.id===sel?" selected":"")+">"+esc(quoteNo(q)+" · "+(q.client_name||"Sem nome")+" · "+brl(q.total||0))+"</option>"}).join("")}

/* registrar / editar um pagamento */
function payForm(id,pre){var p=id?DB.payments[id]:Object.assign({kind:"pagamento",status:"pago",method:"pix",due_date:todayISO(),paid_date:todayISO(),amount:0},pre||{});
 dlg(id?"Editar pagamento":"Registrar pagamento",'<form id="pf">'+
  '<label for="pf-q">Orçamento / pedido</label><select id="pf-q">'+quoteOpts(p.quote_id)+"</select>"+
  '<label for="pf-cli">Cliente</label><input id="pf-cli" list="dl-cli" autocomplete="off" maxlength="200" value="'+esc(p.client_name||"")+'">'+
  '<div class="f2"><div><label for="pf-kind">Tipo</label><select id="pf-kind">'+opts(PK,p.kind)+'</select></div><div id="pf-instw"><label for="pf-in">Parcela (opcional)</label><div class="inst"><input id="pf-in" inputmode="numeric" maxlength="2" placeholder="nº" aria-label="Número da parcela" value="'+esc((p.installment||"").split("/")[0]||"")+'"><span>de</span><input id="pf-of" inputmode="numeric" maxlength="2" placeholder="total" aria-label="Total de parcelas" value="'+esc((p.installment||"").split("/")[1]||"")+'"></div></div>'+
  (id?"":'<div><label for="pf-n">Dividir em</label><select id="pf-n">'+[1,2,3,4,5,6,7,8,9,10,11,12].map(function(n){return'<option value="'+n+'">'+(n===1?"1x (não dividir)":n+"x")+"</option>"}).join("")+'</select></div><div id="pf-ivw" hidden><label for="pf-iv">Intervalo</label><select id="pf-iv"><option value="m">Mensal</option><option value="15">A cada 15 dias</option><option value="7">Semanal</option></select></div>')+
  '<div><label for="pf-amt">Valor (R$) *</label><input id="pf-amt" inputmode="decimal" required value="'+(p.amount?mfmt(p.amount):"")+'"></div><div><label for="pf-met">Forma de pagamento</label><select id="pf-met">'+opts(PM,p.method,"— não informada —")+"</select></div>"+
  '<div><label for="pf-st">Situação</label><select id="pf-st"><option value="pago"'+(p.status==="pago"?" selected":"")+'>Já recebido</option><option value="pendente"'+(p.status==="pendente"?" selected":"")+'>A receber</option><option value="cancelado"'+(p.status==="cancelado"?" selected":"")+'>Cancelado</option></select></div>'+
  '<div id="pf-pdw"><label for="pf-pd">Recebido em</label><input id="pf-pd" type="date" value="'+esc(p.paid_date||todayISO())+'"></div>'+
  '<div><label for="pf-due">Vencimento</label><input id="pf-due" type="date" required value="'+esc(p.due_date||todayISO())+'"></div></div>'+
  '<label for="pf-notes">Observações</label><textarea id="pf-notes" maxlength="2000" style="min-height:60px">'+esc(p.notes||"")+"</textarea>"+
  '<p class="note" id="pf-info"></p><div id="pf-prev" class="list"></div><button type="submit">Salvar</button><p class="err" id="pf-err"></p></form>',
  function(b){var g=function(k){return b.querySelector("#pf-"+k)},cid=p.client_id||null,phone=p.phone||"";
   function info(){var q=DB.quotes[g("q").value];if(!q){g("info").textContent="";return}var f=quoteFin(q),own=id&&p.status!=="cancelado"&&p.quote_id===q.id?p.amount:0,ownPaid=id&&p.status==="pago"&&p.quote_id===q.id?p.amount:0;
    g("info").textContent="Pedido "+quoteNo(q)+": total "+brl(f.total)+" · já recebido "+brl(R2c(f.paid-ownPaid))+" · falta "+brl(R2c(f.total-f.paid+ownPaid))+"."}
   function stc(){g("pdw").hidden=g("st").value!=="pago"}
   function nsplit(){return g("n")?+g("n").value:1}
   /* dividir: o valor digitado é o TOTAL; a 1ª parte segue a situação escolhida, as outras ficam "a receber" */
   function plan(){var n=nsplit(),amt=parseMoney(g("amt").value),d0=g("due").value,iv=g("iv")?g("iv").value:"m";if(n<2||!(amt>0)||!/^\d{4}-\d{2}-\d{2}$/.test(d0))return[];
    return splitAmount(amt,n).map(function(v,i){var paid=i===0&&g("st").value==="pago";return{kind:"parcela",installment:(i+1)+"/"+n,amount:v,status:i===0?g("st").value:"pendente",paid_date:paid?g("pd").value:null,due_date:i===0?d0:iv==="m"?addMonths(d0,i):addDays(d0,i*(+iv))}})}
   function prev(){var n=nsplit();g("instw").hidden=n>1;if(g("ivw"))g("ivw").hidden=n<2;var L=plan();
    g("prev").innerHTML=L.length?'<p class="note" style="margin:8px 0 0">Valor total dividido em '+n+"x:</p>"+L.map(function(x){return'<div class="row"><div class="main"><div class="t1">Parcela '+x.installment+'</div><div class="t2">'+(x.status==="pago"?"recebida em "+fISO(x.paid_date):"vence "+fISO(x.due_date))+'</div></div><div class="val">'+brl(x.amount)+"</div></div>"}).join(""):""}
   if(g("n")){g("n").onchange=prev;g("iv").onchange=prev;g("amt").addEventListener("input",prev);g("due").addEventListener("change",prev);g("pd").addEventListener("change",prev)}
   g("st").onchange=function(){stc();prev()};stc();info();prev();
   g("q").onchange=function(){var q=DB.quotes[this.value];if(q){var o=payFromQuote(q);g("cli").value=o.client_name;cid=o.client_id;phone=o.phone;if(!parseMoney(g("amt").value)){var f=quoteFin(q);if(f.free>0)g("amt").value=mfmt(f.free)}}info()};
   g("cli").addEventListener("change",function(){var v=normS(this.value),c=clientsArr().filter(function(x){return normS(x.name)===v})[0];cid=c?c.id:null;if(c)phone=c.whatsapp||c.phone||phone});
   g("pd").onchange=function(){if(!id&&g("st").value==="pago")g("due").value=this.value};
   b.querySelector("#pf").onsubmit=function(e){e.preventDefault();var amt=parseMoney(g("amt").value),st=g("st").value,inst="";
    var err=function(m){g("err").textContent=m};
    if(!(amt>0))return err("Informe o valor (ex.: 350,00).");
    var pin=g("in").value.trim(),pof=g("of").value.trim();
    if((pin||pof)&&nsplit()<2){if(!/^\d{1,2}$/.test(pin)||!/^\d{1,2}$/.test(pof))return err("Parcela: preencha as duas caixinhas (ex.: 2 de 3) ou deixe as duas vazias.");if(+pin<1||+pin>+pof)return err("Parcela: o número não pode ser maior que o total (ex.: 2 de 3).")}
    inst=nsplit()<2&&pin&&pof?(+pin)+"/"+(+pof):"";
    if(!/^\d{4}-\d{2}-\d{2}$/.test(g("due").value))return err("Informe o vencimento.");
    if(st==="pago"&&!/^\d{4}-\d{2}-\d{2}$/.test(g("pd").value))return err("Informe a data em que foi recebido.");
    if(!g("cli").value.trim()&&!g("q").value)return err("Informe o cliente ou escolha o orçamento.");
    var q=DB.quotes[g("q").value];
    if(q&&st!=="cancelado"){var f=quoteFin(q),own=id&&p.status!=="cancelado"&&p.quote_id===q.id?p.amount:0;if(R2c(f.paid+f.pend-own+amt)>f.total+0.009&&!confirm("Com este valor, o total combinado ("+brl(R2c(f.paid+f.pend-own+amt))+") passa do valor do pedido ("+brl(f.total)+"). Salvar mesmo assim?"))return}
    var cn=g("cli").value.trim();if(cid&&DB.clients[cid]&&normS(DB.clients[cid].name)!==normS(cn))cid=null;
    var o={kind:g("kind").value,installment:inst,amount:amt,method:g("met").value,status:st,paid_date:st==="pago"?g("pd").value:null,due_date:g("due").value,quote_id:g("q").value||null,client_id:cid,client_name:cn,phone:phone,notes:g("notes").value.trim()};
    if(!id&&nsplit()>1){var L=plan();L.forEach(function(x){queue("payments",uid(),payPayload(Object.assign({},o,x)))});closeDlg();toast(L.length+" parcelas salvas ("+brl(amt)+" no total).");return}
    var nid=id||uid();queue("payments",nid,payPayload(o));closeDlg();toast(st==="pago"?"Recebimento de "+brl(amt)+" registrado.":"Parcela de "+brl(amt)+" salva.");
    if(!id&&st==="pago")setTimeout(function(){payDlg(nid)},60)}})}

/* parcelar o saldo de um pedido: entrada + N parcelas mensais */
function splitAmount(total,n){var c=Math.round(total*100),base=Math.floor(c/n),r=c-base*n,out=[];for(var i=0;i<n;i++)out.push((base+(i<r?1:0))/100);return out}
function addMonths(iso,k){var d=new Date(iso+"T12:00:00Z"),day=d.getUTCDate();d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+k);var last=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();d.setUTCDate(Math.min(day,last));return d.toISOString().slice(0,10)}
function planForm(qid){var q=DB.quotes[qid];if(!q)return;var f=quoteFin(q);
 if(f.free<=0.009){toast("Este pedido já tem todo o valor recebido ou combinado.");return finQuoteDlg(qid)}
 dlg("Combinar pagamento · "+quoteNo(q),'<form id="pl"><p class="note">'+esc(q.client_name||"")+" · total "+brl(f.total)+(f.paid?" · já recebido "+brl(f.paid):"")+(f.pend?" · já combinado "+brl(f.pend):"")+". Valor a combinar: <b>"+brl(f.free)+"</b>.</p>"+
  '<div class="f2"><div><label for="pl-ent">Entrada (R$)</label><input id="pl-ent" inputmode="decimal" placeholder="0,00"></div><div><label for="pl-entm">Forma da entrada</label><select id="pl-entm">'+opts(PM,"pix","— não informada —")+"</select></div></div>"+
  '<label class="chk"><input type="checkbox" id="pl-entp" checked> Entrada já recebida hoje</label>'+
  '<div class="f2"><div><label for="pl-n">Nº de parcelas</label><select id="pl-n">'+[1,2,3,4,5,6,7,8,9,10,11,12].map(function(n){return'<option value="'+n+'"'+(n===1?" selected":"")+">"+n+"x</option>"}).join("")+'</select></div><div><label for="pl-m">Forma das parcelas</label><select id="pl-m">'+opts(PM,"pix","— não informada —")+"</select></div>"+
  '<div><label for="pl-d">1º vencimento</label><input id="pl-d" type="date" value="'+addDays(todayISO(),30)+'"></div><div><label for="pl-int">Intervalo</label><select id="pl-int"><option value="m">Mensal</option><option value="15">A cada 15 dias</option><option value="7">Semanal</option></select></div></div>'+
  '<div class="sec">Como vai ficar</div><div id="pl-prev" class="list"></div><button type="submit">Salvar parcelas</button><p class="err" id="pl-err"></p></form>',
  function(b){var g=function(k){return b.querySelector("#pl-"+k)};
   function plan(){var ent=parseMoney(g("ent").value)||0,n=+g("n").value,rest=R2c(f.free-ent),d0=g("d").value||addDays(todayISO(),30),iv=g("int").value,L=[];
    if(ent<0||ent>f.free+0.009)return{err:"A entrada não pode passar de "+brl(f.free)+"."};
    if(ent>0)L.push({kind:"entrada",installment:"",amount:ent,method:g("entm").value,status:g("entp").checked?"pago":"pendente",paid_date:g("entp").checked?todayISO():null,due_date:todayISO()});
    if(rest>0.009)splitAmount(rest,n).forEach(function(v,i){L.push({kind:"parcela",installment:n>1?(i+1)+"/"+n:"",amount:v,method:g("m").value,status:"pendente",paid_date:null,due_date:iv==="m"?addMonths(d0,i):addDays(d0,i*(+iv))})});
    return{L:L}}
   function prev(){var r=plan();g("err").textContent=r.err||"";g("prev").innerHTML=r.L?r.L.map(function(x){return'<div class="row"><span class="ev-time">'+fISO(x.status==="pago"?x.paid_date:x.due_date).slice(0,5)+'</span><div class="main"><div class="t1">'+esc(payTitle(x))+'</div><div class="t2">'+(x.status==="pago"?"recebida hoje":"vence "+fISO(x.due_date))+(x.method?" · "+PM[x.method]:"")+'</div></div><div class="val">'+brl(x.amount)+"</div></div>"}).join(""):""}
   b.querySelectorAll("input,select").forEach(function(el){el.addEventListener("input",prev);el.addEventListener("change",prev)});prev();
   b.querySelector("#pl").onsubmit=function(e){e.preventDefault();var r=plan();if(r.err||!r.L.length){g("err").textContent=r.err||"Nada para salvar.";return}
    var base=payFromQuote(q);r.L.forEach(function(x){queue("payments",uid(),payPayload(Object.assign({},base,x)))});
    closeDlg();toast(r.L.length+(r.L.length===1?" lançamento salvo.":" lançamentos salvos."));setTimeout(function(){finQuoteDlg(qid)},60)}})}

/* financeiro de um pedido */
function finQuoteDlg(qid){var q=DB.quotes[qid];if(!q)return;var f=quoteFin(q),L=f.list.slice().sort(function(a,b){return a.due_date<b.due_date?-1:a.due_date>b.due_date?1:0});
 var nextDue=L.filter(function(p){return p.status==="pendente"})[0];
 dlg("Financeiro · "+quoteNo(q),'<dl class="kv" style="margin-top:10px"><dt>Cliente</dt><dd>'+esc(q.client_name||"—")+"</dd><dt>Situação</dt><dd>"+esc(ST[q.status]||q.status)+"</dd><dt>Total do pedido</dt><dd><b>"+brl(f.total)+"</b></dd><dt>Recebido</dt><dd>"+brl(f.paid)+"</dd><dt>A receber</dt><dd>"+brl(f.pend)+(f.late?' <span class="badge b-atrasado">atrasado '+brl(f.late)+"</span>":"")+"</dd>"+(f.free>0.009?"<dt>Sem parcela definida</dt><dd>"+brl(f.free)+"</dd>":"")+"<dt>Falta receber</dt><dd><b>"+brl(f.rest)+"</b></dd></dl>"+
  (f.total>0?'<div class="bar"><i style="width:'+Math.min(100,Math.round(f.paid/f.total*100))+'%"></i></div>':"")+
  '<div class="actions"><button id="fq-pay">Registrar pagamento</button>'+(f.free>0.009?'<button class="s" id="fq-plan">Combinar entrada e parcelas</button>':"")+(nextDue&&q.phone?'<button class="s" id="fq-wa">Cobrar no WhatsApp</button>':"")+'<button class="s" id="fq-q">Ver orçamento</button></div>'+
  '<div class="sec">Lançamentos ('+L.length+')</div><div class="list" id="fq-list">'+(L.map(pRow).join("")||'<p class="note">Nenhum pagamento lançado ainda.</p>')+"</div>",
  function(b){b.querySelector("#fq-pay").onclick=function(){var o=payFromQuote(q);if(f.free>0.009)o.amount=f.free;else if(nextDue)return payDlg(nextDue.id);payForm(null,o)};
   var pl=b.querySelector("#fq-plan");if(pl)pl.onclick=function(){planForm(qid)};
   var w=b.querySelector("#fq-wa");if(w)w.onclick=function(){window.open(waLink(q.phone,chargeText(nextDue)),"_blank")};
   b.querySelector("#fq-q").onclick=function(){quoteDlg(qid)};
   b.querySelector("#fq-list").onclick=function(e){var r=e.target.closest("[data-pay]");if(r)payDlg(r.dataset.pay)}})}

function chargeText(p){var nm=(p.client_name||"").split(" ")[0],late=p.due_date<todayISO(),q=p.quote_id&&DB.quotes[p.quote_id];
 return"Olá"+(nm?", "+nm:"")+"! Aqui é da Oásis Vidros. "+(late?"Passando para lembrar que a ":"Passando para lembrar da ")+payTitle(p).toLowerCase()+(q&&q.number?" do pedido #"+q.number:"")+", no valor de "+brl(p.amount)+(late?", venceu em "+fISO(p.due_date)+".":", com vencimento "+(p.due_date===todayISO()?"hoje":"em "+fISO(p.due_date))+".")+(p.method==="pix"?" Pode ser pelo PIX.":"")+" Qualquer dúvida, estamos à disposição. Obrigado!"}
function setPayStatus(id,st){var p=DB.payments[id];if(!p)return;var o=payPayload(p);o.status=st;o.paid_date=st==="pago"?(p.paid_date||todayISO()):null;queue("payments",id,o);toast(st==="pago"?"Marcado como pago.":"Situação: "+PS[st])}

function payDlg(id){var p=DB.payments[id];if(!p)return;var st=payState(p),q=p.quote_id&&DB.quotes[p.quote_id],own=ME.role==="owner";
 dlg(payTitle(p)+" · "+brl(p.amount),'<dl class="kv" style="margin-top:10px"><dt>Situação</dt><dd><span class="badge b-'+st+'">'+PS[st]+"</span></dd>"+
  [["Cliente",p.client_name],["Telefone",p.phone],["Forma",p.method?PM[p.method]:""],["Vencimento",fISO(p.due_date)],["Recebido em",p.status==="pago"?fISO(p.paid_date):""],["Recibo nº",p.number&&p.status==="pago"?String(p.number).padStart(4,"0"):""],["Observações",p.notes],["Lançado por",p.created_by&&DB.users[p.created_by]]].filter(function(x){return x[1]}).map(function(x){return"<dt>"+x[0]+"</dt><dd>"+esc(x[1])+"</dd>"}).join("")+
  (q?'<dt>Pedido</dt><dd><button class="link" id="pd-q">'+esc(quoteNo(q))+" · "+brl(q.total||0)+"</button></dd>":"")+"</dl>"+
  '<div class="actions">'+(p.status==="pendente"?'<button id="pd-paid">Marcar como pago hoje</button>':"")+(p.status==="pago"?'<button id="pd-rec">Recibo (PDF)</button>':"")+(p.status==="pago"&&p.phone?'<button class="s" id="pd-thx">Enviar no WhatsApp</button>':"")+(p.status==="pendente"&&p.phone?'<button class="s" id="pd-wa">Cobrar no WhatsApp</button>':"")+'<button class="s" id="pd-edit">Editar</button>'+(p.status!=="cancelado"?'<button class="s" id="pd-cancel">Cancelar lançamento</button>':"")+(own?'<button class="danger" id="pd-del">Excluir</button>':"")+"</div>"+
  (p.status==="pago"&&!p.number?'<p class="note">O número do recibo aparece quando o lançamento for enviado (precisa de internet).</p>':""),
  function(b){var on=function(k,fn){var el=b.querySelector("#pd-"+k);if(el)el.onclick=fn};
   on("paid",function(){setPayStatus(id,"pago");payDlg(id)});
   on("rec",function(){reciboPdf(id)});
   on("wa",function(){window.open(waLink(p.phone,chargeText(p)),"_blank")});
   on("thx",function(){var nm=(p.client_name||"").split(" ")[0];window.open(waLink(p.phone,"Olá"+(nm?", "+nm:"")+"! Aqui é da Oásis Vidros. Confirmamos o recebimento de "+brl(p.amount)+" ("+payTitle(p).toLowerCase()+(q&&q.number?" do pedido #"+q.number:"")+") em "+fISO(p.paid_date)+". Obrigado pela confiança!"+(q?(function(){var f=quoteFin(q);return f.rest>0.009?" Saldo restante: "+brl(f.rest)+".":" Pedido quitado. ✅"})():"")),"_blank")});
   on("edit",function(){payForm(id)});
   on("cancel",function(){if(confirm("Cancelar este lançamento? Ele deixa de contar no financeiro.")){setPayStatus(id,"cancelado");closeDlg()}});
   on("del",function(){if(confirm("Excluir este lançamento? (Fica guardado no backup.)")){queue("payments",id,null,true);closeDlg();toast("Lançamento excluído.")}});
   on("q",function(){finQuoteDlg(q.id)})})}

/* recibo de um pagamento (PDF A5, com logo) */
function reciboPdf(id){var p=DB.payments[id];if(!p||p.status!=="pago")return;var q=p.quote_id&&DB.quotes[p.quote_id],f=q?quoteFin(q):null;
 try{var W=420,TE="#0a4b49",TD="#04292c",GO="#b8913a",TX="#1f2d2d",MU="#6b7b7a",LI="#e9f1f0",OK="#1e8e5a",no=p.number?String(p.number).padStart(4,"0"):"";
  /* texto "referente a": entrada/parcela são femininos, pagamento é masculino */
  var inst=p.installment?String(p.installment).replace(/^(\d+)\s*\/\s*(\d+)$/,"$1 de $2"):"",
   ref=p.kind==="parcela"?"à parcela"+(inst?" "+inst:""):p.kind==="entrada"?"à entrada":"ao pagamento",its=[];
  if(q){try{its=(q.data&&q.data.items||[]).map(function(it){return String(desc(it)||"").split(" — ")[0].split(",")[0].trim()}).filter(Boolean)}catch(e){its=[]}
   ref+=" do pedido"+(q.number?" nº\u00a0"+q.number:"");
   if(its.length)ref+=" — "+its.slice(0,2).join(its.length>2?", ":" e ")+(its.length>2?" e mais "+(its.length-2)+(its.length-2===1?" item":" itens"):"");
   if(q.data&&q.data.fields&&q.data.fields.sloc)ref+=" ("+q.data.fields.sloc+")"}
  if(p.notes)ref+=". Obs.: "+p.notes;
  var body=wrap("Recebemos"+(p.client_name?" de "+p.client_name:"")+" a importância de "+brl(p.amount)+" ("+extenso(p.amount)+"), referente "+ref+(/[.!?]$/.test(ref)?"":"."),372,10.5,0);
  var rows=[["Forma de pagamento",p.method?PM[p.method]:""],["Data do pagamento",fISO(p.paid_date)],["Referente a",payTitle(p).replace(/(\d+)\/(\d+)/,"$1 de $2")],["Pedido",q?(q.number?"nº "+q.number:"sem número"):""],
   ["Total do pedido",f?brl(f.total):""],["Total já recebido",f?brl(f.paid):""],["Saldo restante",f?(f.rest>0.009?brl(f.rest):"Quitado"):""]].filter(function(x){return x[1]});
  var yb=196+body.length*15+16,yt=yb+22+rows.length*21,ys=Math.max(yt+40,440),H=Math.max(595,ys+122);
  var d=Doc(W,H,false);
  /* topo */
  d.fill(0,0,W,8,TE,null,0);d.fill(0,8,W,2,GO,null,0);
  if(jb())d.img(24,22,62,62);var tx=jb()?96:24;
  d.text("OÁSIS VIDROS",tx,46,17,1,TD);d.text("CNPJ "+EMP.cnpj,tx,61,8.5,0,MU);d.text(EMP.tel+"  ·  "+EMP.ig,tx,73,8.5,0,MU);
  d.text("RECIBO",396,48,24,1,TE,"r");if(no)d.text("Nº "+no,396,64,11,1,GO,"r");
  d.ln(24,98,396,98,"#d9e3e2",0.8);
  /* valor */
  d.fill(24,112,372,60,LI,null,0,10);d.fill(24,112,5,60,TE,null,0);
  d.text("VALOR RECEBIDO",42,132,8.5,1,MU);d.text(brl(p.amount),42,158,22,1,TD);
  d.fill(318,127,64,28,null,OK,1.5,6);d.text("PAGO",350,146,13,1,OK,"c");
  /* texto */
  var y=196;body.forEach(function(t){d.text(t,24,y,10.5,0,TX);y+=15});
  /* detalhes */
  y=yb;d.text("DETALHES DO PAGAMENTO",24,y,8.5,1,GO);y+=10;
  rows.forEach(function(x,i){if(i%2===0)d.fill(24,y,372,21,"#f4f8f7",null,0,4);
   var last=x[0]==="Saldo restante",col=last?(x[1]==="Quitado"?OK:"#b26a00"):TX;
   d.text(x[0],34,y+14,9.5,0,MU);d.text(x[1],386,y+14,9.5,1,col,"r");y+=21});
  /* data e assinatura */
  var dl=p.paid_date?new Date(p.paid_date+"T12:00:00").toLocaleDateString("pt-BR",{day:"numeric",month:"long",year:"numeric"}):"";
  if(dl)d.text(dl+".",396,ys,10,0,TX,"r");
  d.ln(120,ys+50,300,ys+50,"#8a9796",0.8);d.text("Oásis Vidros",210,ys+64,10,1,TD,"c");d.text("CNPJ "+EMP.cnpj,210,ys+76,8,0,MU,"c");
  /* rodapé */
  d.fill(0,H-34,W,2,GO,null,0);d.fill(0,H-32,W,32,TE,null,0);
  d.text("WhatsApp "+EMP.tel+"   ·   Instagram "+EMP.ig,W/2,H-13,9,1,"#ffffff","c");
  var cl=(p.client_name||"cliente").normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/[^A-Za-z0-9]+/g,"-").replace(/^-|-$/g,"");
  savePdf(d.finish(),"Recibo"+(no?"-"+no:"")+"-"+cl+"-"+fISO(p.paid_date).replace(/\//g,"-")+".pdf");toast("Recibo baixado.")}
 catch(e){toast("Não foi possível gerar o recibo: "+e.message,1)}}

/* eventos da tela */
document.addEventListener("click",function(e){var t=e.target.closest("[data-ff],[data-pay],[data-fq]");if(!t)return;var d=t.dataset;
 if(d.ff){FFILTER=d.ff;renderFin()}else if(d.pay&&!t.closest("#dlg"))payDlg(d.pay);else if(d.fq)finQuoteDlg(d.fq)});
$("f-search").addEventListener("input",renderFin);$("f-month").addEventListener("change",renderFin);
