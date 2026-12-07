# Análise do app na Meta: roteiros e textos prontos

App **Oásis Vidros** (ID 998975696230640). Objetivo: virar **Provedor de Tecnologia** para ligar o WhatsApp da loja em **coexistência**.

> ⚠️ **Antes de clicar em "Enviar para análise":** confira a lista do fim desta página. Depois de enviada, a análise **não pode ser editada nem cancelada**.

**Como usar esta página:**
- O texto em **inglês** (nas caixas cinza) é para **copiar e colar** na Meta.
- O texto em *itálico* logo abaixo é a tradução, para você entender o que está enviando. Não precisa colar a tradução.

---

## 1. Textos de cada permissão

Na Meta, em **Análise do app → Permissões e recursos**, cada permissão tem um campo do tipo "Como seu app vai usar esta permissão?". Cole o texto correspondente.

### whatsapp_business_messaging

```
Oásis Assist is the internal management system of Oásis Vidros, a glass and mirror shop in Bahia, Brazil. We use whatsapp_business_messaging so our staff can receive customer messages and reply to them from the system, in coexistence with the WhatsApp Business app on the same number.

How it works:
1. A customer sends a WhatsApp message (for example, asking for a quote for a shower glass). The message arrives through the webhook and appears in the "WhatsApp" tab of Oásis Assist.
2. A staff member opens the conversation and replies in the "Reply from Oásis Assist" box. Free-form replies are only allowed inside the 24-hour customer service window; the system blocks them after 24 hours.
3. To start a conversation, or after 24 hours, the staff member uses "Start conversation" and can only choose an approved message template (for example, "your quote is ready").

We only message customers who contacted the shop or who asked for a quote. We do not send bulk or promotional messages. Messages are stored only so the team can see the conversation history and prepare quotes.
```

*Tradução: O Oásis Assist é o sistema interno da Oásis Vidros, vidraçaria na Bahia. Usamos essa permissão para a equipe receber as mensagens dos clientes e responder pelo sistema, em coexistência com o WhatsApp Business no mesmo número. (1) O cliente manda mensagem, ela chega pelo webhook e aparece na aba WhatsApp. (2) A equipe responde pela caixa "Responder pelo Oásis Assist", só dentro da janela de 24 horas; depois disso o sistema bloqueia. (3) Para começar uma conversa, ou depois de 24 horas, a equipe usa "Iniciar conversa" e só pode escolher um modelo aprovado. Só falamos com quem procurou a loja ou pediu orçamento. Não mandamos mensagens em massa nem propaganda.*

### whatsapp_business_management

```
We use whatsapp_business_management to connect and manage the shop's own WhatsApp Business Account inside Oásis Assist.

How it works:
1. In Settings > WhatsApp, the shop owner clicks "Connect the shop's WhatsApp", which opens Meta's Embedded Signup (WhatsApp Business app onboarding / coexistence). The owner logs in with Facebook and picks the shop's business portfolio and phone number.
2. After the signup, Oásis Assist reads the WhatsApp Business Account ID and the phone number ID, subscribes our app to the account's webhooks and requests the contacts and the recent message history (smb_app_data), so the team sees the existing conversations.
3. In "Message templates", the owner lists the account's templates with their status (approved, pending, rejected and the reason) and creates new utility templates in Portuguese, which are sent to Meta for approval.
4. The owner can disconnect the number at any time in Settings > WhatsApp.

Only administrators of the shop can connect, disconnect or create templates. Access tokens are stored only on our server and are never shown in the browser.
```

*Tradução: Usamos essa permissão para ligar e gerenciar a conta do WhatsApp Business da própria loja. (1) Em Ajustes → WhatsApp, a dona clica em "Conectar WhatsApp da loja", que abre o cadastro incorporado da Meta (coexistência). Ela entra com o Facebook e escolhe o portfólio e o número da loja. (2) Depois disso, o sistema lê os IDs da conta e do número, assina os webhooks e pede os contatos e o histórico recente. (3) Em "Modelos de mensagem", a dona vê os modelos com a situação (aprovado, em análise, recusado e motivo) e cria modelos novos em português, que vão para aprovação da Meta. (4) Ela pode desconectar a qualquer momento. Só administradoras podem conectar, desconectar ou criar modelos. Os tokens ficam só no servidor, nunca no navegador.*

### Se aparecer também business_management

```
We use business_management only during the WhatsApp Embedded Signup, to read which business portfolio and WhatsApp Business Account the shop owner selected, so the correct account is connected. We do not manage ads, pages or other business assets.
```

