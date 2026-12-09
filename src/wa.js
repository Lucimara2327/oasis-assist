/* ===================== WhatsApp (Meta, modo coexistência) =====================
   O assistente só lê: conversas, quem está aguardando resposta e os clientes.
   Responder é sempre pelo app WhatsApp Business (grátis). */
var WA={threads:[],connected:null,last_event:null,loaded:0,busy:false,filter:"pend",q:""};
function waPend(t){return t.last_in_ts>Math.max(t.last_out_ts||0,t.done_ts||0)}
function waFmtPhone(d){d=dig(d);var n=d.length>=12&&d.indexOf("55")===0?d.slice(2):d;return n.length===11?"("+n.slice(0,2)+") "+n.slice(2,7)+"-"+n.slice(7):n.length===10?"("+n.slice(0,2)+") "+n.slice(2,6)+"-"+n.slice(6):"+"+d}
function waName(t){var c=t.client_id&&DB&&DB.clients[t.client_id];return(c&&!c.deleted&&c.name)||t.client_name||t.saved_name||t.name||waFmtPhone(t.phone)}
function waWhen(ms){if(!ms)return"";var d=new Date(ms),o={timeZone:TZ},hoje=new Date().toLocaleDateString("pt-BR",o);
 return d.toLocaleDateString("pt-BR",o)===hoje?d.toLocaleTimeString("pt-BR",{timeZone:TZ,hour:"2-digit",minute:"2-digit"}):d.toLocaleDateString("pt-BR",{timeZone:TZ,day:"2-digit",month:"2-digit"})}
function waLoad(force){if(!ME||!ONLINE||WA.busy)return Promise.resolve();if(!force&&Date.now()-WA.loaded<20000)return Promise.resolve();
 WA.busy=true;return api("/api/wa/threads").then(function(r){WA.threads=r.threads||[];WA.connected=r.connected;WA.can_send=!!r.can_send;WA.last_event=r.last_event;WA.loaded=Date.now();
  if(WA.threads.some(function(t){return t.client_id&&!DB.clients[t.client_id]}))syncNow().catch(function(){});
  waBadges();if(VIEW==="wa")renderWA();if(VIEW==="home")renderHomeWA()},function(){}).then(function(){WA.busy=false})}
function waTick(){if(VIEW==="wa"||VIEW==="home")waLoad(false)}
setInterval(function(){if(document.visibilityState==="visible")waLoad(VIEW==="wa")},45000);
document.addEventListener("visibilitychange",function(){if(document.visibilityState==="visible")waLoad(false)});
function waBadges(){var n=WA.threads.filter(waPend).length;document.querySelectorAll("[data-wa-n]").forEach(function(e){e.textContent=n?String(n):"";e.hidden=!n})}

function renderWA(){var el=$("wa-list");if(!el)return;
 if(WA.connected===null){el.innerHTML='<p class="empty">Carregando…</p>';waLoad(true);return}
 $("wa-off").hidden=!!WA.connected;$("wa-on").hidden=!WA.connected;
 var tb=$("wa-tplbar");if(tb)tb.hidden=!WA.can_send;var tp=$("wa-tpls");if(tp)tp.hidden=!WA.can_send||ME.role!=="owner";
 if(!WA.connected){$("wa-off-txt").innerHTML=ME.role==="owner"?'Para ligar, vá em <a href="#/settings" data-v="settings">Ajustes → WhatsApp</a> e siga os passos.':"Um administrador precisa ligar o WhatsApp em Ajustes.";return}
 var q=normS(WA.q),P=WA.threads.filter(waPend),L=(WA.filter==="pend"?P:WA.threads).filter(function(t){return!q||normS(waName(t)+" "+t.phone+" "+(t.last_body||"")).indexOf(q)>=0});
 $("wa-chips").innerHTML=[["all","Todas ("+WA.threads.length+")"],["pend","Aguardando resposta ("+P.length+")"]].map(function(c){return'<button data-waf="'+c[0]+'"'+(WA.filter===c[0]?' class="on"':"")+">"+c[1]+"</button>"}).join("");
 $("wa-status").textContent=WA.last_event?"Última mensagem recebida: "+new Date(WA.last_event).toLocaleString("pt-BR",{timeZone:TZ,dateStyle:"short",timeStyle:"short"}):"Ligado. Aguardando a primeira mensagem…";
 el.innerHTML=L.length?L.map(waRow).join(""):'<p class="empty">'+(WA.filter==="pend"?"Nenhuma conversa aguardando resposta. 🎉":"Nenhuma conversa ainda.")+"</p>"}
function waRow(t){var p=waPend(t),out=t.last_dir==="out";return'<div class="row wa-row'+(p?" pend":"")+'" data-wa="'+esc(t.phone)+'">'+waAv(t)+'<div class="main"><div class="wa-l1"><span class="t1">'+esc(waName(t))+'</span><span class="wa-tm'+(p?" on":"")+'">'+waWhen(t.last_ts)+'</span></div><div class="wa-l2"><span class="t2">'+(out?'<svg class="wa-tick" viewBox="0 0 24 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-label="enviada"><path d="m1 8 4 4 8-9M9 12l1 1 9-10"/></svg>':"")+esc((t.last_body||"").slice(0,90))+"</span>"+(p?'<span class="wa-un" aria-label="aguardando resposta">'+(t.unread?t.unread:"")+"</span>":"")+"</div></div></div>"}
function renderHomeWA(){if(VIEW==="home")renderHome()}

/* ---------- conversa (estilo WhatsApp) ---------- */
function waIni(t){var n=waName(t).replace(/[^A-Za-zÀ-ÿ0-9 ]/g," ").trim().split(/\s+/);return /^\d/.test(n[0]||"")?"#":((n[0]||"?")[0]+(n.length>1?n[n.length-1][0]:"")).toUpperCase()}
function waHue(ph){var h=0;String(ph).split("").forEach(function(c){h=(h*31+c.charCodeAt(0))%360});return h}
function waAv(t,cls){return'<span class="wa-av'+(cls?" "+cls:"")+'" style="--h:'+waHue(t.phone)+'" aria-hidden="true">'+esc(waIni(t))+"</span>"}
function waDay(ms){var o={timeZone:TZ},d=new Date(ms).toLocaleDateString("pt-BR",o),h=new Date().toLocaleDateString("pt-BR",o),on=new Date(Date.now()-864e5).toLocaleDateString("pt-BR",o);
 return d===h?"Hoje":d===on?"Ontem":new Date(ms).toLocaleDateString("pt-BR",{timeZone:TZ,weekday:"short",day:"2-digit",month:"short"})}
function waHM(ms){return new Date(ms).toLocaleTimeString("pt-BR",{timeZone:TZ,hour:"2-digit",minute:"2-digit"})}
function waPic(m){if(!m.media||(m.type!=="image"&&m.type!=="sticker"))return"";var cap=String(m.body||"").replace(/^📷 Foto:? ?/,"");
 return{h:'<button type="button" class="wa-pic'+(m.type==="sticker"?" stk":"")+'" data-pic="'+esc(m.id)+'" aria-label="Abrir foto"><img src="/api/wa/media/'+encodeURIComponent(m.id)+'" alt="'+(m.type==="sticker"?"Figurinha":"Foto enviada")+'" loading="lazy" decoding="async"></button>',cap:cap}}
