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
 if(r.tp)rows.push(["","Transporte",r.tp]);if(r.dsc)rows.push(["",dscLbl(r),-r.dsc]);
 rows.forEach(function(x){var ic=x[3],L=wrap(x[1],cw[1]-10-(ic?30:0),8.5,0),h=Math.max(ic?30:22,L.length*10+8),k;
  for(k=0;k<4;k++)d.fill(xs[k],y,cw[k],h,null,LN,1);
  d.text(x[0],xs[0]+cw[0]/2,y+h/2+3,8.5,0,IK,"c");L.forEach(function(t,i){d.text(t,xs[1]+5+(ic?30:0),y+(h-L.length*10)/2+8+i*10,8.5,0,IK)});if(ic)ico(d,ic,xs[1]+4,y+(h-24)/2,24,24);d.text(m2(x[2]),xs[3]+cw[3]-6,y+h/2+3,8.5,0,IK,"r");
  y+=h});
 y+=14;d.fill(28,y,364,28,FL,null,0,10);d.text(dt.k==="rec"?"VALOR RECEBIDO:":"VALOR TOTAL:",40,y+19,12,1,BL);d.text(brl(dt.k==="rec"&&pi.av?pi.av:r.T),380,y+19,12,1,BL,"r");y+=42;
 if(pi.fp){d.text("Forma de pagamento: "+pi.fp,28,y+10,9.5,1,BL);y+=22}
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
 return r};
(function(){var i=$("dsv");if(!i)return;
 i.addEventListener("input",function(){var v=i.value.replace(/[^\d.,]/g,"");if(v!==i.value)i.value=v;render()});
 document.querySelectorAll("#dsc-card [data-dst]").forEach(function(b){b.onclick=function(){$("dst").value=b.getAttribute("data-dst");render();i.focus()}});
 $("novo").addEventListener("click",function(){if(!items.length){i.value="";$("dst").value="%";render()}})})();
