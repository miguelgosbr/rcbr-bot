# RCBR Bot

Bot de Discord da comunidade **RC Brasil Roleplay**, feito em Node.js, TypeScript e discord.js.

## Comandos

O prefixo é `!`. O próprio bot lista os comandos com `!comandos`.

### Para todos

| Comando | O que faz |
|---|---|
| `!comandos` | Mostra a lista de comandos. |
| `!perfil` | Mostra o seu perfil: nome do personagem, nascimento, idade, nacionalidade e pontos. |
| `!add @usuario` (ou `!testemunha`) | Dentro de um ticket, adiciona uma testemunha (até 5). |

### Só para a staff

| Comando | O que faz |
|---|---|
| `!perfil @usuario` | Mostra o perfil de outro cidadão. |
| `!adv` | Abre o painel para aplicar uma advertência (usuário, categoria, descrição e até 4 fotos de prova). |
| `!historico @usuario` | Pontos, avisos ativos e as últimas advertências de um cidadão. |
| `!kick @usuario "motivo"` | Expulsa, avisa no privado e registra nos logs. |
| `!ban @usuario "motivo"` | Bane (aceita ID de quem já saiu), avisa no privado e registra nos logs. |
| `!timeout @usuario 30m "motivo"` | Silencia por `30m`, `2h` ou `1d` (máx. 28 dias). |
| `!untimeout @usuario` | Remove o timeout. |
| `!sc @usuario` (ou `!sc <id>`) | Segunda chance: devolve ao servidor quem foi expulso por zerar os pontos, com 1 ponto. |
| `!ficha @usuario` | Preenche a ficha de cidadania no lugar do usuário (vai para a whitelist normalmente). |
| `!resetficha @usuario` | Apaga a ficha de cidadania de um usuário para ele preencher de novo. |
| `!clear <1-100> [@usuario] [#canal]` (ou `!limpar`) | Apaga mensagens em massa, com log e transcript. |
| `!dbstatus` | Mostra se o banco de dados está conectado e quantos registros tem. |

Os comandos de staff exigem o cargo da staff ou a permissão de Administrador.

## O que o bot faz sozinho

- **Entrada e saída:** dá o cargo de Desconhecido ao entrar e envia os embeds de boas-vindas e despedida.
- **Regras e punições:** mantém as mensagens dos canais de regras e do sistema de punições atualizadas.
- **Verificação:** botão "Criar meu personagem" com formulário em passos e foto do personagem. A ficha vai para o canal da whitelist, onde a staff aprova (definindo os cargos) ou recusa com motivo. Ao aprovar, o cidadão recebe os cargos e o apelido do personagem, começa com 100 pontos e é avisado no privado.
- **Tickets:** painel com Denúncia e Suporte em threads privadas (até 3 abertos por usuário), com transcript ao fechar.
- **Punições:** três categorias de infração com pontos e avisos que expiram em 30 dias.
  - Categoria 1: −5, −10 e, no 3º aviso, −30 e timeout de 24h.
  - Categoria 2: −10, −25 e −50.
  - Categoria 3: ban permanente.
  - Pontos zerados: expulsão automática. O usuário pode pedir uma segunda chance por ticket, volta com 1 ponto e qualquer advertência nesse período é ban permanente.
  - Após 30 dias sem advertência, os pontos voltam para 100.
  - Cada punição gera mensagem no privado do usuário, post no canal de advertências e log para a staff.
- **Banco de dados:** os dados (fichas, pontos, histórico) ficam em um canal privado do Discord, uma mensagem por usuário, e sobrevivem a reinícios do servidor. **Quem consegue apagar mensagens nesse canal consegue apagar dados de cidadãos**, então mantenha o acesso restrito.

## Configuração

Crie um arquivo `.env` (ou configure as variáveis no host):

| Variável | Obrigatória | Descrição |
|---|---|---|
| `DISCORD_TOKEN` | sim | Token do bot. |
| `WELCOME_CHANNEL_ID` | sim | Canal de boas-vindas. |
| `LEAVE_CHANNEL_ID` | sim | Canal de despedida. |
| `RULES_CHANNEL_ID` | não | Canal de regras. |
| `PORT` | não | Porta do health-check (padrão `3000`). |

Estas também podem ser definidas no ambiente; se faltarem, o bot usa os IDs que estão no código:
`UNKNOWN_ROLE_ID`, `CITIZEN_ROLE_ID`, `TICKET_PANEL_CHANNEL_ID`, `TICKET_STAFF_ROLE_ID`, `TICKET_LOGS_CHANNEL_ID`, `DB_CHANNEL_ID`, `VERIFICATION_CHANNEL_ID`, `WHITELIST_CHANNEL_ID`, `WARNINGS_CHANNEL_ID` e `PUNISHMENTS_CHANNEL_ID`.

O bot precisa da permissão de Administrador (ou, no mínimo, gerenciar cargos, apelidos, mensagens e tópicos, expulsar, banir e silenciar membros), e o cargo dele deve ficar acima dos cargos que ele precisa gerenciar.

## Rodando

```bash
npm install
npm run dev      # desenvolvimento (recarrega ao salvar)
npm run build    # compila para dist/
npm start        # roda o código compilado
```

O código está em um único arquivo: [`src/index.ts`](src/index.ts). As imagens dos banners ficam em `assets/` e são lidas pelo Discord direto do GitHub, então precisam estar publicadas na branch `main`.
