# Oásis Assist

Sistema de orçamentos e clientes da **Oásis Vidros**. Ele funciona no celular e no computador, e tudo fica sincronizado entre os aparelhos.

- **Endereço:** https://oasis-assist.maralucy690.workers.dev
- **Onde roda:** Cloudflare Workers (site + API) e Cloudflare D1 (banco de dados). Não usa Supabase.

## O que já tem (Fase 1)

| Área | O que faz |
|---|---|
| Login | Cada pessoa tem conta própria. Novas pessoas só entram com um **convite** criado por um administrador. |
| Calculadora | A mesma calculadora de antes, com os mesmos preços, as mesmas fórmulas e os mesmos PDFs. Agora ela salva no banco. |
| Orçamentos | Lista com busca e status (rascunho → enviado → aprovado / recusado / cancelado). Dá para duplicar um orçamento. |
| Clientes | Cadastro automático ao salvar um orçamento. Avisa quando o telefone já existe. Tem botão de WhatsApp, botão de mapa e o histórico do cliente. |
| Preços | A tabela (vidros e materiais) fica **visível para todos**, mas só **administradores** alteram. Toda mudança fica registrada no histórico. |
| Dados do serviço | Local de instalação e observações em cada orçamento. Vão na mensagem do WhatsApp e nos PDFs. Box: só a cor do vidro (espessura padrão, sem tipo de abertura). |
| Offline | Sem internet, as alterações ficam guardadas no aparelho e são enviadas quando a conexão volta. |
| Conflitos | Se duas pessoas mudarem a mesma coisa ao mesmo tempo, o sistema pergunta qual versão manter. |
| Backup | Administradores podem baixar um arquivo com todos os dados (em Ajustes). |

## Fase 2: Agenda

| Área | O que faz |
|---|---|
| Agenda | Medições, instalações, entregas, manutenções e visitas, com data, hora, cliente, endereço e responsável. |
| Filtros | Próximos, Hoje, Próximos 7 dias, **Atrasados** (passou da data e não foi concluído), Concluídos e Todos. Também tem busca. |
| Atalhos | No orçamento: **Agendar medição** (ou **Agendar instalação** quando está aprovado). No cliente: **Agendar**. Os dados do cliente já vêm preenchidos. |
| Lembrete | Botão que abre o WhatsApp com uma mensagem pronta para o cliente (dia, hora e endereço). |
| Início | Mostra os próximos 5 compromissos. |
| Permissões | Todos criam e editam. Só administradores **excluem**. Membros podem marcar como **cancelado**. |

## Onde vai o nome do cliente

No topo do **Novo orçamento** tem o card **Cliente**, com nome e telefone/WhatsApp.
- Dá para escolher um cliente já cadastrado ou digitar um novo.
- O nome vai para a mensagem, os PDFs e o cadastro de clientes (ao salvar).

## Fase 3: Financeiro

