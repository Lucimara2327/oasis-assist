/* ===================== Financeiro: entradas, parcelas, recebimentos e recibos ===================== */
var FFILTER="receber";
var PM={pix:"PIX",dinheiro:"Dinheiro",cartao_credito:"Cartão de crédito",cartao_debito:"Cartão de débito",transferencia:"Transferência",boleto:"Boleto",cheque:"Cheque",outro:"Outro"};
var PK={entrada:"Entrada",parcela:"Parcela",pagamento:"Pagamento"};
var PS={pendente:"A receber",pago:"Pago",cancelado:"Cancelado",atrasado:"Atrasado"};
function R2c(n){return Math.round((+n||0)*100)/100}
function fISO(iso){return iso?iso.split("-").reverse().join("/"):""}
function paymentsArr(){return Object.keys(DB.payments||{}).map(function(k){return DB.payments[k]}).filter(function(p){return!p.deleted})}
function payState(p){if(p.status==="pago"||p.status==="cancelado")return p.status;return p.due_date<todayISO()?"atrasado":"pendente"}
/* várias formas no mesmo pagamento ("dinheiro:1000.00;pix:600.00") */
var PMP={pix:"no Pix",dinheiro:"em dinheiro",cartao_credito:"no cartão de crédito",cartao_debito:"no cartão de débito",transferencia:"por transferência",boleto:"no boleto",cheque:"em cheque",outro:"de outra forma"};
function paySplit(p){if(!p||!p.split)return[];return String(p.split).split(";").map(function(x){var a=x.split(":");return{m:a[0],v:R2c(+a[1])}}).filter(function(x){return PM[x.m]&&x.v>0})}
function payMethodTxt(p,long){var L=paySplit(p);if(L.length<2)return p.method?PM[p.method]:"";
 if(!long)return L.map(function(x){return PM[x.m]}).join(" + ");
 var t=L.map(function(x){return brl(x.v)+" "+(PMP[x.m]||PM[x.m])});return t.slice(0,-1).join(", ")+" e "+t[t.length-1]}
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

var MAB=["jan","fev","mar","abr","mai","jun","jul","ago","set","out","nov","dez"];
function dDiff(d){return Math.round((Date.parse(d)-Date.parse(todayISO()))/864e5)}
function pTag(p,st){if(st==="pago")return'<span class="ftag g">pago ✓</span>';if(st==="cancelado")return'<span class="ftag">cancelado</span>';
 var n=dDiff(p.due_date);if(st==="atrasado")return'<span class="ftag r">'+(n===-1?"venceu ontem":"atrasado "+(-n)+" dias")+"</span>";
 return'<span class="ftag">'+(n===0?"vence hoje":n===1?"amanhã":"em "+n+" dias")+"</span>"}
function pRow(p){var st=payState(p),q=p.quote_id&&DB.quotes[p.quote_id],d=(st==="pago"?p.paid_date:p.due_date)||"";
 return'<div class="row f-row'+(st==="cancelado"?" done":"")+'" data-pay="'+esc(p.id)+'"><div class="dt'+(st==="atrasado"?" r":st==="pago"?" g":"")+'"><b>'+esc(d.slice(8,10))+"</b><span>"+(MAB[+d.slice(5,7)-1]||"")+'</span></div><div class="main"><div class="t1">'+esc(p.client_name||"Sem cliente")+'</div><div class="t2">'+esc([payTitle(p),payMethodTxt(p),q?"Orçamento "+quoteNo(q):""].filter(Boolean).join(" · "))+(p._p?' · <span class="badge b-pend">não enviado</span>':"")+(st==="atrasado"||st==="pendente"?chargeInfo(p):"")+'</div></div><div class="f-val"><b>'+brl(p.amount)+"</b>"+(canCharge(p)?'<button class="charge" data-charge="'+esc(p.id)+'" aria-label="Cobrar '+esc(p.client_name||"")+' no WhatsApp">Cobrar</button>':pTag(p,st))+"</div></div>"}
/* cobrança em um toque: atrasadas ou vencendo em até 3 dias, com telefone */
function canCharge(p){if(p.status!=="pendente"||!p.phone||dig(p.phone).length<10)return false;return p.due_date<=addDays(todayISO(),3)}
function chargeInfo(p){if(!p.last_charge)return p.status==="pendente"&&!p.phone?' · <span class="t2">sem telefone para cobrar</span>':"";var d=Math.round((Date.parse(todayISO())-Date.parse(p.last_charge))/864e5);
 return' · <span class="charged">cobrado '+(d<=0?"hoje":d===1?"ontem":"há "+d+" dias")+(p.updated_by&&DB.users[p.updated_by]?" por "+esc(String(DB.users[p.updated_by]).split(" ")[0]):"")+"</span>"}
function chargeNow(id){var p=DB.payments[id];if(!p)return;window.open(waLink(p.phone,chargeText(p)),"_blank");
 if(p.last_charge!==todayISO()){var o=payPayload(p);o.last_charge=todayISO();queue("payments",id,o)}toast("Mensagem de cobrança aberta no WhatsApp.")}
