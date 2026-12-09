/* ===== PDFs: tipo de documento (Orçamento / Pedido concluído / Recibo) e só campos preenchidos ===== */
function DOCT(){var e=$("dtipo"),v=e?e.value:"orc",T={orc:{t:"ORÇAMENTO",n:"Orçamento",file:"Orcamento"},ped:{t:"PEDIDO CONCLUÍDO",n:"Pedido concluído",file:"Pedido-concluido"},rec:{t:"RECIBO",n:"Recibo",file:"Recibo"}};if(!T[v]){v="orc";if(e)e.value=v}var o=T[v];o.k=v;return o}
var EXU=["","um","dois","três","quatro","cinco","seis","sete","oito","nove","dez","onze","doze","treze","catorze","quinze","dezesseis","dezessete","dezoito","dezenove"],EXD=["","","vinte","trinta","quarenta","cinquenta","sessenta","setenta","oitenta","noventa"],EXC=["","cento","duzentos","trezentos","quatrocentos","quinhentos","seiscentos","setecentos","oitocentos","novecentos"];
function ex3(n){if(n===100)return"cem";var c=Math.floor(n/100),r=n%100,p=[];if(c)p.push(EXC[c]);if(r)p.push(r<20?EXU[r]:EXD[Math.floor(r/10)]+(r%10?" e "+EXU[r%10]:""));return p.join(" e ")}
function extenso(v){var t=Math.round(Math.abs(v)*100),r=Math.floor(t/100),c=t%100,g=[[Math.floor(r/1e6),1],[Math.floor(r%1e6/1000),2],[r%1000,3]],s="";
 g.forEach(function(x){var n=x[0];if(!n)return;var w=x[1]===1?(n===1?"um milhão":ex3(n)+" milhões"):x[1]===2?(n===1?"mil":ex3(n)+" mil"):ex3(n);s+=s?((n<100||n%100===0)?" e ":" ")+w:w});
 if(r)s+=r===1?" real":(r%1e6===0?" de reais":" reais");
 if(c)s+=(r?" e ":"")+ex3(c)+(c===1?" centavo":" centavos");
 return s||"zero real"}
