// Monta public/index.html a partir da calculadora ORIGINAL + casca do app.
// Cada troca no original precisa encontrar o trecho exatamente 1 vez; senão o build para.
// Lista das trocas = documentação das mudanças na calculadora (ver ALTERACOES.md).
import { readFileSync, writeFileSync, existsSync } from "node:fs";

const root = new URL("..", import.meta.url).pathname;
const orig = readFileSync(root + "original/calculadora-original.html", "utf8");
const shell = readFileSync(root + "src/shell.html", "utf8");
const appCss = readFileSync(root + "src/app.css", "utf8");
const appJs = readFileSync(root + "src/app.js", "utf8");
const pdfJs = readFileSync(root + "src/pdfs.js", "utf8");
const finJs = readFileSync(root + "src/fin.js", "utf8");
const svcJs = readFileSync(root + "src/svc.js", "utf8");
const waJs = readFileSync(root + "src/wa.js", "utf8");
const calc2Js = readFileSync(root + "src/calc2.js", "utf8");
const pre2Js = readFileSync(root + "src/pre2.js", "utf8");
const pdf2Js = readFileSync(root + "src/pdf2.js", "utf8");
const calc3Js = readFileSync(root + "src/calc3.js", "utf8");

function between(s, a, b) { const i = s.indexOf(a), j = s.indexOf(b, i + a.length); if (i < 0 || j < 0) throw new Error("trecho não encontrado: " + a); return s.slice(i + a.length, j); }
function rep(s, from, to, label) {
  const n = s.split(from).length - 1;
  if (n !== 1) throw new Error(`Troca "${label}": esperado 1 ocorrência, achei ${n}`);
  return s.replace(from, () => to);
}

let css = between(orig, "<style>", "</style>");
let markup = between(orig, "<body><main>", "<script>");
let js = between(orig, "<script>", "</script></main>");

const engine = between(orig, "/*ENGINE*/", "/*END*/");

// ---------- markup ----------
markup = rep(markup, '<h1>🪟 Oásis Vidraçaria — Orçamentos</h1>', '<h1 class="h1" style="margin-bottom:12px">Orçamento</h1>', "título");
markup = rep(markup, '<button data-t="pre">💲 Preços</button>', '', "aba Preços vira tela própria");
const preStart = markup.indexOf('<div class="pane" id="p-pre">'), preEnd = markup.indexOf('<div id="flow">');
if (preStart < 0 || preEnd < 0) throw new Error("bloco de preços não encontrado");
let pre = markup.slice(preStart, preEnd).trim();
markup = markup.slice(0, preStart) + markup.slice(preEnd);
pre = rep(pre, '<div class="pane" id="p-pre">', '<div id="p-pre">', "preços fora das abas");
// telas grandes: calculadora em duas colunas (entrada à esquerda, itens/total à direita)
markup = rep(markup, '<label for="cli">Cliente</label><input id="cli">\n<label for="fone">Fone</label><input id="fone" inputmode="tel">\n', '<p class="note" style="margin-top:0">Cliente e telefone ficam no topo do orçamento.</p>\n', "cliente sai do PDF simples");
markup = rep(markup, '<div class="tabs">', '<div class="calc-l"><div class="card" id="cli-card"><div class="g2"><div><label for="cli">Cliente</label><input id="cli" list="dl-cli" autocomplete="off" placeholder="Nome do cliente"></div><div><label for="fone">Telefone / WhatsApp</label><input id="fone" inputmode="tel" autocomplete="off" placeholder="(75) 9…"></div></div><p class="note" style="margin-bottom:0">Escolha um cliente já cadastrado ou digite um nome novo. Ele vai para a mensagem, os PDFs e é cadastrado ao salvar.</p></div><div class="tabs">', "coluna esquerda da calculadora + cliente no topo");
markup = rep(markup, '<div id="flow">', '</div><div id="flow">', "coluna direita da calculadora");
pre = rep(pre, 'Todos os valores são editáveis e ficam salvos neste aparelho. Os orçamentos já adicionados usam os preços atuais da tabela.',
  'Tabela oficial da empresa: a mesma em todos os aparelhos. Os orçamentos abertos na calculadora usam os preços atuais da tabela.', "texto da tabela");