function oRow(x){var q=x.q,f=x.f,pc=f.total>0?Math.min(100,Math.round(f.paid/f.total*100)):0;
 return'<div class="row f-row" data-fq="'+esc(q.id)+'"><div class="dt"><b>'+pc+'%</b><span>pago</span></div><div class="main"><div class="t1">'+esc((q.client_name||"Sem nome")+" · "+quoteNo(q))+'</div><div class="t2">Recebido '+brl(f.paid)+" de "+brl(f.total)+(f.late?' · <span style="color:var(--err)">atrasado '+brl(f.late)+"</span>":"")+(f.free>0.009?" · sem parcela definida: "+brl(f.free):"")+'</div></div><div class="f-val"><b>'+brl(f.rest)+'</b><span class="ftag">falta</span></div></div>'}
function fGroup(p){var st=payState(p);return st==="atrasado"?0:st==="pendente"?1:st==="pago"?2:3}
function renderFin(){if(!$("v-fin"))return;var t=todayISO(),mi=$("f-month");if(!mi.value)mi.value=t.slice(0,7);var m=mi.value,T=finTotals(m),P=paymentsArr();
 var mn=monthName(m);$("f-mlab").textContent=mn.charAt(0).toUpperCase()+mn.slice(1);$("f-next").disabled=m>=addMonths(t.slice(0,7)+"-01",12).slice(0,7);
 var prev=R2c(T.rec+P.reduce(function(a,p){return a+(p.status==="pendente"&&(p.due_date||"").slice(0,7)===m?p.amount:0)},0)),pc=prev>0?Math.min(100,Math.round(T.rec/prev*100)):0;
 $("f-kpis").innerHTML='<button class="kpi f-hero" data-ff="mes"><span>Recebido em '+esc(mn.split(" de ")[0])+"</span><b>"+brl(T.rec)+"</b>"+(prev>0?'<i class="f-bar"><i style="width:'+pc+'%"></i></i><small><span>'+pc+'% do previsto</span><span>Previsto: '+brl(prev)+"</span></small>":"<small><span>Nada previsto para este mês.</span></small>")+'</button><div class="f-mini"><button class="kpi" data-ff="receber"><b>'+brl(T.pend)+'</b><span>A receber</span></button><button class="kpi'+(T.late?" warn":"")+'" data-ff="atr"><b>'+brl(T.late)+"</b><span>Atrasado ("+T.nlate+')</span></button><button class="kpi" data-ff="pedidos"><b>'+brl(T.free)+"</b><span>Pedidos sem parcela definida</span></button></div>";
 var F={receber:["A receber",function(p){return p.status==="pendente"}],atr:["Atrasados",function(p){return payState(p)==="atrasado"}],mes:["Recebidos no mês",function(p){return p.status==="pago"&&(p.paid_date||"").slice(0,7)===m}],pedidos:["Por pedido",null],todos:["Todos",function(){return true}]};
 var OO=openOrders();
 $("f-chips").innerHTML=Object.keys(F).map(function(k){var n=F[k][1]?P.filter(F[k][1]).length:OO.length;return'<button data-ff="'+k+'" class="'+(FFILTER===k?"on":"")+'">'+F[k][0]+" ("+n+")</button>"}).join("");
 var s=normS($("f-search").value),h;
 if(FFILTER==="pedidos"){var L2=OO.filter(function(x){return!s||normS([x.q.client_name,x.q.phone,x.q.number].join(" ")).indexOf(s)>-1});
  h=L2.length?L2.map(oRow).join(""):'<p class="empty">'+(s?"Nada encontrado.":"Nenhum pedido aprovado com saldo a receber. 👍")+"</p>"}
 else{var L=P.filter(F[FFILTER][1]).filter(function(p){return!s||normS([p.client_name,p.phone,p.notes,p.number].join(" ")).indexOf(s)>-1});
  var key=function(p){return(p.status==="pago"?p.paid_date:p.due_date)||""};
  L.sort(function(a,b){var ga=fGroup(a),gb=fGroup(b);if(ga!==gb)return ga-gb;var da=key(a),db=key(b),r=da<db?-1:da>db?1:0;return ga>=2?-r:r});
  var tot=L.reduce(function(a,p){return a+(p.status==="cancelado"?0:p.amount)},0),GN=["Atrasado","Próximos","Recebido","Cancelado"],multi=L.length&&fGroup(L[0])!==fGroup(L[L.length-1]),last=-1;
  h=L.length?L.map(function(p){var g=fGroup(p),x=(multi&&g!==last?'<div class="f-sec">'+GN[g]+"</div>":"")+pRow(p);last=g;return x}).join("")+'<div class="tot f-tot"><span>Total</span><span>'+brl(R2c(tot))+"</span></div>":'<p class="empty f-empty">'+(s?"Nada encontrado.":FFILTER==="atr"?"Nenhuma parcela atrasada. 👍":FFILTER==="mes"?"Nenhum recebimento neste mês.":"Nada a receber no momento. 👍")+"</p>"}
 $("f-list").innerHTML=banners()+h}