*Tradução: Usamos só durante o cadastro incorporado, para saber qual portfólio e qual conta do WhatsApp a dona escolheu. Não mexemos em anúncios, páginas nem outros ativos.*

---

## 2. Roteiros dos vídeos

### Antes de gravar (vale para os dois vídeos)

- 💻 **Grave no computador**, se puder. Fica mais nítido. No Windows, use **Win + Alt + R** (Xbox Game Bar). No Mac, **Cmd + Shift + 5**. No celular também serve: use o gravador de tela.
- 🔤 **A Meta pede que o vídeo seja entendido em inglês.** Como o sistema está em português, coloque **legendas curtas em inglês**. O CapCut faz isso de graça: é só digitar o texto da coluna "Legenda" de cada passo. Não precisa de narração.
- 🔒 **Não mostre:**
  - as telas **Clientes, Orçamentos, Recibos e Preços**, porque têm dados reais;
  - tokens, a Chave Secreta do app ou o PIN;
  - a barra de endereço com dados pessoais.
- ⏱️ Cada vídeo com **1 a 3 minutos**. Faça os passos devagar, deixando cada tela parada 2 a 3 segundos.
- 📱 Tenha à mão o seu celular **(75) 98899-4760**, para mostrar a mensagem chegando.

### Vídeo 1: enviar e receber mensagens (para whatsapp_business_messaging)

| # | O que fazer | Legenda (em inglês) |
|---|---|---|
| 1 | Abra o Oásis Assist já com login feito, na aba **WhatsApp** | `Oásis Assist – internal system of Oásis Vidros (glass shop). WhatsApp tab.` |
| 2 | Clique em **✉️ Iniciar conversa**, digite o número do seu celular e escolha um modelo aprovado (hello_world ou orcamento_pronto). Mostre a prévia | `To start a conversation, staff can only send an approved message template.` |
| 3 | Clique em **Enviar** | `Template sent through the WhatsApp Cloud API.` |
| 4 | Mostre o celular recebendo a mensagem. Responda "Oi, quero um orçamento de box" | `The customer receives it and replies on WhatsApp.` |
| 5 | Volte ao Oásis Assist e mostre a resposta aparecendo na conversa | `The reply arrives via webhook and appears in the conversation.` |
| 6 | Digite uma resposta na caixa **Responder pelo Oásis Assist** e clique em **Enviar** | `Staff replies from the system (inside the 24-hour window).` |
| 7 | Mostre a resposta chegando no celular | `The customer receives the reply.` |
| 8 | (Opcional) Mostre uma conversa com mais de 24 horas, com a caixa bloqueada e o botão "Enviar modelo" | `After 24 hours, free-form messages are blocked; only templates can be sent.` |

### Vídeo 2: conectar o WhatsApp e gerenciar modelos (para whatsapp_business_management)

| # | O que fazer | Legenda (em inglês) |
|---|---|---|
| 1 | Abra **Ajustes → WhatsApp** | `Settings > WhatsApp (administrators only).` |
| 2 | Clique em **Conectar WhatsApp da loja** e mostre a janela da Meta abrindo. Avance até onde der | `The owner connects the shop's number with Meta's Embedded Signup (coexistence with the WhatsApp Business app).` |
| 3 | Se a Meta mostrar o aviso "não pode integrar clientes", **tudo bem, deixe aparecer** | `This step will work after Tech Provider approval. For testing we use Meta's test number.` |
| 4 | Feche a janela e mostre que o número de teste está conectado (IDs e nome do número). **Não abra o campo do token** | `Connected number: phone number ID and WhatsApp Business Account ID.` |
| 5 | Vá na aba **WhatsApp → 📝 Modelos de mensagem** e mostre a lista com as situações | `Message templates of the account with their review status.` |
| 6 | Crie um modelo novo. Por exemplo: nome `retirada_pronta`, categoria Utilidade, texto `Olá {{1}}, seu pedido da Oásis Vidros está pronto para retirada.`, exemplo `Maria`. Clique em **Salvar** | `Creating a new utility template, which is sent to Meta for approval.` |
| 7 | Mostre o modelo novo na lista como **Em análise** | `New template is pending Meta review.` |
| 8 | Mostre o botão **Desconectar número**, **sem clicar** | `The owner can disconnect the number at any time.` |

**Na Meta, envie:** o Vídeo 1 no campo da **whatsapp_business_messaging** e o Vídeo 2 no da **whatsapp_business_management**. Se pedirem vídeo para business_management, use o Vídeo 2.

---

## 3. Tratamento de dados (questionário)

As perguntas da Meta mudam um pouco de nome. Use a resposta que corresponder.