function pdfSimples(r){
 var d=Doc(420,595,true),dt=DOCT(),pi=payInfo(r),cl=$("cli").value.trim(),fn=$("fone").value.trim(),BL="#2f5f8f",LN="#2f66a0",FL="#cddaea",IK="#223f5c",y=110,cw=[62,186,36,80],xs=[28],rows=[];
 d.text("OÁSIS VIDRAÇARIA",28,56,22,1,"#2b6396");d.text(dt.t,31,72,11,1,BL);
 if(jb())d.img(312,24,80,80);
 var info=[];if(cl)info.push("Cliente: "+cl);if(fn)info.push("Fone: "+fn);info.push("Data: "+HOJE);
 info.forEach(function(a){d.fill(28,y,364,24,FL,null,0,8);d.text(wrap(a,340,10.5,0)[0],40,y+16,10.5,0,BL);y+=30});
 y+=6;cw.forEach(function(w,i){xs.push(xs[i]+w)});
 d.fill(28,y,364,20,FL,LN,1);["Quantidade","Produto","Cód","Total R$"].forEach(function(t,i){d.text(t,xs[i]+cw[i]/2,y+13.5,8.5,1,BL,"c")});
 y+=20;
 items.forEach(function(it){rows.push([String(it.q),desc(it).replace(/ — qtd \d+$/,""),calc(it,C).venda,icoOf(it)])});
 FX.forEach(function(x){rows.push([String(x.q),x.d,fxT(x)])});
 if(r.tp)rows.push(["","Transporte",r.tp]);if(r.dsc)rows.push(["",dscLbl(r),-r.dsc]);
 rows.forEach(function(x){var ic=x[3],L=wrap(x[1],cw[1]-10-(ic?30:0),8.5,0),h=Math.max(ic?30:22,L.length*10+8),k;
  for(k=0;k<4;k++)d.fill(xs[k],y,cw[k],h,null,LN,1);
  d.text(x[0],xs[0]+cw[0]/2,y+h/2+3,8.5,0,IK,"c");L.forEach(function(t,i){d.text(t,xs[1]+5+(ic?30:0),y+(h-L.length*10)/2+8+i*10,8.5,0,IK)});if(ic)ico(d,ic,xs[1]+4,y+(h-24)/2,24,24);d.text(m2(x[2]),xs[3]+cw[3]-6,y+h/2+3,8.5,0,IK,"r");
  y+=h});
 y+=14;d.fill(28,y,364,28,FL,null,0,10);d.text(dt.k==="rec"?"VALOR RECEBIDO:":"VALOR TOTAL:",40,y+19,12,1,BL);d.text(brl(dt.k==="rec"&&pi.av?pi.av:r.T),380,y+19,12,1,BL,"r");y+=42;
 var cnd=$("fcon").value.trim();if(cnd||pi.fp){wrap(cnd?"Condições: "+cnd+(pi.fp&&cnd.toLowerCase().indexOf(pi.fp.toLowerCase())<0?" ("+pi.fp+")":""):"Forma de pagamento: "+pi.fp,364,9.5,1).forEach(function(t){d.text(t,28,y+10,9.5,1,BL);y+=13});y+=9}
 var ol=svcPdf();if(pi.av&&dt.k!=="rec")ol.push(["À vista ("+C.p.avista+"% de desconto): "+brl(pi.av),1]);if(r.pend&&dt.k==="orc")ol.push(["* Valores sujeitos a confirmação.",0]);
 if(ol.length){var OL=[];ol.forEach(function(o){wrap(o[0],346,8.5,o[1]).forEach(function(t){OL.push([t,o[1]])})});var oh=OL.length*11+26;
  d.fill(28,y,364,oh,null,FL,1);d.text("Observações:",36,y+13,8.5,1,BL);OL.forEach(function(o,i){d.text(o[0],36,y+27+i*11,8.5,o[1],BL)});y+=oh+12}
 if(dt.k==="rec"){var v=dt.k==="rec"&&pi.av?pi.av:r.T;
  wrap("Recebemos"+(cl?" de "+cl:"")+" a importância de "+brl(v)+" ("+extenso(v)+"), referente aos produtos e serviços descritos acima.",364,9.5,0).forEach(function(t){d.text(t,28,y+10,9.5,0,IK);y+=13});y+=6}
 if(dt.k==="ped"){wrap("Produtos e serviços acima entregues, instalados e conferidos.",364,9.5,0).forEach(function(t){d.text(t,28,y+10,9.5,0,IK);y+=13});y+=6}
 if(dt.k!=="orc"){y+=34;d.ln(110,y,310,y,"#8a8a8a",0.7);d.text(dt.k==="rec"?"Oásis Vidros":"Assinatura do cliente",210,y+12,8.5,0,IK,"c");d.text(HOJE,210,y+24,8,0,"#777777","c");y+=30}
 y+=24;d.text("CNPJ: "+EMP.cnpj,210,y,10.5,1,BL,"c");d.text("CONTATO: "+EMP.tel,210,y+16,10.5,1,BL,"c");
 return d.finish()}