function monthName(m){var d=new Date(m+"-15T12:00:00Z");return d.toLocaleDateString("pt-BR",{timeZone:"UTC",month:"long",year:"numeric"})}

function payPayload(p){var o={};["kind","status","method","split","last_charge","amount","installment","due_date","paid_date","quote_id","client_id","client_name","phone","notes"].forEach(function(k){o[k]=p[k]===undefined||p[k]===null?(k==="quote_id"||k==="client_id"||k==="paid_date"?null:k==="amount"?0:""):p[k]});return o}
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
  '<div><label for="pf-amt">Valor (R$) *</label><input id="pf-amt" inputmode="decimal" required value="'+(p.amount?mfmt(p.amount):"")+'"></div><div><label for="pf-met" id="pf-metl">Forma de pagamento</label><select id="pf-met">'+opts(PM,p.method,"— não informada —")+'</select><button type="button" class="linklike" id="pf-mixb">+ Pagou de 2 formas (ex.: dinheiro + Pix)</button></div>'+
  '<div><label for="pf-st">Situação</label><select id="pf-st"><option value="pago"'+(p.status==="pago"?" selected":"")+'>Já recebido</option><option value="pendente"'+(p.status==="pendente"?" selected":"")+'>A receber</option><option value="cancelado"'+(p.status==="cancelado"?" selected":"")+'>Cancelado</option></select></div>'+
  '<div id="pf-pdw"><label for="pf-pd">Recebido em</label><input id="pf-pd" type="date" value="'+esc(p.paid_date||todayISO())+'"></div>'+
  '<div><label for="pf-due">Vencimento</label><input id="pf-due" type="date" required value="'+esc(p.due_date||todayISO())+'"></div></div>'+
  '<div id="pf-mix" class="mix" hidden><div class="t2">Como foi pago (a soma precisa dar o valor total)</div><div id="pf-mixl"></div><div class="mixf"><button type="button" class="linklike" id="pf-mixadd">+ outra forma</button><button type="button" class="linklike" id="pf-mixoff">usar só uma forma</button></div><p class="note" id="pf-mixs"></p></div>'+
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
   /* várias formas de pagamento */
   var mixOn=false;
   function mixRow(m,v){var d=document.createElement("div");d.className="mixr";d.innerHTML='<select aria-label="Forma">'+opts(PM,m||"","— forma —")+'</select><input inputmode="decimal" aria-label="Valor desta forma" placeholder="0,00" value="'+(v?mfmt(v):"")+'"><button type="button" class="linklike" aria-label="Remover esta forma">✕</button>';
    d.querySelector("button").onclick=function(){if(g("mixl").children.length>2){d.remove();mixSum()}};d.querySelector("input").addEventListener("input",mixSum);d.querySelector("select").addEventListener("change",mixSum);g("mixl").appendChild(d)}
   function mixParts(){return[].map.call(g("mixl").children,function(r){return{m:r.querySelector("select").value,v:parseMoney(r.querySelector("input").value)}})}
   function mixSum(){var L=mixParts(),t=R2c(L.reduce(function(a,x){return a+(x.v>0?x.v:0)},0)),amt=parseMoney(g("amt").value),ok=amt>0&&Math.abs(t-amt)<0.005;
    g("mixs").innerHTML="Soma: <b>"+brl(t)+"</b>"+(amt>0?" de "+brl(amt)+(ok?" ✅":Math.abs(t-amt)>=0.005?" · "+(t<amt?"faltam "+brl(R2c(amt-t)):"passou "+brl(R2c(t-amt))):""):"");g("mixadd").hidden=L.length>=4}
   function mixShow(on){mixOn=on;g("mix").hidden=!on;g("met").hidden=on;g("metl").textContent=on?"Forma de pagamento: várias (abaixo)":"Forma de pagamento";g("mixb").hidden=on||nsplit()>1;if(on&&!g("mixl").children.length){var L=paySplit(p);if(L.length<2){var m0=g("met").value||"dinheiro";L=[{m:m0,v:0},{m:m0==="pix"?"dinheiro":"pix",v:0}]}L.forEach(function(x){mixRow(x.m,x.v)})}if(on)mixSum()}
   g("mixb").onclick=function(){mixShow(true)};g("mixoff").onclick=function(){mixShow(false)};g("mixadd").onclick=function(){mixRow("",0);mixSum()};g("amt").addEventListener("input",function(){if(mixOn)mixSum()});
   if(paySplit(p).length>1)mixShow(true);
   if(g("n"))g("n").addEventListener("change",function(){if(nsplit()>1&&mixOn)mixShow(false);g("mixb").hidden=mixOn||nsplit()>1});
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
    var met=g("met").value,split="";
    if(mixOn&&nsplit()<2){var ML=mixParts().filter(function(x){return x.m||x.v});
     if(ML.length<2)return err("Formas de pagamento: preencha pelo menos 2 (ou toque em \"usar só uma forma\").");
     if(ML.some(function(x){return!x.m||!(x.v>0)}))return err("Formas de pagamento: escolha a forma e o valor de cada linha.");
     if(Math.abs(R2c(ML.reduce(function(a,x){return a+x.v},0))-amt)>=0.005)return err("Formas de pagamento: a soma precisa dar "+brl(amt)+".");
     split=ML.map(function(x){return x.m+":"+x.v.toFixed(2)}).join(";");met=ML.slice().sort(function(a,b){return b.v-a.v})[0].m}
    var o={kind:g("kind").value,installment:inst,amount:amt,method:met,split:split,status:st,paid_date:st==="pago"?g("pd").value:null,due_date:g("due").value,quote_id:g("q").value||null,client_id:cid,client_name:cn,phone:phone,notes:g("notes").value.trim()};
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
 return"Olá"+(nm?", "+nm:"")+"! Aqui é da Oásis Vidros. "+(late?"Passando para lembrar que a ":"Passando para lembrar da ")+payTitle(p).toLowerCase().replace(/(\d+)\/(\d+)/,"$1 de $2")+(q&&q.number?" do pedido nº "+q.number:"")+", no valor de "+brl(p.amount)+(late?", venceu em "+fISO(p.due_date)+".":", com vencimento "+(p.due_date===todayISO()?"hoje":"em "+fISO(p.due_date))+".")+(p.method==="pix"?" Pode ser pelo PIX.":"")+" Qualquer dúvida, estamos à disposição. Obrigado!"}