**Quem é o responsável pelos dados (controlador)?**
Oásis Vidros, Brasil. Se pedirem o nome jurídico ou CNPJ, use o que está no cadastro da empresa (verificação da empresa na Meta).

**Vocês compartilham dados com operadores ou prestadores de serviço?** → **Sim**
```
Cloudflare, Inc. – hosting, database (Cloudflare D1) and AI text processing (Cloudflare Workers AI). Cloudflare processes data only to provide these services to us.
```
*Tradução: a Cloudflare hospeda o sistema, guarda o banco de dados e faz a leitura de texto pela IA. Ela só processa os dados para prestar esse serviço.*

**Para que vocês usam os dados da plataforma?**
```
To show the shop's WhatsApp conversations to its own staff, reply to customers, and prepare glass quotes. We do not sell data, use it for advertising or share it with third parties other than our hosting provider.
```

**Nos últimos 12 meses, vocês receberam pedidos de autoridades públicas por dados de usuários?** → **Não**

**Quais políticas vocês têm para pedidos de autoridades?** Marque as opções que a Meta oferece. Normalmente são estas:
- analisar se o pedido é legal;
- questionar pedidos ilegais ou abusivos;
- entregar só o mínimo necessário;
- documentar os pedidos.

**Política de privacidade:**
`https://oasis-assist.maralucy690.workers.dev/privacidade`

**Exclusão de dados (instruções):**
`https://oasis-assist.maralucy690.workers.dev/exclusao-de-dados`

**Onde e por quanto tempo os dados ficam guardados?**
```
Data is stored in Cloudflare's infrastructure (Cloudflare D1). Access tokens stay only on the server. Messages are kept while the shop uses the system, and customers can ask for deletion as described in our privacy policy. Activity logs are deleted after about 13 months.
```

---

## 4. Instruções para o analista ("Instruções da análise" / "Como testar")

```
Oásis Assist is a private internal system used only by the staff of Oásis Vidros. It contains real customer data, so we cannot provide a public login. Please refer to the screencasts, which show the complete flow:

Video 1 (whatsapp_business_messaging): sending an approved template with "Start conversation", receiving the customer's reply via webhook, and replying from the system inside the 24-hour window.

Video 2 (whatsapp_business_management): Settings > WhatsApp with the Embedded Signup button (WhatsApp Business app onboarding / coexistence), the connected test number, listing message templates with their status and creating a new template.

For testing we used Meta's test phone number +1 555-632-6944. The Embedded Signup for the shop's real number will be used after Tech Provider approval; in the video, Facebook Login shows "Feature unavailable" because the app is still under review. Our app's UI is in Portuguese, so the videos include English captions.

If you need access to a test environment, please let us know and we will provide a demo account with fictitious data.
```

*Tradução: O sistema é interno e tem dados reais de clientes, por isso não damos login público. Os vídeos mostram o fluxo completo. Usamos o número de teste da Meta. O número real da loja será ligado pelo cadastro incorporado depois da aprovação. No vídeo, o login do Facebook mostra "Recurso indisponível" porque o app ainda está em análise. O sistema está em português, por isso os vídeos têm legendas em inglês. Se precisarem de um ambiente de teste, avisem que criamos uma conta de demonstração com dados fictícios.*

---

## 5. Lista final (antes de enviar a análise)

- [ ] **Configurações básicas do app:** ícone, categoria, URL da política de privacidade e URL de exclusão de dados preenchidos.
- [ ] **Verificação da empresa** aprovada (já está ✅).
- [ ] **Chamadas de teste da API feitas:** envio, recebimento e modelo (já feitas ✅). Na Meta pode levar até 24 horas para o contador atualizar.
- [ ] **Textos colados** em cada permissão (parte 1).
- [ ] **Vídeo 1 e Vídeo 2** gravados, com legendas, e enviados nos campos certos (parte 2).
- [ ] **Questionário de Tratamento de dados** respondido (parte 3).
- [ ] **Instruções da análise** coladas (parte 4).
- [ ] **Revisão final:** nenhum vídeo mostra token, PIN, Chave Secreta ou dado real de cliente.

**Dica:** antes de enviar, mande prints de cada parte preenchida para a Claude conferir. Nunca mande prints com tokens, a Chave Secreta ou o PIN aparecendo.

**Depois da aprovação:** em **Ajustes → WhatsApp → Conectar WhatsApp da loja**, ligar o número **(75) 8815-9008** pela **coexistência**. Ele continua funcionando no celular. ⚠️ Nunca use "Registrar número na API" com o número da loja.
