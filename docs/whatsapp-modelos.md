# Modelos de mensagem do WhatsApp (Fase 1)

Cadastre cada modelo em **WhatsApp Manager → Modelos de mensagem**, com:
- idioma **Português (BR)**;
- categoria **Utilidade** (Utility).

O nome e a ordem das variáveis precisam bater com o código (`app/_lib/notifications.ts`). Para usar um nome diferente, defina a variável de ambiente indicada.

A Meta recusa modelos que começam ou terminam com uma variável. Por isso todos os textos abaixo têm palavras antes da primeira variável e depois da última.

## Já existiam (antes da Fase 1)

Se algum destes já foi aprovado na Meta, mantenha o texto aprovado: o que importa para o código é o nome e a ordem das variáveis. Os textos abaixo valem para quem ainda vai cadastrar.

| Nome | Para quem | Texto | Variáveis |
|---|---|---|---|
| `novo_agendamento_barbeiro` | Barbeiro | Novo agendamento! {{1}} marcou {{2}} para {{3}} às {{4}}. Agenda: {{5}} · Adicionar ao calendário: {{6}} · Até já! | cliente, serviço, data, hora, link do painel, link do calendário |
| `confirmacao_agendamento_cliente_cancelamento` | Cliente | Seu horário em {{1}} está confirmado: {{2}} às {{3}}. Adicionar ao calendário: {{4}} · Para remarcar ou cancelar: {{5}} · Até lá! | negócio, data, hora, link do calendário, link de remarcar/cancelar |
| `confirmacao_agendamento_cliente` | Cliente (reserva, se o anterior falhar) | Seu horário em {{1}} está confirmado: {{2}} às {{3}}. Adicionar ao calendário: {{4}} · Até lá! | negócio, data, hora, link do calendário |
| `avaliacao_pos_atendimento` | Cliente | Oi {{1}}! Como foi seu atendimento em {{2}}? Deixe sua avaliação, é rápido: {{3}}. Obrigado! | primeiro nome, negócio, link de avaliação |

## Novos na Fase 1

| Nome (variável de ambiente para trocar) | Para quem | Quando | Texto | Variáveis |
|---|---|---|---|---|
| `lembrete_agendamento` (`WHATSAPP_TEMPLATE_LEMBRETE`) | Cliente | 24 h antes (entre 8h e 21h) e 2 h antes (entre 7h e 22h). Em {{3}} vai "hoje", "amanhã" ou a data | Olá, {{1}}! Lembrete do seu horário em {{2}}: {{3}} às {{4}}. Precisa remarcar ou cancelar? {{5}} · Até lá! | primeiro nome, negócio, data, hora, link de remarcar/cancelar |
| `aviso_cancelamento_cliente` (`WHATSAPP_TEMPLATE_CANCELADO_PELO_BARBEIRO`) | Cliente | 2 min depois de o barbeiro cancelar (o tempo do "Desfazer") | Olá, {{1}}. {{2}} precisou cancelar seu horário de {{3}} às {{4}}. Para marcar outro horário: {{5}} · Desculpe o transtorno. | primeiro nome, negócio, data, hora, página do barbeiro |
| `aviso_remarcacao_cliente` (`WHATSAPP_TEMPLATE_REMARCADO`) | Cliente | Na hora em que o barbeiro remarca, e como confirmação quando o próprio cliente remarca | Olá, {{1}}! Seu horário em {{2}} agora é {{3}} às {{4}}. Para remarcar ou cancelar: {{5}} · Até lá! | primeiro nome, negócio, nova data, nova hora, link de remarcar/cancelar |
| `barbeiro_cliente_cancelou` (`WHATSAPP_TEMPLATE_BARBEIRO_CANCELOU`) | Barbeiro | Na hora em que o cliente cancela pelo link | Aviso do Vez: o cliente {{1}} cancelou o horário de {{2}} ({{3}} às {{4}}). O horário já está livre na agenda: {{5}} · Obrigado! | cliente, serviço, data, hora, link do painel |
| `barbeiro_cliente_remarcou` (`WHATSAPP_TEMPLATE_BARBEIRO_REMARCOU`) | Barbeiro | Na hora em que o cliente remarca pelo link | Aviso do Vez: o cliente {{1}} remarcou {{2}} para {{3}} às {{4}}. Veja a agenda: {{5}} · Obrigado! | cliente, serviço, nova data, nova hora, link do painel |

**Exemplos para o campo "amostra" da Meta:**
- `Lucas`
- `Barbearia do Zé`
- `sex 19/12`
- `14:30`
- `https://vez-app.vercel.app/cancelar/exemplo`
- `Corte + Barba`

## Variáveis de ambiente (Vercel → Settings → Environment Variables)

| Variável | Para quê |
|---|---|
| `WHATSAPP_ACCESS_TOKEN` | Token permanente do usuário de sistema da Meta (**Secret**) |
| `WHATSAPP_PHONE_NUMBER_ID` | ID do número no WhatsApp Manager (**Config**) |
| `WHATSAPP_MONTHLY_LIMIT` | Máximo de mensagens pagas por barbeiro por mês (padrão 1000; cada agendamento gasta até 4: confirmação, 2 lembretes e o aviso ao barbeiro) |
| `WHATSAPP_DRY_RUN` | Só para teste local: registra em vez de enviar. **Nunca** cadastre na Vercel. |

