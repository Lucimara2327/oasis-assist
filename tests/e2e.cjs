const { chromium } = require("playwright");
const BASE = process.env.BASE || "http://localhost:8787";
const SHOTS = process.env.SHOTS || "./test-shots";
let fails = 0;
function ok(c, m) { console.log((c ? "✅ " : "❌ ") + m); if (!c) fails++; }
const sleep = ms => new Promise(r => setTimeout(r, ms));
// Ajustes agora tem seções que abrem e fecham: abre todas para os testes seguintes
// menu novo: o orçamento abre pelo botão + (continua o que está aberto, se houver)
const toCalc = async p => { await p.click("#fab"); await p.waitForSelector("#sheet:not([hidden])"); await p.click((await p.isVisible("#sheet-cont")) ? "#sheet-cont" : '#sheet [data-go="newquote"]'); await p.waitForFunction(() => VIEW === "calc"); };
// PDFs têm página própria (+ → Documento em PDF)
const toPdf = async p => { await p.click("#fab"); await p.waitForSelector("#sheet:not([hidden])"); await p.click('#sheet [data-v="pdf"]'); await p.waitForFunction(() => VIEW === "pdf"); };
const toTxt = async p => { if (await p.evaluate(() => VIEW !== "calc")) await p.evaluate(() => show("calc")); await p.click('.tabs [data-t="txt"]'); };
const openSets = p => p.evaluate(() => document.querySelectorAll("#v-settings details.set").forEach(d => { if (!d.hidden) d.open = true; }));