function pdfFormal(r){
 var d=Doc(595,842,false),dt=DOCT(),M=46,W=503,y=0,pi=payInfo(r),IK="#1a1a1a",SL="#3a3a4a",sum=0,c1=[149,130,50,80,94];
 function V(i){return $(i).value.trim()}
 function foot(){d.ln(69,796,525,796,"#8a8a8a",0.7);d.text(dt.k==="rec"?"Oásis Vidros — "+HOJE:"*Assinatura de conclusão",259,808,6.5,1,IK,"c");d.text("Oásis",525,810,12,1,"#9a9a9a","r")}
 function top(){d.fill(10,18,558,4,"#57bb8a",null,0);y=48}
 function ens(h){if(y+h>770){foot();d.page();top()}}
 function trow(w,c,a,o){o=o||{};var sz=o.sz||9,L=c.map(function(t,i){return wrap(String(t),w[i]-12-(i===0&&o.ic?34:0),sz,o.b)}),n=Math.max.apply(null,L.map(function(z){return z.length})),h=Math.max(o.h||34,n*(sz+3)+14),x=M;ens(h);
  c.forEach(function(t,i){d.fill(x,y,w[i],h,null,IK,1);L[i].forEach(function(s,k){d.text(s,a[i]==="r"?x+w[i]-6:a[i]==="c"?x+w[i]/2:x+6+(i===0&&o.ic?34:0),y+h/2-((L[i].length-1)*(sz+3))/2+sz*0.35+k*(sz+3),sz,o.b,o.col||IK,a[i])});x+=w[i]});if(o.ic)ico(d,o.ic,M+5,y+(h-28)/2,28,28);y+=h}
 function para(t,sz,b){wrap(t,W,sz||10,b).forEach(function(s){ens(15);d.text(s,M,y+11,sz||10,b,IK);y+=15})}
 top();
 d.fill(M,y,210,84,null,IK,1);
 ["CNPJ: "+EMP.cnpj,"Instagram: "+EMP.ig,"Telefone: "+EMP.tel].forEach(function(t,i){d.text(t,M+9,y+27+i*18,11,1,IK)});
 if(jb())d.img(M+W-112,y-4,112,112);
 y+=132;
 // só os campos preenchidos, em duas colunas
 var F=[["Cliente:",V("cli")],["Telefone:",V("fone")],["Endereço:",V("fend")],["Bairro:",V("fbai")],["Cidade:",V("fcid")],["CEP:",V("fcep")],["Condições:",V("fcon")],["E-mail:",V("fmail")],["Vendedor:",V("fven")],["Frete por Conta:",V("ffpc")]].filter(function(p){return p[1]});
 if(F.length){var nr=Math.ceil(F.length/2),bh0=nr*15+17;
  d.fill(M,y,W,bh0,null,IK,1);
  F.forEach(function(p,i){var cx=i%2?M+W/2+4:M+9,yy=y+20+Math.floor(i/2)*15,lw=tw(p[0],10,1)+4;d.text(p[0],cx,yy,10,1,IK);d.text(cut(p[1],W/2-22-lw,10),cx+lw,yy,10,0,IK)});
  y+=bh0+34}else y+=8;
 d.text(dt.t,M,y,21,1,SL);d.text("Data: "+HOJE,M+W,y,10,0,SL,"r");y+=14;
 trow(c1,["PRODUTOS E SERVIÇOS","DESCRIÇÃO","Qt","VALOR\nUNITÁRIO","VALOR TOTAL"],["l","l","l","l","l"],{b:1,col:SL,sz:9.5,h:40});
 items.forEach(function(it){var o=calc(it,C),p=desc(it).replace(/ — qtd \d+$/,"").split(" — "),q=String(it.q);sum+=o.venda;
  trow(c1,[p[0],p.slice(1).join("\n"),q.length<2?"0"+q:q,brl(R2(o.venda/it.q)),brl(o.venda)],["l","l","c","r","r"],{ic:icoOf(it),h:40})});
 FX.forEach(function(x){var q=String(x.q),p=x.d.split(" — ");sum+=fxT(x);trow(c1,[p[0],p.slice(1).join("\n"),q.length<2?"0"+q:q,brl(x.v),brl(fxT(x))],["l","l","c","r","r"],{h:34})});
 if(r.tp){sum+=r.tp;trow(c1,["Transporte","","","",brl(r.tp)],["l","l","c","r","r"],{h:34})}
 sum=R2(sum);y+=28;
 var fre=nm(V("ffre")),out=nm(V("fouv")),ts=R2(sum+fre+out),od=r.dsc||0,base=R2(ts-od),dsc=pi.av?R2(base*C.p.avista/100):0,tf=R2(base-dsc);
 // só as caixas com valor; TOTAL FINAL sempre aparece
 var B=[];if(fre)B.push(["FRETE",brl(fre)]);if(out)B.push(["OUTROS(CÓD)",brl(out)]);
 if(od&&dsc)B.push(["DESCONTOS",(r.dscP?fm(r.dscP)+"%":"")+(r.dscP?" + ":"")+"à vista "+C.p.avista+"%\n- "+brl(R2(od+dsc))]);else if(od)B.push(["DESCONTO",(r.dscP?fm(r.dscP)+"%\n":"")+"- "+brl(od)]);else if(dsc)B.push(["DESCONTO","À vista ("+C.p.avista+"%)\n- "+brl(dsc)]);
 if(od||dsc)B.push(["TOTAL SEM DESCONTO",brl(ts)]);
 B.push([dt.k==="rec"?"VALOR RECEBIDO":"TOTAL FINAL",brl(tf)]);
 var bw=B.length===1?200:W/B.length,bx0=B.length===1?M+W-bw:M,last=B.length-1;
 var LL=B.map(function(b){return wrap(b[0],bw-10,7.5,1)}),VL=B.map(function(b,i){return wrap(b[1],bw-10,9.5,i===last)}),bh=Math.max(54,Math.max.apply(null,LL.map(function(z,i){return z.length*9+VL[i].length*12+22})));
 ens(bh);var x=bx0;
 B.forEach(function(b,i){d.fill(x,y,bw,bh,null,IK,1);LL[i].forEach(function(s,k){d.text(s,x+5,y+13+k*9,7.5,1,IK)});VL[i].forEach(function(s,k){d.text(s,x+5,y+13+LL[i].length*9+9+k*12,9.5,i===last,IK)});x+=bw});
 y+=bh;
 var sv2=svcTxt();if(sv2.length){y+=12;sv2.forEach(function(s){wrap(s,W,9.5,0).forEach(function(t){ens(14);d.text(t,M,y+10,9.5,0,IK);y+=13})})}
 if(pi.fp&&!V("fcon")){y+=6;para("Forma de pagamento: "+pi.fp,9.5,0)}
 if(r.pend&&dt.k==="orc"){y+=8;ens(14);d.text("* Valores sujeitos a confirmação.",M,y+8,8.5,0,"#555555")}
 if(dt.k==="rec"){y+=22;para("Recebemos"+(V("cli")?" de "+V("cli"):"")+" a importância de "+brl(tf)+" ("+extenso(tf)+"), referente aos produtos e serviços descritos acima."+(V("fcon")||pi.fp?" Pagamento: "+(V("fcon")||pi.fp)+".":""));
  y+=8;para((V("fcid")?V("fcid")+", ":"")+HOJE+".");
  y+=40;ens(30);d.ln(M+120,y,M+W-120,y,"#8a8a8a",0.7);d.text("Oásis Vidros — CNPJ "+EMP.cnpj,M+W/2,y+12,8.5,0,IK,"c");y+=20}
 if(dt.k==="ped"){y+=22;para("Declaro que recebi os produtos e serviços descritos acima, instalados e em perfeito estado.");
  y+=36;ens(30);d.ln(M+120,y,M+W-120,y,"#8a8a8a",0.7);d.text("Assinatura do cliente"+(V("cli")?" — "+V("cli"):""),M+W/2,y+12,8.5,0,IK,"c");y+=20}
 foot();return d.finish()}