Sem `WHATSAPP_ACCESS_TOKEN` e `WHATSAPP_PHONE_NUMBER_ID`, nada é enviado e o painel continua mostrando o botão "Avisar no WhatsApp".

## Agendador

Os lembretes, o aviso de cancelamento e as novas tentativas saem por `/api/cron/notifications`. Quem chama esse endereço:

1. **A cada 15 minutos, o GitHub Actions** (`.github/workflows/avisos.yml`). O repositório precisa de dois secrets em **Settings → Secrets and variables → Actions**:
   - `VEZ_URL`: o endereço do site;
   - `CRON_SECRET`: o mesmo valor cadastrado na Vercel.

   **Atenção:** num repositório público, o GitHub desliga as tarefas agendadas depois de 60 dias sem nenhum commit. Quando isso acontece, ele avisa por e-mail e basta reativar a tarefa na aba Actions.
2. **Uma vez por dia, às 9h, a Vercel** (`vercel.json`), como reserva. Ela envia o `CRON_SECRET` sozinha.

**Alternativa sem o limite dos 60 dias:** um serviço externo grátis, como o cron-job.org, chamando a mesma URL a cada 15 minutos com o cabeçalho `Authorization: Bearer <CRON_SECRET>`. Outra opção é o plano Pro da Vercel, que aceita tarefas a cada minuto.

## Falhas e novas tentativas

Um envio que falha, ou que foi interrompido, é tentado de novo pelo agendador, até 3 vezes, nas 24 h seguintes. O aviso não sai se o agendamento mudou enquanto isso: por exemplo, se o horário foi cancelado ou remarcado. O painel mostra "não entregue ainda, tentando de novo" e, depois da última tentativa, "não entregue", com o atalho para avisar pelo WhatsApp do barbeiro.

## Modelos com botões (dez/2026)

O link sai num botão embaixo da mensagem, em vez do endereço escrito no texto. O código tenta primeiro o modelo com botão e, se a Meta recusar (por exemplo, ainda não aprovado), manda o modelo antigo da tabela acima. Os modelos antigos ficam cadastrados como reserva.

O endereço do botão fica fixo no modelo, com a variável sempre no fim. Se o Vez mudar de domínio, estes modelos precisam ser cadastrados de novo (o endereço `vez-app.vercel.app` continua funcionando mesmo com domínio novo).

| Nome | Para quem | Texto | Variáveis do texto | Botões (texto → endereço) |
|---|---|---|---|---|
| `confirmacao_cliente_botoes` | Cliente | Seu horário em {{1}} está confirmado para {{2}} às {{3}}. Até breve! | negócio, data, hora | Adicionar ao calendário → `https://vez-app.vercel.app/calendario/{{1}}` (id do agendamento) · Remarcar ou cancelar → `https://vez-app.vercel.app/cancelar/{{1}}` (token) |
| `lembrete_agendamento_botao` | Cliente | Olá, {{1}}! Lembrete do seu horário em {{2}}: {{3}} às {{4}}. Até lá! | primeiro nome, negócio, data ("hoje"/"amanhã"), hora | Remarcar ou cancelar → `https://vez-app.vercel.app/cancelar/{{1}}` |
| `aviso_cancelamento_cliente_botao` | Cliente | Olá, {{1}}. {{2}} precisou cancelar seu horário de {{3}} às {{4}}. Desculpe o transtorno. | primeiro nome, negócio, data, hora | Marcar outro horário → `https://vez-app.vercel.app/{{1}}` (link do barbeiro) |
| `aviso_remarcacao_cliente_botao` | Cliente | Olá, {{1}}! Seu horário em {{2}} agora é {{3}} às {{4}}. Até lá! | primeiro nome, negócio, nova data, nova hora | Remarcar ou cancelar → `https://vez-app.vercel.app/cancelar/{{1}}` |
| `novo_agendamento_barbeiro_botoes` | Barbeiro | Novo agendamento! O cliente {{1}} reservou {{2}} para {{3}} às {{4}}. Bom atendimento! | cliente, serviço, data, hora | Ver agenda → `https://vez-app.vercel.app/dashboard` (fixo) · Adicionar ao calendário → `https://vez-app.vercel.app/calendario/{{1}}` |
| `barbeiro_cliente_cancelou_botao` | Barbeiro | Aviso do Vez: o cliente {{1}} cancelou o horário de {{2}} ({{3}} às {{4}}). O horário já está livre na agenda. | cliente, serviço, data, hora | Ver agenda → `https://vez-app.vercel.app/dashboard` (fixo) |
| `barbeiro_cliente_remarcou_botao` | Barbeiro | Aviso do Vez: o cliente {{1}} remarcou {{2}} para {{3}} às {{4}}. A agenda já foi atualizada. | cliente, serviço, nova data, nova hora | Ver agenda → `https://vez-app.vercel.app/dashboard` (fixo) |