var WA_UNSUP="⚠️ Tipo de mensagem que o WhatsApp não entrega para sistemas (ex.: figurinha animada com som, enquete, visualização única). Veja no celular da loja.";
function waMediaUrl(id){return"/api/wa/media/"+encodeURIComponent(id)}
/* áudio, vídeo e documento (foto fica em waPic) */
function waMed(m){if(!m.media)return"";var t=m.type,b=String(m.body||"");
 if(t==="audio"||t==="voice")return{h:'<div class="wa-aud" data-aud="'+esc(m.id)+'"><button type="button" class="pl" aria-label="Tocar áudio">▶</button><input type="range" class="sk" min="0" max="1000" value="0" step="1" aria-label="Posição do áudio"><span class="tm">0:00</span><button type="button" class="sp" aria-label="Velocidade do áudio" title="Velocidade">1x</button></div>',cap:""};
 if(t==="video")return{h:'<video class="wa-vid" controls preload="metadata" playsinline src="'+waMediaUrl(m.id)+'"></video>',cap:b.replace(/^🎥 Vídeo:? ?/,"")};
 if(t==="document"){var n=b.replace(/^📄 ?/,"")||"Documento",ext=(n.split(".").length>1?n.split(".").pop():"").toLowerCase().slice(0,4),pdf=ext==="pdf";
  return{h:'<a class="wa-doc" href="'+waMediaUrl(m.id)+'" target="_blank" rel="noopener noreferrer"'+(pdf?"":" download")+'><span class="ic'+(pdf?" pdf":"")+'">'+esc(ext?ext.toUpperCase():"DOC")+'</span><span class="nm">'+esc(n)+'<small>'+(pdf?"Toque para abrir":"Toque para baixar")+"</small></span></a>",cap:""}}
 return""}
function waBubble(m){var pic=waPic(m)||waMed(m);if(m.type==="unsupported"||m.body==="[unsupported]")m={id:m.id,dir:m.dir,ts:m.ts,type:"text",body:WA_UNSUP};return'<div class="wa-b '+(m.dir==="out"?"out":"in")+(pic?" has-pic":"")+'" data-id="'+esc(m.id||"")+'">'+(pic?pic.h:"")+(pic&&!pic.cap?"":'<span class="tx">'+esc(pic?pic.cap:(m.body||(m.type&&m.type!=="text"?"["+m.type+"]":"")))+"</span>")+'<small title="'+esc(new Date(m.ts).toLocaleString("pt-BR",{timeZone:TZ,dateStyle:"short",timeStyle:"short"}))+'">'+waHM(m.ts)+(m.dir==="out"?' <i class="tk">✓✓</i>':"")+"</small></div>"}
function waRenderMsgs(ch,M,stick){var near=stick||ch.scrollHeight-ch.scrollTop-ch.clientHeight<80,h="",last="",keep={};
 ch.querySelectorAll(".wa-aud,.wa-vid").forEach(function(x){var b=x.closest(".wa-b");if(b&&(x._a||(x.tagName==="VIDEO"&&x.currentTime)))keep[b.getAttribute("data-id")]=x});
 M.forEach(function(m){var d=waDay(m.ts);if(d!==last){h+='<div class="wa-day"><span>'+esc(d)+"</span></div>";last=d}h+=waBubble(m)});
 ch.innerHTML=M.length?h:'<p class="empty">Sem mensagens.</p>';
 Object.keys(keep).forEach(function(id){var b=ch.querySelector('.wa-b[data-id="'+(window.CSS&&CSS.escape?CSS.escape(id):id)+'"]'),n=b&&b.querySelector(".wa-aud,.wa-vid");if(n)n.replaceWith(keep[id])});
 if(near)ch.scrollTop=ch.scrollHeight}
/* tocador de áudio com velocidade 1x / 1,5x / 2x */
function waTm(s){s=isFinite(s)&&s>0?Math.floor(s):0;return Math.floor(s/60)+":"+("0"+s%60).slice(-2)}
function waAudio(box,act){var a=box._a,pl=box.querySelector(".pl"),sk=box.querySelector(".sk"),tm=box.querySelector(".tm"),sp=box.querySelector(".sp");
 if(!a){a=box._a=new Audio();a.preload="auto";a.src=waMediaUrl(box.getAttribute("data-aud"));a.playbackRate=box._r||1;
  a.addEventListener("timeupdate",function(){var d=a.duration;if(isFinite(d)&&d>0&&!box._drag)sk.value=Math.round(a.currentTime/d*1000);tm.textContent=waTm(a.currentTime||d)});
  a.addEventListener("loadedmetadata",function(){if(isFinite(a.duration))tm.textContent=waTm(a.duration)});
  a.addEventListener("play",function(){document.querySelectorAll(".wa-aud").forEach(function(o){if(o!==box&&o._a&&!o._a.paused)o._a.pause()});pl.textContent="❚❚";pl.setAttribute("aria-label","Pausar áudio")});
  a.addEventListener("pause",function(){pl.textContent="▶";pl.setAttribute("aria-label","Tocar áudio")});
  a.addEventListener("ended",function(){sk.value=0;pl.textContent="▶"});
  a.addEventListener("error",function(){box.classList.add("bad");box.innerHTML='<span class="na">🎤 Áudio não disponível<small>A Meta guarda os arquivos por cerca de 30 dias. O original continua no celular da loja.</small></span>'})}
 if(act==="pl"){if(a.paused)a.play().catch(function(){});else a.pause()}
 else if(act==="sp"){var r=a.playbackRate===1?1.5:a.playbackRate===1.5?2:1;a.playbackRate=r;box._r=r;sp.textContent=String(r).replace(".",",")+"x"}
 else if(act==="sk"){var d=a.duration;if(isFinite(d)&&d>0)a.currentTime=sk.value/1000*d}}
function waMerge(M,list){var ids={};M.forEach(function(m){if(m.id)ids[m.id]=1});var add=0;
 list.forEach(function(m){if(m.id&&ids[m.id])return;ids[m.id]=1;M.push(m);add++});if(add)M.sort(function(x,y){return x.ts-y.ts});return add}
