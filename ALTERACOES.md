# O que mudou na calculadora

A base é a calculadora original (`original/calculadora-original.html`).

**Não mudou:** preços, a margem de 40%, o desconto de 5% à vista, os espelhos sem margem, as fórmulas, os PDFs (simples e formal) e os testes internos (25 ✅). O build confere isso sozinho: se o "motor" de cálculo for diferente do original, ele para com erro.

## Mudanças

| Antes | Agora |
|---|---|
| A aba "Preços" ficava dentro da calculadora | Os preços têm uma tela própria (**Preços**) com histórico de alterações |
| Qualquer pessoa podia mudar os preços | Só **administradores** mudam (pode haver vários). Membros apenas veem |
| Os preços ficavam só naquele aparelho | Ficam no banco e aparecem iguais em todos os aparelhos |
| O orçamento era salvo só no navegador | É salvo no banco, recebe um número sequencial e tem status |
| Não havia "rascunho" | Novo botão **Salvar rascunho** |
| O campo cliente era texto livre | Sugere clientes já cadastrados e cria o cliente automaticamente |
| O link do WhatsApp usava o número como estava | O número é normalizado com o 55 do Brasil |
| A data usava o fuso do aparelho | Usa sempre o horário da Bahia |
| "Restaurar preços padrão" estava liberado para todos | Só administradores podem usar |
| Box no modo manual não mostrava a cor | Box mostra só **Cor do vidro**. Espessura e jateado ficam escondidos (espessura é padrão). A cor não muda o preço |
| A descrição do box dizia só "vidro do box" | Diz "vidro do box incolor/fumê/verde" |
| Ao ler a mensagem, o box sugeria perguntar o modelo (tipo de abertura) | Essa sugestão foi retirada |
| Não havia local de instalação nem observações | Campos **Local de instalação** e **Observações** no orçamento. Vão na mensagem do WhatsApp, nos 3 PDFs e ficam salvos |

| Telefone de contato (75) 9 8854-8387 | **+55 75 8815-9008** (nos PDFs e no app) |
| PDFs sem logo | Logo da Oásis nos PDFs |
| Recibo do pagamento simples, com texto genérico ("referente a parcela") | Recibo no mesmo estilo dos PDFs de orçamento e pedido, com texto correto ("Parcela 2 de 3 do pedido nº 5 — Box de banheiro"), caixas de total/já recebido/saldo e declaração de quitação |
| Sem relatório mensal | **Relatório do mês** em PDF e planilha, no Financeiro |
| Excluir cliente não dizia o que acontecia com os pagamentos | Pergunta: excluir só o cadastro (pagamentos ficam) ou apagar tudo (teste/engano) |
| Pagamento só com uma forma | Até 4 formas no mesmo pagamento (ex.: dinheiro + Pix), com a soma conferida |
| Recibo só para baixar | **Enviar recibo no WhatsApp** com o PDF |
| Cobrar abria o pagamento primeiro | **📲 Cobrar** direto na lista, com "cobrado hoje por …" e aviso no Início |
| Backup sem data | Data da última cópia, lembrete mensal e clientes em planilha |
| Sem registro de quem fez o quê | **Histórico de atividades** (administradores) |
| Sem como desconectar um celular perdido | **Sair de todos os aparelhos** e **Desconectar aparelhos** da equipe |
| PDF só de orçamento | Escolha do tipo: **Orçamento**, **Pedido concluído** ou **Recibo** (com valor por extenso) |
| PDF formal mostrava todos os campos, mesmo vazios | Só aparecem os campos preenchidos (também as caixas de frete, outros e desconto) |
| PDF simples tinha linhas vazias na tabela e quadro de pagamento sem marcação | Só aparece o que foi preenchido |
| PDF formal sem data | Data ao lado do título |
| Serviços novos só entravam mexendo no código | Administradores usam **+ Adicionar serviço** em Preços. O serviço entra no Manual, na leitura da mensagem e nos PDFs |
| "Entender e adicionar" só entendia mensagens bem escritas | Opção de **IA da Cloudflare** para mensagens informais. A conta continua sendo da calculadora, com a tabela oficial |
| Clientes do WhatsApp cadastrados um por um | O WhatsApp Business é ligado pela Meta (coexistência). As conversas chegam sozinhas, os clientes são criados automaticamente e a resposta continua pelo app, de graça |
| Convite aberto no aparelho de quem já estava logado entrava direto como essa pessoa | O app pergunta se é outra pessoa e abre o cadastro com o código já preenchido |
| Itens do catálogo que a Oásis não faz ficavam sempre na lista | Botão ✕ (administradores) para remover, e "Trazer de volta" |
| Nome do cliente ficava escondido na aba PDFs | Card **Cliente** (nome e telefone) no topo do orçamento |
| Parcela tinha que ser digitada no formato "2/3" | Duas caixinhas: "2 de 3"; e **Dividir em** no pagamento avulso |
| Só modo escuro | Modo **escuro** (padrão) e **claro**, com botão no topo e opção Automático |
| Cards de Ajustes com alturas diferentes | Cards alinhados, com a mesma altura em cada linha |