function setPayStatus(id,st){var p=DB.payments[id];if(!p)return;var o=payPayload(p);o.status=st;o.paid_date=st==="pago"?(p.paid_date||todayISO()):null;queue("payments",id,o);toast(st==="pago"?"Marcado como pago.":"Situação: "+PS[st])}

function payDlg(id){var p=DB.payments[id];if(!p)return;var st=payState(p),q=p.quote_id&&DB.quotes[p.quote_id],own=ME.role==="owner";
 dlg(payTitle(p)+" · "+brl(p.amount),'<dl class="kv" style="margin-top:10px"><dt>Situação</dt><dd><span class="badge b-'+st+'">'+PS[st]+"</span></dd>"+
  [["Cliente",p.client_name],["Telefone",p.phone],["Forma",payMethodTxt(p,1)],["Vencimento",fISO(p.due_date)],["Recebido em",p.status==="pago"?fISO(p.paid_date):""],["Recibo nº",p.number&&p.status==="pago"?String(p.number).padStart(4,"0"):""],["Observações",p.notes],["Lançado por",p.created_by&&DB.users[p.created_by]]].filter(function(x){return x[1]}).map(function(x){return"<dt>"+x[0]+"</dt><dd>"+esc(x[1])+"</dd>"}).join("")+
  (q?'<dt>Pedido</dt><dd><button class="link" id="pd-q">'+esc(quoteNo(q))+" · "+brl(q.total||0)+"</button></dd>":"")+"</dl>"+
  '<div class="actions">'+(p.status==="pendente"?'<button id="pd-paid">Marcar como pago hoje</button>':"")+(p.status==="pago"?'<button id="pd-rec">Recibo (PDF)</button>':"")+(p.status==="pago"?'<button class="s" id="pd-share">Enviar recibo no WhatsApp</button>':"")+(p.status==="pendente"&&p.phone?'<button class="s" id="pd-wa">Cobrar no WhatsApp'+(p.last_charge?" de novo":"")+"</button>":"")+'<button class="s" id="pd-edit">Editar</button>'+(p.status!=="cancelado"?'<button class="s" id="pd-cancel">Cancelar lançamento</button>':"")+(own?'<button class="danger" id="pd-del">Excluir</button>':"")+"</div>"+
  (p.status==="pago"&&!p.number?'<p class="note">O número do recibo aparece quando o lançamento for enviado (precisa de internet).</p>':""),
  function(b){var on=function(k,fn){var el=b.querySelector("#pd-"+k);if(el)el.onclick=fn};
   on("paid",function(){setPayStatus(id,"pago");payDlg(id)});
   on("rec",function(){reciboPdf(id)});
   on("wa",function(){chargeNow(id);payDlg(id)});
   on("share",function(){shareRecibo(id)});
   on("edit",function(){payForm(id)});
   on("cancel",function(){if(confirm("Cancelar este lançamento? Ele deixa de contar no financeiro.")){setPayStatus(id,"cancelado");closeDlg()}});
   on("del",function(){if(confirm("Excluir este lançamento? (Fica guardado no backup.)")){queue("payments",id,null,true);closeDlg();toast("Lançamento excluído.")}});
   on("q",function(){finQuoteDlg(q.id)})})}