function waOpen(phone){var t=WA.threads.filter(function(x){return x.phone===phone})[0];if(!t)return;
 var cli=t.client_id&&DB.clients[t.client_id],sub=waName(t)!==waFmtPhone(t.phone)?waFmtPhone(t.phone):(cli?"Cliente cadastrado":"WhatsApp");
 dlg(waName(t),'<div class="wa-top"><button type="button" class="wa-x" id="wa-x" aria-label="Voltar para a lista" title="Voltar">‹</button>'+waAv(t)+'<div class="wa-who"><b>'+esc(waName(t))+"</b><small>"+esc(sub)+'</small></div></div>'+
  '<div class="wa-acts"><button type="button" id="wa-quote">📋 Orçamento</button>'+(waPend(t)?'<button type="button" id="wa-done">✅ Resolvida</button>':'<button type="button" id="wa-reopen">↩️ Reabrir</button>')+
  (cli?'<button type="button" id="wa-cli">👤 Cliente</button>':"")+'<a id="wa-reply" href="'+esc(waLink(t.phone,""))+'" target="_blank" rel="noopener noreferrer">💬 WhatsApp</a></div>'+
  '<div class="wa-chat" id="wa-chat" aria-live="polite"><p class="empty">Carregando mensagens…</p></div>'+waSendBox(t),
  function(b){var M=[],O={phone:t.phone,M:M,b:b,t:t};WA.open=O;$("dlg").classList.add("wa-dlg");
   var ch=b.querySelector("#wa-chat");b.querySelector("#wa-x").onclick=closeDlg;
   ch.addEventListener("click",function(e){var p=e.target.closest(".wa-pic");if(p&&!p.classList.contains("bad"))waViewPic(p.getAttribute("data-pic"));
    var au=e.target.closest(".wa-aud button");if(au)waAudio(au.closest(".wa-aud"),au.classList.contains("sp")?"sp":"pl")});
   ch.addEventListener("input",function(e){if(e.target.classList.contains("sk")){var bx=e.target.closest(".wa-aud");if(!bx._a)waAudio(bx);waAudio(bx,"sk")}});
   ch.addEventListener("error",function(e){var v=e.target;if(v.tagName==="VIDEO"&&v.classList.contains("wa-vid")){var s=document.createElement("span");s.className="na";s.innerHTML="🎥 Vídeo não disponível<small>A Meta guarda os arquivos por cerca de 30 dias.</small>";v.replaceWith(s)}},true);
   ch.addEventListener("error",function(e){var im=e.target;if(im.tagName!=="IMG")return;var p=im.closest(".wa-pic");if(!p)return;p.classList.add("bad");p.innerHTML='<span>📷 Foto não disponível<small>A Meta guarda as fotos por cerca de 30 dias. A original continua no celular da loja.</small></span>'},true);
   api("/api/wa/threads/"+encodeURIComponent(t.phone)).then(function(r){waMerge(M,r.messages||[]);if(WA.open===O)waRenderMsgs(ch,M,true)},
    function(e){ch.innerHTML='<p class="err">'+esc(e.message)+"</p>"});
   O.refresh=function(){var lt=M.length?Math.max(1,M[M.length-1].ts-600000):0;return api("/api/wa/threads/"+encodeURIComponent(t.phone)+(lt?"?after="+lt:"")).then(function(r){
     if(WA.open!==O)return;if(waMerge(M,r.messages||[]))waRenderMsgs(ch,M,false);
     var nt=WA.threads.filter(function(x){return x.phone===t.phone})[0];if(nt&&!!b.querySelector("#wa-send-off")!==(!nt.last_in_ts||Date.now()-nt.last_in_ts>WA_WIN)&&WA.can_send){var box=b.querySelector(".wa-comp,.wa-off");if(box){box.outerHTML=waSendBox(nt);waSendBind(b,nt,O)}}},function(){})};
   waSendBind(b,t,O);
   b.querySelector("#wa-quote").onclick=function(){var lastOut=0;M.forEach(function(m){if(m.dir==="out")lastOut=m.ts});
    var ins=M.filter(function(m){return m.dir==="in"&&m.type==="text"}),rec=ins.filter(function(m){return m.ts>lastOut});if(!rec.length)rec=ins.slice(-3);
    var txt=rec.map(function(m){return m.body}).join("\n");if(!txt){toast("Não há mensagem de texto do cliente para usar.",1);return}
    var c=t.client_id&&DB.clients[t.client_id];closeDlg();newQuote(c||{name:waName(t),phone:waFmtPhone(t.phone)});
    setTimeout(function(){if(items.length)return;$("msg").value=txt;$("ler").click()},50)};
   var dn=b.querySelector("#wa-done");if(dn)dn.onclick=function(){waMark(t,"done")};
   var ro=b.querySelector("#wa-reopen");if(ro)ro.onclick=function(){waMark(t,"reopen")};
   var cl=b.querySelector("#wa-cli");if(cl)cl.onclick=function(){closeDlg();clientDlg(t.client_id)}})}
/* foto em tela cheia (toque para fechar) */
function waViewPic(id){var v=document.createElement("div");v.className="wa-view";v.setAttribute("role","dialog");v.setAttribute("aria-label","Foto");
 v.innerHTML='<button type="button" class="wa-vx" aria-label="Fechar">×</button><img alt="Foto enviada pelo cliente" src="/api/wa/media/'+encodeURIComponent(id)+'">';
 function close(){v.remove();document.removeEventListener("keydown",key,true)}function key(e){if(e.key==="Escape"){e.preventDefault();e.stopPropagation();close()}}
 v.onclick=close;document.addEventListener("keydown",key,true);($("dlg").open?$("dlg"):document.body).appendChild(v);v.querySelector(".wa-vx").focus()}
$("dlg").addEventListener("close",function(){if($("dlg").open)return;WA.open=null;$("dlg").classList.remove("wa-dlg")});
/* atualização automática: pergunta ao servidor (consulta leve) se algo mudou */
var WA_SIG=null,WA_PT=0;
function waPulse(){if(!ME||!ONLINE||!WA.connected||document.visibilityState!=="visible")return;
 api("/api/wa/pulse").then(function(r){if(!r||r.sig===WA_SIG)return;var first=WA_SIG===null;WA_SIG=r.sig;
  var before={};WA.threads.forEach(function(x){before[x.phone]=x.last_in_ts||0});
  WA.loaded=0;waLoad(true).then(function(){
   var nov=WA.threads.filter(function(x){return(x.last_in_ts||0)>(before[x.phone]||0)});
   if(WA.open)WA.open.refresh();
   var other=nov.filter(function(x){return!WA.open||x.phone!==WA.open.phone});
   if(other.length&&!first)toast("💬 Nova mensagem de "+waName(other[0])+(other.length>1?" e mais "+(other.length-1):""))})},function(){})}
setInterval(function(){WA_PT++;var fast=WA.open||VIEW==="wa";if(fast||(VIEW==="home"&&WA_PT%3===0)||WA_PT%6===0)waPulse()},5000);
/* responder pelo sistema (só dentro da janela de 24 h do WhatsApp) */
var WA_WIN=24*3600*1000;
function waSendBox(t){if(!WA.can_send)return'<div class="wa-off"><p class="note">Para responder, use o botão <b>💬 WhatsApp</b> (abre o app).</p></div>';
 if(!t.last_in_ts||Date.now()-t.last_in_ts>WA_WIN)return'<div class="wa-off"><p class="note" id="wa-send-off">⏱️ Passaram 24 horas desde a última mensagem do cliente. Pela regra do WhatsApp, agora só dá para mandar um <b>modelo aprovado</b> (ou responder pelo celular).</p><button type="button" id="wa-send-tpl">✉️ Enviar modelo</button></div>';
 return'<div class="wa-comp" id="wa-send"><label for="wa-text" class="sr">Responder pelo Oásis Assist</label><textarea id="wa-text" rows="1" maxlength="4000" placeholder="Responder pelo Oásis Assist…" enterkeyhint="send"></textarea>'+
  '<div class="wa-att" id="wa-att" hidden></div>'+
  '<button type="button" id="wa-clip" class="wa-ib" aria-label="Anexar foto, PDF ou documento" title="Anexar"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M16.5 6.5v10a4.5 4.5 0 0 1-9 0V5a3 3 0 0 1 6 0v10.5a1.5 1.5 0 0 1-3 0V6.5H9v9a3 3 0 0 0 6 0V5a4.5 4.5 0 0 0-9 0v11.5a6 6 0 0 0 12 0v-10z"/></svg></button>'+
  '<input type="file" id="wa-file" hidden accept="image/jpeg,image/png,application/pdf,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,video/mp4,audio/*">'+
  '<button type="button" id="wa-sendb" aria-label="Enviar" title="Enviar"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M3.4 20.4 21 12 3.4 3.6 3.3 10l12.6 2-12.6 2z"/></svg></button>'+
  (window.MediaRecorder&&navigator.mediaDevices&&navigator.mediaDevices.getUserMedia?'<button type="button" id="wa-mic" aria-label="Gravar áudio" title="Gravar áudio"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M12 15a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v7a3 3 0 0 0 3 3zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.9V22h2v-3.1a7 7 0 0 0 6-6.9z"/></svg></button>':"")+
  '<div class="wa-rec" id="wa-rec" hidden><button type="button" id="wa-rec-x" class="wa-ib" aria-label="Cancelar gravação" title="Cancelar">🗑️</button><span class="dot" aria-hidden="true"></span><span id="wa-rec-t" role="timer">0:00</span><span class="lb">Gravando…</span><button type="button" id="wa-rec-ok" aria-label="Parar e enviar áudio" title="Enviar áudio"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M3.4 20.4 21 12 3.4 3.6 3.3 10l12.6 2-12.6 2z"/></svg></button></div></div>'}