| Área | O que faz |
|---|---|
| Indicadores | Recebido no mês, A receber, **Atrasado** e pedidos aprovados ainda sem parcela definida. |
| Combinar pagamento | No pedido aprovado: **entrada** (já recebida ou não) + **parcelas** (1 a 12x; mensal, quinzenal ou semanal). Os centavos são divididos sem sobrar nem faltar. |
| Lançamentos | Registrar pagamento (de pedido ou avulso), marcar parcela como paga, editar e cancelar. A parcela é preenchida em duas caixinhas ("2 de 3"). No pagamento avulso, **Dividir em** 2x a 12x (mensal, quinzenal ou semanal). |
| Filtros | A receber, Atrasados, Recebidos no mês (com escolha do mês), **Por pedido** (quanto falta de cada um) e Todos. |
| Cobrança | Botão **Cobrar no WhatsApp** com mensagem pronta (valor e vencimento). Após receber, botão para confirmar o recebimento ao cliente. |
| Recibo | **Recibo em PDF** de cada pagamento, no mesmo estilo do orçamento e do pedido formal (faixa verde, caixa de contato, logo, caixas com borda): cliente, Nº do recibo, "Recebemos de / A quantia de (por extenso) / Forma de pagamento / Referente a (parcela 2 de 3 do pedido nº … e itens) / Data", caixas TOTAL DO PEDIDO · JÁ RECEBIDO · SALDO (ou QUITADO), declaração de quitação, data por extenso e assinatura. |
| Várias formas de pagamento | No pagamento, toque em **"+ Pagou de 2 formas"** e informe cada forma e valor (2 a 4). O app só salva se a soma bater com o total. O recibo mostra "R$ 1.000,00 em dinheiro e R$ 600,00 no Pix" e o relatório soma cada parte na sua forma. |
| Enviar recibo no WhatsApp | No pagamento recebido, **"Enviar recibo no WhatsApp"**. No celular abre o **Compartilhar** com o PDF e a mensagem prontos (escolha o WhatsApp e o cliente). No computador, o PDF é baixado e a conversa abre com a mensagem: é só anexar pelo clipe 📎. |
| Cobrança em um toque | Parcelas atrasadas (ou vencendo em até 3 dias) com telefone ganham o botão **📲 Cobrar** na lista do Financeiro: abre o WhatsApp do cliente com uma mensagem educada pronta ("…a parcela 2 de 3 do pedido nº 5, no valor de R$ 500,00, venceu em 10/12…") e registra **"cobrado hoje por Lívia"**, para ninguém da equipe cobrar duas vezes. O Início avisa quantas estão atrasadas, com o atalho **Ver e cobrar**. |
| Cópia de segurança | Em **Ajustes → 💾 Cópia de segurança** (administradores): **Baixar cópia completa** (clientes, orçamentos, agenda, financeiro e preços, sem senhas) e **Clientes em planilha**. Mostra a data e quem fez a última cópia; se passar de 30 dias (ou nunca foi feita), o Início lembra a administradora. |
| Histórico de atividades | Em **Ajustes → 🕓 Histórico de atividades** (só administradores): quem criou, alterou, excluiu ou cobrou (ex.: "Lívia alterou · Parcela 2/3 · Maria · situação: a receber → pago"), quem entrou no app (e em qual aparelho), tentativas de senha errada, convites, mudanças na equipe, preços e cópias. Filtro por pessoa. Mostra só as 5 mais recentes; **Ver mais** abre mais 10 e **Ver menos** fecha. Guarda cerca de 1 ano. |
| Sair de todos os aparelhos | Em **Ajustes → Minha conta → Segurança**: mostra em quantos aparelhos a conta está conectada e o botão **🚪 Sair de todos os aparelhos** (celular perdido/roubado). Administradores também têm **Desconectar aparelhos** para cada pessoa da equipe (ela continua na equipe, só precisa entrar de novo). Tudo fica no histórico. |
| Ajustes organizado | A tela **Ajustes** abre só com os títulos: 👤 Minha conta · 🔒 Segurança (aparelhos + histórico) · 👥 Equipe · 💾 Cópia de segurança (o título já mostra a data da última cópia) · 💬 WhatsApp · 📱 Este aparelho. Toque para abrir. Membros veem só Minha conta, Segurança e Este aparelho. |
| Relatório do mês | Em **Financeiro → 📄 Relatório do mês**: escolha o mês e baixe em **PDF** (recebido, vendido, a receber, atrasado, lista de recebimentos, por forma de pagamento, pedidos aprovados e o que falta receber) ou em **planilha** (CSV para Excel / Google Planilhas, protegida contra fórmulas maliciosas). |
| Excluir cliente | Se o cliente tem orçamentos ou pagamentos, o app explica e pergunta: **excluir só o cadastro** (o dinheiro recebido continua no Financeiro, porque entrou no caixa) ou **apagar tudo** (para testes ou cadastro feito por engano). |
| Onde aparece | Menu **Financeiro** (no celular: **Mais → Financeiro**), card **A receber** no Início, botão **Financeiro** no orçamento e "falta receber" no cliente. |
| Permissões | Todos registram pagamentos. Só administradores **excluem**; os outros podem **cancelar** o lançamento. |

## PDFs: tipo de documento