## Atenção

- Os preços e orçamentos que estavam salvos **no navegador do app antigo** (outro endereço) **não vêm sozinhos**. O navegador separa os dados de cada site. Os orçamentos antigos que aparecerem na lista "Salvos só neste aparelho (versão antiga)" podem ser abertos e salvos de novo para irem ao banco.
- Os **preços reais** precisam ser conferidos e cadastrados por um administrador em **Preços**. Os valores de agora são os da calculadora original.

## Política de Privacidade (06/12/2026)
- Nova página pública `/privacidade` (LGPD), exigida pela Meta para colocar o app do WhatsApp no modo "Ao vivo".
- Seção "Como pedir a exclusão dos seus dados" em `/privacidade#exclusao` (o endereço `/exclusao-de-dados` leva até ela).
- A página não roda nenhum script e funciona sem login.

## Coexistência do WhatsApp — botão "Conectar WhatsApp da loja" (06/12/2026)
- Ajustes → WhatsApp → "Número da loja (coexistência)": campos ID do aplicativo e ID da configuração (Login do Facebook para Empresas) e botão "Conectar WhatsApp da loja".
- Nova página `/wa-conectar`: abre o cadastro incorporado da Meta no modo coexistência (`featureType: whatsapp_business_app_onboarding`). O WhatsApp continua no celular.
- O servidor troca o código pelo acesso usando a chave secreta (que nunca vai para o navegador), liga a conta ao webhook (`subscribed_apps`) e pede os contatos e o histórico do celular (`smb_app_data`). O acesso fica guardado só no servidor.
- Depois de conectado, mensagens de outros números (por exemplo, o número de teste da Meta) são ignoradas.
- Só esta página carrega o SDK da Meta; o resto do sistema continua sem scripts de fora.
- Botões para pedir o histórico de novo e para desconectar o número. Tudo fica no histórico de atividades.

## Responder o cliente pelo Oásis Assist (06/12/2026)
- Na conversa do WhatsApp, caixa "Responder pelo Oásis Assist" com botão Enviar. A mensagem sai pela API do WhatsApp (Cloud API) e fica registrada na conversa.
- Só dentro da janela de 24 horas depois da última mensagem do cliente (regra do WhatsApp). Fora dela, aparece um aviso e continua valendo o botão "Responder no WhatsApp".
- Ajustes → WhatsApp → "Ligar com uma chave de acesso (avançado)": Phone Number ID, ID da conta (WABA) e chave de acesso (token de usuário do sistema). Serve para usar antes da coexistência ser liberada, por exemplo com o número de teste da Meta. A chave fica só no servidor.
- Cada envio aparece no histórico de atividades (sem o texto da mensagem).

## Modelos de mensagem e "Iniciar conversa" (07/12/2026)
- Aba WhatsApp → "📝 Modelos de mensagem" (só administradoras): lista os modelos da conta com a situação na Meta (aprovado, em análise, recusado e motivo) e cria modelos novos em português, com variáveis {{1}}, {{2}}… e exemplos. Eles vão para aprovação da Meta.
- Aba WhatsApp → "✉️ Iniciar conversa": escolher o número do cliente e um modelo aprovado, preencher os campos (com prévia) e enviar. É a regra do WhatsApp para a primeira mensagem, ou para falar depois de 24 horas.
- Na conversa com mais de 24 horas, aparece o botão "✉️ Enviar modelo", já com o número do cliente.
- Cada envio e cada modelo criado aparecem no histórico de atividades.