function waSendBind(b,t,O){var st=b.querySelector("#wa-send-tpl");if(st)st.onclick=function(){waStartDlg(t.phone)};
 var sb=b.querySelector("#wa-sendb"),ta=b.querySelector("#wa-text");if(!sb)return;
 function grow(){ta.style.height="auto";ta.style.height=Math.min(ta.scrollHeight,140)+"px"}
 ta.addEventListener("input",grow);
 ta.addEventListener("keydown",function(e){if(e.key==="Enter"&&!e.shiftKey&&matchMedia("(pointer:fine)").matches){e.preventDefault();sb.click()}});
 var clip=b.querySelector("#wa-clip"),fi=b.querySelector("#wa-file"),att=b.querySelector("#wa-att"),mic=b.querySelector("#wa-mic"),comp=b.querySelector("#wa-send");
 function mode(){if(mic)comp.classList.toggle("can-mic",!ta.value.trim()&&!O.file)}
 function setAtt(f){O.file=f;if(!f){att.hidden=true;att.innerHTML="";fi.value="";ta.placeholder="Responder pelo Oásis Assist…";mode();return}
  att.hidden=false;att.innerHTML='<span>'+(/^image\//.test(f.type)?"📷":/^video\//.test(f.type)?"🎥":/^audio\//.test(f.type)?"🎤":"📄")+" "+esc(f.name)+" <small>("+(f.size>1048576?(f.size/1048576).toFixed(1).replace(".",",")+" MB":Math.max(1,Math.round(f.size/1024))+" KB")+')</small></span><button type="button" aria-label="Tirar anexo">×</button>';
  att.querySelector("button").onclick=function(){setAtt(null);ta.focus()};ta.placeholder="Legenda (opcional)…";mode()}
 clip.onclick=function(){fi.click()};
 fi.onchange=function(){var f=fi.files&&fi.files[0];if(!f)return;if(f.size>16*1048576){toast("Arquivo grande demais (máximo 16 MB).",1);fi.value="";return}
  if(/^image\//.test(f.type)&&f.size>5*1048576){toast("Foto grande demais para o WhatsApp (máximo 5 MB).",1);fi.value="";return}setAtt(f);ta.focus()};
 ta.addEventListener("input",mode);mode();
 if(mic)waRecBind(b,t,O);
 sb.onclick=function(){var txt=ta.value.trim();if(!txt&&!O.file){toast("Escreva a mensagem.",1);ta.focus();return}if(sb.disabled)return;
  sb.disabled=true;sb.classList.add("busy");
  if(O.file){var f=O.file;waUpload(t,f,txt,f.name).then(function(r){waMerge(O.M,[{id:r.id,dir:"out",type:r.type,body:r.body,ts:r.ts,media:1}]);var ch=b.querySelector("#wa-chat");if(ch&&WA.open===O)waRenderMsgs(ch,O.M,true);
    ta.value="";grow();setAtt(null);WA.loaded=0;waLoad(true)},function(e){toast(e.message,1)}).then(function(){sb.disabled=false;sb.classList.remove("busy");mode()});return}
  api("/api/wa/threads/"+encodeURIComponent(t.phone)+"/send","POST",{text:txt}).then(function(r){
   waMerge(O.M,[{id:r.id,dir:"out",type:"text",body:txt,ts:r.ts}]);var ch=b.querySelector("#wa-chat");if(ch&&WA.open===O)waRenderMsgs(ch,O.M,true);
   ta.value="";grow();mode();ta.focus();WA.loaded=0;waLoad(true)},
   function(e){toast(e.message,1)}).then(function(){sb.disabled=false;sb.classList.remove("busy")})}}
/* envia arquivo (foto, documento, vídeo ou áudio) */
function waUpload(t,blob,caption,name){var fd=new FormData();fd.append("file",blob,name||"arquivo");if(caption)fd.append("caption",caption);
 return fetch("/api/wa/threads/"+encodeURIComponent(t.phone)+"/media",{method:"POST",credentials:"same-origin",headers:{"X-Oasis":"1"},body:fd})
  .then(function(r){return r.json().catch(function(){return{}}).then(function(j){if(!r.ok)throw new Error(j.error||("Erro "+r.status));return j})})}
/* gravar áudio (como no WhatsApp). O Chrome grava em WebM; o WhatsApp só aceita OGG, então convertemos aqui mesmo, sem perder qualidade */
function waRecBind(b,t,O){var mic=b.querySelector("#wa-mic"),rec=b.querySelector("#wa-rec"),tt=b.querySelector("#wa-rec-t"),comp=b.querySelector("#wa-send"),R=null;
 function stopAll(){if(!R)return;clearInterval(R.iv);try{R.st.getTracks().forEach(function(x){x.stop()})}catch(e){}comp.classList.remove("recording");rec.hidden=true}
 mic.onclick=function(){if(R)return;navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}}).then(function(st){
   var types=["audio/ogg;codecs=opus","audio/webm;codecs=opus","audio/mp4"],ty=types.filter(function(x){return MediaRecorder.isTypeSupported&&MediaRecorder.isTypeSupported(x)})[0];
   if(!ty){st.getTracks().forEach(function(x){x.stop()});toast("Este navegador não grava áudio. Use o Chrome ou o Safari atualizado.",1);return}
   var mr=new MediaRecorder(st,{mimeType:ty,audioBitsPerSecond:32000}),parts=[],t0=Date.now();R={mr:mr,st:st,send:false};
   mr.ondataavailable=function(e){if(e.data&&e.data.size)parts.push(e.data)};
   mr.onstop=function(){var me=R;stopAll();R=null;if(!me.send)return;var dur=Date.now()-t0;if(dur<1000){toast("Áudio muito curto.",1);return}
    var raw=new Blob(parts,{type:ty});
    (/webm/.test(ty)?raw.arrayBuffer().then(function(ab){return new Blob([waWebmToOgg(new Uint8Array(ab))],{type:"audio/ogg"})}):Promise.resolve(raw)).then(function(bl){
     var name=/mp4/.test(ty)?"audio.m4a":"audio.ogg";comp.classList.add("sending");
     return waUpload(t,bl,"",name).then(function(r){waMerge(O.M,[{id:r.id,dir:"out",type:"audio",body:r.body,ts:r.ts,media:1}]);var ch=b.querySelector("#wa-chat");if(ch&&WA.open===O)waRenderMsgs(ch,O.M,true);WA.loaded=0;waLoad(true)})})
     .catch(function(e){toast(e.message||"Não foi possível enviar o áudio.",1)}).then(function(){comp.classList.remove("sending")})};
   mr.start(1000);comp.classList.add("recording");rec.hidden=false;tt.textContent="0:00";
   R.iv=setInterval(function(){var s=(Date.now()-t0)/1000;tt.textContent=waTm(s);if(s>=300){R.send=true;mr.stop()}},250)},
  function(){toast("O microfone foi bloqueado. Libere o microfone para este site nas configurações do navegador.",1)})};
 b.querySelector("#wa-rec-x").onclick=function(){if(R){R.send=false;R.mr.stop()}};
 b.querySelector("#wa-rec-ok").onclick=function(){if(R){R.send=true;R.mr.stop()}};
 $("dlg").addEventListener("close",function(){if(R){R.send=false;try{R.mr.stop()}catch(e){}}},{once:true})}