Na aba **PDFs** da calculadora há a escolha **Tipo de documento**: **Orçamento**, **Pedido concluído** ou **Recibo**. Vale para o PDF formal e o simples.

- **Recibo:** "Recebemos de … a importância de R$ … (valor por extenso)…", com cidade, data e linha de assinatura da Oásis.
- **Pedido concluído:** declaração de que o serviço foi entregue/instalado e linha de assinatura do cliente.
- Campos deixados em branco (bairro, CEP, e-mail, frete etc.) **não aparecem** no PDF.

## Serviços da equipe

Em **Preços → Serviços da equipe**, um administrador toca em **+ Adicionar serviço** e preenche:

- **Nome** (ex.: "Película fumê");
- **Como cobra:** por m² (pede largura e altura), por unidade ou valor fixo;
- **Preço:** pode ficar vazio se ainda não souber. O orçamento avisa e não soma;
- **Esse preço é:** preço final para o cliente, ou preço de custo (o sistema soma o acréscimo da tabela, hoje 40%);
- **Outras palavras que o cliente usa** (ex.: "insulfilm, película escura"). Assim a calculadora reconhece o serviço na mensagem.

O serviço aparece na aba **Manual**, é reconhecido na mensagem e entra nos PDFs, em todos os aparelhos.

- **Remover da lista:** o serviço some das opções, mas os orçamentos antigos continuam abrindo. Pode ser reativado.
- **Membros** veem os serviços, mas não alteram.

### Remover itens do catálogo que a Oásis não faz

Em **Preços**, cada item do catálogo (Box de canto, Vitrine, Fachada…) tem um **✕**, que só administradores veem. O item removido:
- some da tabela, da aba **Manual** e da leitura das mensagens (inclusive pela IA);
- continua abrindo nos orçamentos antigos;
- vai para **"Itens removidos"**, logo abaixo, de onde volta com **Trazer de volta**.

## IA para entender a mensagem

No **Entender e adicionar** há a opção **🤖 Usar a IA para entender a mensagem** (vem ligada e fica guardada no aparelho).

1. A IA da Cloudflare (Workers AI, modelo Llama 3.3 70B) lê a mensagem informal ("blindex 1 metro e sessenta por 1,90") e a reescreve em linhas padrão ("Box 1,60 x 1,90").
2. A calculadora de sempre faz as contas com a tabela oficial. **A IA nunca calcula preço.**
3. Aparece o quadro "A IA entendeu assim". Dá para corrigir o texto e tocar em **Recalcular com este texto**, ou em **Entender sem IA**.
4. As dúvidas da IA viram perguntas para o cliente.

Se não houver internet, ou se a IA falhar ou estiver no limite, o app usa o leitor normal sozinho.

- **Limite:** 60 usos por pessoa por hora.
- **Custo:** o plano gratuito da Workers AI dá 10 mil "neurons" por dia, o suficiente para algumas centenas de mensagens por dia.

## WhatsApp (Meta, modo coexistência)

O assistente **só lê** o WhatsApp da Oásis. **Quem responde é o app WhatsApp Business**, de graça, no mesmo número.

- **Tela WhatsApp** (menu lateral, ou Mais no celular):
  - mostra as conversas e quem está **aguardando resposta**;
  - **Responder no WhatsApp** abre a conversa no app;
  - **Fazer orçamento** leva a mensagem do cliente para a calculadora;
  - **Marcar como resolvida** tira a conversa da lista de aguardando.
- **Clientes automáticos:**
  - quem manda mensagem vira cliente sozinho, com o nome salvo na agenda do WhatsApp quando houver;
  - se o número já existe, o app liga a conversa a esse cliente (também com números antigos sem o 9).
- **Resposta pelo app:** quando a equipe responde pelo app, a conversa sai de "aguardando" sozinha.
- **Histórico:** se a empresa aceitar compartilhar, chegam as conversas dos últimos 180 dias. As já lidas não ficam pendentes.

### Como ligar (administrador)