markup = rep(markup, '<button id="ger">📋 Gerar orçamento</button>', '<button id="ger">📋 Gerar orçamento</button><button class="s" id="sdraft">💾 Salvar rascunho</button>', "botão rascunho");
markup = rep(markup, '<button id="sv">Salvar orçamento</button>',
  '<label for="q-status">Situação do orçamento</label><select id="q-status"><option value="rascunho">Rascunho</option><option value="enviado" selected>Enviado — aguardando aprovação</option><option value="aprovado">Aprovado</option><option value="recusado">Recusado</option><option value="cancelado">Cancelado</option></select><button id="sv">Salvar orçamento</button>', "situação ao salvar");
markup = rep(markup, '<h2 style="margin-top:0">Orçamentos salvos</h2>', '<h2 style="margin-top:0">Salvos só neste aparelho (versão antiga)</h2>', "lista antiga");
css = rep(css, '.tabs{display:grid;grid-template-columns:repeat(4,1fr)', '.tabs{display:grid;grid-template-columns:repeat(3,1fr)', "3 abas");
css = rep(css, 'main{max-width:640px;margin:0 auto;padding:18px 14px 50px}', '', "largura vai para a casca");

// Dados do serviço (pedido do cliente): box mostra só a cor (espessura é padrão; sem tipo de abertura)
markup = rep(markup, '<div data-p="abrir correr janela bascul fecha vidro"><div class="g3"><div><label for="mc">Cor</label>', '<div data-p="abrir correr janela bascul fecha vidro box"><div class="g3"><div><label for="mc">Cor do vidro</label>', "box mostra a cor");
markup = rep(markup, '<div><label for="me">Espessura</label>', '<div data-p="abrir correr janela bascul fecha vidro"><label for="me">Espessura</label>', "box sem espessura");
markup = rep(markup, '<div><label for="mj">Jateado</label>', '<div data-p="abrir correr janela bascul fecha vidro"><label for="mj">Jateado</label>', "box sem jateado");
markup = rep(markup, 'Box usa preço especial de vidro (não usa a tabela geral).', 'Box usa preço especial de vidro (não usa a tabela geral). A espessura é padrão; a cor não muda o preço.', "nota do box");
markup = rep(markup, '<h2 style="margin-top:0">Itens do orçamento</h2><div id="its"></div>', '<h2 style="margin-top:0">Itens do orçamento</h2><div id="its"></div><div class="svcd"><label for="sloc">Local de instalação</label><input id="sloc" maxlength="120" autocomplete="off" placeholder="Ex.: banheiro da suíte, 2º andar"><label for="sobs">Observações</label><textarea id="sobs" maxlength="500" style="min-height:64px" placeholder="Ex.: cliente prefere instalação pela manhã"></textarea></div>', "local de instalação e observações");

// ---------- script ----------
js = rep(js, 'HOJE=new Date().toLocaleDateString("pt-BR")', 'HOJE=new Date().toLocaleDateString("pt-BR",{timeZone:"America/Bahia"})', "data no fuso da Bahia");
js = rep(js, 'function save(){try{localStorage.setItem("oasis_cfg_v2",JSON.stringify(C))}catch(e){}}', 'function save(){try{localStorage.setItem("oasis_cfg_v2",JSON.stringify(C))}catch(e){}if(window.onCfgSaved)onCfgSaved()}', "preço sincroniza");
js = rep(js, 'function cfgEdit(e){var el=e.target;', 'function cfgEdit(e){var el=e.target;if(!canEditPrices()){cfgRows();return}', "só administrador edita");
js = rep(js, '.join("")}\nfunction cfgEdit(e)', '.join("");lockPrices()}\nfunction cfgEdit(e)', "trava campos para membro");
js = rep(js, 'function tab(n){["txt","man","for","pre"]', 'function tab(n){["txt","man","for"]', "3 abas no script");
js = rep(js, '$("sv").addEventListener("click",function(){var L=saved();L.unshift({d:HOJE,c:$("cli").value.trim(),t:render().T,x:lastTxt});try{localStorage.setItem("oasis_orcs",JSON.stringify(L.slice(0,50)))}catch(e){}$("sv").textContent="Salvo!";setTimeout(function(){$("sv").textContent="Salvar orçamento"},1500);showSaved()});',
  '$("sv").addEventListener("click",function(){saveQuote(false)});', "salvar na nuvem");
js = rep(js, '$("rst").addEventListener("click",function(){if(confirm(', '$("rst").addEventListener("click",function(){if(!canEditPrices()){alert("Somente administradores podem alterar a tabela de preços.");return}if(confirm(', "restaurar só administrador");
js = rep(js, '$("addm").textContent="Adicionar item";render()});', '$("addm").textContent="Adicionar item";render();if(window.onNovo)onNovo()});', "novo orçamento limpa vínculo");
js = rep(js, 'window.open("https://wa.me/?text="+encodeURIComponent(lastWa),"_blank")', 'window.open(waLink($("fone").value,lastWa),"_blank")', "WhatsApp direto no número");