/* WebM (Opus) -> Ogg (Opus): copia os mesmos pacotes de áudio para o formato que o WhatsApp aceita */
function waWebmToOgg(u){var p=0,head=null,pk=[],M={0x18538067:1,0x1F43B675:1,0x1654AE6B:1,0xAE:1,0xA0:1};
 function vint(keep){var b=u[p],l=1,m=0x80;while(l<=8&&!(b&m)){l++;m>>=1}if(l>8)throw new Error("webm");var v=keep?b:(b&(m-1)),all=(b&(m-1))===m-1;
  for(var i=1;i<l;i++){v=v*256+u[p+i];if(u[p+i]!==255)all=false}p+=l;return{v:v,unk:all}}
 while(p<u.length-2){var id=vint(true).v,sz=vint(false),st=p;
  if(M[id])continue;if(sz.unk)throw new Error("webm");
  if(id===0x63A2)head=u.slice(st,st+sz.v);
  else if(id===0xA3||id===0xA1){var q=st;var tb=u[q],tl=1,tm=0x80;while(!(tb&tm)){tl++;tm>>=1}q+=tl+2;var fl=u[q];q++;if(fl&0x06)throw new Error("lacing");pk.push(u.slice(q,st+sz.v))}
  p=st+sz.v}
 if(!pk.length)throw new Error("Gravação vazia");
 if(!head||String.fromCharCode.apply(null,head.slice(0,8))!=="OpusHead")head=new Uint8Array([79,112,117,115,72,101,97,100,1,1,56,1,128,187,0,0,0,0,0]);
 var T=waCrcT(),out=[],seq=0,serial=(Math.random()*0x7fffffff)|0;
 function page(packets,gran,flag){var segs=[];packets.forEach(function(x){var n=x.length;while(n>=255){segs.push(255);n-=255}segs.push(n)});
  var len=27+segs.length,i;packets.forEach(function(x){len+=x.length});var g=new Uint8Array(len),dv=new DataView(g.buffer);
  g.set([79,103,103,83,0,flag]);dv.setUint32(6,gran%4294967296,true);dv.setUint32(10,Math.floor(gran/4294967296),true);dv.setUint32(14,serial,true);dv.setUint32(18,seq++,true);
  g[26]=segs.length;g.set(segs,27);var o=27+segs.length;packets.forEach(function(x){g.set(x,o);o+=x.length});
  var c=0;for(i=0;i<len;i++)c=((c<<8)^T[((c>>>24)^g[i])&255])>>>0;dv.setUint32(22,c,true);out.push(g)}
 page([head],0,2);
 var ven=[79,97,115,105,115];page([new Uint8Array([79,112,117,115,84,97,103,115,ven.length,0,0,0].concat(ven,[0,0,0,0]))],0,0);
 var gran=0,cur=[],cs=0;
 function dur(x){var c=x[0]>>3,ms=c<12?[10,20,40,60][c&3]:c<16?[10,20][c&1]:[2.5,5,10,20][c&3],n=(x[0]&3)===0?1:(x[0]&3)===3?(x[1]&63):2;return ms*48*n}
 pk.forEach(function(x,i){var ns=Math.floor(x.length/255)+1;if(cur.length&&(cs+ns>255||cur.length>=50)){page(cur,gran,0);cur=[];cs=0}gran+=dur(x);cur.push(x);cs+=ns});
 page(cur,gran,4);
 var tot=0;out.forEach(function(x){tot+=x.length});var r=new Uint8Array(tot),o=0;out.forEach(function(x){r.set(x,o);o+=x.length});return r}
function waCrcT(){if(waCrcT.t)return waCrcT.t;var t=new Uint32Array(256);for(var i=0;i<256;i++){var r=i<<24;for(var k=0;k<8;k++)r=(r&0x80000000)?((r<<1)^0x04c11db7)>>>0:(r<<1)>>>0;t[i]=r>>>0}return waCrcT.t=t}
/* ---------- modelos de mensagem ---------- */
var TPL_ST={APPROVED:"✅ Aprovado",PENDING:"⏳ Em análise na Meta",REJECTED:"❌ Recusado",PAUSED:"⏸️ Pausado",DISABLED:"⛔ Desativado",IN_APPEAL:"⏳ Em recurso"};
var TPL_CAT={UTILITY:"Utilidade",MARKETING:"Marketing",AUTHENTICATION:"Autenticação"};
function waTplFill(body,vals){return String(body||"").replace(/\{\{(\d+)\}\}/g,function(m,n){var v=vals[Number(n)-1];return v?v:m})}
function waTplLoad(){return api("/api/wa/templates").then(function(r){WA.tpl=r.templates||[];return WA.tpl})}
function waStartDlg(phone){dlg("Iniciar conversa",'<p class="empty">Carregando modelos…</p>');
 waTplLoad().then(function(L){var ok=L.filter(function(t){return t.status==="APPROVED"&&(!t.header||t.header==="TEXT")});
  if(!ok.length){$("dlg-b").innerHTML='<p class="note">Ainda não há modelo aprovado pela Meta.'+(ME.role==="owner"?' Crie um em <b>📝 Modelos de mensagem</b> e espere a aprovação (costuma levar minutos).':" Peça para uma administradora criar.")+"</p>";return}
  dlg("Iniciar conversa",'<p class="note" style="margin-top:0">Pela regra do WhatsApp, a <b>primeira mensagem</b> (ou depois de 24 horas sem o cliente escrever) precisa ser um <b>modelo aprovado</b> pela Meta.</p>'+
   '<label for="ws-ph">WhatsApp do cliente</label><input id="ws-ph" inputmode="tel" autocomplete="off" placeholder="(75) 99999-9999" value="'+esc(phone?waFmtPhone(phone):"")+'">'+
   '<label for="ws-t">Modelo</label><select id="ws-t">'+ok.map(function(t,i){return'<option value="'+i+'">'+esc(t.name)+" ("+esc(t.language)+")</option>"}).join("")+"</select>"+
   '<div id="ws-vars"></div><label>Prévia</label><div class="wa-b out wa-prev" id="ws-prev"></div>'+
   '<button type="button" id="ws-send">📤 Enviar</button>',function(b){
    function cur(){return ok[Number(b.querySelector("#ws-t").value)]}
    function vals(){return[].map.call(b.querySelectorAll(".ws-v"),function(x){return x.value.trim()})}
    function full(){var t=cur();return(t.header_text?t.header_text+"\n":"")+waTplFill(t.body,vals())}
    function prev(){b.querySelector("#ws-prev").textContent=full()}
    function vars(){var t=cur(),h="";for(var i=1;i<=t.vars;i++)h+='<label for="ws-v'+i+'">Campo {{'+i+'}}</label><input class="ws-v" id="ws-v'+i+'" maxlength="300" autocomplete="off">';
     b.querySelector("#ws-vars").innerHTML=h;[].forEach.call(b.querySelectorAll(".ws-v"),function(x){x.oninput=prev});prev()}
    b.querySelector("#ws-t").onchange=vars;vars();
    var sb=b.querySelector("#ws-send");sb.onclick=function(){var t=cur(),v=vals();
     if(!b.querySelector("#ws-ph").value.trim()){toast("Informe o WhatsApp do cliente.",1);return}
     if(v.some(function(x){return!x})){toast("Preencha todos os campos do modelo.",1);return}
     sb.disabled=true;sb.textContent="Enviando…";
     api("/api/wa/send-template","POST",{phone:b.querySelector("#ws-ph").value,name:t.name,language:t.language,params:v,preview:full()}).then(function(r){
      toast("Mensagem enviada.");closeDlg();
      if(!WA.threads.some(function(x){return x.phone===r.phone}))WA.threads.unshift({phone:r.phone,name:null,client_id:null,last_ts:r.ts,last_dir:"out",last_body:full(),last_in_ts:0,last_out_ts:r.ts,done_ts:0,unread:0});
      waOpen(r.phone);WA.loaded=0;setTimeout(function(){waLoad(true)},400)},
      function(e){toast(e.message,1);sb.disabled=false;sb.textContent="📤 Enviar"})}})},
  function(e){$("dlg-b").innerHTML='<p class="err">'+esc(e.message)+"</p>"})}