## Registrar número na API (erro 133010) (07/12/2026)
- Ajustes → WhatsApp → "📲 Registrar número na API" (só administradoras, só para número ligado pela chave de acesso, como o número de teste). Pede um PIN de 6 números escolhido pela loja.
- Resolve o erro "Account not registered" (#133010). Esse erro e o #131030 (destinatário fora da lista do número de teste) agora aparecem com explicação em português.
- ⚠️ Nunca usar com o número da loja: registrar tira o número do aplicativo no celular. O número da loja entra pela coexistência.
- Com o número de teste ligado pela chave, o botão "Conectar WhatsApp da loja" continua aparecendo em Ajustes → WhatsApp. Conectar o número da loja substitui a ligação pela chave.
- Ajustes → WhatsApp mostra o ID do número (Phone Number ID) e o ID da conta (WABA ID) do número conectado.

## Conversa do WhatsApp mais bonita e ao vivo (07/12/2026)
- A conversa abre em tela cheia no celular, no estilo do WhatsApp: foto com as iniciais, balões com horário, separador de dia ("Hoje", "Ontem"), ✓✓ nas mensagens enviadas e caixa de resposta redonda com botão de enviar.
- Os botões Orçamento, Resolvida/Reabrir, Cliente e WhatsApp ficam numa faixa no topo da conversa.
- **Mensagens novas aparecem sozinhas**, sem precisar atualizar: com a conversa ou a aba WhatsApp aberta, o sistema confere a cada 5 segundos (uma consulta bem leve). Nas outras telas, a cada 15 a 30 segundos, e avisa "💬 Nova mensagem de …".
- No computador, Enter envia e Shift+Enter pula linha.
- A lista de conversas também ganhou as fotos com iniciais.

## Fotos na conversa do WhatsApp (07/12/2026)
- Quando o cliente manda foto (ou figurinha), ela aparece no balão da conversa. Tocando, abre em tela cheia. A legenda aparece embaixo.
- A foto **não é guardada** no banco do Oásis Assist. O servidor busca na Meta cada vez que alguém abre, só para quem fez login, e a chave da Meta nunca vai para o navegador.
- A Meta guarda as fotos por cerca de 30 dias. Depois disso aparece "📷 Foto não disponível" (a original continua no celular da loja).
- Vale para fotos recebidas a partir desta versão. As anteriores continuam só com o aviso "📷 Foto".
- O código de áudios, vídeos e documentos já fica guardado, para liberar a visualização deles nas próximas etapas.

## Conversa do WhatsApp: áudio, PDF, vídeo, anexar e gravar áudio
- **Receber:** PDF e documentos aparecem como cartão (PDF abre no navegador; Word/Excel baixam). Áudio toca na própria conversa, com botão de velocidade **1x → 1,5x → 2x**. Vídeo toca na conversa.
- Mensagens que a Meta não entrega para sistemas (figurinha animada com som, enquete, visualização única) agora mostram um aviso claro em vez de "[unsupported]".
- **Enviar:** botão 📎 para anexar foto (JPG/PNG até 5 MB), PDF, Word, Excel, vídeo MP4 ou áudio (até 16 MB), com legenda opcional.
- **Gravar áudio:** com a caixa vazia aparece o 🎤 (como no WhatsApp). Mostra o tempo, botão de cancelar 🗑️ e de enviar. Máximo de 5 minutos. O Chrome grava em WebM; o sistema converte no próprio aparelho para OGG/Opus (formato que o WhatsApp aceita), sem perder qualidade.
- Segurança: o servidor confere o tipo real do arquivo pelos primeiros bytes (um programa com nome ".jpg" é recusado), respeita a regra das 24 horas, exige login e registra o envio no histórico (sem o conteúdo). O microfone só é liberado para o próprio site. Arquivos abertos vêm isolados (sem scripts).

## Serviços da equipe têm prioridade (IA e leitor)
- Antes, "manutenção de box" caía no item genérico "Manutenção / conserto" (sem preço). Agora o serviço cadastrado pela loja vem primeiro.
- O leitor entende o serviço escrito de outro jeito ("fazer a manutenção do meu box", "manutenção no box"), desde que as palavras principais do nome apareçam. Pedidos comuns (ex.: "box de vidro 1,60 x 1,90") continuam como antes.
- A IA recebe a lista dos serviços da loja com prioridade e com as palavras que o cliente usa (ex.: roldana do box → Manutenção de Box).
- O campo "Outras palavras" explica que é como o cliente escreve, não a descrição.

## Avisos da agenda no celular (notificação)
- Na Agenda, botão 🔔 **Avisos no celular**: liga os lembretes neste aparelho (cada pessoa liga no seu celular).
- Opções: avisar 15 min / 30 min / 1 h / 2 h / 1 dia antes (ou não avisar antes); **resumo do dia às 7h**; só os meus compromissos (e os sem responsável) ou todos da equipe.
- Chega mesmo com o app fechado. Android: Chrome. iPhone: precisa instalar na Tela de Início (iOS 16.4+); o app explica o passo a passo.
- Um relógio no servidor confere a agenda a cada 5 minutos. Compromisso remarcado gera aviso novo; o mesmo aviso não repete.
- Segurança: padrão Web Push com criptografia de ponta a ponta (a mensagem só abre no aparelho) e assinatura VAPID; a chave privada fica no servidor, fora da sincronização e do backup. Só envia para serviços oficiais de aviso (Google, Apple, Mozilla, Microsoft). Ao sair, o aparelho para de receber; "Sair de todos os aparelhos" e desativar uma pessoa também desligam os avisos dela.

## Desconto no orçamento
- Card pequeno **🏷️ Desconto** logo acima do Total: digite o valor e escolha **%** ou **R$**. O total recalcula sozinho e o card mostra o valor sem desconto (riscado) e quanto foi descontado.
- Não deixa passar de 100% nem ficar maior que o total (avisa em vermelho).
- Entra em tudo: mensagem do WhatsApp (Subtotal, Desconto e Total), PDF simples, PDF formal (caixas DESCONTO e TOTAL SEM DESCONTO), documento de cálculo e impressão. O "preço à vista" é calculado em cima do valor já com desconto.
- Fica salvo junto com o orçamento (o total salvo já é com desconto) e volta ao abrir. "Novo orçamento" começa sem desconto.
- Avisos: o aviso também sai se o compromisso foi marcado em cima da hora (até 5 min depois do horário, como "agora"). O servidor guarda a última resposta do serviço de avisos para diagnóstico e só apaga o aparelho quando o serviço diz que ele não existe mais (404/410). Se o teste não for confirmado, o app avisa.

## Ícone da notificação
- O ícone pequeno da notificação (barra de status do Android) agora é um PNG em silhueta (/badge.png), em vez do quadrado vazio. O ícone grande e o ícone do app instalado também ganharam versões PNG (192 e 512 px).

## Visual novo: Início "Hoje" e botão +

- **Início** mais limpo: saudação "Bom dia/Boa tarde/Boa noite, Equipe Oásis!", dois números (vendido no mês e a receber em 7 dias), a agenda de **hoje** (com os próximos logo abaixo) e **Precisa de você** (WhatsApp aguardando, pagamentos atrasados com "Cobrar", compromissos que ficaram para trás, orçamentos aguardando resposta e rascunhos). Linhas sem nada somem sozinhas.
- **Menu de baixo** (celular): Início, Orçamentos, **+**, Agenda, Clientes. O **+** abre "Criar": novo orçamento, agendar, novo cliente e registrar pagamento. Se houver um orçamento aberto, aparece "Continuar orçamento".
- No topo: 🔔 abre os avisos no celular e ☰ abre o resto (WhatsApp, Financeiro, Preços, Ajustes).
- No computador, o menu lateral continua com tudo e ganhou o botão **Criar** no alto.

## Serviços para o PDF (sem cálculo)
- Na aba **PDFs** há o card **📝 Serviços para o PDF**: escreva ou cole os serviços (ex.: "Instalação de box 450", "2 espelhos 300 cada") e toque em **✨ Organizar com IA** ou **+ Adicionar sem IA**. Cada serviço vira uma linha com descrição, quantidade e valor de cada, que dá para corrigir na hora.
- Os serviços saem no PDF formal e no simples, na mensagem do WhatsApp e somam no total (o desconto vale para tudo). Ficam salvos junto com o orçamento.
- A IA só organiza o texto: **não inventa preço**. Linha sem valor fica destacada em amarelo. Se a IA não responder, o sistema organiza do jeito simples e avisa.
- **A IA também preenche os dados do documento**: nome do cliente, telefone, endereço, bairro, cidade, condições (ex.: "Cartão de crédito em 4x", "50% de entrada e o restante na entrega"), forma de pagamento e se é **orçamento, pedido concluído ou recibo**. O card ganhou os botões **Gerar PDF formal** e **Gerar PDF simples**. O PDF simples passou a mostrar as condições de pagamento.
- Sem IA, o sistema entende dados com rótulo ("Cliente: Maria", "Endereço: ...") e parcelas ("4x no cartão").

## PDFs com página própria
- Os PDFs saíram da tela do orçamento e ganharam uma **página própria**: botão **+ → Documento em PDF**. Tudo continua ligado: o mesmo cliente, os itens calculados e os serviços do orçamento aberto. O card da IA fica no alto da página.
- **Aviso de versão nova:** quando o sistema é atualizado, o app aberto no celular mostra "✨ Nova versão do app disponível" com o botão **Atualizar** (avisa se houver orçamento aberto sem salvar).

## Orçamento mais curto
- Cliente e telefone numa linha só; abas **Mensagem / Manual** com ícone; "Usar a IA" e "Entender" na mesma linha.
- Cada item mostra só o resumo (nome, medidas e preço). A conta completa abre em **Ver cálculo**; Editar e Remover ficam ao lado.
- **+ Adicionar item** abre o modo Manual. **Local de instalação e observações** ficam recolhidos (abrem sozinhos quando têm algo).
- Total grande (com o valor sem desconto riscado quando há desconto) e os botões **Gerar orçamento**, 💾 salvar rascunho e 🗑️ novo orçamento.
- O cálculo não mudou: o build confere que o motor é idêntico ao original.

## WhatsApp com cara de WhatsApp
- O botão **Criar** agora tem a opção **WhatsApp**.
- Lista de conversas no estilo do WhatsApp: foto/iniciais redondas, nome e horário na mesma linha, ✓✓ nas mensagens enviadas e bolinha verde nas conversas que aguardam resposta.
- Barra de pesquisa arredondada e filtros "Todas" / "Aguardando resposta".
- **Iniciar conversa** virou um botão pequeno flutuante no canto direito — aparece só na aba WhatsApp. "Modelos de mensagem" virou o ícone de lápis no topo (só para o dono).
- Página de PDF: removidos o texto "Nenhum item ainda…" e a nota sobre "Adicionar sem IA".

## Financeiro com visual novo
- Mês escolhido com setas ‹ › no topo (dá para ver meses anteriores).
- Cartão principal "Recebido em …" com barra de progresso: quanto já entrou do que estava previsto no mês.
- Três cartões menores: A receber, Atrasado (fica vermelho) e Pedidos sem parcela definida.
- Pesquisa arredondada e filtros numa linha só (deslizam para o lado).
- Lista com a data num quadradinho (vermelho quando atrasado), valor à direita, etiquetas "em 3 dias" / "pago ✓" e grupos Atrasado / Próximos / Recebido.
- "Relatório do mês" virou ícone no topo; "Registrar pagamento" virou botão flutuante (só nesta aba) e continua no botão Criar.
- Cálculos, parcelas, recibos e cobrança continuam iguais.

## Clientes com visual novo
- Lista em ordem alfabética com letras separando (A, B, C…), iniciais coloridas e quantidade de orçamentos.
- Etiqueta "falta R$ …" em quem tem pedido aprovado com saldo a receber.
- Filtros: Todos, Falta receber, Novos no mês, Sem orçamento. Pesquisa também por bairro.
- "Novo cliente" virou botão flutuante (só nesta aba) e continua no botão Criar.
- Ficha do cliente: foto com iniciais, atalhos WhatsApp / Ligar / Orçamento / Agendar / Mapa, resumo (orçamentos, aprovado, falta receber), dados, histórico e agenda.

## Agenda com visual novo (só aparência — nenhum compromisso foi alterado)
- Faixa da semana no topo (7 dias, com setas ‹ ›): o dia de hoje fica destacado e os dias com compromisso têm um marcador (com o número quando há mais de um). Tocar no dia mostra só aquele dia; tocar de novo volta para "Próximos".
- Resumo embaixo do título: "N compromissos hoje · N atrasados".
- Cada compromisso: horário em destaque com uma barrinha colorida pelo tipo (medição azul, instalação verde-água, entrega laranja, manutenção roxo, visita verde), nome do cliente, endereço e responsável, e etiqueta de situação (Agendado, Confirmado, Concluído, Atrasado).
- "Avisos no celular" virou o sininho no topo (com bolinha amarela enquanto não estiver ligado).
- "Agendar" virou botão flutuante (só nesta aba) e continua no botão Criar.
- Banco de dados, sincronização e regras dos compromissos não foram mexidos.

## Orçamentos com visual novo (só aparência — nenhum orçamento foi alterado)
- Resumo no topo: Aguardando (valor e quantidade), Aprovado no mês e Rascunhos — tocar abre o filtro.
- Lista separada por mês ("Este mês", "novembro de 2026"…), com o número do orçamento num quadradinho colorido pela situação (verde aprovado, amarelo aguardando).
- Quem está aguardando mostra "enviado há N dias", para lembrar de cobrar resposta.
- Pesquisa arredondada, filtros numa linha só; "Novo orçamento" virou botão flutuante (só nesta aba) e continua no Criar.
- Detalhe do orçamento: valor grande com a situação, cliente com iniciais, barra de "recebido / falta" quando aprovado, atalhos Editar / WhatsApp / Medição ou Instalação / Financeiro / Duplicar; Excluir fica no fim (só para o dono).

## Ajustes com visual novo (só aparência)
- Cartão de perfil no topo: iniciais, nome, papel e e-mail (toque para abrir Minha conta).
- Seções agrupadas como no celular: Conta (Segurança), Empresa (Equipe, Cópia de segurança, WhatsApp, Produtos e preços) e Preferências (Este aparelho).
- Ícones coloridos no lugar dos emojis; WhatsApp mostra "Ligado"/"Desligado" ao lado.
- Atalho para Produtos e preços dentro de Ajustes.
- Versão do app no rodapé (ajuda quando precisar de suporte).

## Preços com visual novo (só aparência — nenhum preço ou campo foi alterado)
- Título "Preços", busca de preço (ex.: "puxador") e atalhos para cada parte: Vidros, Kits e regras, Catálogo, Serviços, Histórico.
- Vidros: tabela compacta com as cores (Incolor, Fumê, Verde) e espessuras.
- "Demais preços" agora separado em grupos: Box, Porta de abrir, Porta de correr e alumínio, Janelas e pia, Espelho, Margem e acabamento — com "R$", "m" ou "%" dentro do campo.
- Catálogo, Conferência (testes e restaurar tabela), Serviços da equipe e Histórico em cartões próprios com ícones.
- Os campos continuam os mesmos (mesmos nomes internos); a calculadora não foi mexida e os testes de conferência continuam todos ✅.

## PDF com visual novo (só aparência — campos e geração dos PDFs iguais)
- Tipo de documento em três botões grandes no topo: Orçamento, Pedido concluído e Recibo.
- Card da IA com ícone e texto mais curto.
- "Dados do PDF formal" e "Opções do PDF simples" agrupados, com os campos lado a lado (dá menos rolagem no celular).
- Cartão "Gerar PDF" no fim com os dois botões juntos (formal e simples), sempre à vista, cada um com uma linha explicando a diferença.

## Calculadora com visual novo (prévia aprovada — o cálculo não mudou)
- Título "Novo orçamento" ou "Orçamento #N" com a situação (Rascunho, Aguardando, Aprovado…); lixeira no canto para começar outro.
- Cliente com as iniciais; Mensagem e Manual em dois botões grandes.
- Leitura da mensagem resumida: faixa verde "Entendi N itens" (toque para ver os detalhes completos) e faixa amarela com o que o sistema supôs, para confirmar com o cliente.
- Itens com ícone colorido por tipo (box, porta, janela, espelho…), quantidade, aviso "confirmar" quando algo foi suposto, e links Cálculo / Editar / Remover.
- "Local e observações" e "Desconto" como linhas de um cartão.
- Perguntas para o cliente: título com a quantidade, mensagem recolhida em "Ver a mensagem" e botão novo "Enviar no WhatsApp".
- No celular, a barra do total fica fixa embaixo com "Gerar" e "Salvar" sempre à mão.

## Emojis no WhatsApp
- Os botões que abrem o WhatsApp (enviar orçamento, cobrar, recibo, responder, perguntas) agora usam o endereço direto do WhatsApp (api.whatsapp.com/send) no lugar do atalho wa.me. No Android, o atalho wa.me trocava os emojis (😊 🙏) por "�" ao redirecionar.