js = rep(js, 'var v=it.prod==="box"?"vidro do box":', 'var v=it.prod==="box"?"vidro do box"+(COR[it.cor]?" "+COR[it.cor].toLowerCase():""):', "box mostra a cor na descrição");
js = rep(js, 'if(p!=="abrir"&&p!=="correr")it.fol=0;', 'if(p!=="abrir"&&p!=="correr")it.fol=0;if(p==="box")it.jat=false;', "box sem jateado no item");
js = rep(js, '  if(prod==="box")sug("💡 Box: pergunte o modelo (frontal de correr, de abrir, de canto, camarão…). Hoje só o box frontal de correr tem preço.");\n', '', "box sem pergunta de tipo de abertura");
js = rep(js, 't+="\\n\\nTOTAL: "+brl(r.T);', 'var sv0=svcTxt();if(sv0.length)t+="\\n"+sv0.join("\\n");t+="\\n\\nTOTAL: "+brl(r.T);', "serviço no texto");
js = rep(js, 'w+="\\n*Total: "+brl(r.T)+"*";', 'var sv1=svcTxt();if(sv1.length)w+="\\n"+sv1.join("\\n")+"\\n";w+="\\n*Total: "+brl(r.T)+"*";', "serviço no WhatsApp");
js = rep(js, 'if(r.pend&&!cal)line("* Valores sujeitos a confirmação.",null,{sz:8.5,nl:1});', 'svcTxt().forEach(function(s){line(s,null,{nl:1})});if(r.pend&&!cal)line("* Valores sujeitos a confirmação.",null,{sz:8.5,nl:1});', "serviço no PDF A4");
js = rep(js, `'<div class="obs">Observações:'+`, `'<div class="obs">Observações:'+svcTxt().map(function(s){return"<br>"+esc(s)}).join("")+`, "serviço na impressão");