function waTplDlg(){dlg("Modelos de mensagem",'<p class="empty">Carregando…</p>');
 waTplLoad().then(function(L){
  dlg("Modelos de mensagem",'<p class="note" style="margin-top:0">Mensagens prontas, aprovadas pela Meta, para começar uma conversa ou falar com o cliente depois de 24 horas (ex.: lembrete de parcela, medição agendada).</p>'+
   '<div class="list" id="wt-list">'+(L.length?L.map(function(t){return'<div class="row"><div class="main"><div class="t1">'+esc(t.name)+' <small>('+esc(t.language)+" · "+esc(TPL_CAT[t.category]||t.category)+')</small></div><div class="t2">'+esc(t.body)+"</div>"+
    (t.rejected_reason&&t.rejected_reason!=="NONE"?'<div class="t2 warn">Motivo: '+esc(t.rejected_reason)+"</div>":"")+'</div><span class="pill">'+esc(TPL_ST[t.status]||t.status)+"</span></div>"}).join(""):'<p class="empty">Nenhum modelo ainda.</p>')+"</div>"+
   '<details class="wa-man" id="wt-new" open><summary>➕ Criar modelo</summary>'+
   '<label for="wt-name">Nome (só para vocês)</label><input id="wt-name" maxlength="80" placeholder="ex.: lembrete_parcela" autocomplete="off">'+
   '<label for="wt-cat">Tipo</label><select id="wt-cat"><option value="UTILITY">Utilidade (avisos de serviço, agenda, pagamento)</option><option value="MARKETING">Marketing (promoções)</option></select>'+
   '<label for="wt-body">Texto</label><textarea id="wt-body" rows="4" maxlength="1000" placeholder="Olá {{1}}! Passando para lembrar da parcela de {{2}} com vencimento em {{3}}. Qualquer dúvida, estamos à disposição. Oásis Vidros"></textarea>'+
   '<p class="note">Use <b>{{1}}</b>, <b>{{2}}</b>… nas partes que mudam (nome, valor, data). O texto não pode começar nem terminar com {{…}}.</p><div id="wt-ex"></div>'+
   '<button type="button" id="wt-save">Enviar para aprovação da Meta</button></details>',function(b){
    function exs(){var n=0;(b.querySelector("#wt-body").value.match(/\{\{(\d+)\}\}/g)||[]).forEach(function(m){n=Math.max(n,Number(m.replace(/\D/g,"")))});
     var box=b.querySelector("#wt-ex"),old=[].map.call(box.querySelectorAll("input"),function(x){return x.value}),h="";
     for(var i=1;i<=Math.min(n,10);i++)h+='<label for="wt-e'+i+'">Exemplo para {{'+i+'}}</label><input class="wt-e" id="wt-e'+i+'" maxlength="100" value="'+esc(old[i-1]||"")+'" placeholder="'+(i===1?"Maria":i===2?"R$ 500,00":"10/12/2026")+'">';
     box.innerHTML=h}
    b.querySelector("#wt-body").oninput=exs;
    var sv=b.querySelector("#wt-save");sv.onclick=function(){sv.disabled=true;
     api("/api/wa/templates","POST",{name:b.querySelector("#wt-name").value,category:b.querySelector("#wt-cat").value,body:b.querySelector("#wt-body").value,
      examples:[].map.call(b.querySelectorAll(".wt-e"),function(x){return x.value})}).then(function(r){toast("Modelo enviado para a Meta ("+(TPL_ST[r.status]||r.status)+").");waTplDlg()},
      function(e){toast(e.message,1);sv.disabled=false})}})},
  function(e){$("dlg-b").innerHTML='<p class="err">'+esc(e.message)+"</p>"})}
(function(){var a=$("wa-start");if(a)a.onclick=function(){waStartDlg("")};var t=$("wa-tpls");if(t)t.onclick=waTplDlg})();
function waMark(t,a){api("/api/wa/threads/"+encodeURIComponent(t.phone)+"/"+a,"POST",{}).then(function(){closeDlg();toast(a==="done"?"Conversa marcada como resolvida.":"Conversa reaberta.");waLoad(true)},function(e){toast(e.message,1)})}

/* ---------- Ajustes → WhatsApp (só administradores) ---------- */
function renderWaCfg(){var el=$("wa-cfg");if(!el||ME.role!=="owner")return;
 api("/api/wa/config").then(waCfgHtml,function(e){el.innerHTML='<p class="err">'+esc(e.message)+"</p>"})}
function waCfgHtml(c){var el=$("wa-cfg");if(!el)return;
 if(!c.connected){el.innerHTML='<p class="note">Liga o número do WhatsApp Business ao assistente (modo coexistência da Meta). Vocês continuam respondendo pelo app; o assistente só lê as conversas e cria os clientes.</p><button id="wa-create">Gerar endereço para a Meta</button>';
  $("wa-create").onclick=function(){waCfgPost({action:"create"})};return}
 el.innerHTML='<p class="note">Cole estes dois dados no painel da Meta (ou do parceiro), em <b>Webhook</b>. Assine os campos <b>messages</b>, <b>smb_message_echoes</b>, <b>history</b> e <b>smb_app_state_sync</b>. Não compartilhe com mais ninguém.</p>'+
  '<label>URL de retorno (Callback URL)</label><div class="codebox" id="wa-url">'+esc(c.hook_url)+'</div><button type="button" class="s" id="wa-cu">Copiar URL</button>'+
  '<label>Token de verificação (Verify token)</label><div class="codebox" id="wa-vt">'+esc(c.verify_token)+'</div><button type="button" class="s" id="wa-cv">Copiar token</button>'+
  '<label for="wa-sec">Chave secreta do app (App Secret) — recomendado</label><input id="wa-sec" type="password" autocomplete="off" placeholder="'+(c.has_secret?"•••••• já configurada (cole outra para trocar)":"Painel da Meta → Configurações do app → Básico")+'"><button type="button" class="s" id="wa-ss">Salvar chave</button>'+
  '<p class="note">'+(c.has_secret?"🔒 Assinatura da Meta conferida em cada mensagem.":"Sem a chave, o endereço secreto acima protege a conexão. Com a chave, cada mensagem também tem a assinatura conferida.")+"</p>"+
  '<p class="note">'+(c.last_event?"✅ Última mensagem recebida: "+new Date(c.last_event).toLocaleString("pt-BR",{timeZone:TZ,dateStyle:"short",timeStyle:"short"})+" · "+c.threads+" conversas, "+c.messages+" mensagens":"⏳ Ainda não chegou nenhuma mensagem.")+
  (c.last_error&&Number(c.last_error.split("|")[0])>(c.last_event||0)?'<br><span class="warn">Último problema: '+esc(c.last_error.split("|")[1]||"")+" em "+new Date(Number(c.last_error.split("|")[0])).toLocaleString("pt-BR",{timeZone:TZ,dateStyle:"short",timeStyle:"short"})+"</span>":"")+"</p>"+
  waEsHtml(c)+
  '<div class="actions"><button type="button" class="s" id="wa-rot">Trocar endereço</button><button type="button" class="danger" id="wa-dis">Desligar</button></div>';
 $("wa-cu").onclick=function(){cpy(c.hook_url,$("wa-cu"),"Copiar URL",$("wa-url"))};
 $("wa-cv").onclick=function(){cpy(c.verify_token,$("wa-cv"),"Copiar token",$("wa-vt"))};
 $("wa-ss").onclick=function(){var v=$("wa-sec").value.trim();if(!v){toast("Cole a chave secreta (App Secret).",1);return}waCfgPost({app_secret:v},"Chave salva.")};
 $("wa-rot").onclick=function(){if(confirm("Gerar um endereço novo? O antigo para de funcionar e será preciso colar o novo no painel da Meta."))waCfgPost({action:"rotate"},"Endereço novo gerado. Cole no painel da Meta.")};
 waEsBind(c);
 $("wa-dis").onclick=function(){if(confirm("Desligar o WhatsApp? O assistente para de receber mensagens (as que já chegaram continuam)."))waCfgPost({action:"disconnect"},"WhatsApp desligado.")}}