/* ---------- Serviços para o PDF (sem cálculo): linhas livres com descrição, quantidade e valor ---------- */
var FX=[];
function fxT(x){return R2((x.q||1)*(x.v||0))}
function fxSum(){return R2(FX.reduce(function(s,x){return s+fxT(x)},0))}
function fxNum(v){v=String(v==null?"":v).replace(/[^\d.,]/g,"");if(v.indexOf(",")>-1)v=v.replace(/\./g,"").replace(",",".");else if(/^\d{1,3}(\.\d{3})+$/.test(v))v=v.replace(/\./g,"");var n=parseFloat(v);return isNaN(n)||n<0?0:Math.min(R2(n),1e6)}
function fxVal(v){return v?v.toLocaleString("pt-BR",{minimumFractionDigits:2,maximumFractionDigits:2}):""}
function fxTxt(b){var n=items.length;return FX.map(function(x,i){return(n+i+1)+") "+x.d+(x.q>1?" — "+x.q+" × "+brl(x.v):"")+"\n   "+(b?"*":"")+brl(fxT(x))+(b?"*":"")+"\n"}).join("")}
function fxClean(L){return(L||[]).map(function(x){return{d:String(x.d||"").replace(/\s+/g," ").trim().slice(0,160),q:Math.max(1,Math.min(999,Math.round(+x.q)||1)),v:fxNum(typeof x.v==="number"?String(x.v).replace(".",","):x.v)}}).filter(function(x){return x.d}).slice(0,40)}
/* sem IA: uma linha por serviço; quantidade no começo ("2 espelhos") e valor no fim ou com R$ */
function fxParse(txt){var out=[];String(txt||"").split(/\n|;/).forEach(function(s){s=s.replace(/\s+/g," ").trim();if(!s)return;var q=1,v=0,m,cada=/\bcada\b/i.test(s);
  m=s.match(/R\$\s*(\d[\d.]*(?:,\d{1,2})?)/i);
  if(!m){m=s.match(/(\d[\d.]*(?:,\d{1,2})?)\s*(?:reais|cada|a unidade|unid\.?)?\s*$/i);var pre=m?s.slice(0,m.index):"";if(m&&(!/\S\s*$/.test(pre)||/(^|\s)[x×]\s*$/i.test(pre)||/[\d.,x×]$/i.test(pre)||fxNum(m[1])<5))m=null}
  if(m){v=fxNum(m[1]);s=s.slice(0,m.index)+" "+s.slice(m.index+m[0].length)}
  m=s.match(/^(\d{1,3})\s*(?:x|un\.?|unid\w*|p[cç]\w*)?\s+(?=[^\d\s])/i);if(m){q=+m[1]||1;s=s.slice(m[0].length)}
  s=s.replace(/\bcada\b/ig," ").replace(/\b(por|=)\s*$/i,"").replace(/[\s\-–:=,]+$/,"").replace(/^[\s\-–•*:]+/,"").replace(/\s+/g," ").trim();
  if(!s)return;if(q>1&&v&&!cada)v=R2(v/q);out.push({d:s.charAt(0).toUpperCase()+s.slice(1),q:q,v:v})});return out}