// PDFs simples e formal reescritos em src/pdfs.js: tipo de documento (Orçamento / Pedido concluído / Recibo)
// e só aparecem os campos preenchidos. O motor de cálculo não é tocado.
function cutFn(src, a, b, label) { const i = src.indexOf(a), j = src.indexOf(b, i); if (i < 0 || j < 0 || src.indexOf(a, i + 1) >= 0) throw new Error("bloco não encontrado: " + label); return src.slice(0, i) + src.slice(j); }
js = cutFn(js, "function pdfSimples(r){", "var EMP=", "PDF simples");
js = cutFn(js, "function pdfFormal(r){", "function pdfA4(", "PDF formal");
js = rep(js, "function pdfA4(kind,r){", pdfJs + "function pdfA4(kind,r){", "novos PDFs");
// serviços livres (sem cálculo): entram no total, na mensagem e nos PDFs
js = rep(js, 'function makePdf(kind,btn){var r=render();\n if(!items.length){alert("Faça o cálculo primeiro, na aba Mensagem ou Manual.");return}', 'function makePdf(kind,btn){var r=render();\n if(!items.length&&!FX.length){alert("Faça o cálculo (aba Mensagem ou Manual) ou escreva os serviços no card Serviços para o PDF.");return}', "PDF só com serviços livres");
js = rep(js, 'function gerar(){var r=render();if(!items.length)return;', 'function gerar(){var r=render();if(!items.length&&!FX.length)return;', "mensagem só com serviços livres");
js = rep(js, String.raw`items.forEach(function(it,i){t+=(i+1)+") "+desc(it)+"\n   "+brl(calc(it,C).venda)+"\n"});`, String.raw`items.forEach(function(it,i){t+=(i+1)+") "+desc(it)+"\n   "+brl(calc(it,C).venda)+"\n"});t+=fxTxt(0);`, "serviços livres no texto");
js = rep(js, String.raw`items.forEach(function(it,i){w+=(i+1)+") "+desc(it)+"\n   *"+brl(calc(it,C).venda)+"*\n"});`, String.raw`items.forEach(function(it,i){w+=(i+1)+") "+desc(it)+"\n   *"+brl(calc(it,C).venda)+"*\n"});w+=fxTxt(1);`, "serviços livres no WhatsApp");
js = rep(js, 'items.forEach(function(it,i){trow([String(i+1),desc(it).replace(/ — qtd \\d+$/,""),String(it.q),brl(calc(it,C).venda)],["c","l","c","r"])});', 'items.forEach(function(it,i){trow([String(i+1),desc(it).replace(/ — qtd \\d+$/,""),String(it.q),brl(calc(it,C).venda)],["c","l","c","r"])});FX.forEach(function(x,i){trow([String(items.length+i+1),x.d,String(x.q),brl(fxT(x))],["c","l","c","r"])});', "serviços livres no PDF A4");
js = rep(js, '  y+=8;if(r.tp)line("Transporte",brl(r.tp));}', '  FX.forEach(function(x){line(x.d+" (serviço sem cálculo"+(x.q>1?", "+x.q+" × "+brl(x.v):"")+")",brl(fxT(x)))});\n  y+=8;if(r.tp)line("Transporte",brl(r.tp));}', "serviços livres na conferência");
js = rep(js, 'd.text(cal?"CONFERÊNCIA DE CÁLCULO":"ORÇAMENTO"', 'd.text(cal?"CONFERÊNCIA DE CÁLCULO":DOCT().t', "tipo no PDF A4");
js = rep(js, 'ttl=kind==="calc"?"Conferência de cálculo":"Orçamento"', 'ttl=kind==="calc"?"Conferência de cálculo":DOCT().n', "tipo na impressão");
js = rep(js, '(kind==="simples"?"Pedido":kind==="formal"?"Orcamento":"Calculo")', '(kind==="calc"?"Calculo":DOCT().file+(kind==="simples"?"-simples":""))', "nome do arquivo pelo tipo");
markup = rep(markup, '<details class="card" id="dform">', '<div class="card"><label for="dtipo" style="margin-top:0">Tipo de documento</label><select id="dtipo"><option value="orc">Orçamento</option><option value="ped">Pedido concluído</option><option value="rec">Recibo</option></select><p class="note">Vale para o PDF formal e o simples. Campos deixados em branco não aparecem no PDF.</p></div><details class="card" id="dform">', "escolha do tipo de documento");
markup = rep(markup, '<details class="card" id="dform">', '<div class="card fx-card" id="fx-card"><h2 style="margin-top:0">📝 Escreva e a IA monta o PDF</h2><p class="note">Escreva do seu jeito os serviços com o valor de cada um e, se quiser, o nome do cliente, telefone, endereço, como vai pagar (ex.: 4x no cartão) e se é orçamento, pedido concluído ou recibo. A IA organiza os serviços e preenche os campos. Depois é só conferir e gerar o PDF. Não precisa fazer o cálculo.</p><label for="fx-txt">Escreva ou cole aqui</label><textarea id="fx-txt" rows="4" maxlength="3000" placeholder="Ex.: Recibo para Maria Souza, Rua das Flores 10, Centro. Instalação de box fumê 980, troca de 4 roldanas 25 cada. Pagou 4x no cartão."></textarea><div class="fx-act"><button type="button" id="fx-ai">✨ Organizar com IA</button><button type="button" class="s" id="fx-add">+ Adicionar sem IA</button></div><p class="note" id="fx-msg" role="status" aria-live="polite"></p><div id="fx-list"></div><div class="fx-act" id="fx-gen" hidden><button type="button" id="fx-gf">📑 Gerar PDF formal</button><button type="button" id="fx-gs">📄 Gerar PDF simples</button></div></div><details class="card" id="dform">', "card serviços livres");