/* Coexistência: número da loja conectado pelo cadastro incorporado da Meta */
function waDt(ms){return new Date(ms).toLocaleString("pt-BR",{timeZone:TZ,dateStyle:"short",timeStyle:"short"})}
function waEsHtml(c){var e=c.es||{},h='<div class="wa-es" id="wa-es"><h4>📱 Número da loja (coexistência)</h4>';
 if(e.phone_id)return h+'<p class="note">✅ Conectado: <b>'+esc(e.phone||e.phone_id)+"</b>"+(e.name?" · "+esc(e.name):"")+" desde "+waDt(e.at)+"<br>🆔 ID do número (Phone Number ID): <b>"+esc(e.phone_id)+"</b>"+(e.waba_id?"<br>🆔 ID da conta do WhatsApp (WABA ID): <b>"+esc(e.waba_id)+"</b>":"")+
  (e.mode==="manual"?"<br>🔑 Ligado pela chave de acesso (envio de mensagens pelo sistema).":
   (e.sync_at?"<br>📥 Histórico e contatos pedidos em "+waDt(e.sync_at)+".":"")+'<br>O WhatsApp continua funcionando no celular; o assistente recebe as conversas.')+"</p>"+
  (e.mode==="manual"?'<details class="wa-man" id="wa-reg"'+(e.registered_at?"":" open")+'><summary>📲 Registrar número na API'+(e.registered_at?" (feito em "+waDt(e.registered_at)+")":"")+'</summary>'+
   '<p class="note">Necessário se aparecer o erro <b>"Account not registered" (#133010)</b>. Escolha um <b>PIN de 6 números</b> (vira a verificação em duas etapas desse número; guarde com vocês, não mande para ninguém).<br>⚠️ Use <b>só</b> com o número de teste ou um número exclusivo do sistema — <b>nunca</b> com o número da loja (ele seria tirado do celular).</p>'+
   '<label for="wa-pin">PIN (6 números)</label><input id="wa-pin" type="password" inputmode="numeric" maxlength="6" autocomplete="off"><button type="button" class="s" id="wa-regb">Registrar número</button></details>':"")+
  (e.mode==="manual"&&e.app_id&&e.config_id&&c.has_secret?'<p class="note">Quando a Meta liberar a coexistência, conecte o <b>número da loja</b> neste botão. Ele substitui a conexão feita com a chave de acesso.</p><a class="btn wa-go" id="wa-go" href="/wa-conectar">Conectar WhatsApp da loja</a>':"")+
  '<div class="actions">'+(e.mode==="manual"?"":'<button type="button" class="s" id="wa-sync">Pedir histórico e contatos de novo</button>')+'<button type="button" class="danger" id="wa-unlink">Desconectar número</button></div></div>';
 var ready=e.app_id&&e.config_id&&c.has_secret;
 return h+'<p class="note">Liga o número da loja <b>sem tirar o WhatsApp do celular</b>. Precisa do <b>ID do aplicativo</b> (Meta → Configurações do app → Básico) e do <b>ID da configuração</b> (Meta → Login do Facebook para Empresas → Configurações).</p>'+
  '<div class="f2"><div><label for="wa-app">ID do aplicativo</label><input id="wa-app" inputmode="numeric" autocomplete="off" value="'+esc(e.app_id||"")+'" placeholder="Só números"></div>'+
  '<div><label for="wa-conf">ID da configuração</label><input id="wa-conf" inputmode="numeric" autocomplete="off" value="'+esc(e.config_id||"")+'" placeholder="Só números"></div></div>'+
  '<button type="button" class="s" id="wa-es-save">Salvar IDs</button>'+
  (ready?'<a class="btn wa-go" id="wa-go" href="/wa-conectar">Conectar WhatsApp da loja</a>':
   '<p class="note">'+(c.has_secret?"Salve os dois IDs para liberar o botão de conectar.":"Salve primeiro a chave secreta do app (acima).")+"</p>")+
  '<details class="wa-man" id="wa-man"><summary>🔑 Ligar com uma chave de acesso (avançado)</summary>'+
  '<p class="note">Use enquanto a coexistência não é liberada (por exemplo, com o número de teste da Meta). Os dados ficam no painel da Meta → WhatsApp → Configuração da API. <b>A chave é secreta:</b> cole só aqui, nunca mande por mensagem.</p>'+
  '<label for="wa-mpid">Phone Number ID</label><input id="wa-mpid" inputmode="numeric" autocomplete="off" placeholder="Só números">'+
  '<label for="wa-mwaba">ID da conta do WhatsApp (WABA)</label><input id="wa-mwaba" inputmode="numeric" autocomplete="off" placeholder="Só números">'+
  '<label for="wa-mtok">Chave de acesso (token)</label><input id="wa-mtok" type="password" autocomplete="off" placeholder="Cole a chave aqui">'+
  '<button type="button" class="s" id="wa-mgo">Ligar com a chave</button></details></div>'}
function waEsBind(c){var rg=$("wa-regb");if(rg)rg.onclick=function(){var pin=$("wa-pin").value.trim();if(!/^\d{6}$/.test(pin)){toast("O PIN precisa ter 6 números.",1);return}
  if(!confirm("Registrar "+((c.es||{}).phone||"este número")+" na API do WhatsApp? Use só com o número de teste ou um número exclusivo do sistema."))return;
  rg.disabled=true;waEsPost({action:"register",pin:pin},"Número registrado. Já dá para enviar mensagens.",null,function(){rg.disabled=false})};
 var mg=$("wa-mgo");if(mg)mg.onclick=function(){var tk=$("wa-mtok").value.trim();if(!tk){toast("Cole a chave de acesso.",1);return}
  mg.disabled=true;waEsPost({action:"manual",phone_number_id:$("wa-mpid").value.trim(),waba_id:$("wa-mwaba").value.trim(),token:tk},"Número ligado. Já dá para responder pelo sistema.",function(){WA.loaded=0},function(){mg.disabled=false})};
 var s=$("wa-es-save");if(s)s.onclick=function(){waEsPost({action:"settings",app_id:$("wa-app").value,config_id:$("wa-conf").value},"IDs salvos.")};
 var y=$("wa-sync");if(y)y.onclick=function(){y.disabled=true;waEsPost({action:"sync"},null,function(r){var sy=r.sync||{};toast(sy.history==="ok"||sy.smb_app_state_sync==="ok"?"Pedido enviado. O histórico chega aos poucos.":"A Meta não aceitou: "+(sy.history||sy.smb_app_state_sync||""),sy.history!=="ok"&&sy.smb_app_state_sync!=="ok")})};
 var u=$("wa-unlink");if(u)u.onclick=function(){if(confirm("Desconectar o número da loja do assistente? O WhatsApp no celular continua funcionando; as conversas já recebidas ficam guardadas."))waEsPost({action:"unlink"},"Número desconectado do assistente.")}}