1. **Ajustes → WhatsApp → Gerar endereço para a Meta.**
2. No painel da Meta (ou do parceiro), em **Webhook**:
   - cole a **URL de retorno** e o **Token de verificação**;
   - assine os campos `messages`, `smb_message_echoes`, `history` e `smb_app_state_sync`.
3. Recomendado: cole a **App Secret** do app da Meta. Assim cada mensagem tem a assinatura conferida.

### Segurança do WhatsApp

- O endereço do webhook tem um código secreto. Com a App Secret, mensagens sem a assinatura certa da Meta são recusadas.
- Só administradores veem o endereço e a chave. Os membros veem só as conversas.
- As mensagens ficam no banco D1 da própria Oásis. Elas não entram no backup nem na sincronização offline.
- **LGPD:** as conversas são dados pessoais dos clientes. Use só para atender e orçar.

## Modo claro e escuro

O botão ☀️/🌙 no topo troca entre o modo escuro (o padrão, com as cores de sempre) e o modo claro. Também dá para escolher em **Ajustes → Este aparelho → Aparência**:

- **Escuro** ou **Claro**;
- **Automático:** segue o modo do celular ou do computador.

A escolha vale só para aquele aparelho. Os PDFs não mudam.

## Logo nos PDFs

A logo fica em `assets/logo-400.jpg` e entra sozinha nos PDFs durante o build. Para trocar a logo: `python3 scripts/logo.py caminho/da/imagem.jpg` e depois faça o build de novo.

## Primeiro acesso (fazer uma vez só)

1. Abra o endereço acima.
2. Aparece a tela **"Primeiro acesso"**. Preencha:
   - **Código de configuração**: o código que foi passado em particular. Ele não fica salvo aqui no projeto, de propósito.
   - seu nome, e-mail e uma senha com pelo menos 8 caracteres.
3. Essa conta vira **administrador**. Depois de criada, a tela de primeiro acesso não aparece mais para ninguém.

## Colocar outra pessoa ou aparelho

- **Mesma pessoa em outro aparelho:** basta abrir o endereço e entrar com o mesmo e-mail e senha.
- **Nova pessoa:**
  1. Vá em **Ajustes → Convites**. Em "Convidar como", escolha **Administrador** ou **Membro**, e toque em **Gerar convite**.
  2. Mande o link para a pessoa. O link vale por 7 dias e só pode ser usado uma vez.
  3. A pessoa cria a própria senha e entra.
- **Administrador:** altera a tabela de preços, exclui registros, convida pessoas e baixa backup. Pode haver vários.
- **Membro:** vê a tabela, faz orçamentos e cadastra clientes, mas **não** altera preços, não apaga registros e não baixa backup.
- Em **Ajustes → Equipe** dá para trocar o papel de alguém (Tornar administrador / Tornar membro) ou desativar a conta.

**Na Oásis hoje:** 3 administradores (Jemerson, a esposa dele e quem configurou o sistema).

### Cada pessoa com a sua conta

- O ideal é cada pessoa abrir o convite **no próprio celular**.
- Se o convite for aberto num aparelho onde outra pessoa já está conectada, o app pergunta: **"Sou outra pessoa: criar minha conta"** ou **"Continuar como …"**.
- Na tela de login tem **"Recebi um convite"**, para colar o código.
- Para trocar de pessoa no mesmo aparelho: **Ajustes → Sair** e entrar com o outro e-mail.

## Instalar como aplicativo

- **Android (Chrome):** menu ⋮ → "Adicionar à tela inicial".
- **iPhone (Safari):** botão compartilhar → "Adicionar à Tela de Início".

## Segurança (resumo)

- As senhas são guardadas com PBKDF2 (100 mil rodadas). Ninguém consegue ler a senha, nem quem tem acesso ao banco.
- O login fica num cookie protegido (HttpOnly, Secure, SameSite=Strict) e dura 30 dias.
- Há um limite de tentativas: depois de várias senhas erradas, o acesso fica bloqueado por 15 minutos.
- O site recusa pedidos que venham de outros sites (proteção contra CSRF).
- O site envia cabeçalhos de segurança (CSP, HSTS, anti-iframe).
- As permissões de administrador e membro são checadas no servidor, não só na tela.
- A IA só recebe o texto da mensagem. Não recebe nome, telefone nem preços.
- A resposta da IA é limpa antes de ser usada (no máximo 30 linhas, sem código ou HTML). Ela é tratada como texto comum.
- **Nunca** coloque o código de configuração nem senhas no GitHub.