function fxMsg(t,err){var e=$("fx-msg");if(!e)return;e.textContent=t||"";e.className="note"+(err?" fx-err":"")}
function fxRender(){var el=$("fx-list");if(!el)return;
 el.innerHTML=FX.length?FX.map(function(x,i){return'<div class="fx-row'+(x.v?"":" nov")+'" data-fx="'+i+'"><div class="fx-top"><span class="fx-n">'+(i+1)+'</span><textarea class="fx-d" rows="1" maxlength="160" aria-label="Descrição do serviço '+(i+1)+'">'+esc(x.d)+'</textarea><button type="button" class="fx-x" aria-label="Remover serviço '+(i+1)+'" title="Remover">×</button></div>'+
  '<div class="fx-nums"><label>Qtd<input class="fx-q" inputmode="numeric" value="'+x.q+'"></label><label>Valor de cada (R$)<input class="fx-v" inputmode="decimal" placeholder="0,00" value="'+fxVal(x.v)+'"></label><span class="fx-t">'+brl(fxT(x))+"</span></div></div>"}).join("")+'<div class="tot fx-sum"><span>Total dos serviços</span><span id="fx-sum">'+brl(fxSum())+"</span></div>":"";
 el.querySelectorAll(".fx-d").forEach(fxGrow);if($("fx-gen"))$("fx-gen").hidden=!FX.length;fxWarn()}
function fxGrow(t){t.style.height="auto";t.style.height=t.scrollHeight+2+"px"}
function fxWarn(){var z=FX.filter(function(x){return!x.v}).length;if(z)fxMsg("⚠️ "+(z===1?"1 linha está":z+" linhas estão")+" sem valor. Preencha o valor de cada serviço.",1);else if($("fx-msg")&&/sem valor/.test($("fx-msg").textContent))fxMsg("")}
function fxAdd(L){L=fxClean(L);if(!L.length)return 0;FX=FX.concat(L).slice(0,40);fxRender();render();return L.length}
/* dados do documento (cliente, endereço, condições, tipo): a IA devolve em "doc"; sem IA, só linhas com rótulo ("Cliente: Maria") */
var FXF={cliente:["Cliente",["cli","fcli"]],telefone:["Telefone",["fone","ftel"]],endereco:["Endereço",["fend"]],bairro:["Bairro",["fbai"]],cidade:["Cidade",["fcid"]],cep:["CEP",["fcep"]],email:["E-mail",["fmail"]],condicoes:["Condições",["fcon"]]};
var FXT={orc:"Orçamento",ped:"Pedido concluído",rec:"Recibo"},FXP={pix:"PIX",dinheiro:"Dinheiro",cartao:"Cartão"};
function fxApplyDoc(d){var got=[];if(!d)return got;
 Object.keys(FXF).forEach(function(k){var v=String(d[k]||"").replace(/\s+/g," ").trim();if(!v)return;FXF[k][1].forEach(function(id){var e=$(id);if(e){e.value=v.slice(0,160);if(id==="cli"){e.dispatchEvent(new Event("input",{bubbles:true}));e.dispatchEvent(new Event("change",{bubbles:true}))}}});got.push(FXF[k][0])});
 /* o cadastro do cliente pode ter preenchido o endereço: o que veio no texto vale mais */
 ["endereco","bairro","cidade","cep","email"].forEach(function(k){if(d[k])$(FXF[k][1][0]).value=String(d[k]).trim().slice(0,160)});
 if(FXP[d.pagamento]&&$("pg")){$("pg").value=FXP[d.pagamento];got.push("Pagamento ("+FXP[d.pagamento]+")")}
 if(FXT[d.tipo]&&$("dtipo")){$("dtipo").value=d.tipo;$("dtipo").dispatchEvent(new Event("change",{bubbles:true}));got.push("Tipo: "+FXT[d.tipo])}
 if(got.length)render();return got}