/* recibo de um pagamento (PDF A5, com logo) */
/* ===== PDFs no mesmo estilo do orçamento/pedido formal (faixa verde, caixa de contato, logo, tabelas com borda) ===== */
function fDoc(){var d=Doc(595,842,false),o={d:d,M:46,W:503,y:0,IK:"#1a1a1a",SL:"#3a3a4a",foot:"",pg:1};
 o.top=function(){d.fill(10,18,558,4,"#57bb8a",null,0);o.y=48};
 o.bottom=function(){d.ln(69,796,525,796,"#8a8a8a",0.7);if(o.foot)d.text(o.foot,297,808,6.5,1,o.IK,"c");d.text("Oásis",525,810,12,1,"#9a9a9a","r")};
 o.ens=function(h){if(o.y+h>770){o.bottom();d.page();o.pg++;o.top()}};
 o.head=function(){o.top();d.fill(o.M,o.y,210,84,null,o.IK,1);
  ["CNPJ: "+EMP.cnpj,"Instagram: "+EMP.ig,"Telefone: "+EMP.tel].forEach(function(t,i){d.text(t,o.M+9,o.y+27+i*18,11,1,o.IK)});
  if(jb())d.img(o.M+o.W-112,o.y-4,112,112);o.y+=132};
 /* caixa com "Rótulo: valor" em linhas (o valor quebra linha se for longo) */
 o.kv=function(rows){var L=rows.map(function(r){var lw=tw(r[0],10,1)+5;return{r:r,lw:lw,v:wrap(String(r[1]),o.W-18-lw,10,0)}}),h=L.reduce(function(a,x){return a+x.v.length*14+6},0)+18;
  o.ens(h);d.fill(o.M,o.y,o.W,h,null,o.IK,1);var yy=o.y+22;
  L.forEach(function(x){d.text(x.r[0],o.M+10,yy,10,1,o.IK);x.v.forEach(function(s,k){d.text(s,o.M+10+x.lw,yy+k*14,10,0,o.IK)});yy+=x.v.length*14+6});o.y+=h};
 /* caixas de totais lado a lado (como TOTAL / DESCONTO / TOTAL À VISTA) */
 o.boxes=function(B,hl){var bw=o.W/B.length,x=o.M,h=46;o.ens(h);
  B.forEach(function(b,i){d.fill(x,o.y,bw,h,null,o.IK,1);d.text(b[0],x+6,o.y+14,7.5,1,o.IK);d.text(b[1],x+6,o.y+33,10.5,1,b[2]||o.IK);x+=bw});o.y+=h};
 /* tabela com borda; w = larguras, a = alinhamentos */
 o.row=function(w,c,a,op){op=op||{};var sz=op.sz||8.5,L=c.map(function(t,i){return wrap(String(t==null?"":t),w[i]-10,sz,op.b)}),n=Math.max.apply(null,L.map(function(z){return z.length})),h=Math.max(op.h||24,n*(sz+3)+12),x=o.M;
  o.ens(h);if(op.fill)d.fill(o.M,o.y,o.W,h,op.fill,null,0);
  c.forEach(function(t,i){d.fill(x,o.y,w[i],h,null,o.IK,0.8);L[i].forEach(function(s,k){d.text(s,a[i]==="r"?x+w[i]-5:a[i]==="c"?x+w[i]/2:x+5,o.y+h/2-((L[i].length-1)*(sz+3))/2+sz*0.35+k*(sz+3),sz,op.b,op.col||o.IK,a[i])});x+=w[i]});o.y+=h};
 o.title=function(t,right){o.ens(30);d.text(t,o.M,o.y,21,1,o.SL);if(right)d.text(right,o.M+o.W,o.y,10,0,o.SL,"r");o.y+=14};
 o.sec=function(t){o.y+=22;o.ens(40);d.text(t,o.M,o.y,11,1,o.SL);o.y+=8};
 return o}
function dataLonga(iso){return iso?new Date(iso+"T12:00:00").toLocaleDateString("pt-BR",{day:"numeric",month:"long",year:"numeric"}):""}
function payRef(p,q,full){var inst=p.installment?String(p.installment).replace(/^(\d+)\s*\/\s*(\d+)$/,"$1 de $2"):"",
  r=(p.kind==="parcela"?"Parcela"+(inst?" "+inst:""):p.kind==="entrada"?"Entrada":"Pagamento");
 if(q){r+=" do pedido"+(q.number?" nº "+q.number:"");
  if(full){var its=[];try{its=(q.data&&q.data.items||[]).map(function(it){return String(desc(it)||"").split(" — ")[0].split(",")[0].trim()}).filter(Boolean)}catch(e){}
   if(its.length)r+=" — "+its.slice(0,3).join(", ")+(its.length>3?" e mais "+(its.length-3):"");
   if(q.data&&q.data.fields&&q.data.fields.sloc)r+=" ("+q.data.fields.sloc+")"}}
 return r}