## Backup e restauração

- **Backup manual (administrador):** Ajustes → **Baixar backup**. Guarde o arquivo num lugar seguro (por exemplo, Google Drive).
- **Volta no tempo (D1 Time Travel):** a Cloudflare guarda o histórico do banco dos últimos 30 dias. Se algo for apagado por engano:
  ```bash
  npx wrangler d1 time-travel info oasis-assist-db
  npx wrangler d1 time-travel restore oasis-assist-db --timestamp=2026-12-01T12:00:00Z
  ```
  Atenção: restaurar volta o banco **inteiro** para aquele momento.
- Os registros apagados no app não somem de verdade. Eles ficam marcados como apagados ("soft delete").

## Para quem for mexer no código

```
original/   calculadora original (não alterar, serve de referência)
src/        worker.js (API + IA), shell.html, app.css, app.js, pdfs.js, fin.js, svc.js (serviços e IA), wa.js (WhatsApp)
scripts/    assemble.mjs (monta public/index.html a partir da calculadora original)
            build-deploy.mjs (gera dist/ minificado)
schema.sql  estrutura do banco D1
tests/      e2e.cjs (testes completos com Playwright)
```

Comandos:

```bash
npm install
echo 'SETUP_CODE="teste-local-123"' > .dev.vars   # só para testar no computador
npx wrangler d1 execute oasis-assist-db --local --file=schema.sql
npm run dev                                         # http://localhost:8787
BASE=http://localhost:8787 npm run test:e2e         # 137 testes (no computador a IA não existe: o teste confere que o leitor normal assume)
npm run deploy                                      # publica na Cloudflare
```

O `assemble.mjs` confere que o "motor" da calculadora (preços e fórmulas) continua **idêntico** ao original. Se alguém alterar sem querer, o build para com erro.

### Deploy automático pelo GitHub (opcional)

No painel da Cloudflare: **Workers & Pages → oasis-assist → Settings → Builds → Connect** e escolha o repositório. A partir daí, cada `git push` publica sozinho.

## Próximas fases

2. Agenda (medições e instalações)
3. Pedidos / produção
4. Financeiro (entradas, saídas, a receber)
5. Relatórios
6. WhatsApp pela API oficial da Meta (depende da aprovação da conta)

## Política de Privacidade
- Endereço público: `/privacidade` (sem login). Exclusão de dados: `/privacidade#exclusao` ou `/exclusao-de-dados`.
- Na Meta: Configurações do app → Básico → "URL da Política de Privacidade" e "URL de instruções de exclusão de dados".
- Para mudar o texto: `PRIVACY_HTML` no fim de `src/worker.js` (atualize também `PRIVACY_UPDATED`).

## WhatsApp — coexistência (número da loja no celular + no sistema)
1. Meta → Login do Facebook para Empresas → Configurações: criar uma configuração a partir do modelo do **Cadastro incorporado do WhatsApp** e copiar o **ID da configuração**.
2. Meta → Login do Facebook para Empresas → Configurações do produto: ligar "Login com o SDK do JavaScript" e colocar `https://oasis-assist.maralucy690.workers.dev/` em "Domínios permitidos para o SDK do JavaScript".
3. Oásis Assist → Ajustes → WhatsApp: colar o ID do aplicativo e o ID da configuração → Salvar IDs → **Conectar WhatsApp da loja**.
4. No webhook da Meta, assinar: `messages`, `smb_message_echoes`, `history`, `smb_app_state_sync`.
- O histórico do celular só pode ser pedido nas primeiras 24 horas depois de conectar.
- Testes locais: `wrangler dev ... --var GRAPH_BASE:http://127.0.0.1:8790` (o e2e sobe uma Meta simulada nessa porta).