// Telefone de contato (vai no texto, WhatsApp e PDFs)
js = rep(js, 'function cxRows(){$("cC").innerHTML=CX.map(', 'function cxRows(){$("cC").innerHTML=CX.filter(function(x){return!x.u}).map(', "serviços da equipe têm card próprio");
js = rep(js, 'tel:"(75) 9 8854-8387"', 'tel:"+55 75 8815-9008"', "novo telefone de contato");
// Desconto do orçamento (card "🏷️ Desconto"): r.dsc / r.sub vêm do render() (ver src/pdfs.js); entra em todos os textos e documentos
markup = rep(markup, '<div id="avs" style="margin-top:8px"></div>', '<div id="avs" style="margin-top:8px"></div><div class="dsc-card" id="dsc-card"><div class="dsc-row"><label for="dsv">🏷️ Desconto</label><input id="dsv" inputmode="decimal" placeholder="0" autocomplete="off" maxlength="10" aria-describedby="dsc-info"><div class="seg" role="group" aria-label="Tipo de desconto"><button type="button" data-dst="%" aria-pressed="true">%</button><button type="button" data-dst="R$" aria-pressed="false">R$</button></div><input type="hidden" id="dst" value="%"></div><div class="dsc-info" id="dsc-info" aria-live="polite"></div></div>', "card de desconto");
js = rep(js, 'if(r.tp)t+="\\nTransporte: "+brl(r.tp);', 'if(r.tp)t+="\\nTransporte: "+brl(r.tp);if(r.dsc)t+="\\nSubtotal: "+brl(r.sub)+"\\n"+dscLbl(r)+": - "+brl(r.dsc);', "desconto no texto");
js = rep(js, 'if(r.tp)w+="\\nTransporte: "+brl(r.tp);', 'if(r.tp)w+="\\nTransporte: "+brl(r.tp);if(r.dsc)w+="\\nSubtotal: "+brl(r.sub)+"\\n"+dscLbl(r)+": - "+brl(r.dsc);', "desconto no WhatsApp");
js = rep(js, 'line("TOTAL",brl(r.T),{b:1,sz:12,fill:FL});', 'if(r.dsc)line(dscLbl(r),"- "+brl(r.dsc));line("TOTAL",brl(r.T),{b:1,sz:12,fill:FL});', "desconto no PDF de cálculo");
js = rep(js, '\'<tr class="t"><td>TOTAL</td>', '(r.dsc?"<tr><td>"+esc(dscLbl(r))+\'</td><td class="v">- \'+brl(r.dsc)+"</td></tr>":"")+\'<tr class="t"><td>TOTAL</td>', "desconto no documento de cálculo");
js = rep(js, 'b+=\'<tr class="t"><td colspan="\'+cs+\'">TOTAL</td>', 'if(r.dsc)b+=\'<tr><td colspan="\'+cs+\'">\'+esc(dscLbl(r))+\'</td><td class="v">- \'+brl(r.dsc)+"</td></tr>";b+=\'<tr class="t"><td colspan="\'+cs+\'">TOTAL</td>', "desconto no documento impresso");
js = rep(js, 'if(tp)d.push(["","Transporte",tp]);', 'if(tp)d.push(["","Transporte",tp]);if(r.dsc)d.push(["",dscLbl(r),-r.dsc]);', "desconto no pedido impresso");
// Logo nos PDFs: se existirem assets/logo-400.jpg e assets/logo-256.jpg (JPEG RGB baseline), entram aqui
{
  const f1 = root + "assets/logo-400.jpg";
  if (existsSync(f1)) {
    const d1 = "data:image/jpeg;base64," + readFileSync(f1).toString("base64");
    // uma cópia só (LOGO2 reaproveita a mesma imagem) para o app ficar leve
    js = rep(js, 'var LOGO="";var LOGO2="";', `var LOGO="${d1}";var LOGO2=LOGO;`, "logo da Oásis nos PDFs");
    console.log("logo incluída nos PDFs ✔");
  } else console.log("aviso: sem assets/logo-400.jpg — PDFs saem sem logo");
}

// O motor de cálculo não pode ter mudado
if (between("<x>" + js, "/*ENGINE*/", "/*END*/") !== engine) throw new Error("O motor de cálculo foi alterado!");

const page = `<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#04292c">
<script id="theme0">try{(function(){var t=localStorage.getItem("oa_theme")||"dark";if(t==="light"||(t==="auto"&&matchMedia("(prefers-color-scheme: light)").matches)){document.documentElement.dataset.theme="light";document.querySelector('meta[name="theme-color"]').content="#eef6f5"}})()}catch(e){}</script><meta name="robots" content="noindex, nofollow">
<link rel="manifest" href="/manifest.webmanifest"><link rel="icon" href="/icon.svg"><link rel="apple-touch-icon" href="/icon-192.png">
<meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Oásis">
<title>Oásis Assist — Oásis Vidros</title>
<style>${css}
${appCss}</style></head><body>
${shell.replace("{{CALC_MARKUP}}", () => markup.trim()).replace("{{PRE_MARKUP}}", () => pre)}
<script>
${js}
${appJs}
${finJs}
${svcJs}
${waJs}
${calc2Js}
${pre2Js}
${pdf2Js}
${calc3Js}
</script></body></html>
`;
writeFileSync(root + "public/index.html", page);
console.log("public/index.html gerado:", page.length, "bytes; motor de cálculo idêntico ao original ✔");