function fxParseDoc(txt){var d={},rest=[],K={cliente:/^(cliente|nome)/i,telefone:/^(telefone|fone|cel(ular)?|whats(app)?|contato)/i,endereco:/^(endere[cç]o|end\.?|rua)/i,bairro:/^bairro/i,cidade:/^cidade/i,cep:/^cep/i,email:/^e-?mail/i,condicoes:/^(condi[cç](ão|ao|ões|oes)|pagamento|forma de pagamento|pgto)/i};
 String(txt||"").split(/\n/).forEach(function(l){var t=l.trim(),m=t.match(/^([^:]{2,25}):\s*(.+)$/),hit=false;
  if(m)Object.keys(K).forEach(function(k){if(!hit&&K[k].test(m[1].trim())){d[k]=m[2].trim();hit=true}});
  if(!hit&&/^(recibo|pedido conclu[ií]do|or[cç]amento)\b[\s.:!]*$/i.test(t)){hit=true}
  if(!hit)rest.push(l)});
 var all=String(txt||"");if(/\brecibo\b/i.test(all))d.tipo="rec";else if(/pedido conclu|servi[cç]o conclu/i.test(all))d.tipo="ped";
 var c=all.match(/(\d{1,2})\s*x\s*(?:no|em|de|sem juros no)?\s*cart[ãa]o/i);if(c){if(!d.condicoes)d.condicoes="Cartão de crédito em "+c[1]+"x";d.pagamento="cartao"}
 else if(/\bpix\b/i.test(all))d.pagamento="pix";else if(/\bdinheiro\b/i.test(all))d.pagamento="dinheiro";else if(/cart[ãa]o/i.test(all))d.pagamento="cartao";
 return{doc:d,rest:rest.join("\n")}}
function fxDone(n,got,how){$("fx-txt").value="";var p=[];if(n)p.push(n+(n===1?" serviço adicionado":" serviços adicionados"));if(got.length)p.push("preenchi "+got.join(", "));
 if(!p.length){fxMsg("Não encontrei serviços nem dados neste texto.",1);return}
 var z=FX.filter(function(x){return!x.v}).length;fxMsg((z?"⚠️ ":"✅ ")+p.join(" e ")+how+"."+(z?" "+(z===1?"1 linha está":z+" linhas estão")+" sem valor.":" Confira e gere o PDF."),!!z);
 var g=$("fx-gen");if(g)g.hidden=false}
function fxLocal(t,how){var P=fxParseDoc(t);fxDone(fxAdd(fxParse(P.rest)),fxApplyDoc(P.doc),how)}
var _renderFx=render;render=function(){var r=_renderFx(),f=fxSum();r.fx=f;
 if(FX.length){r.T=R2(r.T+f);$("tt").textContent=brl(r.T);var n=items.length,h=FX.map(function(x,i){return'<div class="it fx-it"><div class="r"><span>'+(n+i+1)+". "+esc(x.d)+(x.q>1?" — "+x.q+" × "+esc(brl(x.v)):"")+' <small class="fx-tag">sem cálculo</small></span><span>'+brl(fxT(x))+"</span></div></div>"}).join("");
  $("its").innerHTML=(n?$("its").innerHTML:"")+h}
 return r};