(async () => {
  const b = await chromium.launch({ args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", "--autoplay-policy=no-user-gesture-required"] });
  const A = await b.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
  const pa = await A.newPage(); const errs = [];
  pa.on("pageerror", e => errs.push("A: " + e.message)); pa.on("dialog", d => d.accept());
  await pa.goto(BASE);
  await pa.waitForSelector("#f-setup:not([hidden])");
  ok(true, "Tela de primeiro acesso aparece");
  // código errado
  await pa.fill("#s-code", "errado"); await pa.fill("#s-name", "Dono Teste"); await pa.fill("#s-email", "dono@teste.com"); await pa.fill("#s-pass", "senha-forte-1");
  await pa.click("#f-setup button[type=submit]"); await pa.waitForFunction(() => document.querySelector("#s-err").textContent.length > 0);
  ok(/incorreto/.test(await pa.textContent("#s-err")), "Código de configuração errado é recusado");
  await pa.fill("#s-code", "teste-local-123"); await pa.fill("#s-pass", "senha-forte-1");
  await pa.click("#f-setup button[type=submit]");
  await pa.waitForSelector("#app:not([hidden])");
  ok(true, "Conta do dono criada e app aberto");
  await pa.waitForFunction(() => document.querySelector("#sync span").textContent === "Sincronizado", null, { timeout: 15000 });
  ok(true, "Status: Sincronizado");
  await pa.screenshot({ path: SHOTS + "/m-home.png", fullPage: true });

  // testes de conferência
  await pa.click('.hdr [data-v="more"]'); await pa.click('#v-more [data-go="pre"]');
  await pa.click("#tst");
  const tr = await pa.textContent("#tr");
  ok(!tr.includes("❌") && (tr.match(/✅/g) || []).length >= 12, "Testes de conferência da calculadora: todos ✅ (" + (tr.match(/✅/g) || []).length + ")");
  ok(!(await pa.isDisabled("#k_acr")), "Dono pode editar preços");
  { const want = await pa.evaluate(() => GL.map(x => x[0]));
    ok(await pa.evaluate((w) => w.every(k => document.getElementById("k_" + k)) && document.querySelectorAll("#cG input[data-g]").length === 9 && document.querySelectorAll("#cP .pr-g").length >= 5, want), "Preços organizados em grupos sem perder nenhum campo (" + want.length + " campos + 9 vidros)");
    await pa.fill("#pre-q", "puxador"); ok(await pa.isVisible("#k_pux") && !(await pa.isVisible("#k_esp3")), "Busca de preço filtra (puxador)"); await pa.fill("#pre-q", "");
    ok(await pa.isVisible("#k_esp3") && await pa.isVisible("#tst"), "Limpar a busca mostra tudo de novo");
    await pa.evaluate(() => scrollTo(0, 0)); await pa.screenshot({ path: SHOTS + "/precos-novo.png" }); }

  // orçamento pela mensagem
  await toCalc(pa);
  await pa.fill("#msg", "Box 1,60 x 1,90 e uma porta de abrir 80x210 de 2 folhas. Janela fixa/móvel 1,50 x 1,10 verde.");
  ok(await pa.isChecked("#ai-on"), "Opção Usar a IA vem ligada");
  await pa.click("#ler"); await pa.waitForFunction(() => !document.querySelector("#ler").disabled && items.length > 0, null, { timeout: 15000 });
  ok(/leitor normal/.test(await pa.textContent("#notas")), "Sem IA no servidor local: cai no leitor normal");
  const tt = await pa.textContent("#tt");
  ok(/R\$/.test(tt) && tt !== "R$ 0,00", "Mensagem interpretada, total: " + tt.replace(/\s/g, " "));
  ok((await pa.textContent("#its")).includes("vidro do box incolor"), "Box mostra a cor do vidro na descrição");
  ok(!(await pa.textContent("#notas")).includes("pergunte o modelo"), "Box não pede mais o tipo de abertura");
  ok(await pa.evaluate(() => { const u = new URL(waLink("(75) 98888-1111", "Olá! 😊 Tudo certo 🙏")); return u.host === "api.whatsapp.com" && u.searchParams.get("phone") === "5575988881111" && u.searchParams.get("text") === "Olá! 😊 Tudo certo 🙏"; }), "Link do WhatsApp mantém os emojis (endereço direto, sem redirecionar)");
  ok(/Entendi 3 itens/.test(await pa.textContent("#notas .c3-ok summary")) && (await pa.textContent("#notas")).includes("✅ Box de banheiro") && /assumi/.test(await pa.textContent("#notas .c3-sup")), "Leitura resumida: 'Entendi 3 itens' + o que foi suposto (detalhes completos continuam lá)");
  ok((await pa.locator("#its .c3-it .c3-ic").count()) === 3 && (await pa.locator("#its .c3-cf").count()) >= 1 && /Novo orçamento/.test(await pa.textContent(".c3-hd h1")) && /Rascunho/.test(await pa.textContent("#c3-st")), "Calculadora: título com situação, itens com ícone e aviso 'confirmar'");
  ok(await pa.evaluate(() => { const b = document.querySelector(".c3-bar"), r = b.getBoundingClientRect(); return getComputedStyle(b).position === "fixed" && r.bottom < innerHeight - 60 && /3 itens/.test(b.textContent); }) && await pa.isVisible("#c3-qwa") && /perguntas? para o cliente/.test(await pa.textContent("#c3-qn")), "Total fixo embaixo com 'Gerar' sempre à mão; perguntas com 'Enviar no WhatsApp'");
  await pa.evaluate(() => scrollTo(0, 0)); await pa.screenshot({ path: SHOTS + "/calc-novo.png" });
  await pa.click('.tabs [data-t="man"]'); await pa.selectOption("#mp", "box");
  ok((await pa.isVisible("#mc")) && !(await pa.isVisible("#me")) && !(await pa.isVisible("#mj")), "Box no manual: só cor do vidro (sem espessura e sem jateado)");
  await pa.selectOption("#mp", "abrir"); ok(await pa.isVisible("#me"), "Porta de abrir continua com espessura");
  ok(!(await pa.isVisible("#sloc")), "Local e observações começam recolhidos"); await pa.click("#c2-more summary");
  await pa.fill("#sloc", "Banheiro da suíte"); await pa.fill("#sobs", "Instalar pela manhã");
  await toPdf(pa);
  await pa.fill("#cli", "Maria Souza"); await pa.fill("#fone", "(75) 98888-1111");
  await toTxt(pa);
  await pa.click("#ger");
  await pa.waitForSelector("#out", { state: "visible" });
  ok((await pa.textContent("#wt")).includes("Maria Souza"), "Mensagem de WhatsApp gerada");
  ok(!(await pa.isVisible("#its .it .calc")) && await pa.isVisible("#its .it .it-tg"), "Itens mostram só o resumo; o cálculo fica recolhido");
  await pa.click("#its .it .it-tg"); ok(await pa.isVisible("#its .it .calc") && (await pa.getAttribute("#its .it .it-tg", "aria-expanded")) === "true", "Ver cálculo abre a conta completa do item");
  await pa.screenshot({ path: SHOTS + "/orc-curto.png", fullPage: true });
  ok(await pa.evaluate(() => { const b = $("sdraft"), n = $("novo"); return b.getAttribute("aria-label") === "Salvar rascunho" && /limpar tudo/.test(n.getAttribute("aria-label")) && document.documentElement.scrollWidth <= 390; }), "Botões com ícone têm nome para leitor de tela e a tela não passa da largura do celular");
  await pa.click("#c2-add"); ok(await pa.isVisible("#mp"), "+ Adicionar item abre o modo Manual"); await toTxt(pa);
  await toPdf(pa);
  ok(await pa.evaluate(() => $("cli-card").parentNode.id === "pdf-cli" && $("cli").value === "Maria Souza" && !document.querySelector('.tabs [data-t="for"]')), "Página própria de PDFs: abre pelo +, com o mesmo cliente");
  ok(/itens? calculados?/.test(await pa.textContent("#pdf-sum")) && /Total/.test(await pa.textContent("#pdf-sum")), "Página de PDFs mostra os itens e o total do orçamento aberto");
  ok(await pa.evaluate(() => { const ids = ["dtipo","fcli","ftel","fend","fbai","fcid","fcep","fcon","fmail","fven","ffpc","ffre","fouv","fav","pg","av","gformal","gsimples","fx-txt","fx-ai","fx-add"]; return ids.every(i => document.getElementById(i)) && document.querySelectorAll(".pdf-seg [data-dt]").length === 3; }), "Tela de PDF reorganizada sem perder nenhum campo");
  await pa.click('.pdf-seg [data-dt="rec"]'); ok((await pa.inputValue("#dtipo")) === "rec" && await pa.evaluate(() => DOCT().n === "Recibo"), "Botão Recibo muda o tipo do documento");
  await pa.click('.pdf-seg [data-dt="orc"]'); ok((await pa.inputValue("#dtipo")) === "orc" && await pa.isVisible("#gformal") && await pa.isVisible("#gsimples"), "Botões Gerar PDF formal e simples sempre à vista");
  await pa.evaluate(() => scrollTo(0, 0)); await pa.screenshot({ path: SHOTS + "/pdf-pagina.png" });
  await pa.click('#pdf-sum [data-v="calc"]'); ok(await pa.evaluate(() => VIEW === "calc" && $("cli-card").nextElementSibling.classList.contains("tabs")), "Ver orçamento volta com o cliente no lugar");
  const vv = await (await pa.request.get(BASE + "/version")).json();
  ok(/^[0-9a-f]{12}$/.test(vv.v) && vv.v === await pa.evaluate(() => APPV), "Versão do app confere com o servidor (" + vv.v + ")");
  await pa.route("**/version", r => r.fulfill({ status: 200, contentType: "application/json", body: '{"v":"000000000000"}' }));
  await pa.evaluate(() => { VCHK = 0; verCheck(); }); await pa.waitForSelector("#upd");
  ok(/Nova versão/.test(await pa.textContent("#upd")), "Quando sai versão nova, o app avisa para atualizar");
  await pa.evaluate(() => $("upd").remove()); await pa.unroute("**/version");
  ok((await pa.textContent("#wt")).includes("Local de instalação: Banheiro da suíte") && (await pa.textContent("#wt")).includes("Observações: Instalar pela manhã"), "Local de instalação e observações vão na mensagem");
  await pa.click("#sv");
  await pa.waitForFunction(() => document.querySelector("#sync span").textContent === "Sincronizado", null, { timeout: 15000 });
  ok(await pa.isVisible("#qbar"), "Barra 'editando orçamento #' aparece");
  ok(/#1/.test(await pa.textContent("#qbar-t")), "Número 1 atribuído: " + (await pa.textContent("#qbar-t")));
  // PDF
  const [dl] = await Promise.all([pa.waitForEvent("download"), toPdf(pa).then(() => pa.click("#gsimples"))]);
  ok(/\.pdf$/.test(dl.suggestedFilename()), "PDF simples gerado: " + dl.suggestedFilename());
  const [dl2] = await Promise.all([pa.waitForEvent("download"), pa.click("#dform summary").then(() => pa.click("#gformal"))]);
  ok(/\.pdf$/.test(dl2.suggestedFilename()), "PDF formal gerado: " + dl2.suggestedFilename());
  {
    const fs = require("fs");
    const txt = async d => fs.readFileSync(await d.path()).toString("latin1");
    const f1 = await txt(dl2);
    ok(f1.includes("ORÇAMENTO".normalize()) || f1.includes("OR"), "PDF formal tem título");
    ok(!f1.includes("(Bairro:)") && !f1.includes("Bairro:"), "Campo vazio (Bairro) não aparece no PDF formal");
    ok(!f1.includes("FRETE"), "Caixa de frete vazia não aparece no PDF formal");
    await pa.selectOption("#dtipo", "rec");
    const [dr] = await Promise.all([pa.waitForEvent("download"), pa.click("#gformal")]);
    ok(/^Recibo-/.test(dr.suggestedFilename()), "Recibo formal: " + dr.suggestedFilename());
    const fr = await txt(dr);
    ok(fr.includes("RECIBO") && fr.includes("Recebemos"), "Recibo tem título e texto de recebimento");
    await pa.selectOption("#dtipo", "ped");
    const [dp] = await Promise.all([pa.waitForEvent("download"), pa.click("#gsimples")]);
    ok(/^Pedido-concluido-.*\.pdf$/.test(dp.suggestedFilename()) && dp.suggestedFilename().includes("simples"), "Pedido concluído simples: " + dp.suggestedFilename());
    const fp = await txt(dp);
    ok(fp.includes("PEDIDO CONCLU") && fp.includes("Assinatura do cliente"), "Pedido concluído tem título e assinatura");
    ok(await pa.evaluate(() => extenso(972.16) === "novecentos e setenta e dois reais e dezesseis centavos" && extenso(1250) === "mil duzentos e cinquenta reais" && extenso(1100) === "mil e cem reais"), "Valor por extenso correto");
    await pa.selectOption("#dtipo", "orc");
    ok(/, Equipe Oásis!$/.test(await pa.evaluate(() => document.getElementById("hi").textContent)), "Saudação para a Equipe Oásis");
  }

  // cliente criado automaticamente
  await pa.click('nav [data-v="clients"]');
  ok((await pa.textContent("#c-list")).includes("Maria Souza"), "Cliente criado automaticamente ao salvar o orçamento");
  ok(await pa.isVisible("#c-list .c-let") && await pa.isVisible("#c-list .c-row .wa-av") && /orçamento/.test(await pa.textContent("#c-list .c-row")), "Clientes em ordem alfabética, com iniciais e quantidade de orçamentos");
  await pa.click('#c-chips [data-cf="none"]'); ok(!(await pa.textContent("#c-list")).includes("Maria Souza"), "Filtro 'Sem orçamento' esconde quem já tem orçamento");
  await pa.click('#c-chips [data-cf="all"]');
  await pa.click('#c-list [data-c]:has-text("Maria Souza")'); await pa.waitForSelector("#dlg .cd-acts");
  ok(await pa.isVisible("#cd-wa") && await pa.isVisible("#cd-tel") && await pa.isVisible("#cd-new") && /\d+\s*orçamento/.test(await pa.textContent("#dlg .cd-st")), "Ficha do cliente: atalhos WhatsApp/Ligar/Orçamento/Agendar e resumo");
  await pa.screenshot({ path: SHOTS + "/cli-ficha.png" }); await pa.evaluate(() => closeDlg());
  await pa.screenshot({ path: SHOTS + "/cli-lista.png" });
  // duplicidade
  await pa.click('#v-clients [data-go="newclient"]');
  await pa.fill("#cf-name", "Maria S."); await pa.fill("#cf-phone", "75988881111");
  let confirmMsg = ""; pa.removeAllListeners("dialog"); pa.on("dialog", d => { confirmMsg = d.message(); d.dismiss(); });
  await pa.click("#cf button[type=submit]");
  ok(/Já existe um cliente com este telefone/.test(confirmMsg), "Aviso de cliente duplicado pelo telefone");
  pa.removeAllListeners("dialog"); pa.on("dialog", d => d.accept());
  await pa.click("#dlg-x");

  // convite
  await pa.click('.hdr [data-v="more"]'); await pa.click('#v-more [data-go="settings"]');
  ok(await pa.evaluate(() => [...document.querySelectorAll("#v-settings details.set")].every(d => !d.open)) && !(await pa.isVisible("#inv-new")), "Ajustes abre organizado: só os títulos das seções");
  if (process.env.SHOTS) await pa.screenshot({ path: process.env.SHOTS + "/m-settings.png", fullPage: true });
  ok(await pa.isVisible("#set-av") && (await pa.textContent("#set-conta-n")).trim().length > 0 && (await pa.locator("#v-settings .set-gt").count()) >= 3 && await pa.isVisible('#v-settings .set-link[data-v="pre"]') && /versão/.test(await pa.textContent("#set-ver")), "Ajustes: perfil no topo, seções agrupadas, atalho de preços e versão do app");
  await pa.click("#set-equipe > summary");
  ok(await pa.isVisible("#inv-new") && !(await pa.isVisible("#backup")), "Tocar em Equipe abre só a Equipe");
  await pa.click("#inv-new"); await pa.waitForSelector("#inv-out:not([hidden])");
  const link = (await pa.textContent("#inv-link")).trim();
  ok(/#convite=/.test(link), "Convite gerado");

  // aparelho 2 (desktop) aceita convite
  const B = await b.newContext({ viewport: { width: 1366, height: 860 } });
  const pb = await B.newPage(); pb.on("pageerror", e => errs.push("B: " + e.message)); pb.on("dialog", d => d.accept());
  await pb.goto(link.replace(/^https?:\/\/[^/]+/, BASE));
  await pb.waitForSelector("#f-reg:not([hidden])");
  await pb.fill("#r-name", "Lívia Membro"); await pb.fill("#r-email", "livia@teste.com"); await pb.fill("#r-pass", "outra-senha-2");
  await pb.click("#f-reg button[type=submit]"); await pb.waitForSelector("#app:not([hidden])");
  ok(true, "Membro criou conta pelo convite (outro aparelho)");
  await pb.waitForFunction(() => document.querySelector("#recent").textContent.includes("Maria Souza"), null, { timeout: 15000 });
  ok(true, "Aparelho 2 vê o orçamento criado no aparelho 1");
  await pb.screenshot({ path: SHOTS + "/d-home.png" });
  // convite usado de novo
  const r2 = await B.request.post(BASE + "/api/register", { headers: { "x-oasis": "1", "content-type": "application/json" }, data: { invite: link.split("convite=")[1], name: "X", email: "x@x.com", password: "12345678" } });
  ok(r2.status() === 403, "Convite não pode ser usado duas vezes (" + r2.status() + ")");
  // permissões do membro
  await pb.click('nav [data-v="pre"]');
  ok(await pb.isDisabled("#k_acr"), "Membro vê preços travados");
  const rp = await pb.request.put(BASE + "/api/settings/pricing", { headers: { "x-oasis": "1", "content-type": "application/json" }, data: { base_version: 1, value: { g: {}, p: {} } } });
  ok(rp.status() === 403, "API recusa membro alterando preços (" + rp.status() + ")");
  const ru = await pb.request.get(BASE + "/api/users"); ok(ru.status() === 403, "API recusa membro listando usuários (" + ru.status() + ")");
  const rbk = await pb.request.get(BASE + "/api/backup"); ok(rbk.status() === 403, "API recusa backup para membro (" + rbk.status() + ")");
  const rcsrf = await pb.request.put(BASE + "/api/clients/11111111-1111-4111-8111-111111111111", { headers: { "content-type": "application/json" }, data: { name: "x" } });
  ok(rcsrf.status() === 403, "API recusa escrita sem cabeçalho de proteção (CSRF) (" + rcsrf.status() + ")");
  const anon = await chromium.launch().then(x => x.newContext()).then(c => c.request.get(BASE + "/api/sync"));
  ok(anon.status() === 401, "API recusa quem não está logado (" + anon.status() + ")");

  // dono altera preço -> membro recebe
  await pa.click('.hdr [data-v="more"]'); await pa.click('#v-more [data-go="pre"]');
  await pa.fill("#k_pux", "45"); await pa.press("#k_pux", "Tab");
  await sleep(1500);
  await pa.waitForFunction(() => document.querySelector("#sync span").textContent === "Sincronizado", null, { timeout: 15000 });
  await pb.evaluate(() => syncNow()); await sleep(1500);
  ok((await pb.inputValue("#k_pux")) === "45", "Preço alterado pelo dono chega no aparelho 2");
  await pa.click("#ph-box summary"); await sleep(1200);
  ok((await pa.textContent("#ph")).includes("Puxador"), "Histórico de preço registra a alteração: " + (await pa.textContent("#ph")).split("\n")[0].slice(0, 90));

  // edição no aparelho 2 -> aparelho 1
  await pb.click('nav [data-v="quotes"]'); await pb.click("#q-list [data-q]");
  await pb.selectOption("#qd-st", "aprovado"); await sleep(1500); await pb.click("#dlg-x");
  await pa.evaluate(() => syncNow()); await sleep(1500);
  await pa.click('nav [data-v="home"]');
  ok((await pa.textContent("#kpis")).includes("1 orçamento aprovado"), "Status aprovado feito no aparelho 2 aparece no aparelho 1");
  await pa.click("#fab"); ok(await pa.isVisible('#sheet [data-v="wa"]') && await pa.isVisible('#sheet [data-v="pdf"]'), "Criar tem WhatsApp e Documento em PDF"); await pa.keyboard.press("Escape");
  ok(/^(Bom dia|Boa tarde|Boa noite), Equipe Oásis!$/.test(await pa.textContent("#hi")), "Saudação da equipe no Início");
  ok(await pa.isVisible("#h-need") && await pa.isVisible("#h-agenda") && !(await pa.isVisible('nav [data-v="calc"]')), "Início novo: Hoje + Precisa de você, menu com botão +");
  await pa.screenshot({ path: SHOTS + "/m-home-novo.png" });
  await pa.click("#fab"); await pa.waitForSelector("#sheet:not([hidden])");
  ok(await pa.locator("#sheet .opt:visible").count() >= 4, "Botão + abre o menu Criar com as opções");
  await pa.screenshot({ path: SHOTS + "/m-criar.png" });
  await pa.keyboard.press("Escape"); ok(await pa.isHidden("#sheet"), "Esc fecha o menu Criar");
  await pa.click("#fab"); await pa.click('#sheet [data-go="newevent"]'); await sleep(200);
  ok(await pa.isHidden("#sheet") && await pa.evaluate(() => $("dlg").open), "Criar → Agendar abre o formulário");
  await pa.evaluate(() => closeDlg());
  await pa.click('.hdr [data-v="more"]'); ok(await pa.evaluate(() => VIEW === "more"), "Menu ☰ no topo abre Mais"); await pa.click('nav [data-v="home"]');

  // conflito: os dois editam o mesmo cliente
  const cid = await pa.evaluate(() => clientsArr()[0].id);
  await A.setOffline(true); await pa.evaluate(() => { ONLINE = false; });
  await pa.evaluate(id => { var c = DB.clients[id]; var p = Object.assign({}, c); ["id","version","deleted","created_at","created_by","updated_at","updated_by","phone_digits","_p","_new"].forEach(k => delete p[k]); p.notes = "nota do aparelho 1"; queue("clients", id, p); }, cid);
  await pa.waitForFunction(() => document.querySelector("#sync span").textContent.startsWith("Sem internet"), null, { timeout: 5000 }).catch(() => {});
  ok((await pa.textContent("#sync span")).startsWith("Sem internet"), "Sem internet: status mostra pendências (" + (await pa.textContent("#sync span")) + ")");
  // aparelho 2 cria cliente e edita o mesmo cliente enquanto A está offline
  await pb.evaluate(id => { var c = DB.clients[id]; var p = Object.assign({}, c); ["id","version","deleted","created_at","created_by","updated_at","updated_by","phone_digits","_p","_new"].forEach(k => delete p[k]); p.notes = "nota do aparelho 2"; queue("clients", id, p); }, cid);
  await sleep(1500);
  // A cria um orçamento offline também
  await pa.evaluate(() => { queue("clients", uid(), { name: "Cliente Offline", phone: "75911112222", whatsapp: "", email: "", doc: "", address: "", district: "", city: "", cep: "", notes: "", first_contact: todayISO() }); });
  const pend = await pa.evaluate(() => OUT.length); ok(pend === 2, "Alterações feitas sem internet ficam guardadas (" + pend + ")");
  ok((await pa.evaluate(() => JSON.parse(localStorage.getItem("oa_outbox_v1")).out.length)) === 2, "Pendências ficam gravadas no aparelho (sobrevivem a fechar o app)");
  await A.setOffline(false); await pa.evaluate(() => { ONLINE = true; return syncNow(); }); await sleep(2500);
  const conf = await pa.evaluate(() => CONFLICTS.length);
  ok(conf === 1, "Conflito detectado (sem sobrescrever em silêncio): " + conf);
  await pa.click('nav [data-v="home"]');
  ok((await pa.textContent("#banners")).includes("alterado em outro aparelho"), "Aviso de conflito com opções aparece");
  await pa.click('#banners [data-ch="mine"]'); await sleep(2000);
  await pb.evaluate(() => syncNow()); await sleep(1500);
  ok((await pb.evaluate(id => DB.clients[id].notes, cid)) === "nota do aparelho 1", "Escolha 'manter a minha' gravou e chegou no outro aparelho");
  ok((await pb.evaluate(() => clientsArr().some(c => c.name === "Cliente Offline"))), "Cliente criado sem internet sincronizou ao reconectar");

  // reabrir e duplicar orçamento
  await pa.click('nav [data-v="quotes"]'); await pa.click("#q-list [data-q]"); await pa.click("#qd-dup");
  ok(!(await pa.isVisible("#qbar")) && (await pa.evaluate(() => items.length)) === 3, "Duplicar abre cópia com os 3 itens, sem vínculo");
  ok((await pa.inputValue("#sloc")) === "Banheiro da suíte" && (await pa.inputValue("#sobs")) === "Instalar pela manhã", "Local e observações são salvos com o orçamento");
  await pa.click("#sdraft"); await sleep(2000);
  ok((await pa.evaluate(() => quotesArr().length)) === 2, "Cópia salva como orçamento novo");

  // convite como administrador (ex.: irmã / sócia)
  await pa.click('.hdr [data-v="more"]'); await pa.click('#v-more [data-go="settings"]'); await openSets(pa);
  await pa.selectOption("#inv-role", "owner"); await pa.click("#inv-new"); await sleep(800);
  const link2 = (await pa.textContent("#inv-link")).trim();
  const Cx = await b.newContext({ viewport: { width: 1280, height: 860 } });
  const pc = await Cx.newPage(); pc.on("pageerror", e => errs.push("C: " + e.message)); pc.on("dialog", d => d.accept());
  await pc.goto(link2.replace(/^https?:\/\/[^/]+/, BASE)); await pc.waitForSelector("#f-reg:not([hidden])");
  await pc.fill("#r-name", "Admin Dois"); await pc.fill("#r-email", "admin2@teste.com"); await pc.fill("#r-pass", "senha-admin-3");
  await pc.click("#f-reg button[type=submit]"); await pc.waitForSelector("#app:not([hidden])");
  await pc.click('nav [data-v="pre"]');
  ok(!(await pc.isDisabled("#k_acr")), "Segundo administrador (por convite) pode editar preços");
  ok((await pc.request.get(BASE + "/api/users")).status() === 200, "Segundo administrador acessa a equipe");
  await pc.click('nav [data-v="settings"]'); await openSets(pc);
  ok((await pc.textContent("#me-kv")).includes("Administrador"), "Papel aparece como Administrador");
  await Cx.close();
  // login/logout
  await pa.click('.hdr [data-v="more"]'); await pa.click('#v-more [data-go="settings"]'); await openSets(pa);
  await pa.click("#logout"); await pa.waitForSelector("#f-login:not([hidden])");
  ok(true, "Saiu da conta");
  for (let i = 0; i < 2; i++) { await pa.fill("#l-email", "dono@teste.com"); await pa.fill("#l-pass", "errada123"); await pa.click("#f-login button[type=submit]"); await sleep(400); }
  ok(/incorretos/.test(await pa.textContent("#l-err")), "Senha errada recusada");
  await pa.fill("#l-pass", "senha-forte-1"); await pa.click("#f-login button[type=submit]");
  await pa.waitForSelector("#app:not([hidden])"); ok(true, "Entrou de novo");
  await pa.waitForFunction(() => quotesArr().length === 2, null, { timeout: 10000 }); ok(true, "Dados recarregados do servidor após login");
  await pa.screenshot({ path: SHOTS + "/m-home2.png", fullPage: true });
  // ---------- Agenda (Fase 2) ----------
  await pa.click('nav [data-v="quotes"]'); await pa.click('#q-chips [data-qf="todos"]');
  ok(await pa.isVisible("#q-kpis [data-qf=\"enviado\"]") && (await pa.locator("#q-list .q-row .q-no").count()) >= 1 && await pa.isVisible("#q-list .f-sec"), "Orçamentos: resumo no topo, número em destaque e separação por mês");
  await pa.evaluate(() => scrollTo(0, 0)); await pa.screenshot({ path: SHOTS + "/orc-lista.png" });
  await pa.click("#q-list [data-q]"); await pa.waitForSelector("#qd-ag");
  ok(await pa.isVisible("#dlg .qd-hd") && await pa.isVisible("#qd-open") && await pa.isVisible("#qd-dup") && await pa.isVisible("#qd-st"), "Detalhe do orçamento: valor em destaque e atalhos Editar/Duplicar/Agendar");
  await pa.screenshot({ path: SHOTS + "/orc-detalhe.png" });
  await pa.click("#qd-ag"); await pa.waitForSelector("#ef");
  ok((await pa.inputValue("#ef-cli")).length > 0, "Agendar a partir do orçamento já preenche o cliente");
  const amanha = await pa.evaluate(() => addDays(todayISO(), 1));
  await pa.fill("#ef-date", amanha); await pa.fill("#ef-time", "09:30"); await pa.fill("#ef-addr", "Rua das Flores, 10");
  await pa.click("#ef button[type=submit]");
  await pa.waitForFunction(() => document.querySelector("#sync span").textContent === "Sincronizado", null, { timeout: 15000 });
  await pa.click('nav [data-v="agenda"]');
  ok((await pa.textContent("#a-list")).includes("Amanhã") && (await pa.textContent("#a-list")).includes("09:30"), "Compromisso aparece na agenda (amanhã 09:30)");
  { const n0 = await pa.evaluate(() => eventsArr().length); const tm = await pa.evaluate(() => addDays(todayISO(), 1));
    ok((await pa.locator("#a-days [data-ad]").count()) === 7 && await pa.isVisible('#a-days [data-ad="' + tm + '"] i'), "Faixa da semana mostra 7 dias com marcador no dia que tem compromisso");
    await pa.click('#a-days [data-ad="' + tm + '"]'); ok((await pa.textContent("#a-list")).includes("09:30"), "Tocar no dia mostra os compromissos daquele dia");
    await pa.click("#a-wnext"); await pa.click("#a-wprev"); await pa.click('#a-chips [data-af="prox"]');
    ok((await pa.evaluate(() => eventsArr().length)) === n0 && (await pa.textContent("#a-list")).includes("09:30"), "Navegar na agenda não apaga nem esconde compromissos");
    await pa.evaluate(() => scrollTo(0, 0)); await pa.screenshot({ path: SHOTS + "/agenda-nova.png" }); }
  // compromisso atrasado criado direto
  await pa.click('#v-agenda [data-go="newevent"]'); await pa.waitForSelector("#ef");
  await pa.selectOption("#ef-kind", "entrega"); await pa.fill("#ef-date", await pa.evaluate(() => addDays(todayISO(), -2)));
  await pa.fill("#ef-cli", "Carlos Lima"); await pa.fill("#ef-phone", "75 99999-0000");
  await pa.click("#ef button[type=submit]"); await sleep(300);
  await pa.click('#a-chips [data-af="atr"]');
  ok((await pa.textContent("#a-list")).includes("Carlos Lima") && (await pa.textContent("#a-list")).includes("atrasado"), "Filtro Atrasados mostra o compromisso vencido");
  await pa.click("#a-list [data-e]"); await pa.waitForSelector("#ed-st");
  const wa = await pa.evaluate(() => { var e = eventsArr().filter(x => x.client_name === "Carlos Lima")[0]; return remindText(e); });
  ok(/Oásis Vidros/.test(wa) && /entrega/.test(wa), "Texto de lembrete do WhatsApp: " + wa.slice(0, 70) + "…");
  await pa.selectOption("#ed-st", "concluido"); await pa.click("#dlg-x");
  await pa.waitForFunction(() => document.querySelector("#sync span").textContent === "Sincronizado", null, { timeout: 15000 });
  ok(!(await pa.textContent("#a-list")).includes("Carlos Lima"), "Concluído sai da lista de atrasados");
  // ===== Avisos da agenda no celular (Web Push simulado) =====
  {
    const ncrypto = require("crypto"), http2 = require("http"), PL = [];
    const psrv = http2.createServer((q, s2) => { const ch = []; q.on("data", c => ch.push(c)); q.on("end", () => { PL.push({ p: q.url, h: q.headers, b: Buffer.concat(ch) }); s2.writeHead(q.url.includes("gone") ? 410 : 201); s2.end(); }); });
    await new Promise(r => psrv.listen(8791, "127.0.0.1", r));
    const hk = (k, d) => ncrypto.createHmac("sha256", k).update(d).digest();
    const dev = ncrypto.createECDH("prime256v1"); dev.generateKeys(); const authS = ncrypto.randomBytes(16);
    const dec = x => { const b = x.b, salt = b.subarray(0, 16), il = b[20], asPub = b.subarray(21, 21 + il), ct = b.subarray(21 + il);
      const ikm = hk(hk(authS, dev.computeSecret(asPub)), Buffer.concat([Buffer.from("WebPush: info\0"), dev.getPublicKey(), asPub, Buffer.from([1])])), prk = hk(salt, ikm);
      const cek = hk(prk, Buffer.from("Content-Encoding: aes128gcm\0\x01", "latin1")).subarray(0, 16), nonce = hk(prk, Buffer.from("Content-Encoding: nonce\0\x01", "latin1")).subarray(0, 12);
      const d = ncrypto.createDecipheriv("aes-128-gcm", cek, nonce); d.setAuthTag(ct.subarray(ct.length - 16)); const pt = Buffer.concat([d.update(ct.subarray(0, ct.length - 16)), d.final()]);
      return JSON.parse(pt.subarray(0, pt.lastIndexOf(2)).toString()); };
    const vapidOk = x => { const m = /^vapid t=([^,]+), k=(.+)$/.exec(x.h.authorization || ""); if (!m) return false; const [h, c, sg2] = m[1].split("."), raw = Buffer.from(m[2], "base64url");
      const key = ncrypto.createPublicKey({ key: { kty: "EC", crv: "P-256", x: raw.subarray(1, 33).toString("base64url"), y: raw.subarray(33).toString("base64url") }, format: "jwk" });
      const cl = JSON.parse(Buffer.from(c, "base64url")); return cl.aud === "http://127.0.0.1:8791" && cl.exp > Date.now() / 1000 && ncrypto.verify("sha256", Buffer.from(h + "." + c), { key, dsaEncoding: "ieee-p1363" }, Buffer.from(sg2, "base64url")); };
    const subBody = { endpoint: "http://127.0.0.1:8791/push/aparelho1", keys: { p256dh: dev.getPublicKey().toString("base64url"), auth: authS.toString("base64url") }, lead: 60, morning: false, scope: "mine", test: true };
    const bdg = await fetch(BASE + "/badge.png"), bb = Buffer.from(await bdg.arrayBuffer());
    ok(bdg.status === 200 && bdg.headers.get("content-type") === "image/png" && bb.subarray(1, 4).toString() === "PNG", "Ícone pequeno da notificação (PNG) disponível");
    const anonKey = await fetch(BASE + "/api/push/key"); ok(anonKey.status === 401, "Sem login não dá para ligar avisos (" + anonKey.status + ")");
    const evil = await pa.evaluate(b => api("/api/push/sub", "POST", Object.assign({}, b, { endpoint: "https://site-malicioso.example.com/x" })).then(() => "ok", e => e.status), subBody);
    ok(evil === 400, "Endereço de aviso desconhecido é recusado (" + evil + ")");
    const sr = await pa.evaluate(b => api("/api/push/sub", "POST", b), subBody);
    ok(sr.ok && sr.test === 201 && PL.length === 1, "Ligar avisos manda uma notificação de teste (" + sr.test + ")");
    const t0 = PL[0] && dec(PL[0]);
    ok(t0 && /Avisos da agenda ligados/.test(t0.title), "Notificação chega criptografada e o aparelho consegue abrir: " + (t0 && t0.title));
    ok(PL[0] && vapidOk(PL[0]) && PL[0].h["content-encoding"] === "aes128gcm", "Assinatura do servidor (VAPID) confere");
    const st1 = await pa.evaluate(e => api("/api/push/state", "POST", { endpoint: e }), subBody.endpoint);
    ok(st1.on && st1.lead === 60 && st1.morning === false, "Aparelho aparece como ligado, com as opções escolhidas");
    const when = await pa.evaluate(() => { const d = new Date(Date.now() + 30 * 60000); return { date: new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(d), time: new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(d) }; });
    await pa.click('#v-agenda [data-go="newevent"]'); await pa.waitForSelector("#ef");
    await pa.selectOption("#ef-kind", "instalacao"); await pa.fill("#ef-date", when.date); await pa.fill("#ef-time", when.time);
    await pa.fill("#ef-cli", "Joana Avisada"); await pa.fill("#ef-addr", "Rua do Lembrete, 5"); await pa.click("#ef button[type=submit]");
    await pa.waitForFunction(() => document.querySelector("#sync span").textContent === "Sincronizado", null, { timeout: 15000 });
    const cron = () => fetch(BASE + "/__scheduled?cron=*%2F5+*+*+*+*").then(r => r.status);
    const n0 = PL.length; ok((await cron()) === 200, "Relógio dos avisos roda"); await sleep(1500);
    const rem = PL.slice(n0).map(dec).filter(x => /Joana Avisada/.test(x.body));
    ok(rem.length === 1 && rem[0].title === "🔧 Instalação às " + when.time && /Rua do Lembrete/.test(rem[0].body) && /em (29|30|31) min/.test(rem[0].body), "Aviso 1 hora antes chega com tipo, hora, cliente e endereço: " + (rem[0] ? rem[0].title + " | " + rem[0].body : "nada"));
    const n1 = PL.length; await cron(); await sleep(1000);
    ok(!PL.slice(n1).map(dec).some(x => /Joana Avisada/.test(x.body)), "O mesmo aviso não chega repetido");
    await pa.evaluate(e => api("/api/push/unsub", "POST", { endpoint: e }), subBody.endpoint);
    await pa.evaluate(() => { const e = eventsArr().filter(x => x.client_name === "Joana Avisada")[0]; e.time = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(Date.now() + 20 * 60000)); });
    const n2 = PL.length; await cron(); await sleep(1000);
    ok(PL.length === n2, "Depois de desligar, o aparelho não recebe mais avisos");
    await pa.evaluate(b => api("/api/push/sub", "POST", Object.assign({}, b, { endpoint: "http://127.0.0.1:8791/push/gone", test: true })), subBody);
    const st2 = await pa.evaluate(() => api("/api/push/state", "POST", { endpoint: "http://127.0.0.1:8791/push/gone" }));
    ok(st2.on === false, "Aparelho que não existe mais é removido sozinho");
    ok(/bloqueados/.test(await pa.evaluate(() => { pushDlg(); return new Promise(r => setTimeout(() => { const t = document.querySelector("#dlg").textContent; closeDlg(); r(t); }, 300)); })), "Se o aviso estiver bloqueado, explica como liberar");
    await pa.evaluate(() => Object.defineProperty(Notification, "permission", { get: () => "default", configurable: true }));
    await pa.click("#a-push"); await pa.waitForSelector("#dlg[open]");
    ok(/Ativar avisos neste aparelho/.test(await pa.textContent("#dlg")) && /1 hora antes/.test(await pa.textContent("#dlg")), "Botão 🔔 da agenda abre as opções de aviso");
    await pa.screenshot({ path: SHOTS + "/avisos.png" }); await pa.evaluate(() => closeDlg());
    const ios = await b.newContext({ userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1", viewport: { width: 390, height: 844 } });
    await ios.addCookies(await A.cookies()); const pi = await ios.newPage(); await pi.goto(BASE + "/#/agenda"); await pi.waitForSelector("#a-push");
    await pi.click("#a-push"); await pi.waitForSelector("#dlg[open]");
    ok(/Adicionar à Tela de Início/.test(await pi.textContent("#dlg")), "No iPhone explica como instalar o app para receber avisos");
    await pi.screenshot({ path: SHOTS + "/avisos-iphone.png" }); await ios.close(); psrv.close();
  }
  await pa.screenshot({ path: SHOTS + "/m-agenda.png", fullPage: true });
  // membro vê a agenda sincronizada e não pode excluir
  await pb.evaluate(() => syncNow()); await pb.click('nav [data-v="agenda"]');
  await pb.waitForFunction(() => document.querySelector("#a-list").textContent.includes("09:30"), null, { timeout: 15000 });
  ok(true, "Membro vê o compromisso no outro aparelho");
  await pb.click("#a-list [data-e]"); await pb.waitForSelector("#ed-st");
  ok(!(await pb.isVisible("#ed-del")), "Membro não vê o botão Excluir compromisso");
  const evId = await pb.evaluate(() => eventsArr()[0].id);
  const rd = await pb.request.delete(BASE + "/api/events/" + evId, { headers: { "x-oasis": "1", "content-type": "application/json" }, data: { base_version: 1 } });
  ok(rd.status() === 403, "API recusa membro excluindo compromisso (" + rd.status() + ")");
  const rbad = await pb.request.put(BASE + "/api/events/" + "11111111-1111-4111-8111-111111111111", { headers: { "x-oasis": "1", "content-type": "application/json" }, data: { kind: "festa", date: "2026-13-40" } });
  ok(rbad.status() === 400, "API recusa compromisso inválido (" + rbad.status() + ")");
  await pb.screenshot({ path: SHOTS + "/d-agenda.png" }); await pb.click("#dlg-x");
  await pb.click('nav [data-v="home"]');
  ok((await pb.textContent("#h-agenda")).includes("09:30"), "Início mostra os próximos compromissos");
  await toCalc(pa); await pa.screenshot({ path: SHOTS + "/m-calc.png", fullPage: true });
  await pb.click('nav [data-v="clients"]'); await pb.click("#c-list [data-c]"); await sleep(300); await pb.screenshot({ path: SHOTS + "/d-client.png" });

  // ===== Financeiro =====
  await pb.click("#dlg-x").catch(() => {});
  await pa.evaluate(() => closeDlg());
  const qa = await pa.evaluate(() => { let q = quotesArr().filter(x => x.status === "aprovado")[0] || quotesArr()[0]; if (q.status !== "aprovado") setStatus(q.id, "aprovado"); return { id: q.id, total: q.total }; });
  await pa.evaluate(() => syncNow()); await sleep(800);
  await pa.click('.hdr [data-v="more"]'); await pa.click('#v-more [data-go="fin"]');
  await pa.waitForSelector("#f-kpis .kpi");
  ok((await pa.textContent("#f-kpis")).includes("sem parcela definida"), "Tela Financeiro abre com os indicadores");
  await pa.click('[data-ff="pedidos"]');
  ok((await pa.textContent("#f-list")).includes("falta"), "Pedido aprovado aparece em 'Por pedido' com saldo");
  await pa.click("#f-list [data-fq]"); await pa.waitForSelector("#fq-plan");
  await pa.click("#fq-plan"); await pa.waitForSelector("#pl-ent");
  await pa.fill("#pl-ent", "1000,00"); await pa.selectOption("#pl-n", "3");
  const prevTxt = await pa.textContent("#pl-prev");
  ok(prevTxt.includes("Entrada") && prevTxt.includes("Parcela 3/3"), "Prévia mostra entrada e 3 parcelas");
  await pa.click("#pl button[type=submit]"); await pa.waitForSelector("#fq-list [data-pay]");
  const fin1 = await pa.evaluate(id => { const f = quoteFin(DB.quotes[id]); return { paid: f.paid, pend: f.pend, n: f.list.length, free: f.free }; }, qa.id);
  ok(fin1.n === 4 && fin1.paid === 1000 && Math.abs(fin1.paid + fin1.pend - qa.total) < 0.01 && fin1.free === 0, "Entrada recebida + 3 parcelas somam o total: " + JSON.stringify(fin1));
  const parts = await pa.evaluate(id => paymentsArr().filter(p => p.quote_id === id && p.kind === "parcela").map(p => p.amount), qa.id);
  ok(Math.abs(parts.reduce((a, b) => a + b, 0) - (qa.total - 1000)) < 0.001 && Math.max(...parts) - Math.min(...parts) <= 0.011, "Parcelas divididas sem perder centavos: " + parts.join(" / "));
  await pa.waitForFunction(() => document.querySelector("#sync span").textContent === "Sincronizado", null, { timeout: 15000 });
  // parcela atrasada: muda o vencimento da 1ª para o passado
  await pa.evaluate(id => { const p = paymentsArr().filter(p => p.quote_id === id && p.installment === "1/3")[0]; const o = payPayload(p); o.due_date = addDays(todayISO(), -3); queue("payments", p.id, o); closeDlg(); }, qa.id);
  await pa.click('[data-ff="atr"]');
  ok((await pa.textContent("#f-list")).includes("Parcela 1/3"), "Parcela vencida aparece em Atrasados");
  ok((await pa.textContent("#f-kpis")).includes("Atrasado (1)"), "Indicador de atrasado conta 1");
  await pa.click("#f-list [data-pay]"); await pa.waitForSelector("#pd-paid");
  const ct = await pa.evaluate(() => chargeText(paymentsArr().filter(p => p.installment === "1/3")[0]));
  ok(/Oásis Vidros/.test(ct) && /venceu em/.test(ct), "Mensagem de cobrança pronta: " + ct.slice(0, 70) + "…");
  await pa.click("#pd-paid"); await pa.waitForSelector("#pd-rec");
  await pa.waitForFunction(() => document.querySelector("#sync span").textContent === "Sincronizado", null, { timeout: 15000 });
  ok(await pa.evaluate(() => !paymentsArr().some(p => p.status === "pendente" && p.due_date < todayISO())), "Parcela paga sai dos atrasados");
  await pa.evaluate(() => { const p = paymentsArr().filter(p => p.installment === "1/3")[0]; payDlg(p.id); });
  const [dr] = await Promise.all([pa.waitForEvent("download"), pa.click("#pd-rec")]);
  const rf = require("fs").readFileSync(await dr.path()).toString("latin1");
  ok(/^Recibo-\d{4}-Maria-Souza/.test(dr.suggestedFilename()) && rf.includes("RECIBO") && rf.includes("Recebemos de:") && rf.includes("SALDO RESTANTE"), "Recibo do pagamento em PDF: " + dr.suggestedFilename());
  ok(rf.includes("Parcela 1 de 3 do pedido") && rf.includes("TOTAL J\xc1 RECEBIDO") && rf.includes("plena quita"), "Recibo no estilo dos modelos: referente, caixas de totais e declaração");
  await pa.evaluate(() => closeDlg());
  await pa.evaluate(() => show("fin"));
  await pa.click("#f-rel"); await pa.waitForSelector("#rl-pdf");
  ok(/recebido R\$/.test(await pa.textContent("#rl-prev")), "Relatório do mês: prévia com o total recebido");
  const [relDl] = await Promise.all([pa.waitForEvent("download"), pa.click("#rl-pdf")]);
  const rpf = require("fs").readFileSync(await relDl.path()).toString("latin1");
  ok(/^Relatorio-\d{4}-\d{2}\.pdf$/.test(relDl.suggestedFilename()) && rpf.includes("RELAT\xd3RIO MENSAL") && rpf.includes("Maria Souza") && rpf.includes("TOTAL RECEBIDO"), "Relatório do mês em PDF: " + relDl.suggestedFilename());
  if (process.env.SHOTS) require("fs").copyFileSync(await relDl.path(), process.env.SHOTS + "/relatorio.pdf");
  const [rc] = await Promise.all([pa.waitForEvent("download"), pa.click("#rl-csv")]);
  const rcf = require("fs").readFileSync(await rc.path(), "utf8");
  ok(rcf.startsWith("\ufeffTipo;Data;Cliente") && /Recebido;\d{2}\/\d{2}\/\d{4};Maria Souza/.test(rcf), "Relatório do mês em planilha (CSV)");
  await pa.evaluate(() => closeDlg());
  const hasCli = await pa.evaluate(() => { const p = paymentsArr().filter(p => p.installment === "1/3")[0], q = p.quote_id && DB.quotes[p.quote_id], id = p.client_id || (q && q.client_id); if (!id) return false; delClientDlg(id); return true; });
  if (hasCli) { await pa.waitForSelector("#dc-only"); const dt = await pa.textContent("#dlg-b");
    ok(/continua no Financeiro/.test(dt) && await pa.isVisible("#dc-all"), "Excluir cliente com pagamentos explica e oferece as duas opções");
    await pa.click("#dc-no"); ok(await pa.evaluate(() => paymentsArr().some(p => p.installment === "1/3")), "Cancelar não apaga nada"); }
  await pa.evaluate(() => { const p = paymentsArr().filter(p => p.installment === "1/3")[0]; payDlg(p.id); });
  if (process.env.SHOTS) require("fs").copyFileSync(await dr.path(), process.env.SHOTS + "/recibo.pdf");
  await pa.evaluate(() => closeDlg());
  await pa.click('[data-ff="mes"]');
  ok((await pa.textContent("#f-kpis")).includes("Recebido em"), "Recebidos no mês");
  { const m0 = await pa.textContent("#f-mlab"); await pa.click("#f-prev"); const m1 = await pa.textContent("#f-mlab"); await pa.click("#f-next");
    ok(m0 !== m1 && (await pa.textContent("#f-mlab")) === m0 && (await pa.inputValue("#f-month")) === (await pa.evaluate(() => todayISO().slice(0, 7))), "Setas ‹ › trocam o mês do Financeiro (" + m1.trim() + ")"); }
  ok(await pa.evaluate(() => { const f = document.querySelector('#v-fin .wa-fab').getBoundingClientRect(); return getComputedStyle(document.querySelector('#v-fin .wa-fab')).position === "fixed" && f.width <= 60 && f.right > 330; }), "Registrar pagamento é um botão flutuante pequeno no Financeiro");
  // pagamento avulso pelo formulário
  await pa.click('#v-fin [data-go="newpay"]'); await pa.waitForSelector("#pf-amt");
  await pa.fill("#pf-cli", "Cliente Balcão"); await pa.fill("#pf-amt", "150,50"); await pa.selectOption("#pf-met", "dinheiro");
  await pa.click("#pf button[type=submit]"); await pa.waitForSelector("#pd-rec");
  ok(await pa.evaluate(() => paymentsArr().some(p => p.client_name === "Cliente Balcão" && p.amount === 150.5 && p.status === "pago")), "Pagamento avulso registrado (R$ 150,50)");
  await pa.evaluate(() => closeDlg());
  await pa.waitForFunction(() => document.querySelector("#sync span").textContent === "Sincronizado", null, { timeout: 15000 });
  await pa.screenshot({ path: SHOTS + "/m-fin.png", fullPage: true });
  // membro
  await pb.evaluate(() => syncNow()); await sleep(1000);
  await pb.click('nav [data-v="fin"]'); await pb.click('[data-ff="todos"]');
  await pb.waitForFunction(() => document.querySelector("#f-list").textContent.includes("Cliente Balcão"), null, { timeout: 15000 });
  ok(true, "Membro vê o financeiro sincronizado");
  await pb.click("#f-list [data-pay]"); await pb.waitForSelector("#pd-edit");
  ok(!(await pb.isVisible("#pd-del")), "Membro não vê o botão Excluir lançamento");
  await pb.screenshot({ path: SHOTS + "/d-fin.png" }); await pb.click("#dlg-x");
  const pid = await pb.evaluate(() => paymentsArr()[0].id);
  const rpd = await pb.request.delete(BASE + "/api/payments/" + pid, { headers: { "x-oasis": "1", "content-type": "application/json" }, data: { base_version: 1 } });
  ok(rpd.status() === 403, "API recusa membro excluindo lançamento (" + rpd.status() + ")");
  const H = { headers: { "x-oasis": "1", "content-type": "application/json" } };
  const rz = await pb.request.put(BASE + "/api/payments/22222222-2222-4222-8222-222222222222", { ...H, data: { amount: 0, due_date: "2026-01-10" } });
  const rnd = await pb.request.put(BASE + "/api/payments/22222222-2222-4222-8222-222222222222", { ...H, data: { amount: 10, status: "pago", due_date: "2026-01-10" } });
  const rmt = await pb.request.put(BASE + "/api/payments/22222222-2222-4222-8222-222222222222", { ...H, data: { amount: 10, method: "bitcoin", due_date: "2026-01-10" } });
  ok(rz.status() === 400 && rnd.status() === 400 && rmt.status() === 400, "API recusa lançamento inválido (valor zero, pago sem data, forma inválida)");
  await pb.click('nav [data-v="home"]');
  ok((await pb.textContent("#kpis")).includes("A receber em 7 dias"), "Início mostra o card A receber");

  // ===== Serviços da equipe =====
  await pa.click('.hdr [data-v="more"]'); await pa.click('#v-more [data-go="pre"]');
  await pa.waitForSelector("#svc-add:not([hidden])");
  ok(true, "Dono vê o botão Adicionar serviço");
  await pa.click("#svc-add"); await pa.waitForSelector("#sf-nome");
  await pa.fill("#sf-nome", "Película fumê"); await pa.selectOption("#sf-t", "m2"); await pa.fill("#sf-pr", "80,00"); await pa.fill("#sf-kw", "insulfilm, pelicula escura");
  await pa.click("#sf button[type=submit]");
  await pa.waitForFunction(() => document.querySelector("#svc-list").textContent.includes("Película fumê"));
  ok(true, "Serviço adicionado aparece na lista");
  await pa.click("#svc-add"); await pa.waitForSelector("#sf-nome");
  await pa.fill("#sf-nome", "Instalação de cortina de vidro"); await pa.selectOption("#sf-t", "srv"); await pa.fill("#sf-pr", "100"); await pa.selectOption("#sf-acr", "1");
  await pa.click("#sf button[type=submit]");
  await pa.waitForFunction(() => document.querySelector("#svc-list").textContent.includes("cortina"));
  ok(await pa.evaluate(() => [...document.querySelectorAll("#mp option")].some(o => o.textContent === "Película fumê")), "Serviço aparece no Produto da aba Manual");
  const sv = await pa.evaluate(() => { var a = CX.filter(x => x.u && x.nome === "Película fumê")[0], b = CX.filter(x => x.u && x.t === "srv")[0];
    var r1 = calc({ prod: "cx", cx: a.id, l: 1, h: 2, q: 1 }, C), r2 = calc({ prod: "cx", cx: b.id, l: 0, h: 0, q: 1 }, C); return { v1: r1.venda, p1: r1.pend, v2: r2.venda, acr: C.p.acr } });
  ok(sv.v1 === 160 && sv.p1 === false, "Preço final: 2 m² × R$ 80 = R$ 160, sem aviso (" + sv.v1 + ")");
  ok(Math.abs(sv.v2 - 100 * (1 + sv.acr / 100)) < 0.01, "Preço de custo soma o acréscimo de " + sv.acr + "% (" + sv.v2 + ")");
  await toCalc(pa); if (await pa.isChecked("#ai-on")) await pa.click("#ai-on");
  await pa.fill("#msg", "Quero insulfilm 1,00 x 1,50"); await pa.click("#ler");
  ok(await pa.evaluate(() => items.some(i => i.prod === "cx" && cxItem(i.cx).nome === "Película fumê")), "Mensagem com palavra do cliente (insulfilm) vira o serviço");
  await pa.click('.hdr [data-v="more"]'); await pa.click('#v-more [data-go="pre"]'); await pa.click("#svc-add"); await pa.waitForSelector("#sf-nome");
  await pa.fill("#sf-nome", "Manutenção de Box"); await pa.selectOption("#sf-t", "srv"); await pa.fill("#sf-pr", "80"); await pa.fill("#sf-kw", "regular o box, roldana do box");
  await pa.click("#sf button[type=submit]"); await pa.waitForFunction(() => document.querySelector("#svc-list").textContent.includes("Manutenção de Box"));
  await toCalc(pa);
  for (const [msg, lbl] of [["Quero fazer a manutenção do meu box", "outra forma de escrever"], ["manutenção de box", "nome exato"], ["preciso regular o box", "palavra do cliente"], ["box 1,60 x 1,90 e manutenção no box do outro banheiro", "junto com outro pedido"]]) {
    await pa.fill("#msg", msg); await pa.click("#ler"); await sleep(150);
    const r = await pa.evaluate(() => items.filter(i => i.src === "msg").map(i => i.prod === "cx" ? cxItem(i.cx).nome : i.prod));
    ok(r.includes("Manutenção de Box") && !r.includes("Manutenção / conserto"), "Serviço da equipe tem prioridade sobre o item genérico (" + lbl + "): " + r.join(", "));
  }
  await pa.fill("#msg", "Box de vidro 1,60 x 1,90"); await pa.click("#ler"); await sleep(150);
  ok(await pa.evaluate(() => items.filter(i => i.src === "msg").every(i => i.prod === "box")), "Pedido comum de box continua sendo box");
  // ===== Desconto no orçamento =====
  {
    const money = t => Number(String(t).replace(/[^\d,]/g, "").replace(",", "."));
    const T0 = money(await pa.textContent("#tt"));
    await pa.fill("#dsv", "10"); await sleep(100);
    ok(Math.abs(money(await pa.textContent("#tt")) - Math.round(T0 * 90) / 100) < 0.01, "Desconto de 10% calcula sozinho: " + T0 + " → " + (await pa.textContent("#tt")).replace(/\s/g, " "));
    ok(/Sem desconto/.test(await pa.textContent("#dsc-info")) && /−/.test(await pa.textContent("#dsc-info")), "Card mostra o valor sem desconto e quanto foi descontado");
    await pa.click('#dsc-card [data-dst="R$"]'); await pa.fill("#dsv", "50"); await sleep(100);
    ok(Math.abs(money(await pa.textContent("#tt")) - (T0 - 50)) < 0.01, "Desconto em R$ (50) também calcula");
    await pa.fill("#dsv", "99999"); await sleep(100);
    ok(/maior que o total/.test(await pa.textContent("#dsc-info")) && Math.abs(money(await pa.textContent("#tt")) - T0) < 0.01, "Desconto maior que o total avisa e não deixa o total negativo");
    await pa.click('#dsc-card [data-dst="%"]'); await pa.fill("#dsv", "10"); await sleep(100);
    const box = await pa.evaluate(() => ({ sw: document.documentElement.scrollWidth, r: document.querySelector("#dsc-card").getBoundingClientRect().right }));
    ok(box.sw <= 390 && box.r <= 390, "Card de desconto cabe na tela do celular (" + JSON.stringify(box) + ")");
    await pa.screenshot({ path: SHOTS + "/desconto.png" });
    await pa.click("#ger"); await pa.waitForSelector("#out", { state: "visible" });
    const wt = await pa.textContent("#wt");
    ok(/Subtotal: R\$/.test(wt) && /Desconto \(10%\): - R\$/.test(wt) && wt.includes("*Total: " + (await pa.textContent("#tt")) + "*"), "Mensagem do WhatsApp mostra subtotal, desconto e total final");
    const fs = require("fs"), rd = async d => fs.readFileSync(await d.path()).toString("latin1");
    const [ds] = await Promise.all([pa.waitForEvent("download"), toPdf(pa).then(() => pa.click("#gsimples"))]);
    ok(/Desconto \\?\(10%\\?\)/.test(await rd(ds)) && /-101,25/.test(await rd(ds)), "PDF simples tem a linha do desconto");
    const [df] = await Promise.all([pa.waitForEvent("download"), pa.click("#dform summary").then(() => pa.click("#gformal"))]);
    ok(/DESCONTO/.test(await rd(df)) && /TOTAL SEM DESCONTO/.test(await rd(df)), "PDF formal tem as caixas de desconto e total sem desconto");
    await toTxt(pa);
    await pa.fill("#cli", "Cliente Desconto"); await pa.click("#sdraft"); await sleep(300);
    const sq = await pa.evaluate(() => { const q = Object.values(DB.quotes).filter(x => x.client_name === "Cliente Desconto")[0]; return { id: q.id, total: q.total }; });
    ok(Math.abs(sq.total - Math.round(T0 * 90) / 100) < 0.01, "Orçamento salvo guarda o total com desconto (" + sq.total + ")");
    await pa.click("#novo"); await sleep(200);
    ok((await pa.inputValue("#dsv")) === "" && !(await pa.$("#dsc-card.has")), "Novo orçamento começa sem desconto");
    await pa.evaluate(id => openQuote(id), sq.id); await sleep(200);
    ok((await pa.inputValue("#dsv")) === "10" && Math.abs(money(await pa.textContent("#tt")) - sq.total) < 0.01, "Ao abrir o orçamento salvo, o desconto volta junto");
    await pa.click("#novo"); await sleep(200);
  }
  // ===== Serviços para o PDF (sem cálculo) =====
  {
    const money = t => Number(String(t).replace(/[^\d,]/g, "").replace(",", "."));
    const fs = require("fs"), rd = async d => fs.readFileSync(await d.path()).toString("latin1");
    const lp = await pa.evaluate(() => fxParse("Instalação de box 450\n2 espelhos redondos 300 cada\nTroca de roldanas R$ 80\n3 puxadores por 90\nBox 1,20 x 1,90\n- Película fumê: 1.250,50"));
    ok(JSON.stringify(lp) === JSON.stringify([{ d: "Instalação de box", q: 1, v: 450 }, { d: "Espelhos redondos", q: 2, v: 300 }, { d: "Troca de roldanas", q: 1, v: 80 }, { d: "Puxadores", q: 3, v: 30 }, { d: "Box 1,20 x 1,90", q: 1, v: 0 }, { d: "Película fumê", q: 1, v: 1250.5 }]), "Sem IA: entende quantidade e valor de cada linha (" + JSON.stringify(lp) + ")");
    await toPdf(pa);
    ok(await pa.isVisible("#fx-card"), "Card Serviços para o PDF aparece na aba PDFs");
    let sent = null;
    await pa.route("**/api/ai/lines", r => { sent = r.request().postDataJSON(); r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ linhas: [{ d: "Instalação de box frontal", q: 1, v: 450 }, { d: "Espelho redondo 60 cm <b>", q: 2, v: 150 }] }) }); });
    await pa.fill("#fx-txt", "instalacao box frontal 450, 2 espelho redondo 60cm 150 cada");
    await pa.click("#fx-ai"); await pa.waitForFunction(() => document.querySelectorAll("#fx-list .fx-row").length === 2);
    ok(sent && /espelho redondo/.test(sent.text) && (await pa.inputValue("#fx-txt")) === "", "IA organiza o texto em linhas e limpa o campo");
    ok(money(await pa.textContent("#tt")) === 750 && (await pa.textContent("#fx-sum")).includes("750,00"), "Serviços somam no total (750)");
    ok(!(await pa.$("#fx-list b")) && (await pa.inputValue("#fx-list .fx-row:nth-child(2) .fx-d")).includes("<b>"), "Texto da IA aparece como texto (sem HTML)");
    await pa.fill("#fx-list .fx-row:nth-child(2) .fx-v", "160"); await sleep(100);
    ok(money(await pa.textContent("#tt")) === 770 && (await pa.textContent("#fx-list .fx-row:nth-child(2) .fx-t")).includes("320,00"), "Editar o valor recalcula na hora (2 × 160 = 320; total 770)");
    await pa.screenshot({ path: SHOTS + "/servicos-pdf.png", fullPage: true });
    const box = await pa.evaluate(() => ({ sw: document.documentElement.scrollWidth, r: document.querySelector("#fx-card").getBoundingClientRect().right }));
    ok(box.sw <= 390 && box.r <= 390, "Card de serviços cabe na tela do celular (" + JSON.stringify(box) + ")");
    const [ds] = await Promise.all([pa.waitForEvent("download"), pa.click("#gsimples")]);
    const ts = await rd(ds); ok(/Instala/.test(ts) && /Espelho redondo 60 cm/.test(ts) && /770,00/.test(ts), "PDF simples sai só com os serviços, sem precisar do cálculo");
    await pa.evaluate(() => { $("dform").open = true; });
    const [df] = await Promise.all([pa.waitForEvent("download"), pa.click("#gformal")]);
    const tf = await rd(df); ok(/Espelho redondo 60 cm/.test(tf) && /770,00/.test(tf) && /160,00/.test(tf), "PDF formal tem os serviços com valor de cada e total");
    await toTxt(pa);
    ok((await pa.textContent("#its")).includes("Instalação de box frontal") && (await pa.textContent("#its")).includes("sem cálculo"), "Serviços aparecem na lista de itens do orçamento");
    await pa.click("#ger"); await pa.waitForSelector("#out", { state: "visible" });
    const wt = await pa.textContent("#wt");
    ok(/1\) Instalação de box frontal/.test(wt) && /2\) Espelho redondo 60 cm <b> — 2 × R\$/.test(wt) && /\*Total: R\$\s770,00\*/.test(wt), "Mensagem do WhatsApp lista os serviços e o total");
    await pa.fill("#cli", "Cliente Serviços"); await pa.click("#sdraft"); await sleep(300);
    const sq = await pa.evaluate(() => { const q = Object.values(DB.quotes).filter(x => x.client_name === "Cliente Serviços")[0]; return { id: q.id, total: q.total, n: (q.data.fx || []).length }; });
    ok(sq.total === 770 && sq.n === 2, "Orçamento salvo guarda os serviços e o total (" + JSON.stringify(sq) + ")");
    await pa.click("#novo"); await sleep(200);
    ok(await pa.evaluate(() => FX.length === 0 && !document.querySelector("#fx-list .fx-row")) && money(await pa.textContent("#tt")) === 0, "Novo orçamento começa sem serviços");
    await pa.evaluate(id => openQuote(id), sq.id); await sleep(200);
    ok((await pa.locator("#fx-list .fx-row").count()) === 2 && money(await pa.textContent("#tt")) === 770, "Ao abrir o orçamento salvo, os serviços voltam");
    await pa.unroute("**/api/ai/lines");
    await pa.route("**/api/ai/lines", r => r.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: "IA indisponível" }) }));
    await toPdf(pa); await pa.fill("#fx-txt", "Troca de vedação R$ 60"); await pa.click("#fx-ai");
    await pa.waitForFunction(() => document.querySelectorAll("#fx-list .fx-row").length === 3);
    ok(/jeito simples/.test(await pa.textContent("#fx-msg")) && money(await pa.textContent("#tt")) === 830, "Se a IA falhar, organiza sem IA e avisa");
    await pa.unroute("**/api/ai/lines");
    await pa.click("#fx-add"); await sleep(100);
    ok(await pa.isVisible("#fx-list .fx-row.nov") && /sem valor/.test(await pa.textContent("#fx-msg")), "Linha em branco sem valor fica destacada e avisa");
    await pa.click("#fx-list .fx-row.nov .fx-x"); await sleep(100);
    ok((await pa.locator("#fx-list .fx-row").count()) === 3, "Remover linha funciona");
    // a IA também preenche os dados do documento
    await pa.route("**/api/ai/lines", r => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ linhas: [{ d: "Troca de roldana", q: 4, v: 25 }], doc: { tipo: "rec", cliente: "Joana Recibo", telefone: "(75) 98888-7777", endereco: "Rua das Flores, 10", bairro: "Centro", cidade: "Feira de Santana", cep: "", email: "", condicoes: "Cartão de crédito em 4x", pagamento: "cartao" } }) }));
    await pa.fill("#fx-txt", "recibo pra joana, rua das flores 10 centro feira, troquei 4 roldanas 25 cada, pagou 4x no cartao"); await pa.click("#fx-ai");
    await pa.waitForFunction(() => document.querySelectorAll("#fx-list .fx-row").length === 4);
    const fv = await pa.evaluate(() => ({ cli: $("cli").value, fone: $("fone").value, end: $("fend").value, bai: $("fbai").value, cid: $("fcid").value, con: $("fcon").value, pg: $("pg").value, t: $("dtipo").value }));
    ok(fv.cli === "Joana Recibo" && fv.fone === "(75) 98888-7777" && fv.end === "Rua das Flores, 10" && fv.bai === "Centro" && fv.cid === "Feira de Santana" && fv.con === "Cartão de crédito em 4x" && fv.pg === "Cartão" && fv.t === "rec", "IA preenche cliente, telefone, endereço, condições, pagamento e tipo (" + JSON.stringify(fv) + ")");
    ok(/preenchi Cliente, Telefone, Endereço/.test(await pa.textContent("#fx-msg")) && /Tipo: Recibo/.test(await pa.textContent("#fx-msg")), "Mensagem diz o que foi preenchido");
    ok(await pa.isVisible("#fx-gf") && await pa.isVisible("#fx-gs"), "Botões de gerar PDF aparecem no card");
    const [dsr] = await Promise.all([pa.waitForEvent("download"), pa.click("#fx-gs")]);
    const tsr = await rd(dsr); ok(/^Pedido-Joana-Recibo/.test(dsr.suggestedFilename()) || /Recibo/.test(dsr.suggestedFilename()), "PDF simples gerado pelo card: " + dsr.suggestedFilename());
    ok(/RECIBO/.test(tsr) && /Condi/.test(tsr) && /4x/.test(tsr) && /Joana Recibo/.test(tsr), "PDF simples sai como recibo, com cliente e condições");
    const [dfr] = await Promise.all([pa.waitForEvent("download"), pa.click("#fx-gf")]);
    const tfr = await rd(dfr); ok(/RECIBO/.test(tfr) && /Rua das Flores, 10/.test(tfr) && /4x/.test(tfr), "PDF formal sai como recibo, com endereço e condições");
    await pa.unroute("**/api/ai/lines");
    const pd = await pa.evaluate(() => fxParseDoc("Cliente: Carlos Lima\nEndereço: Av. Brasil, 200\nInstalação de espelho 300\nPedido concluído\n2x no cartão"));
    ok(pd.doc.cliente === "Carlos Lima" && pd.doc.endereco === "Av. Brasil, 200" && pd.doc.tipo === "ped" && pd.doc.condicoes === "Cartão de crédito em 2x" && pd.doc.pagamento === "cartao" && /Instalação de espelho 300/.test(pd.rest) && !/Cliente|Pedido/.test(pd.rest), "Sem IA: entende dados com rótulo (Cliente:, Endereço:), tipo e parcelas (" + JSON.stringify(pd) + ")");
    await pa.evaluate(() => { ["fend", "fbai", "fcid", "fcon"].forEach(i => $(i).value = ""); $("dtipo").value = "orc"; });
    const ra = await pa.request.post(BASE + "/api/ai/lines", { headers: { "x-oasis": "1", "content-type": "application/json" }, data: { text: "box 450" } });
    const nc = await b.newContext(), rn = await nc.request.post(BASE + "/api/ai/lines", { headers: { "x-oasis": "1", "content-type": "application/json" }, data: { text: "box 450" } }); await nc.close();
    ok(ra.status() === 503 && (rn.status() === 401 || rn.status() === 403), "Rota da IA exige login (" + rn.status() + ") e responde sem IA ligada (" + ra.status() + ")");
    await toTxt(pa); await pa.click("#novo"); await sleep(200);
  }
  await pa.waitForFunction(() => document.querySelector("#sync span").textContent === "Sincronizado", null, { timeout: 15000 });
  await pb.evaluate(() => syncNow()); await sleep(1200);
  await pb.click('nav [data-v="pre"]');
  await pb.waitForFunction(() => document.querySelector("#svc-list").textContent.includes("Película fumê"), null, { timeout: 15000 });
  ok(await pb.isHidden("#svc-add") && (await pb.locator("#svc-list [data-svc]").count()) === 0, "Membro vê os serviços mas não pode editar");
  ok(await pb.evaluate(() => CX.some(x => x.u && x.nome === "Película fumê")), "Membro já calcula com o serviço novo");
  const bad = await pa.evaluate(async () => { var v = clone(C); v.cxc = [{ id: "../x", nome: "<b>", t: "m2" }];
    var r = await fetch("/api/settings/pricing", { method: "PUT", headers: { "x-oasis": "1", "content-type": "application/json" }, body: JSON.stringify({ base_version: DB.settings.pricing.version, value: v }) }); return r.status });
  ok(bad === 400, "API recusa serviço com dados inválidos (" + bad + ")");
  // remover mantém orçamentos antigos
  await pa.click('.hdr [data-v="more"]'); await pa.click('#v-more [data-go="pre"]');
  await pa.click('#svc-list [data-svc]:has-text("Película fumê")'); await pa.click("#sf-off");
  await pa.waitForFunction(() => document.querySelector("#svc-list").textContent.includes("(removido)"));
  ok(await pa.evaluate(() => ![...document.querySelectorAll("#mp option")].some(o => o.textContent === "Película fumê") && !!cxItem(CX.filter(x => x.nome === "Película fumê")[0].id)), "Serviço removido some da lista, mas orçamentos antigos continuam abrindo");
  await pa.screenshot({ path: SHOTS + "/m-svc.png", fullPage: true });

  // ===== IA para entender a mensagem =====
  await toCalc(pa); if (!(await pa.isChecked("#ai-on"))) await pa.click("#ai-on");
  await pa.route("**/api/ai/interpret", r => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ itens: ["Box 1,60 x 1,90", "Espelho 1,00 x 0,60 com botões"], duvidas: ["Box: qual a cor"] }) }));
  await pa.fill("#msg", "oi queria um blindex 1 metro e sessenta por 1,90 e um espelho 1x0,60 com botão");
  await pa.click("#ler"); await pa.waitForSelector("#ai-box:not([hidden])");
  ok(await pa.evaluate(() => items.filter(i => i.src === "msg").length === 2 && items.some(i => i.prod === "box")), "IA: mensagem informal virou 2 itens (box + espelho)");
  ok((await pa.inputValue("#ai-txt")).includes("Box 1,60 x 1,90") && (await pa.inputValue("#msg")).includes("blindex"), "IA: mostra o que entendeu e mantém a mensagem original");
  ok(await pa.evaluate(() => extraQ.some(q => /cor/.test(q))), "IA: dúvidas viram perguntas para o cliente");
  await pa.fill("#ai-txt", "Box 1,60 x 1,90"); await pa.click("#ai-redo");
  ok(await pa.evaluate(() => items.filter(i => i.src === "msg").length === 1), "IA: corrigir o texto e recalcular funciona");
  await pa.screenshot({ path: SHOTS + "/m-ai.png", fullPage: true });
  await pa.unroute("**/api/ai/interpret");
  await pa.route("**/api/ai/interpret", r => r.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: "IA indisponível no momento" }) }));
  await pa.fill("#msg", "Box 1,40 x 1,85"); await pa.click("#ler");
  await pa.waitForFunction(() => !document.querySelector("#ler").disabled);
  ok(await pa.evaluate(() => items.some(i => i.prod === "box" && i.l === 1.4)) && /leitor normal/.test(await pa.textContent("#notas")), "IA fora do ar: usa o leitor normal sem travar");
  await pa.unroute("**/api/ai/interpret");
  const rai = await pb.request.post(BASE + "/api/ai/interpret", { headers: { "content-type": "application/json" }, data: { text: "box" } });
  ok(rai.status() === 403, "API da IA recusa chamada sem proteção CSRF (" + rai.status() + ")");

  // ===== Tema claro / escuro =====
  ok(await pa.evaluate(() => !document.documentElement.dataset.theme), "Tema escuro é o padrão");
  await pa.click("#theme-btn");
  ok(await pa.evaluate(() => document.documentElement.dataset.theme === "light" && getComputedStyle(document.body).backgroundColor === "rgb(238, 246, 245)"), "Botão troca para o modo claro");
  await pa.reload(); await pa.waitForSelector("#app:not([hidden])");
  ok(await pa.evaluate(() => document.documentElement.dataset.theme === "light"), "Modo claro continua depois de recarregar");
  await pa.evaluate(() => go("settings")); await openSets(pa); await pa.selectOption("#theme-sel", "dark");
  ok(await pa.evaluate(() => !document.documentElement.dataset.theme), "Ajustes › Aparência volta para o escuro");

  // ===== WhatsApp (webhook da Meta, coexistência) =====
  await pa.evaluate(() => go("settings")); await openSets(pa); await pa.waitForSelector("#wa-create");
  await pa.click("#wa-create"); await pa.waitForSelector("#wa-url");
  const hook = (await pa.textContent("#wa-url")).trim(), vtok = (await pa.textContent("#wa-vt")).trim();
  ok(/\/api\/wa\/hook\/[\w-]{20,}$/.test(hook), "Administrador gera o endereço do webhook");
  const hp = hook.replace(/^https?:\/\/[^/]+/, BASE);
  const vOk = await pa.request.get(hp + "?hub.mode=subscribe&hub.verify_token=" + vtok + "&hub.challenge=12345");
  const vBad = await pa.request.get(hp + "?hub.mode=subscribe&hub.verify_token=errado&hub.challenge=12345");
  const vNo = await pa.request.post(BASE + "/api/wa/hook/token-errado", { data: {} });
  ok(vOk.status() === 200 && (await vOk.text()) === "12345" && vBad.status() === 403 && vNo.status() === 404, "Verificação da Meta: token certo responde, errado é recusado, endereço errado não existe");
  const T0 = Math.floor(Date.now() / 1000);
  const env = (field, value) => ({ object: "whatsapp_business_account", entry: [{ id: "1", changes: [{ field, value: { messaging_product: "whatsapp", metadata: { display_phone_number: "557588159008", phone_number_id: "99" }, ...value } }] }] });
  const post = d => pa.request.post(hp, { data: d });
  let r = await post(env("messages", { contacts: [{ profile: { name: "Carla Perfil" }, wa_id: "5575999990000" }], messages: [{ from: "5575999990000", id: "wamid.A1", timestamp: String(T0 - 60), type: "text", text: { body: "Oi! Quanto fica um box 1,40 x 1,85?" } }] }));
  ok(r.status() === 200, "Mensagem de cliente recebida (" + r.status() + ")");
  await post(env("messages", { contacts: [{ profile: { name: "Carla Perfil" }, wa_id: "5575999990000" }], messages: [{ from: "5575999990000", id: "wamid.A1", timestamp: String(T0 - 60), type: "text", text: { body: "Oi! Quanto fica um box 1,40 x 1,85?" } }] }));
  await post(env("messages", { contacts: [{ profile: { name: "Maria" }, wa_id: "557588881111" }], messages: [{ from: "557588881111", id: "wamid.M1", timestamp: String(T0 - 30), type: "image", image: { caption: "foto do banheiro" } }] }));
  await post(env("history", { history: [{ metadata: { phase: 1, chunk_order: 1, progress: 100 }, threads: [
    { id: "5571911112222", messages: [{ from: "5571911112222", to: "557588159008", id: "wamid.H1", timestamp: String(T0 - 86400 * 5), type: "text", text: { body: "Obrigado pelo serviço!" }, history_context: { status: "read" } }] },
    { id: "5571933334444", messages: [{ from: "5571933334444", to: "557588159008", id: "wamid.H2", timestamp: String(T0 - 3600), type: "text", text: { body: "Vocês fazem espelho?" }, history_context: { status: "delivered" } }] }] }] }));
  await post(env("smb_app_state_sync", { state_sync: [{ type: "contact", contact: { full_name: "Carla Souza", first_name: "Carla", phone_number: "5575999990000" }, action: "add", metadata: { timestamp: String(T0) } }] }));
  const th = await pa.evaluate(() => api("/api/wa/threads"));
  const tCarla = th.threads.find(x => x.phone === "5575999990000"), tMaria = th.threads.find(x => x.phone === "5575988881111");
  ok(th.threads.length === 4, "4 conversas (mensagem repetida da Meta não duplica): " + th.threads.length);
  ok(tCarla && tCarla.unread === 1 && tCarla.saved_name === "Carla Souza", "Conversa da Carla aguardando, com o nome salvo na agenda do WhatsApp");
  ok(tMaria && tMaria.client_id === (await pa.evaluate(() => clientsArr().find(c => c.name === "Maria Souza").id)), "Número antigo sem o 9 encontra a cliente que já existia (Maria), sem duplicar");
  const tRead = th.threads.find(x => x.phone === "5571911112222"), tUn = th.threads.find(x => x.phone === "5571933334444");
  ok(tRead.last_in_ts <= Math.max(tRead.done_ts, tRead.last_out_ts) && tUn.last_in_ts > tUn.done_ts, "Histórico: conversa já lida não fica pendente; a não lida fica");
  await pa.evaluate(() => syncNow()); await sleep(500);
  ok(await pa.evaluate(() => clientsArr().some(c => c.name === "Carla Souza" && c.phone_digits === "75999990000")), "Cliente criada sozinha pelo WhatsApp (sem cadastrar um por um)");
  // App Secret: assinatura obrigatória
  await pa.evaluate(() => go("settings")); await openSets(pa); await pa.waitForSelector("#wa-sec"); await sleep(1200);
  const SECRET = "0123456789abcdef0123456789abcdef";
  await pa.fill("#wa-sec", SECRET); await pa.click("#wa-ss"); await pa.waitForFunction(() => /🔒/.test(document.querySelector("#wa-cfg").textContent));
  const echo = JSON.stringify(env("smb_message_echoes", { message_echoes: [{ from: "557588159008", to: "5575999990000", id: "wamid.E1", timestamp: String(T0), type: "text", text: { body: "Oi Carla! Fica R$ 850, posso agendar a medição?" } }] }));
  const rUnsig = await pa.request.post(hp, { headers: { "content-type": "application/json" }, data: echo });
  const sig = "sha256=" + require("crypto").createHmac("sha256", SECRET).update(echo).digest("hex");
  const rSig = await pa.request.post(hp, { headers: { "content-type": "application/json", "x-hub-signature-256": sig }, data: echo });
  ok(rUnsig.status() === 401 && rSig.status() === 200, "Com App Secret: sem assinatura é recusado (401), assinada é aceita (200) [" + rUnsig.status() + "/" + rSig.status() + "]");
  const th2 = await pa.evaluate(() => api("/api/wa/threads"));
  ok(!(th2.threads.find(x => x.phone === "5575999990000").last_in_ts > th2.threads.find(x => x.phone === "5575999990000").last_out_ts), "Resposta pelo app WhatsApp Business tira a conversa de 'aguardando'");
  // tela
  await pa.evaluate(() => go("wa")); await pa.waitForSelector("#wa-list [data-wa]");
  ok((await pa.textContent("#wa-chips")).includes("Aguardando resposta (2)"), "Tela WhatsApp: 2 aguardando resposta");
  ok((await pa.locator("#wa-list .wa-un").count()) === 2, "Conversas aguardando têm a bolinha verde, como no WhatsApp");
  await pa.click('#wa-list [data-wa="5571933334444"]'); await pa.waitForSelector("#wa-chat .wa-b");
  ok((await pa.textContent("#wa-chat")).includes("Vocês fazem espelho?") && /api\.whatsapp\.com\/send\?phone=5571933334444&/.test(await pa.getAttribute("#wa-reply", "href")), "Abre a conversa e o botão Responder abre o WhatsApp no número certo");
  await pa.screenshot({ path: SHOTS + "/m-wa.png", fullPage: true });
  await pa.click("#wa-done"); await pa.waitForFunction(() => /Aguardando resposta \(1\)/.test(document.querySelector("#wa-chips").textContent));
  ok(true, "Marcar como resolvida");
  await pa.click('[data-waf="all"]'); await pa.click('#wa-list [data-wa="5575999990000"]'); await pa.waitForSelector("#wa-chat .wa-b.out");
  await pa.click("#wa-quote"); await pa.waitForFunction(() => VIEW === "calc" && items.length > 0 && !$("ler").disabled, null, { timeout: 15000 });
  ok(await pa.evaluate(() => items.some(i => i.prod === "box" && i.l === 1.4) && $("cli").value === "Carla Souza"), "Fazer orçamento a partir da conversa (box 1,40 × 1,85 para Carla Souza)");
  await pa.evaluate(() => go("home")); await pa.waitForFunction(() => /no WhatsApp/.test($("h-need").textContent));
  ok(true, "Início mostra as conversas do WhatsApp em Precisa de você");
  const rmc = await pb.request.get(BASE + "/api/wa/config"), rmt2 = await pb.request.get(BASE + "/api/wa/threads");
  ok(rmc.status() === 403 && rmt2.status() === 200, "Membro vê as conversas mas não vê o endereço secreto (" + rmc.status() + "/" + rmt2.status() + ")");

  // ===== Coexistência: botão "Conectar WhatsApp da loja" (Meta simulada em GRAPH_BASE) =====
  const GL = []; const http = require("http");
  const gsrv = http.createServer((q, s) => { const ch = []; q.on("data", c => ch.push(c)); q.on("end", () => { const B = Buffer.concat(ch); gHandle(q, s, B.toString("utf8"), B.toString("latin1")); }); });
  const gHandle = (q, s, bd, raw) => { const u = new URL(q.url, "http://x"); GL.push({ m: q.method, p: u.pathname, q: Object.fromEntries(u.searchParams), auth: q.headers.authorization || "", body: bd, raw });
    const J = (o, st) => { s.writeHead(st || 200, { "content-type": "application/json" }); s.end(JSON.stringify(o)); };
    if (u.pathname.startsWith("/v") && u.pathname.endsWith("/7777777777")) return J({ url: "http://127.0.0.1:8790/media-dl/7777777777", mime_type: "image/png", file_size: 68, id: "7777777777" });
    if (u.pathname.startsWith("/v") && u.pathname.endsWith("/5555555555")) return J({ url: "http://127.0.0.1:8790/media-dl/5555555555", mime_type: "application/pdf", file_size: 30, id: "5555555555" });
    if (u.pathname.startsWith("/v") && u.pathname.endsWith("/6666666666")) return J({ url: "http://127.0.0.1:8790/media-dl/6666666666", mime_type: "audio/ogg; codecs=opus", file_size: 3000, id: "6666666666" });
    if (u.pathname === "/media-dl/5555555555") { s.writeHead(200, { "content-type": "application/pdf" }); return s.end("%PDF-1.4\n%teste\n%%EOF\n"); }
    if (u.pathname === "/media-dl/6666666666") { s.writeHead(200, { "content-type": "audio/ogg" }); return s.end(require("fs").readFileSync(__dirname + "/fixtures/beep.ogg")); }
    if (u.pathname.endsWith("/999888777666/media") && q.method === "POST") return J({ id: "44440000" + GL.length });
    if (u.pathname.endsWith("/8888888888")) return J({ error: { message: "Media expired", code: 100 } }, 400);
    if (u.pathname === "/media-dl/7777777777") { if (!/^Bearer EAAmanual/.test(q.headers.authorization || "")) { s.writeHead(401); return s.end(); } s.writeHead(200, { "content-type": "image/png" }); return s.end(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64")); }
    if (u.pathname.endsWith("/oauth/access_token")) return u.searchParams.get("code") === "codigo-bom-123" ? J({ access_token: "EAAteste" + "x".repeat(50), token_type: "bearer" }) : J({ error: { message: "Invalid verification code format." } }, 400);
    if (u.pathname.endsWith("/debug_token")) return J({ data: { granular_scopes: [{ scope: "whatsapp_business_management", target_ids: ["111222333444"] }] } });
    if (u.pathname.endsWith("/111222333444/phone_numbers")) return J({ data: [{ id: "999888777666" }] });
    if (u.pathname.endsWith("/999888777666")) return J({ display_phone_number: "+55 75 8815-9008", verified_name: "Oásis Vidros", id: "999888777666" });
    if (u.pathname.endsWith("/subscribed_apps") || u.pathname.endsWith("/smb_app_data")) return J({ success: true });
    if (u.pathname.endsWith("/999888777666/register")) return J({ success: true });
    if (u.pathname.endsWith("/999888777666/messages") && bd.includes("naoregistrado")) return J({ error: { message: "Account not registered", code: 133010 } }, 400);
    if (u.pathname.endsWith("/999888777666/messages")) return J({ messaging_product: "whatsapp", messages: [{ id: "wamid.OUT" + GL.length }] });
    if (u.pathname.endsWith("/111222333444/message_templates") && q.method === "GET") return J({ data: [
      { name: "hello_world", language: "en_US", status: "APPROVED", category: "UTILITY", components: [{ type: "HEADER", format: "TEXT", text: "Hello World" }, { type: "BODY", text: "Welcome and congratulations!!" }] },
      { name: "lembrete_parcela", language: "pt_BR", status: "APPROVED", category: "UTILITY", components: [{ type: "BODY", text: "Olá {{1}}! Sua parcela de {{2}} vence amanhã. Oásis Vidros" }] },
      { name: "promo_foto", language: "pt_BR", status: "APPROVED", category: "MARKETING", components: [{ type: "HEADER", format: "IMAGE" }, { type: "BODY", text: "Promoção!" }] },
      { name: "aguardando", language: "pt_BR", status: "PENDING", category: "UTILITY", components: [{ type: "BODY", text: "Em análise" }] }] });
    if (u.pathname.endsWith("/111222333444/message_templates") && q.method === "POST") return J({ id: "tpl1", status: "PENDING", category: "UTILITY" });
    J({ error: { message: "rota desconhecida" } }, 404); };
  await new Promise(r => gsrv.listen(8790, "127.0.0.1", r));
  await pa.evaluate(() => go("settings")); await openSets(pa); await pa.waitForSelector("#wa-es-save"); await sleep(800);
  ok(!(await pa.$("#wa-go")), "Botão de conectar só aparece depois de salvar os IDs");
  await pa.fill("#wa-app", "abc"); await pa.click("#wa-es-save"); await sleep(600);
  ok(!(await pa.$("#wa-go")), "ID inválido é recusado");
  await pa.fill("#wa-app", "998975696230640"); await pa.fill("#wa-conf", "1234567890123"); await pa.click("#wa-es-save"); await pa.waitForSelector("#wa-go");
  ok((await pa.getAttribute("#wa-go", "href")) === "/wa-conectar", "IDs salvos liberam o botão 'Conectar WhatsApp da loja'");
  await pa.screenshot({ path: SHOTS + "/wa-coex-ajustes.png", fullPage: false });
  const wc = await pa.request.get(BASE + "/wa-conectar"); const wch = wc.headers(); const wcsp = wch["content-security-policy"] || "";
  ok(wc.status() === 200 && /connect\.facebook\.net/.test(wcsp) && !/unsafe-inline'[^;]*;?\s*$/.test(wcsp.split("script-src")[1].split(";")[0]) && wch["cross-origin-opener-policy"] === "same-origin-allow-popups", "Página de conexão: SDK só da Meta, sem script embutido, janela da Meta pode responder");
  const mainCsp = (await pa.request.get(BASE + "/")).headers()["content-security-policy"] || "";
  ok(!/facebook/.test(mainCsp), "O resto do sistema continua sem nenhum script de fora");
  const pw = await pa.context().newPage(); await pw.route("https://connect.facebook.net/**", r => r.fulfill({ contentType: "text/javascript", body: "window.FB={init:function(){},login:function(cb,o){window.__fbopts=o;cb({authResponse:{code:'codigo-bom-123'}})}};setTimeout(function(){fbAsyncInit()},10)" }));
  await pw.goto(BASE + "/wa-conectar"); await pw.waitForSelector("#go:not([disabled])");
  await pw.screenshot({ path: SHOTS + "/wa-conectar.png", fullPage: true });
  await pw.click("#go"); await pw.waitForSelector(".ok", { timeout: 20000 });
  const opts = await pw.evaluate(() => window.__fbopts);
  ok(opts && opts.config_id === "1234567890123" && opts.extras.featureType === "whatsapp_business_app_onboarding", "Abre a janela da Meta no modo coexistência (WhatsApp Business app)");
  ok(/8815-9008/.test(await pw.textContent("#st")), "Número da loja conectado e mostrado na tela");
  const tkr = GL.find(x => x.p.endsWith("/oauth/access_token"));
  ok(tkr && tkr.q.client_secret === SECRET && tkr.q.client_id === "998975696230640", "Código trocado no servidor com a chave secreta (ela nunca vai para o navegador)");
  ok(GL.some(x => x.m === "POST" && x.p.endsWith("/111222333444/subscribed_apps") && /^Bearer EAAteste/.test(x.auth)), "Conta do WhatsApp ligada ao webhook do app");
  ok(GL.filter(x => x.m === "POST" && x.p.endsWith("/999888777666/smb_app_data")).map(x => x.q.sync_type).sort().join() === "history,smb_app_state_sync", "Pede à Meta os contatos e o histórico do celular");
  const cfgN = await pa.evaluate(() => api("/api/wa/config"));
  ok(cfgN.es.phone_id === "999888777666" && !JSON.stringify(cfgN).includes("EAAteste"), "O acesso da Meta fica guardado só no servidor (não aparece para o navegador)");
  // depois de conectar: eventos de outro número (ex.: número de teste) são ignorados
  const other = JSON.stringify(env("messages", { messages: [{ from: "5575912345678", id: "wamid.X9", timestamp: String(T0), type: "text", text: { body: "teste de outro número" } }] }));
  const mine = JSON.stringify({ object: "whatsapp_business_account", entry: [{ id: "1", changes: [{ field: "messages", value: { messaging_product: "whatsapp", metadata: { phone_number_id: "999888777666" }, messages: [{ from: "5575912345678", id: "wamid.X10", timestamp: String(T0), type: "text", text: { body: "Oi, da loja!" } }] } }] }] });
  const sg = d => "sha256=" + require("crypto").createHmac("sha256", SECRET).update(d).digest("hex");
  await pa.request.post(hp, { headers: { "content-type": "application/json", "x-hub-signature-256": sg(other) }, data: other });
  let th3 = await pa.evaluate(() => api("/api/wa/threads"));
  ok(!th3.threads.some(x => x.phone === "5575912345678"), "Mensagem de outro número (teste da Meta) é ignorada depois de conectar a loja");
  await pa.request.post(hp, { headers: { "content-type": "application/json", "x-hub-signature-256": sg(mine) }, data: mine });
  th3 = await pa.evaluate(() => api("/api/wa/threads"));
  ok(th3.threads.some(x => x.phone === "5575912345678" && /da loja/.test(x.last_body)), "Mensagem do número da loja chega normalmente");
  const esBad = await pa.evaluate(() => api("/api/wa/es", "POST", { action: "finish", code: "codigo-ruim-999" }).then(() => "ok", e => e.message));
  ok(/Meta recusou/.test(esBad), "Código inválido mostra erro claro (" + esBad + ")");
  const pbEs = await pb.request.post(BASE + "/api/wa/es", { headers: { "x-oasis": "1" }, data: { action: "unlink" } });
  ok(pbEs.status() === 403, "Membro não consegue mexer na conexão do número (" + pbEs.status() + ")");
  await pa.evaluate(() => go("settings")); await openSets(pa); await pa.waitForSelector("#wa-unlink");
  await pa.click("#wa-unlink"); await pa.waitForSelector("#wa-es-save");
  ok(!(await pa.evaluate(() => api("/api/wa/config"))).es.phone_id, "Desconectar o número limpa a conexão");
  const esAud = await pa.evaluate(() => api("/api/audit").then(r => (Array.isArray(r) ? r : r.rows || []).map(x => x.action).join("|")));
  ok(/conectou/.test(esAud) && /desconectou/.test(esAud), "Conectar e desconectar aparecem no histórico de atividades");
  // ===== Responder pelo sistema (conexão pela chave de acesso) =====
  ok(!(await pa.evaluate(() => api("/api/wa/threads"))).can_send, "Sem número ligado, não aparece a opção de enviar pelo sistema");
  await pa.evaluate(() => { document.querySelector("#wa-man").open = true; });
  await pa.fill("#wa-mpid", "999888777666"); await pa.fill("#wa-mwaba", "111222333444"); await pa.fill("#wa-mtok", "chave errada!"); await pa.click("#wa-mgo"); await sleep(700);
  ok(!(await pa.evaluate(() => api("/api/wa/config"))).es.phone_id, "Chave com formato errado é recusada");
  await pa.evaluate(() => { document.querySelector("#wa-man").open = true; });
  await pa.fill("#wa-mtok", "EAAmanual" + "y".repeat(60)); await pa.click("#wa-mgo"); await pa.waitForSelector("#wa-unlink");
  const cfgM = await pa.evaluate(() => api("/api/wa/config"));
  ok(cfgM.es.phone_id === "999888777666" && cfgM.es.mode === "manual" && !JSON.stringify(cfgM).includes("EAAmanual"), "Número ligado pela chave de acesso (a chave não volta para o navegador)");
  ok(!(await pa.$("#wa-sync")), "Ligado pela chave: não oferece pedir histórico (só na coexistência)");
  await pa.evaluate(() => { WA.loaded = 0; return waLoad(true); }); await pa.evaluate(() => go("wa")); await pa.click('[data-waf="all"]');
  await pa.click('#wa-list [data-wa="5575912345678"]'); await pa.waitForSelector("#wa-text");
  await pa.fill("#wa-text", "Olá! Recebemos sua mensagem 😊"); await pa.click("#wa-sendb");
  await pa.waitForFunction(() => /Recebemos sua mensagem/.test((document.querySelector("#wa-chat .wa-b.out:last-child") || {}).textContent || ""));
  const sent = GL.find(x => x.m === "POST" && x.p.endsWith("/999888777666/messages"));
  const sb = sent && JSON.parse(sent.body);
  ok(sb && sb.to === "5575912345678" && sb.type === "text" && sb.text.body === "Olá! Recebemos sua mensagem 😊" && /^Bearer EAAmanual/.test(sent.auth), "Resposta sai pela API do WhatsApp para o número certo");
  // ===== mensagem nova aparece sozinha, sem atualizar =====
  const pu = await pa.evaluate(() => api("/api/wa/pulse"));
  ok(typeof pu.sig === "string" && pu.sig.length > 3, "Consulta leve de novidades responde");
  const live = JSON.stringify({ object: "whatsapp_business_account", entry: [{ id: "1", changes: [{ field: "messages", value: { messaging_product: "whatsapp", metadata: { phone_number_id: "999888777666" }, messages: [{ from: "5575912345678", id: "wamid.LIVE1", timestamp: String(Math.floor(Date.now() / 1000)), type: "text", text: { body: "Chegou sozinha?" } }] } }] }] });
  await pa.request.post(hp, { headers: { "content-type": "application/json", "x-hub-signature-256": sg(live) }, data: live });
  await pa.waitForFunction(() => /Chegou sozinha\?/.test(document.querySelector("#wa-chat").textContent), null, { timeout: 15000 }).then(() => ok(true, "Resposta do cliente aparece na conversa aberta sem atualizar a página"), () => ok(false, "Resposta do cliente aparece na conversa aberta sem atualizar a página"));
  ok((await pa.$$eval("#wa-chat .wa-b", els => els.filter(e => /Chegou sozinha/.test(e.textContent)).length)) === 1, "A mensagem nova não aparece repetida");
  ok(await pa.isVisible(".wa-day") && await pa.isVisible("#wa-x"), "Conversa mostra separador de dia e botão de voltar");
  // ===== fotos na conversa =====
  const picHook = JSON.stringify({ object: "whatsapp_business_account", entry: [{ id: "1", changes: [{ field: "messages", value: { messaging_product: "whatsapp", metadata: { phone_number_id: "999888777666" }, messages: [
    { from: "5575912345678", id: "wamid.PIC1", timestamp: String(Math.floor(Date.now() / 1000)), type: "image", image: { id: "7777777777", mime_type: "image/png", caption: "Meu box" } },
    { from: "5575912345678", id: "wamid.PIC2", timestamp: String(Math.floor(Date.now() / 1000)), type: "image", image: { id: "8888888888", mime_type: "image/jpeg" } }] } }] }] });
  await pa.request.post(hp, { headers: { "content-type": "application/json", "x-hub-signature-256": sg(picHook) }, data: picHook });
  await pa.waitForFunction(() => { const i = document.querySelector('.wa-pic[data-pic="wamid.PIC1"] img'); return i && i.complete && i.naturalWidth > 0; }, null, { timeout: 15000 }).then(() => ok(true, "Foto enviada pelo cliente aparece na conversa"), () => ok(false, "Foto enviada pelo cliente aparece na conversa"));
  ok(/Meu box/.test(await pa.textContent('[data-id="wamid.PIC1"]')), "Legenda da foto aparece junto");
  ok(GL.some(x => x.p === "/media-dl/7777777777" && /^Bearer EAAmanual/.test(x.auth)), "A foto é baixada da Meta pelo servidor, com a chave guardada lá");
  await pa.waitForFunction(() => /não disponível/.test((document.querySelector('[data-id="wamid.PIC2"]') || {}).textContent || ""), null, { timeout: 10000 }).then(() => ok(true, "Foto expirada mostra aviso claro"), () => ok(false, "Foto expirada mostra aviso claro"));
  await pa.click('.wa-pic[data-pic="wamid.PIC1"]'); await pa.waitForSelector(".wa-view img");
  ok(await pa.isVisible(".wa-view"), "Tocar na foto abre em tela cheia"); await pa.click(".wa-view"); await sleep(200);
  ok(!(await pa.$(".wa-view")), "Tocar de novo fecha a foto");
  const anonPic = await fetch(BASE + "/api/wa/media/wamid.PIC1");
  ok(anonPic.status === 401, "Sem login, a foto não abre (" + anonPic.status + ")");
  const mh = await pa.evaluate(() => fetch("/api/wa/media/wamid.PIC1").then(r => r.headers.get("content-type") + "|" + r.headers.get("x-content-type-options")));
  ok(mh === "image/png|nosniff", "Foto vem com cabeçalhos seguros (" + mh + ")");
  await pa.fill("#wa-text", "Chegou sim!"); await pa.press("#wa-text", "Enter");
  await pa.waitForFunction(() => /Chegou sim/.test((document.querySelector("#wa-chat .wa-b.out:last-child") || {}).textContent || ""));
  ok(true, "Enter envia a resposta no computador");
  // ===== documento, áudio e tipo não suportado (receber) =====
  const medHook = JSON.stringify({ object: "whatsapp_business_account", entry: [{ id: "1", changes: [{ field: "messages", value: { messaging_product: "whatsapp", metadata: { phone_number_id: "999888777666" }, messages: [
    { from: "5575912345678", id: "wamid.DOC1", timestamp: String(Math.floor(Date.now() / 1000)), type: "document", document: { id: "5555555555", mime_type: "application/pdf", filename: "medidas.pdf" } },
    { from: "5575912345678", id: "wamid.AUD1", timestamp: String(Math.floor(Date.now() / 1000)), type: "audio", audio: { id: "6666666666", mime_type: "audio/ogg; codecs=opus", voice: true } },
    { from: "5575912345678", id: "wamid.UNS1", timestamp: String(Math.floor(Date.now() / 1000)), type: "unsupported", errors: [{ code: 131051 }] }] } }] }] });
  await pa.request.post(hp, { headers: { "content-type": "application/json", "x-hub-signature-256": sg(medHook) }, data: medHook });
  await pa.waitForSelector('[data-id="wamid.DOC1"] .wa-doc', { timeout: 15000 }).then(() => ok(true, "PDF enviado pelo cliente aparece como documento"), () => ok(false, "PDF enviado pelo cliente aparece como documento"));
  ok(/medidas\.pdf/.test(await pa.textContent('[data-id="wamid.DOC1"]')), "Nome do PDF aparece");
  const dh = await pa.evaluate(() => fetch(document.querySelector('[data-id="wamid.DOC1"] .wa-doc').getAttribute("href")).then(async r => r.headers.get("content-type") + "|" + r.headers.get("content-disposition") + "|" + (await r.text()).slice(0, 5)));
  ok(/^application\/pdf\|inline.*\|%PDF-/.test(dh), "PDF abre no navegador (" + dh.split("|").slice(0, 2).join(" ") + ")");
  await pa.click('[data-id="wamid.AUD1"] .wa-aud .pl');
  await pa.waitForFunction(() => { const b = document.querySelector('[data-id="wamid.AUD1"] .wa-aud'); return b && b._a && b._a.currentTime > 0.2; }, null, { timeout: 15000 }).then(() => ok(true, "Áudio do cliente toca na conversa"), () => ok(false, "Áudio do cliente toca na conversa"));
  await pa.click('[data-id="wamid.AUD1"] .wa-aud .sp');
  ok((await pa.textContent('[data-id="wamid.AUD1"] .sp')) === "1,5x" && await pa.evaluate(() => document.querySelector('[data-id="wamid.AUD1"] .wa-aud')._a.playbackRate) === 1.5, "Botão de velocidade muda para 1,5x");
  await pa.click('[data-id="wamid.AUD1"] .wa-aud .sp');
  ok((await pa.textContent('[data-id="wamid.AUD1"] .sp')) === "2x", "E depois para 2x");
  ok(/não entrega para sistemas/.test(await pa.textContent('[data-id="wamid.UNS1"]')), "Mensagem não suportada explica o motivo");
  // ===== enviar anexo, gravar áudio =====
  ok(await pa.isVisible("#wa-mic") && !(await pa.isVisible("#wa-sendb")), "Com a caixa vazia aparece o microfone (como no WhatsApp)");
  await pa.setInputFiles("#wa-file", { name: "orcamento-oasis.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n%teste\n%%EOF\n") });
  ok(/orcamento-oasis\.pdf/.test(await pa.textContent("#wa-att")) && await pa.isVisible("#wa-sendb"), "Anexo escolhido aparece antes de enviar");
  await pa.fill("#wa-text", "Segue o orçamento"); await pa.click("#wa-sendb");
  await pa.waitForFunction(() => { const b = [...document.querySelectorAll("#wa-chat .wa-b.out")].pop(); return b && b.querySelector(".wa-doc") && /orcamento-oasis/.test(b.textContent); }, null, { timeout: 15000 }).then(() => ok(true, "PDF enviado pela loja aparece na conversa"), () => ok(false, "PDF enviado pela loja aparece na conversa"));
  const upd = GL.filter(x => x.p.endsWith("/999888777666/media")).pop(), msgd = GL.filter(x => x.p.endsWith("/999888777666/messages")).pop();
  ok(upd && /%PDF-/.test(upd.raw) && /application\/pdf/.test(upd.raw) && /^Bearer EAAmanual/.test(upd.auth), "Arquivo vai para a Meta com a chave do servidor");
  ok(msgd && /"type":"document"/.test(msgd.body) && /"filename":"orcamento-oasis.pdf"/.test(msgd.body) && /Segue o or/.test(msgd.body), "Mensagem de documento sai com nome e legenda");
  ok(!(await pa.isVisible("#wa-att")) && (await pa.inputValue("#wa-text")) === "", "Depois de enviar, anexo e legenda somem");
  const badUp = await pa.evaluate(() => { const f = new FormData(); f.append("file", new Blob(["MZ\x90\x00 programa malicioso......"]), "foto.jpg"); return fetch("/api/wa/threads/5575912345678/media", { method: "POST", headers: { "X-Oasis": "1" }, body: f }).then(r => r.status); });
  ok(badUp === 415, "Arquivo disfarçado (programa com nome .jpg) é recusado (" + badUp + ")");
  const old24 = await pa.evaluate(() => { const f = new FormData(); f.append("file", new Blob(["%PDF-1.4 teste teste"]), "a.pdf"); return fetch("/api/wa/threads/5571911112222/media", { method: "POST", headers: { "X-Oasis": "1" }, body: f }).then(r => r.json()).then(j => j.error); });
  ok(/24 horas/.test(old24 || ""), "Anexo fora das 24 horas também é bloqueado");
  const noTok = await fetch(BASE + "/api/wa/threads/5575912345678/media", { method: "POST", headers: { "x-oasis": "1" }, body: new FormData() });
  ok(noTok.status === 401, "Sem login não envia arquivo (" + noTok.status + ")");
  await pa.click("#wa-mic"); await pa.waitForSelector("#wa-rec:not([hidden])");
  ok(await pa.isVisible("#wa-rec-t") && !(await pa.isVisible("#wa-text")), "Gravando: mostra o tempo e os botões cancelar/enviar");
  await sleep(2500); await pa.screenshot({ path: SHOTS + "/wa-gravando.png" }); await pa.click("#wa-rec-ok");
  await pa.waitForFunction(() => { const b = [...document.querySelectorAll("#wa-chat .wa-b.out")].pop(); return b && b.querySelector(".wa-aud"); }, null, { timeout: 15000 }).then(() => ok(true, "Áudio gravado pela loja é enviado e aparece na conversa"), () => ok(false, "Áudio gravado pela loja é enviado e aparece na conversa"));
  const upa = GL.filter(x => x.p.endsWith("/999888777666/media")).pop(), msga = GL.filter(x => x.p.endsWith("/999888777666/messages")).pop();
  ok(upa && /OggS/.test(upa.raw) && /OpusHead/.test(upa.raw) && /audio\/ogg/.test(upa.raw), "Áudio vai no formato OGG/Opus que o WhatsApp aceita");
  ok(msga && /"type":"audio"/.test(msga.body), "Mensagem de áudio enviada");
  if (upa) { const raw = Buffer.from(upa.raw, "latin1"), i0 = raw.indexOf("OggS"), fs = require("fs"); fs.writeFileSync(SHOTS + "/gravado.ogg", raw.subarray(i0)); }
  await pa.click("#wa-mic"); await pa.waitForSelector("#wa-rec:not([hidden])"); await sleep(800); const nUp = GL.length; await pa.click("#wa-rec-x"); await sleep(800);
  ok(await pa.isVisible("#wa-text") && !GL.slice(nUp).some(x => x.p.endsWith("/media")), "Cancelar a gravação não envia nada");
  await pa.screenshot({ path: SHOTS + "/wa-midia.png" });
  await pa.screenshot({ path: SHOTS + "/wa-responder.png", fullPage: false });
  const mob = await pa.context().newPage(); await mob.setViewportSize({ width: 390, height: 780 }); await mob.goto(BASE + "/#/wa"); await mob.waitForSelector('[data-waf="all"]'); await mob.click('[data-waf="all"]'); await mob.waitForSelector('#wa-list [data-wa="5575912345678"]');
  await mob.screenshot({ path: SHOTS + "/wa-lista-mobile.png" });
  await mob.click('#wa-list [data-wa="5575912345678"]'); await mob.waitForSelector("#wa-chat .wa-b"); await sleep(300);
  const mbox = await mob.evaluate(() => { const d = document.querySelector("#dlg").getBoundingClientRect(), c = document.querySelector("#wa-text").getBoundingClientRect(); return { w: d.width, h: d.height, cb: c.bottom, sw: document.documentElement.scrollWidth }; });
  ok(mbox.w >= 389 && mbox.h >= 770 && mbox.cb <= 780 && mbox.sw <= 390, "No celular a conversa ocupa a tela toda e a caixa de resposta fica visível (" + JSON.stringify(mbox) + ")");
  await mob.screenshot({ path: SHOTS + "/wa-chat-mobile.png" }); await mob.close();
  await pa.evaluate(() => closeDlg());
  const th4 = await pa.evaluate(() => api("/api/wa/threads"));
  const tS = th4.threads.find(x => x.phone === "5575912345678");
  ok(tS.last_dir === "out" && tS.unread === 0 && !(tS.last_in_ts > Math.max(tS.last_out_ts, tS.done_ts)), "Depois de responder, a conversa sai de 'aguardando'");
  const old = await pa.evaluate(() => api("/api/wa/threads/5571911112222/send", "POST", { text: "oi" }).then(() => "ok", e => e.message));
  ok(/24 horas/.test(old), "Conversa com mais de 24 horas: o sistema não envia e explica a regra do WhatsApp");
  await pa.click('#wa-list [data-wa="5571911112222"]'); await pa.waitForSelector("#wa-send-off");
  ok(!(await pa.$("#wa-text")), "Na conversa antiga aparece o aviso das 24 horas no lugar da caixa de resposta");
  await pa.evaluate(() => closeDlg());
  const pbSend = await pb.request.post(BASE + "/api/wa/threads/5575912345678/send", { headers: { "x-oasis": "1" }, data: { text: "Oi, aqui é da equipe" } });
  ok(pbSend.status() === 200, "Pessoa da equipe também consegue responder (" + pbSend.status() + ")");
  const esAud2 = await pa.evaluate(() => api("/api/audit").then(r => (Array.isArray(r) ? r : r.rows || []).map(x => x.action).join("|")));
  ok(/enviou mensagem no WhatsApp/.test(esAud2), "Envio aparece no histórico de atividades (sem o texto da mensagem)");
  // ===== Modelos de mensagem e iniciar conversa =====
  await pa.evaluate(() => go("wa")); await pa.waitForSelector("#wa-tplbar:not([hidden]) #wa-start");
  ok(await pa.isVisible("#wa-tpls") && await pa.isVisible("#wa-start"), "Com número ligado aparecem 'Iniciar conversa' e 'Modelos de mensagem'");
  ok(await pa.evaluate(() => { const f = $("wa-start").getBoundingClientRect(); return getComputedStyle($("wa-start")).position === "fixed" && f.right > 330 && f.width <= 60 && f.bottom < innerHeight - 60; }), "Iniciar conversa é um botão flutuante pequeno no canto direito, acima do menu");
  await pa.screenshot({ path: SHOTS + "/wa-novo.png" });
  await pa.evaluate(() => go("home")); ok(!(await pa.isVisible("#wa-start")), "O botão flutuante só aparece na aba WhatsApp"); await pa.evaluate(() => go("wa"));
  await pa.click("#wa-tpls"); await pa.waitForSelector("#wt-list .row");
  ok((await pa.textContent("#wt-list")).includes("Em análise na Meta") && (await pa.textContent("#wt-list")).includes("Aprovado"), "Lista os modelos com a situação na Meta");
  await pa.fill("#wt-name", "Lembrete Parcela Nova"); await pa.fill("#wt-body", "Olá {{1}}! Sua parcela de {{2}} vence amanhã. Oásis Vidros");
  await pa.dispatchEvent("#wt-body", "input"); await pa.waitForSelector("#wt-e2");
  await pa.fill("#wt-e1", "Maria"); await pa.fill("#wt-e2", "R$ 500,00"); await pa.click("#wt-save");
  for (let i = 0; i < 50 && !GL.some(x => x.m === "POST" && x.p.endsWith("/message_templates")); i++) await sleep(100);
  const tc = GL.find(x => x.m === "POST" && x.p.endsWith("/111222333444/message_templates")); const tcb = tc && JSON.parse(tc.body);
  ok(tcb && tcb.name === "lembrete_parcela_nova" && tcb.language === "pt_BR" && tcb.category === "UTILITY" && tcb.components[0].example.body_text[0].join() === "Maria,R$ 500,00", "Cria o modelo na Meta (nome ajustado, português, com exemplos)");
  const tBad = await pa.evaluate(() => api("/api/wa/templates", "POST", { name: "teste", body: "Olá, sua parcela vence em {{1}}", examples: ["10/12"] }).then(() => "ok", e => e.message));
  ok(/terminar com uma variável/.test(tBad), "Modelo terminando com variável é recusado antes de ir para a Meta");
  const pbTpl = await pb.request.post(BASE + "/api/wa/templates", { headers: { "x-oasis": "1" }, data: { name: "x_teste", body: "Olá a todos" } });
  ok(pbTpl.status() === 403, "Só administradora cria modelos (" + pbTpl.status() + ")");
  await pa.evaluate(() => closeDlg());
  await pa.click("#wa-start"); await pa.waitForSelector("#ws-t");
  const opts2 = await pa.$$eval("#ws-t option", o => o.map(x => x.textContent));
  ok(opts2.some(x => /hello_world/.test(x)) && opts2.some(x => /lembrete_parcela/.test(x)) && !opts2.some(x => /promo_foto|aguardando/.test(x)), "Só aparecem modelos aprovados que dá para enviar (inclui o hello_world da Meta)");
  await pa.fill("#ws-ph", "(75) 98899-4760");
  await pa.selectOption("#ws-t", { index: opts2.findIndex(x => /lembrete_parcela/.test(x)) }); await pa.waitForSelector("#ws-v2");
  await pa.fill("#ws-v1", "Lucimara"); await pa.fill("#ws-v2", "R$ 300,00");
  ok((await pa.textContent("#ws-prev")) === "Olá Lucimara! Sua parcela de R$ 300,00 vence amanhã. Oásis Vidros", "Prévia mostra a mensagem com os campos preenchidos");
  await pa.screenshot({ path: SHOTS + "/wa-iniciar.png", fullPage: false });
  await pa.click("#ws-send"); await pa.waitForSelector("#wa-chat .wa-b.out");
  const ts = GL.filter(x => x.m === "POST" && x.p.endsWith("/999888777666/messages")).pop(); const tsb = JSON.parse(ts.body);
  ok(tsb.type === "template" && tsb.to === "5575988994760" && tsb.template.name === "lembrete_parcela" && tsb.template.language.code === "pt_BR" && tsb.template.components[0].parameters.map(x => x.text).join() === "Lucimara,R$ 300,00", "Envia o modelo pela API para o número certo, com os campos");
  ok(/Olá Lucimara!/.test(await pa.textContent("#wa-chat")), "A conversa nova abre mostrando a mensagem enviada");
  await pa.evaluate(() => closeDlg());
  await pa.click('#wa-list [data-wa="5571911112222"]'); await pa.waitForSelector("#wa-send-tpl");
  await pa.click("#wa-send-tpl"); await pa.waitForSelector("#ws-ph");
  ok((await pa.inputValue("#ws-ph")) === "(71) 91111-2222", "Conversa antiga: 'Enviar modelo' já vem com o número do cliente");
  await pa.evaluate(() => closeDlg());
  // ===== Registrar número (erro 133010) =====
  const nr = await pa.evaluate(() => api("/api/wa/threads/5575912345678/send", "POST", { text: "naoregistrado" }).then(() => "ok", e => e.message));
  ok(/ainda não está registrado/.test(nr) && /Registrar número/.test(nr), "Erro 'Account not registered' vira uma explicação clara");
  await pa.evaluate(() => go("settings")); await openSets(pa); await pa.waitForSelector("#wa-regb");
  await pa.fill("#wa-pin", "12a"); await pa.click("#wa-regb"); await sleep(400);
  ok(!GL.some(x => x.p.endsWith("/register")), "PIN inválido não chega na Meta");
  await pa.fill("#wa-pin", "246810"); await pa.click("#wa-regb"); await pa.waitForFunction(() => /feito em/.test(document.querySelector("#wa-es").textContent));
  const rgq = GL.find(x => x.p.endsWith("/999888777666/register")); const rgb = rgq && JSON.parse(rgq.body);
  ok(rgb && rgb.pin === "246810" && rgb.messaging_product === "whatsapp", "Registra o número na API com o PIN escolhido");
  const pbReg = await pb.request.post(BASE + "/api/wa/es", { headers: { "x-oasis": "1" }, data: { action: "register", pin: "111111" } });
  ok(pbReg.status() === 403, "Só administradora registra o número (" + pbReg.status() + ")");
  ok(/Phone Number ID\): 999888777666/.test(await pa.textContent("#wa-es")), "Ajustes mostram os IDs do número conectado");
  ok((await pa.getAttribute("#wa-go", "href")) === "/wa-conectar", "Com o número de teste ligado pela chave, o botão 'Conectar WhatsApp da loja' continua visível");
  const pcx = await pa.context().newPage(); await pcx.route(/connect\.facebook\.net/, r => r.abort()); await pcx.goto(BASE + "/wa-conectar"); await pcx.waitForSelector("#go");
  ok(/ligado pela chave/.test(await pcx.textContent("#st")), "Página de conectar avisa que vai substituir a ligação pela chave"); await pcx.close();
  await pw.close(); gsrv.close();

  // ===== Pagamento avulso: parcela "2 de 3" e dividir em vezes =====
  await pa.evaluate(() => go("newpay")); await pa.waitForSelector("#pf-amt");
  await pa.fill("#pf-cli", "Cliente Parcelas"); await pa.fill("#pf-amt", "500"); await pa.fill("#pf-in", "2");
  await pa.click("#pf button[type=submit]");
  ok(/duas caixinhas/.test(await pa.textContent("#pf-err")), "Parcela só com o número pede o total (sem o erro confuso de formato)");
  await pa.fill("#pf-of", "2"); await pa.click("#pf button[type=submit]"); await pa.waitForSelector("#pd-rec");
  ok(await pa.evaluate(() => paymentsArr().some(p => p.client_name === "Cliente Parcelas" && p.installment === "2/2" && p.amount === 500)), "Parcela 2 de 2 salva como 2/2");
  await pa.evaluate(() => closeDlg());
  await pa.evaluate(() => go("newpay")); await pa.waitForSelector("#pf-amt");
  await pa.fill("#pf-cli", "Cliente Dividido"); await pa.fill("#pf-amt", "500,01"); await pa.selectOption("#pf-n", "2");
  ok(await pa.isHidden("#pf-instw") && (await pa.textContent("#pf-prev")).includes("Parcela 2/2"), "Dividir em 2x mostra a prévia e esconde o campo de parcela");
  await pa.click("#pf button[type=submit]");
  const dv = await pa.evaluate(() => paymentsArr().filter(p => p.client_name === "Cliente Dividido").sort((a, b) => a.due_date < b.due_date ? -1 : 1).map(p => [p.installment, p.amount, p.status]));
  ok(JSON.stringify(dv) === JSON.stringify([["1/2", 250.01, "pago"], ["2/2", 250, "pendente"]]), "Dividido em 2x: 1ª recebida, 2ª a receber, sem perder centavo " + JSON.stringify(dv));
  // ===== Pagou de 2 formas (dinheiro + Pix) =====
  await pa.evaluate(() => go("newpay")); await pa.waitForSelector("#pf-amt");
  await pa.fill("#pf-cli", "Cliente Misto"); await pa.fill("#pf-amt", "1600"); await pa.click("#pf-mixb");
  ok(await pa.isVisible("#pf-mix") && await pa.isHidden("#pf-met"), "Botão \"Pagou de 2 formas\" abre as linhas de forma + valor");
  const mr = await pa.$$("#pf-mixl .mixr");
  await (await mr[0].$("select")).selectOption("dinheiro"); await (await mr[0].$("input")).fill("1000");
  await (await mr[1].$("select")).selectOption("pix"); await (await mr[1].$("input")).fill("500");
  ok(/faltam R\$\s?100,00/.test(await pa.textContent("#pf-mixs")), "Mostra quanto falta para fechar a soma");
  await pa.click("#pf button[type=submit]");
  ok(/soma precisa dar/.test(await pa.textContent("#pf-err")), "Não salva se a soma não bate com o valor");
  await (await mr[1].$("input")).fill("600"); await pa.click("#pf button[type=submit]"); await pa.waitForSelector("#pd-rec");
  await pa.evaluate(() => syncNow()); await sleep(1500);
  const mx = await pa.evaluate(() => { const p = paymentsArr().filter(p => p.client_name === "Cliente Misto")[0]; return p && [p.split, p.method, p._p ? "pend" : "ok"]; });
  ok(mx && mx[0] === "dinheiro:1000.00;pix:600.00" && mx[1] === "dinheiro" && mx[2] === "ok", "Salvo e sincronizado com as duas formas " + JSON.stringify(mx));
  const [mrd] = await Promise.all([pa.waitForEvent("download"), pa.click("#pd-rec")]);
  const mrf = require("fs").readFileSync(await mrd.path()).toString("latin1");
  ok(/R\$.1\.000,00 em dinheiro e R\$.600,00 no Pix/.test(mrf), "Recibo: \"R$ 1.000,00 em dinheiro e R$ 600,00 no Pix\"");
  if (process.env.SHOTS) require("fs").copyFileSync(await mrd.path(), process.env.SHOTS + "/recibo-misto.pdf");
  // enviar recibo no WhatsApp: computador (baixa + abre conversa) e celular (Compartilhar com o PDF)
  const [shd] = await Promise.all([pa.waitForEvent("download"), pa.click("#pd-share")]);
  await pa.waitForSelector("#sf-open");
  const sfh = await pa.getAttribute("#sf-open", "href");
  ok(/^Recibo-\d{4}-Cliente-Misto/.test(shd.suggestedFilename()) && /^https:\/\/api\.whatsapp\.com\/send\?/.test(sfh) && decodeURIComponent(sfh).includes("Segue o recibo"), "Computador: baixa o recibo e abre a conversa com a mensagem pronta");
  await pa.click("#sf-back"); await pa.waitForSelector("#pd-share");
  const shr = await pa.evaluate(async () => { let got = null; navigator.canShare = (d) => !!(d && d.files); navigator.share = (d) => { got = { n: d.files[0].name, t: d.files[0].type, s: d.files[0].size, tx: d.text }; return Promise.resolve(); };
    document.querySelector("#pd-share").click(); await new Promise(r => setTimeout(r, 300)); return got; });
  ok(shr && /^Recibo-.*\.pdf$/.test(shr.n) && shr.t === "application/pdf" && shr.s > 1000 && /1\.600,00/.test(shr.tx), "Celular: abre o Compartilhar com o PDF do recibo e a mensagem " + JSON.stringify(shr && { n: shr.n, s: shr.s }));
  await pa.evaluate(() => closeDlg());
  const badSplit = await pa.evaluate(async () => (await fetch("/api/payments/" + crypto.randomUUID(), { method: "PUT", headers: { "content-type": "application/json", "x-oasis": "1" }, body: JSON.stringify({ base_version: 0, kind: "pagamento", status: "pago", method: "pix", split: "pix:10.00;dinheiro:5.00", amount: 20, due_date: "2026-12-01", paid_date: "2026-12-01", client_name: "X" }) })).status);
  ok(badSplit === 400, "Servidor recusa formas cuja soma não bate (" + badSplit + ")");
  // ===== Cobrança em um toque =====
  await pa.evaluate(() => go("newpay")); await pa.waitForSelector("#pf-amt");
  await pa.fill("#pf-cli", "Cliente Atrasado"); await pa.fill("#pf-amt", "300"); await pa.selectOption("#pf-st", "pendente");
  await pa.evaluate(() => { const d = new Date(Date.now() - 5 * 864e5).toISOString().slice(0, 10); document.querySelector("#pf-due").value = d; });
  await pa.click("#pf button[type=submit]"); await sleep(300);
  await pa.evaluate(() => { const p = paymentsArr().filter(p => p.client_name === "Cliente Atrasado")[0]; const o = payPayload(p); o.phone = "(75) 98888-2222"; queue("payments", p.id, o); });
  await pa.evaluate(() => syncNow()); await sleep(1200);
  await pa.evaluate(() => go("home")); await sleep(300);
  ok(/pagamentos? atrasados?/.test(await pa.textContent("#h-need")) && await pa.isVisible('#h-need [data-ff="atr"]'), "Início avisa os pagamentos atrasados com atalho para cobrar");
  await pa.click('#h-need [data-ff="atr"]'); await sleep(300);
  ok(await pa.evaluate(() => VIEW === "fin" && FFILTER === "atr"), "O atalho abre o Financeiro já em Atrasados");
  const chId = await pa.evaluate(() => paymentsArr().filter(p => p.client_name === "Cliente Atrasado")[0].id);
  await pa.evaluate(() => { window._wo = window.open; window._opened = []; window.open = (u) => { window._opened.push(u); return null; }; });
  await pa.click('#f-list [data-charge="' + chId + '"]');
  const chUrl = decodeURIComponent(await pa.evaluate(() => window._opened[0] || ""));
  await pa.evaluate(() => { window.open = window._wo; });
  ok(/api\.whatsapp\.com\/send\?phone=5575988882222&/.test(chUrl) && /venceu em/.test(chUrl) && !(await pa.isVisible("#dlg[open]")), "Botão Cobrar abre o WhatsApp do cliente com a mensagem (sem abrir o diálogo)");
  await pa.evaluate(() => syncNow()); await sleep(1200);
  ok(await pa.evaluate((id) => DB.payments[id].last_charge === todayISO() && !DB.payments[id]._p, chId) && /cobrado hoje/.test(await pa.textContent("#f-list")), "Fica registrado \"cobrado hoje\" (para a equipe não cobrar duas vezes)");
  await pa.click('[data-ff="todos"]'); await sleep(200);
  ok((await pa.locator("#f-list .f-sec").count()) >= 2 && (await pa.locator("#f-list .dt.r").count()) >= 1, "Lista do Financeiro separada em grupos (Atrasado / Próximos / Recebido), atrasado em vermelho");
  await pa.evaluate(() => scrollTo(0, 0)); await pa.screenshot({ path: SHOTS + "/fin-novo.png" });
  // ===== Cópia de segurança =====
  await pa.evaluate(() => go("home")); await sleep(300);
  ok(/primeira cópia de segurança/.test(await pa.textContent("#banners")), "Início lembra a dona de fazer a primeira cópia");
  await pa.evaluate(() => go("settings")); await openSets(pa); await sleep(300);
  ok(/Nenhuma cópia/.test(await pa.textContent("#bk-last")), "Ajustes mostra que ainda não há cópia");
  const [bkd] = await Promise.all([pa.waitForEvent("download"), pa.click("#backup")]);
  const bkj = JSON.parse(require("fs").readFileSync(await bkd.path(), "utf8"));
  ok(/^oasis-backup-\d{4}-\d{2}-\d{2}\.json$/.test(bkd.suggestedFilename()) && bkj.clients.length > 0 && bkj.payments.length > 0 && bkj.quotes.length > 0 && !JSON.stringify(bkj.users).includes("hash"), "Cópia completa baixada, com clientes, orçamentos e financeiro (sem senhas)");
  await sleep(3000); await pa.evaluate(() => syncNow()); await sleep(1200); await pa.evaluate(() => renderSettings());
  ok(/Última cópia: .* ✅/.test(await pa.textContent("#bk-last")), "Ajustes mostra a data da última cópia: " + (await pa.textContent("#bk-last")));
  await pa.evaluate(() => go("home")); await sleep(300);
  ok(!/cópia de segurança/.test(await pa.textContent("#banners")), "Depois da cópia, o lembrete some");
  await pa.evaluate(() => go("settings")); await openSets(pa); await sleep(200);
  const [bkc] = await Promise.all([pa.waitForEvent("download"), pa.click("#backup-cli")]);
  const bkcsv = require("fs").readFileSync(await bkc.path(), "utf8");
  ok(bkcsv.startsWith("\ufeffNome;Telefone;WhatsApp") && bkcsv.includes("Maria Souza"), "Clientes em planilha (CSV)");
  // ===== Histórico de atividades =====
  await pa.request.post(BASE + "/api/login", { headers: { "x-oasis": "1", "content-type": "application/json" }, data: { email: "dono@teste.com", password: "senha-errada-123" } }).catch(() => {});
  await pa.evaluate(() => go("settings")); await openSets(pa); await pa.evaluate(() => { AUD.t = 0; audLoad(true); }); await sleep(1200);
  const aud = await pa.evaluate(() => AUD.rows.map(x => x.action + " " + x.summary).join("\n"));
  ok(await pa.$$eval("#aud-list .row", r => r.length) === 5 && await pa.isVisible("#aud-more") && await pa.isHidden("#aud-less"), "Histórico começa compacto: 5 itens e o botão \"Ver mais\"");
  await pa.click("#aud-more"); await sleep(300);
  ok(await pa.$$eval("#aud-list .row", r => r.length) === 15 && await pa.isVisible("#aud-less"), "\"Ver mais\" mostra mais 10");
  await pa.click("#aud-less"); await sleep(200);
  ok(await pa.$$eval("#aud-list .row", r => r.length) === 5, "\"Ver menos\" volta a 5");
  ok(/entrou/.test(aud) && /criou/.test(aud) && /cobrou no WhatsApp/.test(aud) && /baixou a cópia/.test(aud) && /senha errada/.test(aud), "Histórico mostra entradas, criações, cobranças, cópias e senha errada");
  ok(/situação: a receber → pago|alterou/.test(aud), "Histórico mostra o que mudou (ex.: situação a receber → pago)");
  const audM = await pb.request.get(BASE + "/api/audit");
  ok(audM.status() === 403, "Membro não vê o histórico (" + audM.status() + ")");
  await pb.evaluate(() => go("settings")); await sleep(300);
  ok(await pb.isHidden("#set-equipe") && await pb.isHidden("#set-dados") && await pb.isHidden("#set-wa") && await pb.isVisible("#set-seg") && await pb.isVisible("#set-conta"), "Membro vê só as seções dele (Minha conta, Segurança, Este aparelho)");
  await pa.evaluate(() => { document.querySelectorAll("#v-settings details.set").forEach(d => d.open = false); go("settings:dados"); }); await sleep(300);
  ok(await pa.isVisible("#backup") && !(await pa.isVisible("#inv-new")), "Atalho abre direto a seção certa (Cópia de segurança)");
  ok(/Última cópia: .* ✅/.test(await pa.textContent("#set-dados-s")), "O título da seção já mostra a última cópia: " + await pa.textContent("#set-dados-s"));
  await openSets(pa);
  if (process.env.SHOTS) { await (await pa.$("#aud-card")).scrollIntoViewIfNeeded(); await pa.screenshot({ path: process.env.SHOTS + "/d-audit.png" }); }
  // cliente no topo do orçamento
  await pa.evaluate(() => go("calc"));
  ok(await pa.isVisible("#cli-card #cli") && await pa.isVisible("#cli-card #fone"), "Cliente e telefone aparecem no topo do orçamento");

  // ===== Catálogo: remover itens que não usam =====
  await pa.evaluate(() => go("pre")); await pa.waitForSelector('[data-cxh="vitrine"]');
  await pa.click('[data-cxh="vitrine"]'); await pa.waitForSelector('[data-cxs="vitrine"]', { state: "attached" });
  ok(await pa.evaluate(() => !document.querySelector("#cx_vitrine") && ![...document.querySelectorAll("#mp option")].some(o => o.value === "cx:vitrine")), "Item removido some da tabela e da aba Manual");
  ok(await pa.evaluate(() => { var r = parse("Vitrine 1,00 x 1,00"); return !r.out.some(i => i.cx === "vitrine") }), "Item removido não é reconhecido na mensagem");
  await sleep(1500); await pa.evaluate(() => syncNow()); await pa.waitForFunction(() => document.querySelector("#sync span").textContent === "Sincronizado", null, { timeout: 15000 });
  await pb.evaluate(() => syncNow()); await sleep(800); await pb.evaluate(() => go("pre"));
  ok(await pb.evaluate(() => !document.querySelector("#cx_vitrine") && !document.querySelector("[data-cxh]")), "Membro também não vê o item removido e não tem botão de remover");
  await pa.click("#cC-hid summary"); await pa.click('[data-cxs="vitrine"]');
  ok(await pa.evaluate(() => !!document.querySelector("#cx_vitrine")), "Trazer de volta funciona");
  const badH = await pa.evaluate(async () => { var v = clone(C); v.cxh = ["<script>"]; var r = await fetch("/api/settings/pricing", { method: "PUT", headers: { "x-oasis": "1", "content-type": "application/json" }, body: JSON.stringify({ base_version: DB.settings.pricing.version, value: v }) }); return r.status });
  ok(badH === 400, "API recusa lista de removidos inválida (" + badH + ")");

  // ===== Convite aberto num aparelho já conectado =====
  const D = await b.newContext({ viewport: { width: 390, height: 844 } });
  const pd = await D.newPage(); pd.on("pageerror", e => errs.push("D: " + e.message)); pd.on("dialog", d => d.accept());
  await pd.goto(BASE); await pd.fill("#l-email", "dono@teste.com"); await pd.fill("#l-pass", "senha-forte-1"); await pd.click("#f-login button[type=submit]"); await pd.waitForSelector("#app:not([hidden])");
  const code = await pd.evaluate(() => api("/api/invites", "POST", { role: "member", note: "Terceira" }).then(r => r.code));
  await pd.goto(BASE + "/#convite=" + code); await pd.reload(); await pd.waitForSelector("#f-switch:not([hidden])");
  ok((await pd.textContent("#sw-name")) === "Dono Teste", "Convite num aparelho já conectado pergunta quem é (não entra direto como o dono)");
  await pd.click("#sw-new"); await pd.waitForSelector("#f-reg:not([hidden])");
  ok((await pd.inputValue("#r-code")) === code, "Código do convite já vem preenchido para a pessoa nova");
  await pd.fill("#r-name", "Terceira Pessoa"); await pd.fill("#r-email", "terceira@teste.com"); await pd.fill("#r-pass", "senha-tres-3");
  await pd.click("#f-reg button[type=submit]"); await pd.waitForSelector("#app:not([hidden])");
  ok(await pd.evaluate(() => ME.name === "Terceira Pessoa" && ME.role === "member"), "Nova pessoa entra com a própria conta (membro)");
  // ===== Sair de todos os aparelhos =====
  const E = await b.newContext({ viewport: { width: 390, height: 844 } }), pe = await E.newPage(); pe.on("dialog", d => d.accept());
  await pe.goto(BASE); await pe.fill("#l-email", "terceira@teste.com"); await pe.fill("#l-pass", "senha-tres-3"); await pe.click("#f-login button[type=submit]"); await pe.waitForSelector("#app:not([hidden])");
  await pe.evaluate(() => go("settings")); await openSets(pe); await pe.waitForFunction(() => /conectada em 2 aparelhos/.test(document.querySelector("#sess-n").textContent), null, { timeout: 8000 }).catch(() => {});
  ok(/conectada em 2 aparelhos/.test(await pe.textContent("#sess-n")), "Ajustes mostra em quantos aparelhos a conta está: " + await pe.textContent("#sess-n"));
  await pe.click("#logout-all"); await pe.waitForSelector("#f-login:not([hidden])", { timeout: 10000 });
  const meD = await pd.evaluate(() => fetch("/api/me").then(r => r.status));
  ok(meD === 401, "Sair de todos: este aparelho volta ao login e o outro aparelho também perde o acesso (" + meD + ")");
  // administradora desconecta outra pessoa
  await pe.fill("#l-email", "terceira@teste.com"); await pe.fill("#l-pass", "senha-tres-3"); await pe.click("#f-login button[type=submit]"); await pe.waitForSelector("#app:not([hidden])");
  await pa.evaluate(() => { go("settings"); $("users")._loaded = 0; renderSettings(); }); await openSets(pa); await pa.waitForSelector('#users [data-un="Terceira Pessoa"]');
  await pa.click('#users [data-un="Terceira Pessoa"]'); await sleep(800);
  const meE = await pe.evaluate(() => fetch("/api/me").then(r => r.status));
  ok(meE === 401, "Administradora desconecta os aparelhos de outra pessoa (" + meE + ")");
  await pa.evaluate(() => { AUD.t = 0; audLoad(true); }); await sleep(800);
  const aud2 = await pa.evaluate(() => AUD.rows.map(x => x.action).join("|"));
  ok(/saiu de todos os aparelhos/.test(aud2) && /desconectou os aparelhos/.test(aud2), "As duas ações aparecem no histórico");
  ok(await pa.evaluate(() => fetch("/api/me").then(r => r.status)) === 200, "A administradora continua conectada");
  await E.close();
  await D.close();

  // Política de Privacidade (pública, para a Meta)
  const pv = await fetch(BASE + "/privacidade");
  const pvt = await pv.text(); const pcsp = pv.headers.get("content-security-policy") || "";
  ok(pv.status === 200 && /Política de Privacidade/.test(pvt) && /id="exclusao"/.test(pvt), "Página /privacidade abre sem login, com a seção de exclusão");
  ok(/default-src 'none'/.test(pcsp) && !/script-src/.test(pcsp) && !/<script/i.test(pvt), "Página de privacidade não roda nenhum script");
  const pr = await fetch(BASE + "/exclusao-de-dados", { redirect: "manual" });
  ok(pr.status === 302 && /privacidade#exclusao/.test(pr.headers.get("location") || ""), "/exclusao-de-dados leva para a seção de exclusão");
  const pp = await b.newPage({ viewport: { width: 375, height: 800 } }); await pp.goto(BASE + "/privacidade");
  ok(await pp.evaluate(() => document.documentElement.scrollWidth <= 376), "Privacidade cabe na tela do celular");
  await pp.screenshot({ path: SHOTS + "/privacidade-celular.png", fullPage: false }); await pp.close();

  ok(errs.length === 0, "Sem erros de JavaScript" + (errs.length ? ": " + errs.join(" | ") : ""));
  console.log(fails ? `\n${fails} FALHA(S)` : "\nTODOS OS TESTES PASSARAM");
  await b.close(); process.exit(fails ? 1 : 0);
})().catch(e => { console.error("ERRO:", e); process.exit(2); });
