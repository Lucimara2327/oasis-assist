// Monta public/index.html a partir da calculadora ORIGINAL + casca do app.
// Cada troca no original precisa encontrar o trecho exatamente 1 vez; senão o build para.
// Lista das trocas = documentação das mudanças na calculadora (ver ALTERACOES.md).
import { readFileSync, writeFileSync } from "node:fs";

const root = new URL("..", import.meta.url).pathname;
const orig = readFileSync(root + "original/calculadora-original.html", "utf8");
const shell = readFileSync(root + "src/shell.html", "utf8");
const appCss = readFileSync(root + "src/app.css", "utf8");
const appJs = readFileSync(root + "src/app.js", "utf8");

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
pre = rep(pre, 'Todos os valores são editáveis e ficam salvos neste aparelho. Os orçamentos já adicionados usam os preços atuais da tabela.',
  'Tabela oficial da empresa: a mesma em todos os aparelhos. Os orçamentos abertos na calculadora usam os preços atuais da tabela.', "texto da tabela");
markup = rep(markup, '<input id="cli">', '<input id="cli" list="dl-cli" autocomplete="off">', "cliente com lista");
markup = rep(markup, '<button id="ger">📋 Gerar orçamento</button>', '<button id="ger">📋 Gerar orçamento</button><button class="s" id="sdraft">💾 Salvar rascunho</button>', "botão rascunho");
markup = rep(markup, '<button id="sv">Salvar orçamento</button>',
  '<label for="q-status">Situação do orçamento</label><select id="q-status"><option value="rascunho">Rascunho</option><option value="enviado" selected>Enviado — aguardando aprovação</option><option value="aprovado">Aprovado</option><option value="recusado">Recusado</option><option value="cancelado">Cancelado</option></select><button id="sv">Salvar orçamento</button>', "situação ao salvar");
markup = rep(markup, '<h2 style="margin-top:0">Orçamentos salvos</h2>', '<h2 style="margin-top:0">Salvos só neste aparelho (versão antiga)</h2>', "lista antiga");
css = rep(css, '.tabs{display:grid;grid-template-columns:repeat(4,1fr)', '.tabs{display:grid;grid-template-columns:repeat(3,1fr)', "3 abas");
css = rep(css, 'main{max-width:640px;margin:0 auto;padding:18px 14px 50px}', '', "largura vai para a casca");

// ---------- script ----------
js = rep(js, 'HOJE=new Date().toLocaleDateString("pt-BR")', 'HOJE=new Date().toLocaleDateString("pt-BR",{timeZone:"America/Bahia"})', "data no fuso da Bahia");
js = rep(js, 'function save(){try{localStorage.setItem("oasis_cfg_v2",JSON.stringify(C))}catch(e){}}', 'function save(){try{localStorage.setItem("oasis_cfg_v2",JSON.stringify(C))}catch(e){}if(window.onCfgSaved)onCfgSaved()}', "preço sincroniza");
js = rep(js, 'function cfgEdit(e){var el=e.target;', 'function cfgEdit(e){var el=e.target;if(!canEditPrices()){cfgRows();return}', "só dono edita");
js = rep(js, '.join("")}\nfunction cfgEdit(e)', '.join("");lockPrices()}\nfunction cfgEdit(e)', "trava campos para membro");
js = rep(js, 'function tab(n){["txt","man","for","pre"]', 'function tab(n){["txt","man","for"]', "3 abas no script");
js = rep(js, '$("sv").addEventListener("click",function(){var L=saved();L.unshift({d:HOJE,c:$("cli").value.trim(),t:render().T,x:lastTxt});try{localStorage.setItem("oasis_orcs",JSON.stringify(L.slice(0,50)))}catch(e){}$("sv").textContent="Salvo!";setTimeout(function(){$("sv").textContent="Salvar orçamento"},1500);showSaved()});',
  '$("sv").addEventListener("click",function(){saveQuote(false)});', "salvar na nuvem");
js = rep(js, '$("rst").addEventListener("click",function(){if(confirm(', '$("rst").addEventListener("click",function(){if(!canEditPrices()){alert("Somente o dono pode alterar a tabela de preços.");return}if(confirm(', "restaurar só dono");
js = rep(js, '$("addm").textContent="Adicionar item";render()});', '$("addm").textContent="Adicionar item";render();if(window.onNovo)onNovo()});', "novo orçamento limpa vínculo");
js = rep(js, 'window.open("https://wa.me/?text="+encodeURIComponent(lastWa),"_blank")', 'window.open(waLink($("fone").value,lastWa),"_blank")', "WhatsApp direto no número");

// O motor de cálculo não pode ter mudado
if (between("<x>" + js, "/*ENGINE*/", "/*END*/") !== engine) throw new Error("O motor de cálculo foi alterado!");

const page = `<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#04292c"><meta name="robots" content="noindex, nofollow">
<link rel="manifest" href="/manifest.webmanifest"><link rel="icon" href="/icon.svg"><link rel="apple-touch-icon" href="/icon.svg">
<meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Oásis">
<title>Oásis Assist — Oásis Vidros</title>
<style>${css}
${appCss}</style></head><body>
${shell.replace("{{CALC_MARKUP}}", () => markup.trim()).replace("{{PRE_MARKUP}}", () => pre)}
<script>
${js}
${appJs}
</script></body></html>
`;
writeFileSync(root + "public/index.html", page);
console.log("public/index.html gerado:", page.length, "bytes; motor de cálculo idêntico ao original ✔");