function waEsPost(b,msg,cb,fail){api("/api/wa/es","POST",b).then(function(c){waCfgHtml(c);if(msg)toast(msg);if(cb)cb(c)},function(e){toast(e.message,1);var y=$("wa-sync");if(y)y.disabled=false;if(fail)fail(e)})}
function waCfgPost(b,msg){api("/api/wa/config","POST",b).then(function(c){waCfgHtml(c);if(msg)toast(msg);WA.connected=c.connected;WA.loaded=0},function(e){toast(e.message,1)})}

/* ---------- eventos ---------- */
document.addEventListener("click",function(e){var r=e.target.closest&&e.target.closest("[data-wa]");if(r){waOpen(r.dataset.wa);return}
 var f=e.target.closest&&e.target.closest("[data-waf]");if(f){WA.filter=f.dataset.waf;renderWA()}});
(function(){var s=$("wa-search");if(s)s.oninput=function(){WA.q=s.value;renderWA()};var rb=$("wa-refresh");if(rb)rb.onclick=function(){waLoad(true).then(function(){toast("Atualizado.")})}})();
/* ---------- Avisos da agenda no celular (notificação, mesmo com o app fechado) ---------- */
var PUSH_IOS=/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1),
 PUSH_PWA=(window.matchMedia&&matchMedia("(display-mode: standalone)").matches)||navigator.standalone===true;
function pushCan(){return"serviceWorker"in navigator&&"PushManager"in window&&"Notification"in window}
function pushSub(){if(!pushCan())return Promise.resolve(null);return navigator.serviceWorker.getRegistration().then(function(r){return r?r.pushManager.getSubscription():null}).catch(function(){return null})}
function pushOff(){return Promise.race([pushSub().then(function(s){if(!s)return;return api("/api/push/unsub","POST",{endpoint:s.endpoint}).catch(function(){}).then(function(){return s.unsubscribe()})}).catch(function(){}),new Promise(function(r){setTimeout(r,3000)})])}
function pushKey(b){var s=atob(b.replace(/-/g,"+").replace(/_/g,"/")+"===".slice((b.length+3)%4)),u=new Uint8Array(s.length);for(var i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u}
function pushLabel(){var t=$("a-push-t");if(!t)return;pushSub().then(function(s){if(!s||Notification.permission!=="granted"){t.textContent="Ativar avisos no celular";$("a-push").classList.remove("on");return}
 api("/api/push/state","POST",{endpoint:s.endpoint}).then(function(r){t.textContent=r.on?"Avisos ligados neste aparelho":"Ativar avisos no celular";$("a-push").classList.toggle("on",!!r.on)},function(){})})}
function pushDlg(){
 if(!pushCan()||(PUSH_IOS&&!PUSH_PWA)){dlg("🔔 Avisos no celular",PUSH_IOS&&!PUSH_PWA?
  '<p>No <b>iPhone</b> os avisos só funcionam com o Oásis Assist <b>instalado na tela de início</b>:</p><ol class="steps"><li>Abra este site no <b>Safari</b>.</li><li>Toque em <b>Compartilhar</b> (o quadrado com a seta ↑).</li><li>Escolha <b>Adicionar à Tela de Início</b>.</li><li>Abra pelo <b>ícone novo</b>, entre na Agenda e toque em 🔔 de novo.</li></ol><p class="note">Precisa do iOS 16.4 ou mais novo.</p>':
  '<p>Este navegador não consegue receber avisos.</p><p class="note">No Android, use o <b>Chrome</b>. No computador, Chrome, Edge ou Firefox.</p>');return}
 if(Notification.permission==="denied"){dlg("🔔 Avisos no celular",'<p>Os avisos estão <b>bloqueados</b> para este site.</p><p>Para liberar: toque no <b>cadeado 🔒</b> ao lado do endereço do site → <b>Permissões</b> (ou Configurações do site) → <b>Notificações</b> → <b>Permitir</b>. Depois volte aqui.</p>');return}
 pushSub().then(function(s){return s?api("/api/push/state","POST",{endpoint:s.endpoint}).catch(function(){return{on:false}}):{on:false}}).then(function(st){
  var lead=st.on?st.lead:60,opt=function(v,t){return'<option value="'+v+'"'+(v===lead?" selected":"")+">"+t+"</option>"};
  dlg("🔔 Avisos no celular",'<form id="pf"><p class="note" style="margin-top:0">O celular avisa os compromissos da agenda, <b>mesmo com o app fechado</b>. Vale só para este aparelho.</p>'+
   '<label for="pf-lead">Avisar antes de cada compromisso</label><select id="pf-lead">'+opt(15,"15 minutos antes")+opt(30,"30 minutos antes")+opt(60,"1 hora antes")+opt(120,"2 horas antes")+opt(1440,"1 dia antes")+opt(0,"Não avisar antes")+"</select>"+
   '<label class="chk"><input type="checkbox" id="pf-morn"'+(st.on&&!st.morning?"":" checked")+'> Resumo do dia às 7h da manhã</label>'+
   '<label for="pf-scope">Quais compromissos</label><select id="pf-scope"><option value="mine">Os meus e os sem responsável</option><option value="all"'+(st.scope==="all"?" selected":"")+">Todos da equipe</option></select>"+
   '<button type="submit" id="pf-go">'+(st.on?"Salvar":"🔔 Ativar avisos neste aparelho")+"</button>"+(st.on?'<div class="actions"><button type="button" class="danger" id="pf-off">Desligar avisos neste aparelho</button></div>':"")+
   '<p class="note">Compromissos sem horário aparecem só no resumo da manhã. Os avisos são enviados criptografados direto para o aparelho.</p><p class="err" id="pf-err"></p></form>',
   function(b){var go=b.querySelector("#pf-go"),er=b.querySelector("#pf-err");
    b.querySelector("#pf").onsubmit=function(e){e.preventDefault();if(go.disabled)return;go.disabled=true;er.textContent="";
     var prefs={lead:+b.querySelector("#pf-lead").value,morning:b.querySelector("#pf-morn").checked,scope:b.querySelector("#pf-scope").value,test:!st.on};
     Notification.requestPermission().then(function(p){if(p!=="granted")throw new Error(p==="denied"?"Você bloqueou os avisos. Libere em: cadeado 🔒 → Permissões → Notificações.":"É preciso tocar em Permitir para receber os avisos.");
      return Promise.all([navigator.serviceWorker.ready,api("/api/push/key")])}).then(function(x){var reg=x[0];
      return reg.pushManager.getSubscription().then(function(s){return s||reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:pushKey(x[1].key)})})})
     .then(function(s){var j=s.toJSON();return api("/api/push/sub","POST",Object.assign({endpoint:j.endpoint,keys:j.keys},prefs))})
     .then(function(r){closeDlg();if(st.on)toast("Avisos atualizados.");else if(r.test>=200&&r.test<300)toast("Avisos ligados! Deve chegar uma notificação de teste agora.");else toast("Avisos ligados, mas o serviço de avisos do celular não confirmou o teste (código "+(r.test||"sem resposta")+"). Me avise se não chegar.",1);pushLabel()},
      function(x){go.disabled=false;er.textContent=x&&x.message&&!/push service|AbortError|NotAllowed/i.test(x.message)?x.message:"Não foi possível ligar os avisos neste navegador. Tente pelo Chrome (Android) ou pelo app instalado (iPhone)."})};
    var off=b.querySelector("#pf-off");if(off)off.onclick=function(){pushOff().then(function(){closeDlg();toast("Avisos desligados neste aparelho.");pushLabel()})}})})}
(function(){var a=$("a-push");if(a)a.onclick=pushDlg;var t=0;document.addEventListener("click",function(e){if(e.target.closest&&e.target.closest('[data-v="agenda"]')&&!t){t=1;setTimeout(function(){t=0;pushLabel()},300)}});if(ME)pushLabel()})();