function fileSafe(s){return String(s||"").normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/[^A-Za-z0-9]+/g,"-").replace(/^-|-$/g,"")}

function reciboPdf(id,ret){var p=DB.payments[id];if(!p||p.status!=="pago")return;var q=p.quote_id&&DB.quotes[p.quote_id],f=q?quoteFin(q):null;
 try{var o=fDoc(),d=o.d,no=p.number?String(p.number).padStart(4,"0"):"";
  o.foot="Recibo"+(no?" nº "+no:"")+" — Oásis Vidros — CNPJ "+EMP.cnpj;
  o.head();
  /* dados do cliente (como no orçamento), só o que existe */
  var cf=[["Cliente:",p.client_name],["Telefone:",p.phone?(typeof waFmt==="function"?waFmt(p.phone):p.phone):""]].filter(function(x){return x[1]});
  if(cf.length){o.kv(cf);o.y+=34}else o.y+=8;
  d.text("RECIBO",o.M,o.y,21,1,o.SL);if(no)d.text("Nº "+no,o.M+tw("RECIBO",21,1)+10,o.y,10,1,"#57bb8a");
  d.text(brl(p.amount),o.M+o.W,o.y,15,1,o.IK,"r");o.y+=14;
  var txt=payRef(p,q,true);if(p.notes)txt+=". Obs.: "+p.notes;
  o.kv([["Recebemos de:",p.client_name||"—"],["A quantia de:",brl(p.amount)+" ("+extenso(p.amount)+")"],["Forma de pagamento:",payMethodTxt(p,1)||"—"],["Referente a:",txt],["Data:",fISO(p.paid_date)]]);
  if(f){o.y+=26;o.boxes([["TOTAL DO PEDIDO",brl(f.total)],["TOTAL JÁ RECEBIDO",brl(f.paid)],[f.rest>0.009?"SALDO RESTANTE":"SITUAÇÃO",f.rest>0.009?brl(f.rest):"QUITADO",f.rest>0.009?"#b26a00":"#1e8e5a"]])}
  o.y+=30;wrap("Para clareza, firmamos o presente recibo, dando plena quitação do valor acima recebido.",o.W,10,0).forEach(function(s){d.text(s,o.M,o.y,10,0,o.IK);o.y+=14});
  o.y+=6;d.text(dataLonga(p.paid_date)+".",o.M,o.y,10,0,o.IK);
  o.y+=70;d.ln(o.M+130,o.y,o.M+o.W-130,o.y,"#8a8a8a",0.7);d.text("Oásis Vidros - CNPJ "+EMP.cnpj,o.M+o.W/2,o.y+12,8,1,o.IK,"c");
  o.bottom();
  var by=d.finish(),fn="Recibo"+(no?"-"+no:"")+"-"+(fileSafe(p.client_name)||"cliente")+"-"+fISO(p.paid_date).replace(/\//g,"-")+".pdf";
  if(ret)return{bytes:by,name:fn};savePdf(by,fn);toast("Recibo baixado.")}
 catch(e){toast("Não foi possível gerar o recibo: "+e.message,1)}}
/* mensagem que acompanha o recibo */
function thxText(p){var q=p.quote_id&&DB.quotes[p.quote_id],nm=(p.client_name||"").split(" ")[0];
 return"Olá"+(nm?", "+nm:"")+"! Aqui é da Oásis Vidros. Confirmamos o recebimento de "+brl(p.amount)+" ("+payTitle(p).toLowerCase().replace(/(\d+)\/(\d+)/,"$1 de $2")+(q&&q.number?" do pedido nº "+q.number:"")+") em "+fISO(p.paid_date)+"."+(q?(function(){var f=quoteFin(q);return f.rest>0.009?" Saldo restante: "+brl(f.rest)+".":" Pedido quitado. ✅"})():"")+" Segue o recibo. Obrigado pela confiança!"}
/* enviar o recibo: no celular abre "Compartilhar" com o PDF (escolha o WhatsApp);
   no computador baixa o PDF e abre a conversa para anexar */
function shareRecibo(id){var p=DB.payments[id];if(!p)return;var r=reciboPdf(id,true);if(!r)return;var txt=thxText(p);
 var file=null;try{file=new File([r.bytes],r.name,{type:"application/pdf"})}catch(e){}
 if(file&&navigator.canShare&&navigator.canShare({files:[file]})){
  navigator.share({files:[file],text:txt,title:"Recibo Oásis Vidros"}).then(function(){toast("Recibo enviado.")}).catch(function(e){if(e&&e.name!=="AbortError")shareFallback(p,r,txt)});return}
 shareFallback(p,r,txt)}
function shareFallback(p,r,txt){savePdf(r.bytes,r.name);
 dlg("Enviar recibo no WhatsApp",'<p>O recibo <b>'+esc(r.name)+'</b> foi baixado.</p><ol class="steps"><li>Toque em <b>Abrir conversa</b> (a mensagem já vai escrita).</li><li>No WhatsApp, toque no clipe 📎 e escolha o arquivo do recibo (fica em <b>Downloads</b>).</li><li>Envie. 🙂</li></ol><div class="actions"><a class="btnlike" id="sf-open" target="_blank" rel="noopener" href="'+esc(waLink(p.phone||"",txt))+'">Abrir conversa'+(p.phone?"":" (escolher contato)")+'</a><button class="s" id="sf-back">Voltar</button></div>',
 function(b){b.querySelector("#sf-back").onclick=function(){payDlg(p.id)}})}

/* ===== Relatório do mês ===== */
function monthData(m){var P=paymentsArr(),t=todayISO(),rec=P.filter(function(p){return p.status==="pago"&&(p.paid_date||"").slice(0,7)===m}).sort(function(a,b){return a.paid_date<b.paid_date?-1:1}),
  pend=P.filter(function(p){return p.status==="pendente"&&(p.due_date||"").slice(0,7)<=m}).sort(function(a,b){return a.due_date<b.due_date?-1:1}),
  apr=quotesArr().filter(function(q){return q.status==="aprovado"&&ym(approvedAt(q))===m}).sort(function(a,b){return(a.number||0)-(b.number||0)}),by={};
 rec.forEach(function(p){var L=paySplit(p);if(L.length<2)L=[{m:p.method,v:p.amount}];L.forEach(function(x){var k=x.m&&PM[x.m]?PM[x.m]:"Não informado";by[k]=by[k]||{n:0,v:0};by[k].n++;by[k].v=R2c(by[k].v+x.v)})});
 var sum=function(L,f){return R2c(L.reduce(function(a,x){return a+(f?f(x):x.amount)},0))};
 return{rec:rec,pend:pend,apr:apr,by:by,tRec:sum(rec),tPend:sum(pend),tLate:sum(pend.filter(function(p){return p.due_date<t})),tApr:sum(apr,function(q){return q.total||0}),late:function(p){return p.due_date<t}}}
function relatorioPdf(m){try{var D=monthData(m),o=fDoc(),d=o.d,mn=monthName(m),cl=function(p){return p.client_name||"—"};
  o.foot="Relatório de "+mn+" — gerado em "+new Date().toLocaleDateString("pt-BR",{timeZone:TZ})+(ME&&ME.name?" por "+ME.name:"");
  o.head();o.title("RELATÓRIO MENSAL",mn.charAt(0).toUpperCase()+mn.slice(1));o.y+=6;
  o.boxes([["RECEBIDO NO MÊS",brl(D.tRec),"#1e8e5a"],["VENDIDO (APROVADOS)",brl(D.tApr)],["A RECEBER NO MÊS",brl(D.tPend)],["EM ATRASO",brl(D.tLate),D.tLate?"#c0392b":null]]);
  var w=[62,150,161,60,70];
  o.sec("Recebimentos do mês ("+D.rec.length+")");
  if(D.rec.length){o.row(w,["DATA","CLIENTE","REFERENTE A","FORMA","VALOR"],["l","l","l","l","r"],{b:1,col:o.SL});
   D.rec.forEach(function(p){var q=p.quote_id&&DB.quotes[p.quote_id];o.row(w,[fISO(p.paid_date),cl(p),payRef(p,q)+(p.number?" · recibo nº "+String(p.number).padStart(4,"0"):""),payMethodTxt(p)||"—",brl(p.amount)],["l","l","l","l","r"])});
   o.row([433,70],["TOTAL RECEBIDO",brl(D.tRec)],["l","r"],{b:1,fill:"#eef7f1"})}
  else{o.y+=14;d.text("Nenhum recebimento registrado neste mês.",o.M,o.y,9.5,0,"#555555");o.y+=6}
  var K=Object.keys(D.by);if(K.length){o.sec("Por forma de pagamento");o.row([313,60,130],["FORMA","QTD","VALOR"],["l","c","r"],{b:1,col:o.SL});
   K.sort(function(a,b){return D.by[b].v-D.by[a].v}).forEach(function(k){o.row([313,60,130],[k,D.by[k].n,brl(D.by[k].v)],["l","c","r"])})}
  o.sec("Pedidos aprovados no mês ("+D.apr.length+")");
  if(D.apr.length){var w3=[50,200,93,80,80];o.row(w3,["Nº","CLIENTE","APROVADO EM","VALOR","FALTA RECEBER"],["l","l","l","r","r"],{b:1,col:o.SL});
   D.apr.forEach(function(q){var f=quoteFin(q);o.row(w3,[q.number?"#"+q.number:"—",q.client_name||"—",fD(approvedAt(q)),brl(q.total||0),f.rest>0.009?brl(f.rest):"Quitado"],["l","l","l","r","r"])})}
  else{o.y+=14;d.text("Nenhum pedido aprovado neste mês.",o.M,o.y,9.5,0,"#555555");o.y+=6}
  o.sec("A receber até o fim do mês ("+D.pend.length+")");
  if(D.pend.length){var w4=[62,150,161,60,70];o.row(w4,["VENCE EM","CLIENTE","REFERENTE A","SITUAÇÃO","VALOR"],["l","l","l","l","r"],{b:1,col:o.SL});
   D.pend.forEach(function(p){var q=p.quote_id&&DB.quotes[p.quote_id];o.row(w4,[fISO(p.due_date),cl(p),payRef(p,q),D.late(p)?"Atrasado":"A receber",brl(p.amount)],["l","l","l","l","r"],{col:D.late(p)?"#c0392b":null})});
   o.row([433,70],["TOTAL A RECEBER",brl(D.tPend)],["l","r"],{b:1})}
  else{o.y+=14;d.text("Nada pendente.",o.M,o.y,9.5,0,"#555555");o.y+=6}
  o.bottom();savePdf(d.finish(),"Relatorio-"+m+".pdf");toast("Relatório baixado.")}
 catch(e){toast("Não foi possível gerar o relatório: "+e.message,1)}}
function relatorioCsv(m){var D=monthData(m),c=function(v){v=String(v==null?"":v);return/[;"\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v},n=function(v){return String(R2c(v).toFixed(2)).replace(".",",")},
  L=[["Tipo","Data","Cliente","Telefone","Referente a","Forma","Situação","Valor (R$)"]];
 D.rec.forEach(function(p){L.push(["Recebido",fISO(p.paid_date),p.client_name,p.phone,payRef(p,p.quote_id&&DB.quotes[p.quote_id]),payMethodTxt(p,1),"Pago",n(p.amount)])});
 D.pend.forEach(function(p){L.push(["A receber",fISO(p.due_date),p.client_name,p.phone,payRef(p,p.quote_id&&DB.quotes[p.quote_id]),payMethodTxt(p,1),D.late(p)?"Atrasado":"A receber",n(p.amount)])});
 D.apr.forEach(function(q){L.push(["Pedido aprovado",fD(approvedAt(q)),q.client_name,q.phone,q.number?"Pedido nº "+q.number:"Pedido","","Aprovado",n(q.total||0)])});
 /* proteção contra fórmulas maliciosas ao abrir no Excel (=, +, -, @) */
 var s="﻿"+L.map(function(r){return r.map(function(v){v=String(v==null?"":v);if(/^[=+\-@\t\r]/.test(v)&&!/^-?\d+(,\d+)?$/.test(v))v="'"+v;return c(v)}).join(";")}).join("\r\n");
 var u=URL.createObjectURL(new Blob([s],{type:"text/csv;charset=utf-8"})),a=document.createElement("a");a.href=u;a.download="Relatorio-"+m+".csv";document.body.appendChild(a);a.click();setTimeout(function(){a.remove();URL.revokeObjectURL(u)},4000);toast("Planilha baixada.")}
function relDlg(){var t=todayISO().slice(0,7);
 dlg("Relatório do mês",'<p class="note">Resumo do mês: o que entrou, os pedidos aprovados e o que falta receber. Baixe em PDF para guardar ou enviar, ou em planilha para abrir no Excel / Google Planilhas.</p><label>Mês<input id="rl-m" type="month" value="'+t+'" max="'+t+'"></label><div id="rl-prev" class="note" style="margin-top:8px"></div><div class="actions"><button id="rl-pdf">Baixar PDF</button><button class="s" id="rl-csv">Baixar planilha</button></div>',
 function(b){var mi=b.querySelector("#rl-m"),pv=function(){var m=mi.value||t,D=monthData(m);b.querySelector("#rl-prev").innerHTML="<b>"+esc(monthName(m))+"</b>: recebido "+brl(D.tRec)+" ("+D.rec.length+") · aprovados "+brl(D.tApr)+" ("+D.apr.length+") · a receber "+brl(D.tPend)};
  mi.oninput=pv;pv();b.querySelector("#rl-pdf").onclick=function(){relatorioPdf(mi.value||t)};b.querySelector("#rl-csv").onclick=function(){relatorioCsv(mi.value||t)}})}

/* eventos da tela */
document.addEventListener("click",function(e){var c=e.target.closest("[data-charge]");if(c){e.stopPropagation();chargeNow(c.dataset.charge);return}
 var t=e.target.closest("[data-ff],[data-pay],[data-fq]");if(!t)return;var d=t.dataset;
 if(d.ff){FFILTER=d.ff;if(t.hasAttribute("data-gofin")&&VIEW!=="fin")show("fin");else renderFin()}else if(d.pay&&!t.closest("#dlg"))payDlg(d.pay);else if(d.fq)finQuoteDlg(d.fq)});
$("f-search").addEventListener("input",renderFin);$("f-rel").addEventListener("click",relDlg);$("f-month").addEventListener("change",renderFin);["f-prev","f-next"].forEach(function(id,k){$(id).addEventListener("click",function(){var mi=$("f-month");mi.value=addMonths(mi.value+"-01",k?1:-1).slice(0,7);renderFin()})});