(function(){var L=$("fx-list");if(!L)return;
 L.addEventListener("input",function(e){var row=e.target.closest("[data-fx]");if(!row)return;var x=FX[+row.getAttribute("data-fx")];if(!x)return;
  if(e.target.classList.contains("fx-d")){if(/[\r\n]/.test(e.target.value))e.target.value=e.target.value.replace(/[\r\n]+/g," ");x.d=e.target.value.slice(0,160);fxGrow(e.target)}
  if(e.target.classList.contains("fx-q")){var q=e.target.value.replace(/\D/g,"").slice(0,3);if(q!==e.target.value)e.target.value=q;x.q=Math.max(1,+q||1)}
  if(e.target.classList.contains("fx-v")){var v=e.target.value.replace(/[^\d.,]/g,"");if(v!==e.target.value)e.target.value=v;x.v=fxNum(v)}
  row.querySelector(".fx-t").textContent=brl(fxT(x));row.classList.toggle("nov",!x.v);$("fx-sum").textContent=brl(fxSum());fxWarn();render()});
 L.addEventListener("change",function(e){if(e.target.classList.contains("fx-d")){var i=+e.target.closest("[data-fx]").getAttribute("data-fx");if(FX[i]&&!FX[i].d.trim()){FX.splice(i,1);fxRender();render()}}
  if(e.target.classList.contains("fx-v")){var x=FX[+e.target.closest("[data-fx]").getAttribute("data-fx")];if(x)e.target.value=fxVal(x.v)}});
 L.addEventListener("click",function(e){var b=e.target.closest(".fx-x");if(!b)return;var i=+b.closest("[data-fx]").getAttribute("data-fx");FX.splice(i,1);fxRender();render();fxMsg(FX.length?"Serviço removido.":"")});
 $("fx-add").onclick=function(){var t=$("fx-txt").value.trim();
  if(!t){FX.push({d:"Serviço",q:1,v:0});fxRender();render();var r=L.querySelectorAll(".fx-d"),i=r[r.length-1];if(i){i.focus();i.select()}return}
  fxLocal(t,"")};
 $("fx-ai").onclick=function(){var t=$("fx-txt").value.trim(),b=this;if(!t){fxMsg("Escreva ou cole os serviços no campo acima.",1);$("fx-txt").focus();return}
  if(typeof api!=="function"||(typeof ONLINE!=="undefined"&&!ONLINE)){fxLocal(t," (sem internet: organizei do jeito simples)");return}
  b.disabled=true;var o=b.textContent;b.textContent="⏳ Organizando…";fxMsg("");
  api("/api/ai/lines","POST",{text:t}).then(function(r){fxDone(fxAdd(r.linhas),fxApplyDoc(r.doc)," pela IA")},
   function(e){fxLocal(t," (a IA não respondeu: organizei do jeito simples, confira)")}).then(function(){b.disabled=false;b.textContent=o})};
 $("fx-gf").onclick=function(){makePdf("formal","fx-gf")};$("fx-gs").onclick=function(){makePdf("simples","fx-gs")}})();
/* ---------- Desconto do orçamento (card 🏷️): calcula sozinho a cada mudança ---------- */
function dscLbl(r){return"Desconto"+(r.dscP?" ("+fm(r.dscP)+"%)":"")}
function dscType(){var t=$("dst").value;return t==="R$"?"R$":"%"}
var _render0=render;render=function(){var r=_render0(),v=nm($("dsv").value),pc=dscType()==="%",sub=r.T,d=0,info=$("dsc-info"),card=$("dsc-card"),msg="";
 if(!(v>0))v=0;
 if(pc&&v>100){msg="O desconto não pode passar de 100%.";v=0}
 if(!pc&&v>sub&&sub>0){msg="O desconto é maior que o total ("+brl(sub)+").";v=0}
 d=v?R2(pc?sub*v/100:v):0;if(d>sub)d=sub;
 r.sub=sub;r.dsc=d;r.dscP=pc&&d?v:0;r.T=R2(sub-d);
 $("tt").textContent=brl(r.T);
 document.querySelectorAll("#dsc-card [data-dst]").forEach(function(b){var on=b.getAttribute("data-dst")===dscType();b.classList.toggle("on",on);b.setAttribute("aria-pressed",on?"true":"false")});
 card.classList.toggle("has",d>0);
 info.className="dsc-info"+(msg?" err":"");
 info.innerHTML=msg?esc(msg):d>0?'<span>Sem desconto: <s>'+brl(sub)+'</s></span><span class="dsc-v">− '+brl(d)+(pc?"":" ("+fm(R2(d/sub*100))+"%)")+"</span>":"";
 if(typeof pdfSum==="function")pdfSum(r);
 return r};
(function(){var i=$("dsv");if(!i)return;
 i.addEventListener("input",function(){var v=i.value.replace(/[^\d.,]/g,"");if(v!==i.value)i.value=v;render()});
 document.querySelectorAll("#dsc-card [data-dst]").forEach(function(b){b.onclick=function(){$("dst").value=b.getAttribute("data-dst");render();i.focus()}});
 $("novo").addEventListener("click",function(){if(!items.length){i.value="";$("dst").value="%";render()}})})();
