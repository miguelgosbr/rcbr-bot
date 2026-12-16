import {
  ActionRowBuilder,
  AnyThreadChannel,
  GuildTextBasedChannel,
  Interaction,
  ModalBuilder,
  StringSelectMenuBuilder,
  TextInputBuilder,
  TextInputStyle,
  UserSelectMenuBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  Client,
  ComponentType,
  EmbedBuilder,
  Events,
  GatewayIntentBits,
  Guild,
  GuildMember,
  Message,
  PartialGuildMember,
  Partials,
  PermissionFlagsBits,
  PrivateThreadChannel,
  TextChannel,
  User,
} from "discord.js";
import "dotenv/config";
import http from "node:http";

const {
  DISCORD_TOKEN,
  WELCOME_CHANNEL_ID,
  LEAVE_CHANNEL_ID,
  RULES_CHANNEL_ID,
  PORT,
} = process.env;
const env = process.env;

if (!DISCORD_TOKEN || !WELCOME_CHANNEL_ID || !LEAVE_CHANNEL_ID) {
  console.error(
    "Erro: configure DISCORD_TOKEN, WELCOME_CHANNEL_ID e LEAVE_CHANNEL_ID nas variáveis de ambiente."
  );
  process.exit(1);
}

const port = Number(PORT) || 3000;
http
  .createServer((_req, res) => {
    res.writeHead(200, { "Content-Type": "text/plain" });
    res.end("RCBR Bot online");
  })
  .listen(port, () => {
    console.log(`Health-check HTTP escutando na porta ${port}`);
  });

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMessageReactions,
  ],
  partials: [
    Partials.Message,
    Partials.Channel,
    Partials.Reaction,
    Partials.User,
  ],
});

const PREFIX = "!";
const MAX_CLEAR_AMOUNT = 100;
const WELCOME_COLOR = 0x22c55e;
const LEAVE_COLOR = 0x15803d;
const RULES_COLOR = 0x22c55e;
const TICKET_COLOR = 0x22c55e;

// IDs configuráveis via .env (os valores após || são o fallback)
const UNKNOWN_ROLE_ID = env.UNKNOWN_ROLE_ID || "1580724932260798567";
const CITIZEN_ROLE_ID = env.CITIZEN_ROLE_ID || "1580715504606117889";

const TICKET_PANEL_CHANNEL_ID = env.TICKET_PANEL_CHANNEL_ID || "1582036777391366244";
const TICKET_STAFF_ROLE_ID = env.TICKET_STAFF_ROLE_ID || "1582036276259852369";
const TICKET_LOGS_CHANNEL_ID = env.TICKET_LOGS_CHANNEL_ID || "1582036967099473920";
const CLEAR_LOGS_CHANNEL_ID = TICKET_LOGS_CHANNEL_ID;

const MAX_OPEN_TICKETS_PER_USER = 3;
const MAX_WITNESSES_PER_TICKET = 5;

const TICKET_REPORT_BUTTON_ID = "rcbr_ticket_report";
const TICKET_SUPPORT_BUTTON_ID = "rcbr_ticket_support";
const CLOSE_TICKET_BUTTON_ID = "rcbr_close_ticket";

const WELCOME_BANNER_URL =
  "https://raw.githubusercontent.com/miguelgosbr/rcbr-bot/main/assets/BoasVindas.jpeg";
const LEAVE_BANNER_URL =
  "https://raw.githubusercontent.com/miguelgosbr/rcbr-bot/main/assets/ByeBye.jpeg";
const RULES_BANNER_URL =
  "https://raw.githubusercontent.com/miguelgosbr/rcbr-bot/main/assets/Regras.jpeg";
const TICKET_BANNER_URL =
  "https://raw.githubusercontent.com/miguelgosbr/rcbr-bot/main/assets/Ticket.jpeg";

const DIVIDER_BAR_URL =
  "https://raw.githubusercontent.com/miguelgosbr/rcbr-bot/main/assets/BarraVerde.png";

const RULES_BLOCK_1_TITLE = "REGRAS GERAIS DO SERVIDOR";
const RULES_BLOCK_1_DESCRIPTION =
  "001. Todos os jogadores devem agir com respeito dentro e fora do RP.\n\n" +
  "002. Qualquer forma de racismo, preconceito, xenofobia, homofobia ou discriminação será punida severamente.\n\n" +
  "003. Discussões pessoais devem permanecer fora do servidor.\n\n" +
  "004. É proibido divulgar dados pessoais de outros jogadores.\n\n" +
  "005. O uso de programas ilegais, cheats, macros abusivas ou modificações proibidas resultará em banimento.\n\n" +
  "006. Todo jogador deve prezar pela imersão e qualidade do RP.\n\n" +
  "007. Brigas em OOC não devem interferir no RP.\n\n" +
  "008. O bom senso sempre prevalecerá acima de qualquer regra.\n\n" +
  "009. A administração possui autonomia para decidir situações não previstas neste documento\n\n" +
  "010. O servidor não se responsabiliza por perdas causadas por bugs ou quedas.\n\n" +
  "011. É extremamente proibido citar servidores de RP antigos ou mencionar acontecimentos de outras cidades em sua ficha. O que acontece em outros servidores não acontece aqui. Cada cidade possui sua própria história, regras e desenvolvimento, portanto, sua ficha deve ser baseada exclusivamente na realidade e nos acontecimentos de Zenith.";

const RULES_BLOCK_2_TITLE = "REGRAS PARA CIDADÃOS";
const RULES_BLOCK_2_DESCRIPTION =
  "001. Todo civil deve manter coerência com sua história e personagem.\n\n" +
  "002. É proibido tumultuar ações policiais.\n\n" +
  "003. Civis não podem agir como super-heróis.\n\n" +
  "004. Provocações sem contexto RP poderão gerar punição.\n\n" +
  "005. Todo jogador deve respeitar o desenvolvimento das cenas.\n\n" +
  "006. Roubar ou sequestrar deve possuir contexto e interpretação.\n\n" +
  "007. É proibido abusar de animações para quebrar RP.";

interface TicketSession {
  ownerId: string;
  type: "denuncia" | "suporte";
  witnessIds: string[];
  createdAt: number;
}

// Lista exibida pelo !comandos — ao criar um comando novo, adicione uma linha aqui
const COMMAND_LIST: { usage: string; description: string; staffOnly?: boolean }[] = [
  { usage: "!comandos", description: "Mostra esta lista de comandos." },
  {
    usage: "!perfil",
    description: "Mostra o perfil do seu personagem: nome, nascimento, idade, nacionalidade e pontos.",
  },
  {
    usage: "!perfil @usuario",
    description: "Mostra o perfil de outro cidadão.",
    staffOnly: true,
  },
  {
    usage: "!add @usuario",
    description: "Dentro de um ticket, adiciona uma testemunha (até 5). Também funciona com `!testemunha`.",
  },
  {
    usage: "!clear <1-100> [@usuario] [#canal]",
    description: "Apaga mensagens em massa, com filtro opcional por usuário e canal. Também funciona com `!limpar`.",
    staffOnly: true,
  },
  {
    usage: '!kick @usuario "motivo"',
    description: "Expulsa o usuário do servidor, avisa no privado e registra no canal de logs.",
    staffOnly: true,
  },
  {
    usage: '!ban @usuario "motivo"',
    description: "Bane o usuário (aceita ID de quem já saiu), avisa no privado e registra no canal de logs.",
    staffOnly: true,
  },
  {
    usage: "!adv",
    description: "Abre o painel para aplicar uma advertência (usuário, categoria, descrição e provas).",
    staffOnly: true,
  },
  {
    usage: "!sc @usuario",
    description: "Segunda chance: devolve ao servidor quem foi expulso por zerar os pontos, com 1 ponto.",
    staffOnly: true,
  },
  {
    usage: '!timeout @usuario <30m|2h|1d> "motivo"',
    description: "Silencia o usuário pelo tempo informado (máx. 28 dias), avisa no privado e registra nos logs.",
    staffOnly: true,
  },
  {
    usage: "!untimeout @usuario",
    description: "Remove o timeout de um usuário.",
    staffOnly: true,
  },
  {
    usage: "!historico @usuario",
    description: "Mostra os pontos, avisos ativos e o histórico de advertências de um cidadão.",
    staffOnly: true,
  },
  {
    usage: "!ficha @usuario",
    description: "Preenche a ficha de cidadania no lugar de um usuário que não sabe usar o Discord.",
    staffOnly: true,
  },
  {
    usage: "!resetficha @usuario",
    description: "Apaga a ficha de cidadania registrada de um usuário, para ele poder preencher de novo.",
    staffOnly: true,
  },
  {
    usage: "!dbstatus",
    description: "Mostra se o banco de dados está conectado e quantos registros ele tem.",
    staffOnly: true,
  },
];

const COMMANDS_PER_PAGE = 5;
const HELP_BUTTON_PREFIX = "rcbr_help";

// Uma página do !comandos (5 por página). Os comandos de todos vêm primeiro, depois os da staff.
function buildHelpPage(
  page: number,
  ownerId: string
): { embeds: EmbedBuilder[]; components: ActionRowBuilder<ButtonBuilder>[] } {
  const sorted = [
    ...COMMAND_LIST.filter((c) => !c.staffOnly),
    ...COMMAND_LIST.filter((c) => c.staffOnly),
  ];
  const totalPages = Math.max(1, Math.ceil(sorted.length / COMMANDS_PER_PAGE));
  const current = Math.min(Math.max(page, 0), totalPages - 1);
  const slice = sorted.slice(current * COMMANDS_PER_PAGE, (current + 1) * COMMANDS_PER_PAGE);

  const embed = new EmbedBuilder()
    .setColor(TICKET_COLOR)
    .setTitle("📖 Comandos do RC Brasil Bot")
    .setDescription(
      slice
        .map((c) => `${c.staffOnly ? "🛡️ " : ""}**\`${c.usage}\`**\n${c.description}`)
        .join("\n\n")
    )
    .setFooter({ text: `Página ${current + 1} de ${totalPages} · 🛡️ = só para a staff` });

  const prev = new ButtonBuilder()
    .setCustomId(`${HELP_BUTTON_PREFIX}:${current - 1}:${ownerId}`)
    .setLabel("Anterior")
    .setEmoji("◀️")
    .setStyle(ButtonStyle.Secondary)
    .setDisabled(current === 0);
  const next = new ButtonBuilder()
    .setCustomId(`${HELP_BUTTON_PREFIX}:${current + 1}:${ownerId}`)
    .setLabel("Próxima")
    .setEmoji("▶️")
    .setStyle(ButtonStyle.Secondary)
    .setDisabled(current >= totalPages - 1);

  return {
    embeds: [embed],
    components: [new ActionRowBuilder<ButtonBuilder>().addComponents(prev, next)],
  };
}

async function handleHelpInteraction(interaction: Interaction): Promise<void> {
  if (!interaction.isButton() || !interaction.customId.startsWith(`${HELP_BUTTON_PREFIX}:`)) return;
  const [, pageText, ownerId] = interaction.customId.split(":");
  if (interaction.user.id !== ownerId) {
    await interaction
      .reply({ content: "❗ Esse menu é de outra pessoa. Digite `!comandos` para abrir o seu.", ephemeral: true })
      .catch(() => null);
    return;
  }
  await interaction.update(buildHelpPage(Number(pageText), ownerId)).catch((error) => {
    console.error("Erro ao trocar a página do !comandos:", error);
  });
}

// ---------------------------------------------------------------------------
// Banco de dados: um canal privado do Discord, uma mensagem por usuário (JSON).
// Os dados são carregados na memória ao ligar e cada alteração edita a mensagem.
// ---------------------------------------------------------------------------
const DB_CHANNEL_ID = env.DB_CHANNEL_ID || "1582202282072608860";
const DB_MESSAGE_LIMIT = 1900; // limite do Discord é 2000 caracteres por mensagem
const DB_HEARTBEAT_ID = "__heartbeat__";

interface UserRecord {
  userId: string;
  [key: string]: unknown;
}

const dbRecords = new Map<string, UserRecord>();
const dbMessageIds = new Map<string, string>();
let dbChannel: TextChannel | null = null;
let dbQueue: Promise<unknown> = Promise.resolve();

function encodeRecord(record: UserRecord): string {
  return "```json\n" + JSON.stringify(record) + "\n```";
}

function decodeRecord(content: string): UserRecord | null {
  const match = /^```json\n([\s\S]*)\n```$/.exec(content);
  if (!match) return null;
  try {
    const parsed = JSON.parse(match[1]) as UserRecord;
    return parsed && typeof parsed.userId === "string" ? parsed : null;
  } catch {
    return null;
  }
}

// Fila: garante que gravações simultâneas não se atropelem
function enqueueDb<T>(task: () => Promise<T>): Promise<T> {
  const run = dbQueue.then(task, task);
  dbQueue = run.catch(() => undefined);
  return run;
}

function getRecord(userId: string): UserRecord | undefined {
  return dbRecords.get(userId);
}

function getAllRecords(): UserRecord[] {
  return Array.from(dbRecords.values()).filter((r) => r.userId !== DB_HEARTBEAT_ID);
}

function saveRecord(record: UserRecord): Promise<void> {
  return enqueueDb(async () => {
    if (!dbChannel) throw new Error("Banco de dados indisponível.");

    let content = encodeRecord(record);
    // Se estourar o limite, descarta as entradas mais antigas do histórico
    while (
      content.length > DB_MESSAGE_LIMIT &&
      Array.isArray(record.history) &&
      record.history.length > 0
    ) {
      record.history.shift();
      content = encodeRecord(record);
    }
    if (content.length > DB_MESSAGE_LIMIT) {
      throw new Error(`Registro de ${record.userId} grande demais para o banco.`);
    }

    const existingId = dbMessageIds.get(record.userId);
    if (existingId) {
      try {
        await dbChannel.messages.edit(existingId, { content });
        dbRecords.set(record.userId, record);
        return;
      } catch (error) {
        // 10008 = mensagem apagada: recria. Qualquer outro erro é repassado.
        if ((error as { code?: number }).code !== 10008) throw error;
      }
    }

    const sent = await dbChannel.send({ content });
    dbMessageIds.set(record.userId, sent.id);
    dbRecords.set(record.userId, record);
  });
}

function deleteRecord(userId: string): Promise<void> {
  return enqueueDb(async () => {
    if (!dbChannel) throw new Error("Banco de dados indisponível.");
    const messageId = dbMessageIds.get(userId);
    if (messageId) await dbChannel.messages.delete(messageId).catch(() => null);
    dbMessageIds.delete(userId);
    dbRecords.delete(userId);
  });
}

async function initDatabase(clientInstance: Client): Promise<void> {
  try {
    const channel = await clientInstance.channels.fetch(DB_CHANNEL_ID);
    if (!channel || channel.type !== ChannelType.GuildText) {
      console.error("Canal do banco de dados inválido ou não encontrado:", DB_CHANNEL_ID);
      return;
    }
    dbChannel = channel as TextChannel;

    const messages = (await fetchMessagesPaginated(dbChannel, 20000)).reverse();
    for (const msg of messages) {
      if (msg.author.id !== clientInstance.user?.id) continue;
      const record = decodeRecord(msg.content);
      if (!record) continue;
      dbRecords.set(record.userId, record); // as mais novas vencem em caso de duplicata
      dbMessageIds.set(record.userId, msg.id);
    }

    // Heartbeat: prova que a gravação funciona e que os dados sobrevivem a reinícios
    const heartbeat = dbRecords.get(DB_HEARTBEAT_ID) ?? { userId: DB_HEARTBEAT_ID };
    heartbeat.bootCount = Number(heartbeat.bootCount ?? 0) + 1;
    heartbeat.lastBoot = new Date().toISOString();
    await saveRecord(heartbeat);

    console.log(`Banco de dados carregado: ${getAllRecords().length} registro(s).`);
  } catch (error) {
    dbChannel = null;
    console.error("Erro ao carregar o banco de dados:", error);
  }
}

const ticketSessions = new Map<string, TicketSession>();

// Nome da thread: "<tipo>-<username>-<ownerId>" — permite recuperar o dono após restart
const TICKET_NAME_REGEX = /^(denuncia|suporte)-.*-(\d{17,20})$/;

function parseTicketName(
  name: string
): { type: TicketSession["type"]; ownerId: string } | null {
  const match = TICKET_NAME_REGEX.exec(name);
  if (!match) return null;
  return { type: match[1] as TicketSession["type"], ownerId: match[2] };
}

async function getTicketSession(
  thread: AnyThreadChannel,
  ignoreIds: string[] = []
): Promise<TicketSession | undefined> {
  const cached = ticketSessions.get(thread.id);
  if (cached) return cached;

  const parsed = parseTicketName(thread.name);
  if (!parsed) return undefined;

  const witnessIds: string[] = [];
  const members = await thread.members.fetch().catch(() => null);
  for (const id of members?.keys() ?? []) {
    // ignoreIds: quem acabou de ser mencionado (o Discord já o coloca na thread sozinho)
    if (id === parsed.ownerId || id === client.user?.id || ignoreIds.includes(id)) continue;
    const gm =
      thread.guild.members.cache.get(id) ??
      (await thread.guild.members.fetch(id).catch(() => null));
    if (gm?.user.bot) continue;
    if (TICKET_STAFF_ROLE_ID && gm?.roles.cache.has(TICKET_STAFF_ROLE_ID)) continue;
    witnessIds.push(id);
  }

  const session: TicketSession = {
    ownerId: parsed.ownerId,
    type: parsed.type,
    witnessIds,
    createdAt: thread.createdTimestamp ?? Date.now(),
  };
  ticketSessions.set(thread.id, session);
  return session;
}

async function fetchMessagesPaginated(
  channel: GuildTextBasedChannel,
  max: number
): Promise<Message[]> {
  const all: Message[] = [];
  let before: string | undefined;
  while (all.length < max) {
    const batch = await channel.messages.fetch({
      limit: Math.min(100, max - all.length),
      ...(before ? { before } : {}),
    });
    if (batch.size === 0) break;
    all.push(...batch.values());
    before = batch.last()?.id;
    if (batch.size < 100) break;
  }
  return all; // mais recentes primeiro
}

function formatCreatedAt(timestamp: number): string {
  const seconds = Math.floor(timestamp / 1000);
  return `<t:${seconds}:R>`;
}

function buildClearTranscriptAttachment(params: {
  guild: Guild;
  targetChannel: TextChannel;
  executor: User;
  targetUser?: User;
  messages: Message[];
}): AttachmentBuilder {
  const { guild, targetChannel, executor, targetUser, messages } = params;
  const orderedMessages = [...messages].reverse();

  const headerLines = [
    "==================================================",
    `TRANSCRIPT DE LIMPEZA (!clear) - ${guild.name}`,
    `Canal alvo: #${targetChannel.name} (${targetChannel.id})`,
    `Executado por: ${executor.tag} (${executor.id})`,
    `Filtro de usuário: ${targetUser ? `${targetUser.tag} (${targetUser.id})` : "Nenhum"}`,
    `Mensagens apagadas: ${orderedMessages.length}`,
    `Gerado em: ${new Date().toLocaleString("pt-BR")}`,
    "==================================================",
    "",
  ];

  const messageLines = orderedMessages.map((msg) => {
    const timestamp = msg.createdAt.toLocaleString("pt-BR");
    const authorTag = `${msg.author.tag} (${msg.author.id})`;
    const content = msg.content || "[Embed / Anexo]";
    const attachments =
      msg.attachments.size > 0
        ? ` | Anexos: ${msg.attachments.map((a) => a.url).join(", ")}`
        : "";
    return `[${timestamp}] ${authorTag}: ${content}${attachments}`;
  });

  const fullText = [...headerLines, ...messageLines].join("\n");
  const safeChannelName = targetChannel.name.replace(/[^a-zA-Z0-9_-]/g, "_");
  return new AttachmentBuilder(Buffer.from(fullText, "utf-8"), {
    name: `clear-${safeChannelName}-${Date.now()}.txt`,
  });
}

async function sendClearLog(params: {
  guild: Guild;
  currentChannel: TextChannel;
  targetChannel: TextChannel;
  executor: User;
  targetUser?: User;
  deletedCount: number;
  deletedMessages: Message[];
}): Promise<void> {
  if (!CLEAR_LOGS_CHANNEL_ID) return;

  try {
    const logChannel = await params.guild.channels
      .fetch(CLEAR_LOGS_CHANNEL_ID)
      .catch(() => null);
    if (!logChannel || !logChannel.isTextBased()) return;

    const embed = new EmbedBuilder()
      .setColor(0x22c55e)
      .setTitle("🧹 Log de Limpeza (!clear)")
      .addFields(
        { name: "Moderador", value: `<@${params.executor.id}>`, inline: true },
        { name: "Canal Alvo", value: `<#${params.targetChannel.id}>`, inline: true },
        {
          name: "Mensagens Apagadas",
          value: `**${params.deletedCount}**`,
          inline: true,
        },
        {
          name: "Usuário Filtrado",
          value: params.targetUser ? `<@${params.targetUser.id}>` : "Todos",
          inline: true,
        },
        {
          name: "Executado em",
          value: `<#${params.currentChannel.id}>`,
          inline: true,
        }
      )
      .setTimestamp();

    const transcriptAttachment =
      params.deletedMessages.length > 0
        ? buildClearTranscriptAttachment({
            guild: params.guild,
            targetChannel: params.targetChannel,
            executor: params.executor,
            targetUser: params.targetUser,
            messages: params.deletedMessages,
          })
        : undefined;

    await (logChannel as TextChannel).send({
      embeds: [embed],
      ...(transcriptAttachment ? { files: [transcriptAttachment] } : {}),
    });
  } catch (error) {
    console.error("Erro ao enviar log do !clear:", error);
  }
}

function buildTicketPanelMessage(guild: Guild): {
  embeds: EmbedBuilder[];
  components: ActionRowBuilder<ButtonBuilder>[];
} {
  const guildIcon = guild.iconURL({ size: 128 });

  const embed = new EmbedBuilder()
    .setColor(TICKET_COLOR)
    .setAuthor({
      name: "RC BRASIL RP · CENTRAL DE TICKETS",
      ...(guildIcon ? { iconURL: guildIcon } : {}),
    })
    .setTitle("🎫 Como podemos ajudar?")
    .setDescription(
      "Selecione o tipo de atendimento abaixo. Será criada uma **thread privada** entre você e a staff.\n\n" +
        "🚨 **Denúncia** - reportar conduta de outro cidadão\n" +
        "💬 **Suporte** - tirar dúvidas, reportar bug ou pedir ajuda\n\n" +
        "> Você pode adicionar até **5 testemunhas** ao seu ticket após abrir (`!add @usuario`).\n" +
        `> Limite: **${MAX_OPEN_TICKETS_PER_USER} tickets** abertos por vez.\n` +
        "> Todas as conversas são salvas como **transcript** ao fechar."
    )
    .setImage(TICKET_BANNER_URL)
    .setFooter({ text: "RC Brasil RP · Sistema de Tickets" });

  const reportButton = new ButtonBuilder()
    .setCustomId(TICKET_REPORT_BUTTON_ID)
    .setLabel("Denunciar Cidadão")
    .setEmoji("🚨")
    .setStyle(ButtonStyle.Danger);

  const supportButton = new ButtonBuilder()
    .setCustomId(TICKET_SUPPORT_BUTTON_ID)
    .setLabel("Chamar Staff")
    .setEmoji("💬")
    .setStyle(ButtonStyle.Primary);

  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    reportButton,
    supportButton
  );

  return { embeds: [embed], components: [row] };
}

function messageHasTicketPanelButton(msg: Message): boolean {
  return msg.components.some((row) => {
    if (row.type !== ComponentType.ActionRow) return false;
    const rawRow = row.toJSON() as {
      components?: Array<{ custom_id?: string; customId?: string }>;
    };
    return (
      rawRow.components?.some(
        (comp) =>
          comp.custom_id === TICKET_REPORT_BUTTON_ID ||
          comp.customId === TICKET_REPORT_BUTTON_ID
      ) ?? false
    );
  });
}

async function ensureTicketPanelMessage(clientInstance: Client): Promise<void> {
  if (!TICKET_PANEL_CHANNEL_ID) {
    console.log(
      "TICKET_PANEL_CHANNEL_ID não configurado; pulando envio automático do painel de tickets."
    );
    return;
  }

  try {
    const channel = await clientInstance.channels.fetch(TICKET_PANEL_CHANNEL_ID);
    if (!channel || !channel.isTextBased() || channel.isThread()) {
      console.error("Canal de painel de tickets inválido:", TICKET_PANEL_CHANNEL_ID);
      return;
    }

    const textChannel = channel as TextChannel;
    const fetchedMessages = await textChannel.messages.fetch({ limit: 20 });
    const existingPanel = fetchedMessages.find(
      (msg) =>
        msg.author.id === clientInstance.user?.id && messageHasTicketPanelButton(msg)
    );

    const payload = buildTicketPanelMessage(textChannel.guild);

    if (existingPanel) {
      await existingPanel.edit(payload).catch(() => null);
      console.log("Painel de tickets atualizado no canal.");
      return;
    }

    await textChannel.send(payload);
    console.log("Painel de tickets enviado com sucesso.");
  } catch (error) {
    console.error("Erro ao configurar painel de tickets:", error);
  }
}

async function generateTicketTranscript(
  thread: AnyThreadChannel,
  session?: TicketSession
): Promise<AttachmentBuilder> {
  const orderedMessages = (await fetchMessagesPaginated(thread, 5000)).reverse();

  const headerLines = [
    "==================================================",
    `TRANSCRIPT DE ATENDIMENTO - ${thread.guild.name}`,
    `Thread: ${thread.name} (${thread.id})`,
    `Tipo: ${session?.type ? session.type.toUpperCase() : "ATENDIMENTO"}`,
    `Aberto por: ${session?.ownerId ?? "Desconhecido"}`,
    `Testemunhas: ${session?.witnessIds.length ? session.witnessIds.join(", ") : "Nenhuma"}`,
    `Gerado em: ${new Date().toLocaleString("pt-BR")}`,
    "==================================================",
    "",
  ];

  const messageLines = orderedMessages.map((msg) => {
    const timestamp = msg.createdAt.toLocaleString("pt-BR");
    const authorTag = `${msg.author.tag} (${msg.author.id})`;
    const content = msg.content || "[Embed / Anexo]";
    const attachments =
      msg.attachments.size > 0
        ? ` | Anexos: ${msg.attachments.map((a) => a.url).join(", ")}`
        : "";
    return `[${timestamp}] ${authorTag}: ${content}${attachments}`;
  });

  const fullText = [...headerLines, ...messageLines].join("\n");
  return new AttachmentBuilder(Buffer.from(fullText, "utf-8"), {
    name: `transcript-${thread.name}.txt`,
  });
}

function buildRulesEmbeds(): EmbedBuilder[] {
  const bannerEmbed = new EmbedBuilder()
    .setColor(RULES_COLOR)
    .setImage(RULES_BANNER_URL);

  const dividerEmbed1 = new EmbedBuilder()
    .setColor(RULES_COLOR)
    .setImage(DIVIDER_BAR_URL);

  const block1Embed = new EmbedBuilder()
    .setColor(RULES_COLOR)
    .setTitle(RULES_BLOCK_1_TITLE)
    .setDescription(RULES_BLOCK_1_DESCRIPTION);

  const dividerEmbed2 = new EmbedBuilder()
    .setColor(RULES_COLOR)
    .setImage(DIVIDER_BAR_URL);

  const block2Embed = new EmbedBuilder()
    .setColor(RULES_COLOR)
    .setTitle(RULES_BLOCK_2_TITLE)
    .setDescription(RULES_BLOCK_2_DESCRIPTION);

  return [bannerEmbed, dividerEmbed1, block1Embed, dividerEmbed2, block2Embed];
}

async function ensureRulesMessages(clientInstance: Client): Promise<void> {
  if (!RULES_CHANNEL_ID) {
    console.log("RULES_CHANNEL_ID não configurado; pulando envio automático de regras.");
    return;
  }

  try {
    const channel = await clientInstance.channels.fetch(RULES_CHANNEL_ID);
    if (!channel || !channel.isTextBased()) {
      console.error("Canal de regras inválido ou não encontrado:", RULES_CHANNEL_ID);
      return;
    }

    const textChannel = channel as TextChannel;
    const expectedEmbeds = buildRulesEmbeds();
    const fetchedMessages = await textChannel.messages.fetch({ limit: 50 });
    const botMessages = Array.from(fetchedMessages.values())
      .filter((msg) => msg.author.id === clientInstance.user?.id)
      .reverse();

    const hasExactSequence =
      botMessages.length === expectedEmbeds.length &&
      expectedEmbeds.every((expectedEmbed, index) => {
        const currentEmbed = botMessages[index]?.embeds[0];
        return (
          (currentEmbed?.title ?? undefined) === expectedEmbed.data.title &&
          (currentEmbed?.description ?? undefined) === expectedEmbed.data.description &&
          (currentEmbed?.image?.url ?? undefined) === expectedEmbed.data.image?.url
        );
      });

    if (hasExactSequence) {
      console.log("Mensagens do canal de regras já estão atualizadas.");
      return;
    }

    if (botMessages.length > 0) {
      for (const msg of botMessages) {
        await msg.delete().catch(() => null);
      }
    }

    for (const embed of expectedEmbeds) {
      await textChannel.send({ embeds: [embed] });
    }

    console.log("Sequência de mensagens de regras enviada com sucesso.");
  } catch (error) {
    console.error("Erro ao configurar mensagens de regras:", error);
  }
}

function isStaffMember(member: GuildMember): boolean {
  return (
    (Boolean(TICKET_STAFF_ROLE_ID) && member.roles.cache.has(TICKET_STAFF_ROLE_ID)) ||
    member.permissions.has(PermissionFlagsBits.Administrator)
  );
}

async function sendModLog(
  guild: Guild,
  params: {
    action: "kick" | "ban";
    target: User;
    executor: User;
    reason: string;
    dmSent: boolean;
  }
): Promise<void> {
  if (!TICKET_LOGS_CHANNEL_ID) return;
  try {
    const logChannel = await guild.channels.fetch(TICKET_LOGS_CHANNEL_ID).catch(() => null);
    if (!logChannel || !logChannel.isTextBased()) return;

    const embed = new EmbedBuilder()
      .setColor(0xdc2626)
      .setTitle(params.action === "kick" ? "👢 Expulsão (!kick)" : "🔨 Banimento (!ban)")
      .addFields(
        {
          name: "Usuário",
          value: `<@${params.target.id}> (${params.target.tag})`,
          inline: true,
        },
        { name: "Moderador", value: `<@${params.executor.id}>`, inline: true },
        { name: "Motivo", value: params.reason },
        {
          name: "Mensagem no privado",
          value: params.dmSent ? "✅ Enviada" : "❌ Não foi possível enviar (DM fechada)",
          inline: true,
        }
      )
      .setTimestamp();

    await (logChannel as TextChannel).send({ embeds: [embed] });
  } catch (error) {
    console.error("Erro ao enviar log de moderação:", error);
  }
}

async function handleKickBan(
  message: Message,
  action: "kick" | "ban",
  args: string[]
): Promise<void> {
  const guild = message.guild!;
  const executor = message.member!;
  const channel = message.channel as TextChannel;

  const tempReply = async (text: string) => {
    const reply = await channel.send(text);
    setTimeout(() => reply.delete().catch(() => null), 6000);
  };

  if (!isStaffMember(executor)) {
    await tempReply("❗ Apenas a staff pode usar este comando.");
    return;
  }

  const idMatch = /^<@!?(\d{17,20})>$|^(\d{17,20})$/.exec(args[0] ?? "");
  const targetId = idMatch?.[1] ?? idMatch?.[2];
  const reason = args
    .slice(1)
    .join(" ")
    .replace(/^["“”']+|["“”']+$/g, "")
    .trim();

  if (!targetId || !reason) {
    await tempReply(`❗ Uso correto: \`!${action} @usuario "motivo"\``);
    return;
  }
  if (reason.length > 500) {
    await tempReply("❗ O motivo pode ter no máximo 500 caracteres.");
    return;
  }
  if (targetId === message.author.id) {
    await tempReply("❗ Você não pode usar este comando em si mesmo.");
    return;
  }
  if (targetId === client.user?.id || targetId === guild.ownerId) {
    await tempReply("❗ Não é possível aplicar isso a este usuário.");
    return;
  }

  const targetMember = await guild.members.fetch(targetId).catch(() => null);
  if (action === "kick" && !targetMember) {
    await tempReply("❗ Este usuário não está no servidor.");
    return;
  }

  if (targetMember) {
    const higherOrEqual =
      targetMember.roles.highest.position >= executor.roles.highest.position &&
      guild.ownerId !== executor.id;
    if (higherOrEqual) {
      await tempReply("❗ Você não pode punir alguém com cargo igual ou superior ao seu.");
      return;
    }
    const allowed = action === "kick" ? targetMember.kickable : targetMember.bannable;
    if (!allowed) {
      await tempReply("❗ Eu não consigo punir este usuário (o cargo dele é maior que o meu).");
      return;
    }
  }

  const targetUser =
    targetMember?.user ?? (await client.users.fetch(targetId).catch(() => null));
  if (!targetUser) {
    await tempReply("❗ Usuário não encontrado.");
    return;
  }

  // O aviso no privado vai ANTES da punição: depois que a pessoa sai, o bot pode não conseguir mais enviar.
  const dmEmbed = new EmbedBuilder()
    .setColor(0xdc2626)
    .setTitle(action === "kick" ? "👢 Você foi expulso(a)" : "🔨 Você foi banido(a)")
    .setDescription(
      `Você foi ${action === "kick" ? "expulso(a) de" : "banido(a) de"} **${guild.name}**.`
    )
    .addFields({ name: "Motivo", value: reason })
    .setFooter({ text: guild.name })
    .setTimestamp();

  const dmSent = await targetUser
    .send({ embeds: [dmEmbed] })
    .then(() => true)
    .catch(() => false);

  const auditReason = `${reason} | por ${message.author.tag}`.slice(0, 500);
  try {
    if (action === "kick") {
      await targetMember!.kick(auditReason);
    } else {
      await guild.members.ban(targetId, { reason: auditReason });
    }
  } catch (error) {
    console.error(`Erro ao executar !${action}:`, error);
    await tempReply(`❌ Não foi possível ${action === "kick" ? "expulsar" : "banir"} este usuário.`);
    return;
  }

  await sendModLog(guild, {
    action,
    target: targetUser,
    executor: message.author,
    reason,
    dmSent,
  });

  await message.reply(
    `✅ <@${targetUser.id}> foi ${action === "kick" ? "expulso(a)" : "banido(a)"}. Motivo: ${reason}` +
      (dmSent ? "" : "\n⚠️ Não consegui avisar o usuário no privado (DM fechada).")
  );
}

// ---------------------------------------------------------------------------
// Verificação: ficha de cidadania ("Criar meu personagem")
// ---------------------------------------------------------------------------
const VERIFICATION_CHANNEL_ID = env.VERIFICATION_CHANNEL_ID || "1582070541781569626";
const WHITELIST_CHANNEL_ID = env.WHITELIST_CHANNEL_ID || "1582071201923338352";
const VERIFICATION_BANNER_URL =
  "https://raw.githubusercontent.com/miguelgosbr/rcbr-bot/main/assets/Verificacao.jpg";

const GAME_YEAR_OFFSET = 6; // data do jogo = data real com o ano + 6
const MIN_AGE = 1;
const MAX_AGE = 95;
const FICHA_PHOTO_TIMEOUT_MS = 5 * 60 * 1000;
const FICHA_DRAFT_TTL_MS = 30 * 60 * 1000;
const MAX_PHOTO_BYTES = 8 * 1024 * 1024;

const VERIF_START_BUTTON_ID = "rcbr_verif_start";
const VERIF_ORIGIN_SELECT_ID = "rcbr_verif_origin";
const VERIF_INFO_MODAL_ID = "rcbr_verif_info_modal";
const VERIF_RETRY_BUTTON_ID = "rcbr_verif_retry";
const VERIF_GENDER_SELECT_ID = "rcbr_verif_gender";
const VERIF_SOCIAL_SELECT_ID = "rcbr_verif_social";
const VERIF_CONTINUE_BUTTON_ID = "rcbr_verif_continue";
const VERIF_CONFIRM_BUTTON_ID = "rcbr_verif_confirm";
const VERIF_CANCEL_BUTTON_ID = "rcbr_verif_cancel";

const ORIGIN_OPTIONS = [
  { value: "nasceu", label: "Nasceu em RC Brasil" },
  { value: "visto", label: "Chegou de fora (com visto)" },
  { value: "sem_docs", label: "Chegou de fora (sem documentos)" },
];
const GENDER_OPTIONS = [
  { value: "masculino", label: "Masculino" },
  { value: "feminino", label: "Feminino" },
];
const SOCIAL_OPTIONS = [
  { value: "baixa", label: "Baixa", description: "Até 50 mil" },
  { value: "media", label: "Média", description: "De 50 mil a 1 milhão" },
  { value: "alta", label: "Alta", description: "Acima de 1 milhão" },
];

const MONTH_NAMES = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];

interface FichaDraft {
  createdAt: number;
  origin?: string;
  name?: string;
  age?: number;
  birthDay?: number;
  birthMonth?: number;
  birthYear?: number;
  family?: string;
  gender?: string;
  social?: string;
  targetId?: string; // !ficha: a staff preenche em nome de outro usuário
}

interface Application {
  status: "pending" | "approved" | "refused";
  name: string;
  origin: string;
  age: number;
  birth: string; // dd/mm/aaaa (ano do jogo)
  family: string;
  gender: string;
  social: string;
  submittedAt: string;
  whitelistMessageId?: string;
  approvedBy?: string;
  approvedAt?: string;
  refusedBy?: string;
  refusedAt?: string;
  refusedReason?: string;
}

const fichaDrafts = new Map<string, FichaDraft>();
const fichaInProgress = new Set<string>();

function labelOf(options: { value: string; label: string }[], value: string): string {
  return options.find((o) => o.value === value)?.label ?? value;
}

function getDraft(userId: string): FichaDraft | undefined {
  const draft = fichaDrafts.get(userId);
  if (draft && Date.now() - draft.createdAt > FICHA_DRAFT_TTL_MS) {
    fichaDrafts.delete(userId);
    return undefined;
  }
  return draft;
}

function getGameToday(): { day: number; month: number; year: number } {
  const [y, m, d] = new Date()
    .toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" })
    .split("-")
    .map(Number);
  return { day: d, month: m, year: y + GAME_YEAR_OFFSET };
}

function formatGameDate(): string {
  const today = getGameToday();
  return `${today.day} de ${MONTH_NAMES[today.month - 1]} de ${today.year}`;
}

function computeBirthYear(age: number, day: number, month: number): number {
  const today = getGameToday();
  const hadBirthday = month < today.month || (month === today.month && day <= today.day);
  return today.year - age - (hadBirthday ? 0 : 1);
}

function isImageAttachment(att: { contentType?: string | null; name?: string | null }): boolean {
  return (
    Boolean(att.contentType?.startsWith("image/")) ||
    /\.(png|jpe?g|webp|gif)$/i.test(att.name ?? "")
  );
}

function buildVerificationMessage(guild: Guild): {
  embeds: EmbedBuilder[];
  components: ActionRowBuilder<ButtonBuilder>[];
} {
  const guildIcon = guild.iconURL({ size: 128 });

  const embed = new EmbedBuilder()
    .setColor(TICKET_COLOR)
    .setAuthor({
      name: "RC BRASIL RP · REGISTRO DE CIDADANIA",
      ...(guildIcon ? { iconURL: guildIcon } : {}),
    })
    .setTitle("Comece sua vida em RC Brasil")
    .setDescription(
      "Registre seu personagem em quatro passos curtos:\n\n" +
        "> **1.** De onde você vem: nasceu em RC Brasil ou chegou de fora (com visto ou sem documentos)\n" +
        "> **2.** Quem você é: nome, idade e aniversário\n" +
        "> **3.** Contexto: gênero, classe social e se tem familiar entre os players\n" +
        "> **4.** Revisão antes de virar documento\n\n" +
        "**Nome do personagem:** ao confirmar, seu apelido neste servidor será alterado para esse nome.\n" +
        `**Idade:** escreva a idade e o dia/mês do aniversário. Hoje em RC Brasil é **${formatGameDate()}**; o ano de nascimento é calculado. Faixa aceita: ${MIN_AGE} a ${MAX_AGE} anos.`
    )
    .setImage(VERIFICATION_BANNER_URL)
    .setFooter({ text: "RC Brasil RP · Registro de Cidadania" });

  const button = new ButtonBuilder()
    .setCustomId(VERIF_START_BUTTON_ID)
    .setLabel("Criar meu personagem")
    .setStyle(ButtonStyle.Success);

  return {
    embeds: [embed],
    components: [new ActionRowBuilder<ButtonBuilder>().addComponents(button)],
  };
}

function messageHasButton(msg: Message, customId: string): boolean {
  return msg.components.some((row) => {
    if (row.type !== ComponentType.ActionRow) return false;
    const raw = row.toJSON() as { components?: Array<{ custom_id?: string }> };
    return raw.components?.some((c) => c.custom_id === customId) ?? false;
  });
}

// A data do jogo avança todo dia, então a mensagem é reconferida de hora em hora
async function ensureVerificationMessage(clientInstance: Client): Promise<void> {
  try {
    const channel = await clientInstance.channels.fetch(VERIFICATION_CHANNEL_ID);
    if (!channel || channel.type !== ChannelType.GuildText) {
      console.error("Canal de verificação inválido:", VERIFICATION_CHANNEL_ID);
      return;
    }
    const textChannel = channel as TextChannel;
    const payload = buildVerificationMessage(textChannel.guild);
    const recent = await textChannel.messages.fetch({ limit: 20 });
    const existing = recent.find(
      (m) =>
        m.author.id === clientInstance.user?.id && messageHasButton(m, VERIF_START_BUTTON_ID)
    );

    if (!existing) {
      await textChannel.send(payload);
      console.log("Mensagem de verificação enviada.");
      return;
    }

    const same =
      existing.embeds[0]?.description === payload.embeds[0].data.description &&
      existing.embeds[0]?.image?.url === VERIFICATION_BANNER_URL;
    if (!same) {
      await existing.edit(payload);
      console.log("Mensagem de verificação atualizada.");
    }
  } catch (error) {
    console.error("Erro ao configurar a mensagem de verificação:", error);
  }
}

function buildInfoModal(draft: FichaDraft): ModalBuilder {
  const name = new TextInputBuilder()
    .setCustomId("name")
    .setLabel("Nome completo do personagem")
    .setStyle(TextInputStyle.Short)
    .setMinLength(5)
    .setMaxLength(40)
    .setRequired(true);
  if (draft.name) name.setValue(draft.name);

  const age = new TextInputBuilder()
    .setCustomId("age")
    .setLabel(`Idade do personagem (${MIN_AGE} a ${MAX_AGE})`)
    .setStyle(TextInputStyle.Short)
    .setMinLength(1)
    .setMaxLength(2)
    .setRequired(true);
  if (draft.age) age.setValue(String(draft.age));

  const birthday = new TextInputBuilder()
    .setCustomId("birthday")
    .setLabel("Aniversário (dia/mês) — ex.: 25/12")
    .setStyle(TextInputStyle.Short)
    .setPlaceholder("25/12")
    .setMinLength(3)
    .setMaxLength(5)
    .setRequired(true);
  if (draft.birthDay && draft.birthMonth) {
    birthday.setValue(`${draft.birthDay}/${draft.birthMonth}`);
  }

  const family = new TextInputBuilder()
    .setCustomId("family")
    .setLabel("Familiar entre os players (opcional)")
    .setStyle(TextInputStyle.Short)
    .setMaxLength(60)
    .setRequired(false);
  if (draft.family) family.setValue(draft.family);

  return new ModalBuilder()
    .setCustomId(VERIF_INFO_MODAL_ID)
    .setTitle("Quem é o seu personagem?")
    .addComponents(
      new ActionRowBuilder<TextInputBuilder>().addComponents(name),
      new ActionRowBuilder<TextInputBuilder>().addComponents(age),
      new ActionRowBuilder<TextInputBuilder>().addComponents(birthday),
      new ActionRowBuilder<TextInputBuilder>().addComponents(family)
    );
}

function buildOriginStep(): { content: string; components: ActionRowBuilder<StringSelectMenuBuilder>[] } {
  const select = new StringSelectMenuBuilder()
    .setCustomId(VERIF_ORIGIN_SELECT_ID)
    .setPlaceholder("Selecione de onde seu personagem vem")
    .addOptions(ORIGIN_OPTIONS);
  return {
    content: "**Passo 1 de 4 — De onde você vem?**",
    components: [new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(select)],
  };
}

function buildContextStep(): {
  content: string;
  components: ActionRowBuilder<StringSelectMenuBuilder | ButtonBuilder>[];
} {
  const gender = new StringSelectMenuBuilder()
    .setCustomId(VERIF_GENDER_SELECT_ID)
    .setPlaceholder("Gênero do personagem")
    .addOptions(GENDER_OPTIONS);
  const social = new StringSelectMenuBuilder()
    .setCustomId(VERIF_SOCIAL_SELECT_ID)
    .setPlaceholder("Classe social do personagem")
    .addOptions(SOCIAL_OPTIONS);
  const next = new ButtonBuilder()
    .setCustomId(VERIF_CONTINUE_BUTTON_ID)
    .setLabel("Continuar")
    .setStyle(ButtonStyle.Success);

  return {
    content:
      "**Passo 3 de 4 — Contexto**\n" +
      "Escolha o gênero e a classe social do personagem, depois clique em **Continuar**.\n" +
      "> 🟤 **Baixa:** até 50 mil\n> 🟡 **Média:** de 50 mil a 1 milhão\n> 🟢 **Alta:** acima de 1 milhão",
    components: [
      new ActionRowBuilder<StringSelectMenuBuilder | ButtonBuilder>().addComponents(gender),
      new ActionRowBuilder<StringSelectMenuBuilder | ButtonBuilder>().addComponents(social),
      new ActionRowBuilder<StringSelectMenuBuilder | ButtonBuilder>().addComponents(next),
    ],
  };
}

function birthString(draft: FichaDraft): string {
  const dd = String(draft.birthDay).padStart(2, "0");
  const mm = String(draft.birthMonth).padStart(2, "0");
  return `${dd}/${mm}/${draft.birthYear}`;
}

function buildReviewStep(draft: FichaDraft): {
  content: string;
  embeds: EmbedBuilder[];
  components: ActionRowBuilder<ButtonBuilder>[];
} {
  const embed = new EmbedBuilder()
    .setColor(TICKET_COLOR)
    .setTitle("Passo 4 de 4 — Revise sua ficha")
    .addFields(
      { name: "Nome", value: draft.name ?? "-", inline: true },
      { name: "Origem", value: labelOf(ORIGIN_OPTIONS, draft.origin ?? ""), inline: true },
      {
        name: "Idade / Nascimento",
        value: `${draft.age} anos · ${birthString(draft)}`,
        inline: true,
      },
      { name: "Gênero", value: labelOf(GENDER_OPTIONS, draft.gender ?? ""), inline: true },
      { name: "Classe social", value: labelOf(SOCIAL_OPTIONS, draft.social ?? ""), inline: true },
      { name: "Familiar entre os players", value: draft.family || "Nenhum", inline: true }
    )
    .setFooter({ text: "Ao confirmar, você enviará a foto do personagem." });

  const confirm = new ButtonBuilder()
    .setCustomId(VERIF_CONFIRM_BUTTON_ID)
    .setLabel("Confirmar e enviar foto")
    .setStyle(ButtonStyle.Success);
  const cancel = new ButtonBuilder()
    .setCustomId(VERIF_CANCEL_BUTTON_ID)
    .setLabel("Cancelar")
    .setStyle(ButtonStyle.Secondary);

  return {
    content: "",
    embeds: [embed],
    components: [new ActionRowBuilder<ButtonBuilder>().addComponents(confirm, cancel)],
  };
}

function buildFichaEmbed(app: Application, userId: string, imageName: string): EmbedBuilder {
  return new EmbedBuilder()
    .setColor(0xf59e0b)
    .setTitle("📝 Nova ficha de cidadania")
    .addFields(
      { name: "Usuário", value: `<@${userId}>`, inline: true },
      { name: "Personagem", value: app.name, inline: true },
      { name: "Origem", value: labelOf(ORIGIN_OPTIONS, app.origin), inline: true },
      { name: "Idade / Nascimento", value: `${app.age} anos · ${app.birth}`, inline: true },
      { name: "Gênero", value: labelOf(GENDER_OPTIONS, app.gender), inline: true },
      { name: "Classe social", value: labelOf(SOCIAL_OPTIONS, app.social), inline: true },
      { name: "Familiar entre os players", value: app.family || "Nenhum" }
    )
    .setImage(`attachment://${imageName}`)
    .setFooter({ text: `ID: ${userId} · Aguardando análise da staff` })
    .setTimestamp();
}

// Abre uma thread privada, espera a foto do personagem e envia a ficha para a whitelist
async function collectPhotoAndSubmit(
  interaction: Interaction,
  channel: TextChannel,
  member: GuildMember,
  draft: FichaDraft
): Promise<void> {
  const userId = member.id; // dono da ficha
  const operator = (interaction as { user: GuildMember["user"] }).user; // quem preenche (o próprio ou a staff)
  const guild = channel.guild;

  const sanitized =
    operator.username
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, "")
      .slice(0, 18) || "user";

  const thread = await channel.threads.create({
    name: `ficha-${sanitized}-${userId}`,
    type: ChannelType.PrivateThread,
    autoArchiveDuration: 60,
    invitable: false,
    reason: `Foto da ficha de ${member.user.tag}`,
  });
  await thread.members.add(operator.id);

  if (interaction.isRepliable()) {
    await interaction
      .editReply({
        content: `📸 Agora envie a **foto do personagem** aqui: <#${thread.id}> (você tem 5 minutos).`,
        embeds: [],
        components: [],
      })
      .catch(() => null);
  }

  await thread.send({
    content: `<@${operator.id}>`,
    embeds: [
      new EmbedBuilder()
        .setColor(TICKET_COLOR)
        .setTitle("📸 Foto do personagem")
        .setDescription(
          "Envie **uma imagem** (anexada, não link) do seu personagem neste tópico.\n" +
            "Você tem **5 minutos**. Depois do envio, sua ficha vai para a análise da staff."
        ),
    ],
  });

  const cleanup = async (delayMs: number) => {
    setTimeout(() => thread.delete().catch(() => null), delayMs);
  };

  try {
    const collected = await thread.awaitMessages({
      filter: (m) => m.author.id === operator.id && m.attachments.some(isImageAttachment),
      max: 1,
      time: FICHA_PHOTO_TIMEOUT_MS,
    });
    const photoMessage = collected.first();

    if (!photoMessage) {
      await thread.send("⏰ Tempo esgotado. Volte ao canal de verificação e clique em **Criar meu personagem** de novo.");
      await cleanup(10_000);
      return;
    }

    const photo = photoMessage.attachments.find(isImageAttachment)!;
    if (photo.size > MAX_PHOTO_BYTES) {
      await thread.send("❌ A imagem passa de 8 MB. Reduza o tamanho e refaça o processo.");
      await cleanup(10_000);
      return;
    }

    const response = await fetch(photo.url);
    if (!response.ok) throw new Error(`Falha ao baixar a imagem (${response.status})`);
    const buffer = Buffer.from(await response.arrayBuffer());
    const ext =
      (photo.name?.split(".").pop() ?? "png").toLowerCase().replace(/[^a-z0-9]/g, "") || "png";
    const imageName = `personagem.${ext}`;

    const whitelist = await guild.channels.fetch(WHITELIST_CHANNEL_ID).catch(() => null);
    if (!whitelist || !whitelist.isTextBased()) {
      throw new Error("Canal da whitelist não encontrado");
    }

    const application: Application = {
      status: "pending",
      name: draft.name!,
      origin: draft.origin!,
      age: draft.age!,
      birth: birthString(draft),
      family: draft.family ?? "",
      gender: draft.gender!,
      social: draft.social!,
      submittedAt: new Date().toISOString(),
    };

    const sent = await (whitelist as TextChannel).send({
      embeds: [buildFichaEmbed(application, userId, imageName)],
      files: [new AttachmentBuilder(buffer, { name: imageName })],
      components: [buildWhitelistButtons(userId)],
    });
    application.whitelistMessageId = sent.id;

    try {
      const record = getRecord(userId) ?? { userId };
      record.application = application;
      await saveRecord(record);
    } catch (dbError) {
      await sent.delete().catch(() => null);
      throw dbError;
    }

    fichaDrafts.delete(operator.id);
    await thread.send("✅ Ficha enviada para a análise da staff! Você será avisado no privado quando for avaliada.");
    await cleanup(8_000);
  } catch (error) {
    console.error("Erro ao enviar ficha de cidadania:", error);
    await thread
      .send("❌ Ocorreu um erro ao enviar sua ficha. Tente novamente em instantes.")
      .catch(() => null);
    await cleanup(10_000);
  }
}

async function handleVerificationInteraction(interaction: Interaction): Promise<void> {
  const customId =
    interaction.isButton() || interaction.isStringSelectMenu() || interaction.isModalSubmit()
      ? interaction.customId
      : "";
  if (!customId.startsWith("rcbr_verif_")) return;
  if (!interaction.guild || !interaction.member) return;

  const userId = interaction.user.id;
  const member = interaction.member as GuildMember;

  try {
    // ----- Botão "Criar meu personagem" -----
    if (interaction.isButton() && customId === VERIF_START_BUTTON_ID) {
      if (!dbChannel) {
        await interaction.reply({
          content: "❌ O sistema de fichas está indisponível no momento. Avise a staff.",
          ephemeral: true,
        });
        return;
      }
      if (member.roles.cache.has(CITIZEN_ROLE_ID)) {
        await interaction.reply({ content: "✅ Você já é cidadão!", ephemeral: true });
        return;
      }
      const application = getRecord(userId)?.application as Application | undefined;
      if (application?.status === "pending") {
        await interaction.reply({
          content: "⏳ Sua ficha já está em análise pela staff. Aguarde a resposta.",
          ephemeral: true,
        });
        return;
      }
      if (fichaInProgress.has(userId)) {
        await interaction.reply({
          content: "⏳ Você já está enviando uma ficha. Termine pela thread aberta.",
          ephemeral: true,
        });
        return;
      }

      fichaDrafts.set(userId, { createdAt: Date.now() });
      await interaction.reply({ ...buildOriginStep(), ephemeral: true });
      return;
    }

    // ----- Passo 1: origem -> abre o formulário do passo 2 -----
    if (interaction.isStringSelectMenu() && customId === VERIF_ORIGIN_SELECT_ID) {
      const draft = getDraft(userId);
      if (!draft) {
        await interaction.reply({
          content: "⌛ Sessão expirada. Clique em **Criar meu personagem** de novo.",
          ephemeral: true,
        });
        return;
      }
      draft.origin = interaction.values[0];
      await interaction.showModal(buildInfoModal(draft));
      return;
    }

    // ----- Tentar de novo (após erro no formulário) -----
    if (interaction.isButton() && customId === VERIF_RETRY_BUTTON_ID) {
      const draft = getDraft(userId);
      if (!draft?.origin) {
        await interaction.reply({
          content: "⌛ Sessão expirada. Clique em **Criar meu personagem** de novo.",
          ephemeral: true,
        });
        return;
      }
      await interaction.showModal(buildInfoModal(draft));
      return;
    }

    // ----- Passo 2: formulário enviado -----
    if (interaction.isModalSubmit() && customId === VERIF_INFO_MODAL_ID) {
      const draft = getDraft(userId);
      if (!draft?.origin) {
        await interaction.reply({
          content: "⌛ Sessão expirada. Clique em **Criar meu personagem** de novo.",
          ephemeral: true,
        });
        return;
      }

      const name = interaction.fields.getTextInputValue("name").trim().replace(/\s+/g, " ");
      const ageRaw = interaction.fields.getTextInputValue("age").trim();
      const birthdayRaw = interaction.fields.getTextInputValue("birthday").trim();
      const family = interaction.fields.getTextInputValue("family").trim();

      // guarda o que foi digitado para pré-preencher se precisar tentar de novo
      draft.name = name;
      draft.family = family;

      const errors: string[] = [];
      const age = Number(ageRaw);
      if (!Number.isInteger(age) || age < MIN_AGE || age > MAX_AGE) {
        errors.push(`• A idade deve ser um número inteiro entre ${MIN_AGE} e ${MAX_AGE}.`);
      } else {
        draft.age = age;
      }

      const birthdayMatch = /^(\d{1,2})\s*[/.\-]\s*(\d{1,2})$/.exec(birthdayRaw);
      let day = 0;
      let month = 0;
      if (!birthdayMatch) {
        errors.push("• O aniversário deve estar no formato dia/mês, por exemplo `25/12`.");
      } else {
        day = Number(birthdayMatch[1]);
        month = Number(birthdayMatch[2]);
        draft.birthDay = day;
        draft.birthMonth = month;
      }

      if (errors.length === 0) {
        const birthYear = computeBirthYear(age, day, month);
        const check = new Date(Date.UTC(birthYear, month - 1, day));
        if (check.getUTCDate() !== day || check.getUTCMonth() !== month - 1) {
          errors.push("• Essa data de aniversário não existe no calendário.");
        } else {
          draft.birthYear = birthYear;
        }
      }

      if (errors.length > 0) {
        const retry = new ButtonBuilder()
          .setCustomId(VERIF_RETRY_BUTTON_ID)
          .setLabel("Corrigir")
          .setStyle(ButtonStyle.Primary);
        await interaction.reply({
          content: `❗ Corrija os dados:\n${errors.join("\n")}`,
          components: [new ActionRowBuilder<ButtonBuilder>().addComponents(retry)],
          ephemeral: true,
        });
        return;
      }

      const step3 = buildContextStep();
      if (interaction.isFromMessage()) {
        await interaction.update(step3);
      } else {
        await interaction.reply({ ...step3, ephemeral: true });
      }
      return;
    }

    // ----- Passo 3: gênero e classe social -----
    if (
      interaction.isStringSelectMenu() &&
      (customId === VERIF_GENDER_SELECT_ID || customId === VERIF_SOCIAL_SELECT_ID)
    ) {
      const draft = getDraft(userId);
      if (!draft) {
        await interaction.reply({
          content: "⌛ Sessão expirada. Clique em **Criar meu personagem** de novo.",
          ephemeral: true,
        });
        return;
      }
      if (customId === VERIF_GENDER_SELECT_ID) draft.gender = interaction.values[0];
      else draft.social = interaction.values[0];
      await interaction.deferUpdate();
      return;
    }

    if (interaction.isButton() && customId === VERIF_CONTINUE_BUTTON_ID) {
      const draft = getDraft(userId);
      if (!draft?.origin || !draft.name || !draft.age) {
        await interaction.reply({
          content: "⌛ Sessão expirada. Clique em **Criar meu personagem** de novo.",
          ephemeral: true,
        });
        return;
      }
      if (!draft.gender || !draft.social) {
        await interaction.reply({
          content: "❗ Escolha o **gênero** e a **classe social** antes de continuar.",
          ephemeral: true,
        });
        return;
      }
      await interaction.update(buildReviewStep(draft));
      return;
    }

    // ----- Passo 4: cancelar / confirmar -----
    if (interaction.isButton() && customId === VERIF_CANCEL_BUTTON_ID) {
      fichaDrafts.delete(userId);
      await interaction.update({
        content: "✖️ Cadastro cancelado. Você pode recomeçar quando quiser.",
        embeds: [],
        components: [],
      });
      return;
    }

    if (interaction.isButton() && customId === VERIF_CONFIRM_BUTTON_ID) {
      const draft = getDraft(userId);
      if (
        !draft?.origin || !draft.name || !draft.age || !draft.birthYear ||
        !draft.gender || !draft.social
      ) {
        await interaction.reply({
          content: "⌛ Sessão expirada. Clique em **Criar meu personagem** de novo.",
          ephemeral: true,
        });
        return;
      }
      if (fichaInProgress.has(userId)) {
        await interaction.reply({
          content: "⏳ Você já está enviando uma ficha. Termine pela thread aberta.",
          ephemeral: true,
        });
        return;
      }
      if (!interaction.channel || interaction.channel.type !== ChannelType.GuildText) {
        await interaction.reply({
          content: "❗ Use o botão no canal de verificação.",
          ephemeral: true,
        });
        return;
      }

      let owner = member;
      if (draft.targetId) {
        const target = await interaction.guild.members.fetch(draft.targetId).catch(() => null);
        if (!target) {
          await interaction.reply({ content: "❗ Esse usuário saiu do servidor.", ephemeral: true });
          return;
        }
        owner = target;
      }

      fichaInProgress.add(userId);
      await interaction.deferUpdate();
      try {
        await collectPhotoAndSubmit(interaction, interaction.channel as TextChannel, owner, draft);
      } finally {
        fichaInProgress.delete(userId);
      }
      return;
    }
  } catch (error) {
    console.error("Erro na verificação:", error);
    if (interaction.isRepliable()) {
      const payload = {
        content: "❌ Ocorreu um erro. Tente novamente em instantes.",
        ephemeral: true,
      };
      if (interaction.replied || interaction.deferred) {
        await interaction.followUp(payload).catch(() => null);
      } else {
        await interaction.reply(payload).catch(() => null);
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Whitelist: a staff aprova (definindo os cargos) ou recusa a ficha
// ---------------------------------------------------------------------------
const GENDER_ROLES = [
  { value: "masculino", label: "Masculino", roleId: "1580718016621183208" },
  { value: "feminino", label: "Feminino", roleId: "1580717574327636058" },
];
const AGE_ROLES = [
  { value: "crianca", label: "Criança (0 a 11 anos)", roleId: "1580718272234520756" },
  { value: "adolescente", label: "Adolescente (12 a 17 anos)", roleId: "1580718365880877179" },
  { value: "adulto", label: "Adulto (18 a 49 anos)", roleId: "1580718572139978792" },
];
const NATIONALITY_ROLES = [
  { value: "brasil", label: "Brasil", roleId: "1580719598221795409" },
  { value: "portugal", label: "Portugal", roleId: "1580719444332650528" },
];
const INITIAL_SCORE = 100;

interface ApprovalState {
  gender?: string;
  age?: string;
  nationality?: string;
  whitelistMessageId?: string;
}
const approvalStates = new Map<string, ApprovalState>(); // chave: "<staffId>:<usuarioId>"

// Sugestão pela idade do personagem (a faixa "18 a 49" também cobre 50+, que não tem cargo próprio)
function suggestAgeRole(age: number): string {
  if (age < 12) return "crianca";
  if (age < 18) return "adolescente";
  return "adulto";
}

function buildWhitelistButtons(userId: string): ActionRowBuilder<ButtonBuilder> {
  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(`rcbr_wl_approve:${userId}`)
      .setLabel("Aprovar e definir cargos")
      .setEmoji("✅")
      .setStyle(ButtonStyle.Success),
    new ButtonBuilder()
      .setCustomId(`rcbr_wl_refuse:${userId}`)
      .setLabel("Recusar")
      .setEmoji("❌")
      .setStyle(ButtonStyle.Danger)
  );
}

function getPendingApplication(
  userId: string
): { record: UserRecord; application: Application } | null {
  const record = getRecord(userId);
  const application = record?.application as Application | undefined;
  if (!record || !application || application.status !== "pending") return null;
  return { record, application };
}

function buildApprovalPanel(
  userId: string,
  state: ApprovalState
): { content: string; components: ActionRowBuilder<StringSelectMenuBuilder | ButtonBuilder>[] } {
  const makeSelect = (
    id: string,
    placeholder: string,
    options: { value: string; label: string }[],
    selected?: string
  ) =>
    new StringSelectMenuBuilder()
      .setCustomId(`${id}:${userId}`)
      .setPlaceholder(placeholder)
      .addOptions(
        options.map((o) => ({ label: o.label, value: o.value, default: o.value === selected }))
      );

  const row = (c: StringSelectMenuBuilder | ButtonBuilder) =>
    new ActionRowBuilder<StringSelectMenuBuilder | ButtonBuilder>().addComponents(c);

  return {
    content:
      `**Aprovar ficha de <@${userId}>**\n` +
      "Confira os cargos (gênero e idade já vêm sugeridos pela ficha), escolha a **nacionalidade** e confirme.",
    components: [
      row(makeSelect("rcbr_wl_gender", "Gênero", GENDER_ROLES, state.gender)),
      row(makeSelect("rcbr_wl_age", "Faixa de idade", AGE_ROLES, state.age)),
      row(makeSelect("rcbr_wl_nationality", "Nacionalidade", NATIONALITY_ROLES, state.nationality)),
      row(
        new ButtonBuilder()
          .setCustomId(`rcbr_wl_confirm:${userId}`)
          .setLabel("Confirmar aprovação")
          .setStyle(ButtonStyle.Success)
      ),
    ],
  };
}

async function sendDm(user: User, embed: EmbedBuilder): Promise<boolean> {
  return user
    .send({ embeds: [embed] })
    .then(() => true)
    .catch(() => false);
}

async function sendLogEmbed(guild: Guild, embed: EmbedBuilder): Promise<void> {
  if (!TICKET_LOGS_CHANNEL_ID) return;
  try {
    const logChannel = await guild.channels.fetch(TICKET_LOGS_CHANNEL_ID).catch(() => null);
    if (!logChannel || !logChannel.isTextBased()) return;
    await (logChannel as TextChannel).send({ embeds: [embed] });
  } catch (error) {
    console.error("Erro ao enviar log:", error);
  }
}

// Atualiza a mensagem da ficha no canal da whitelist (cor, rodapé e remove os botões)
async function markFichaMessage(
  guild: Guild,
  messageId: string | undefined,
  color: number,
  footer: string
): Promise<void> {
  if (!messageId) return;
  try {
    const channel = await guild.channels.fetch(WHITELIST_CHANNEL_ID).catch(() => null);
    if (!channel || !channel.isTextBased()) return;
    const msg = await (channel as TextChannel).messages.fetch(messageId);
    const base = msg.embeds[0];
    if (!base) return;
    const embed = EmbedBuilder.from(base).setColor(color).setFooter({ text: footer });
    // Mantém a foto dentro do embed: sem isso o Discord mostra o anexo também fora dele
    const photo = msg.attachments.first();
    if (photo) embed.setImage(`attachment://${photo.name}`);
    await msg.edit({ embeds: [embed], components: [] });
  } catch (error) {
    console.error("Erro ao atualizar a mensagem da ficha:", error);
  }
}

async function handleWhitelistInteraction(interaction: Interaction): Promise<void> {
  const customId =
    interaction.isButton() || interaction.isStringSelectMenu() || interaction.isModalSubmit()
      ? interaction.customId
      : "";
  if (!customId.startsWith("rcbr_wl_")) return;
  if (!interaction.guild || !interaction.member || !interaction.isRepliable()) return;

  const guild = interaction.guild;
  const staff = interaction.member as GuildMember;
  const [action, targetId] = customId.split(":");
  const stateKey = `${staff.id}:${targetId}`;

  try {
    if (!isStaffMember(staff)) {
      await interaction.reply({ content: "❗ Apenas a staff pode analisar fichas.", ephemeral: true });
      return;
    }

    // ----- Botão "Aprovar": abre o painel de cargos -----
    if (interaction.isButton() && action === "rcbr_wl_approve") {
      const pending = getPendingApplication(targetId);
      if (!pending) {
        await interaction.reply({ content: "ℹ️ Esta ficha já foi analisada.", ephemeral: true });
        return;
      }
      const state: ApprovalState = {
        gender: pending.application.gender,
        age: suggestAgeRole(pending.application.age),
        whitelistMessageId: interaction.message.id,
      };
      approvalStates.set(stateKey, state);
      await interaction.reply({ ...buildApprovalPanel(targetId, state), ephemeral: true });
      return;
    }

    // ----- Menus de cargo -----
    if (
      interaction.isStringSelectMenu() &&
      (action === "rcbr_wl_gender" || action === "rcbr_wl_age" || action === "rcbr_wl_nationality")
    ) {
      const state = approvalStates.get(stateKey);
      if (!state) {
        await interaction.reply({
          content: "⌛ Sessão expirada. Clique em **Aprovar** de novo na ficha.",
          ephemeral: true,
        });
        return;
      }
      const value = interaction.values[0];
      if (action === "rcbr_wl_gender") state.gender = value;
      else if (action === "rcbr_wl_age") state.age = value;
      else state.nationality = value;
      await interaction.deferUpdate();
      return;
    }

    // ----- Confirmar aprovação -----
    if (interaction.isButton() && action === "rcbr_wl_confirm") {
      const state = approvalStates.get(stateKey);
      if (!state) {
        await interaction.reply({
          content: "⌛ Sessão expirada. Clique em **Aprovar** de novo na ficha.",
          ephemeral: true,
        });
        return;
      }
      if (!state.gender || !state.age || !state.nationality) {
        await interaction.reply({
          content: "❗ Escolha **gênero, faixa de idade e nacionalidade** antes de confirmar.",
          ephemeral: true,
        });
        return;
      }
      const pending = getPendingApplication(targetId);
      if (!pending) {
        await interaction.reply({ content: "ℹ️ Esta ficha já foi analisada.", ephemeral: true });
        return;
      }
      const target = await guild.members.fetch(targetId).catch(() => null);
      if (!target) {
        await interaction.reply({
          content: "❗ Este usuário não está mais no servidor. Recuse a ficha ou apague com `!resetficha`.",
          ephemeral: true,
        });
        return;
      }

      await interaction.deferUpdate();

      const genderRole = GENDER_ROLES.find((r) => r.value === state.gender)!;
      const ageRole = AGE_ROLES.find((r) => r.value === state.age)!;
      const nationalityRole = NATIONALITY_ROLES.find((r) => r.value === state.nationality)!;
      const addIds = [genderRole.roleId, ageRole.roleId, nationalityRole.roleId, CITIZEN_ROLE_ID];

      // remove cargos de gênero/idade/nacionalidade que sobraram e o cargo de Desconhecido
      const removeIds = [...GENDER_ROLES, ...AGE_ROLES, ...NATIONALITY_ROLES]
        .map((r) => r.roleId)
        .filter((id) => !addIds.includes(id) && target.roles.cache.has(id));
      if (target.roles.cache.has(UNKNOWN_ROLE_ID)) removeIds.push(UNKNOWN_ROLE_ID);

      try {
        await target.roles.add(addIds, `Ficha aprovada por ${staff.user.tag}`);
        if (removeIds.length > 0) {
          await target.roles.remove(removeIds, `Ficha aprovada por ${staff.user.tag}`);
        }
      } catch (error) {
        console.error("Erro ao aplicar cargos da aprovação:", error);
        await interaction.editReply({
          content: "❌ Não consegui aplicar os cargos. Verifique se o cargo do bot está acima dos cargos de cidadania. A ficha continua pendente.",
          components: [],
        });
        return;
      }

      const { record, application } = pending;
      const nicknameOk = await target
        .setNickname(application.name.slice(0, 32), "Ficha de cidadania aprovada")
        .then(() => true)
        .catch(() => false);

      application.status = "approved";
      application.approvedBy = staff.id;
      application.approvedAt = new Date().toISOString();
      record.application = application;
      record.character = {
        name: application.name,
        origin: application.origin,
        gender: application.gender,
        social: application.social,
        family: application.family,
        birth: application.birth,
        nationality: nationalityRole.label,
      };
      if (typeof record.score !== "number") record.score = INITIAL_SCORE;

      try {
        await saveRecord(record);
      } catch (error) {
        console.error("Erro ao salvar aprovação:", error);
        await interaction.editReply({
          content: "⚠️ Os cargos foram aplicados, mas **não consegui salvar no banco**. Clique em Aprovar de novo na ficha para tentar outra vez.",
          components: [],
        });
        application.status = "pending";
        return;
      }

      const dmSent = await sendDm(
        target.user,
        new EmbedBuilder()
          .setColor(0x22c55e)
          .setTitle("✅ Whitelist aprovada!")
          .setDescription(
            `Parabéns, **${application.name}**! Sua ficha foi aprovada pela staff de **${guild.name}**.\n` +
              "Você já pode jogar com a galera do RP. Bom jogo!"
          )
          .setTimestamp()
      );

      await markFichaMessage(
        guild,
        state.whitelistMessageId ?? application.whitelistMessageId,
        0x22c55e,
        `✅ Aprovada por ${staff.user.tag}`
      );

      await sendLogEmbed(
        guild,
        new EmbedBuilder()
          .setColor(0x22c55e)
          .setTitle("✅ Ficha aprovada")
          .addFields(
            { name: "Usuário", value: `<@${targetId}>`, inline: true },
            { name: "Personagem", value: application.name, inline: true },
            { name: "Aprovada por", value: `<@${staff.id}>`, inline: true }
          )
          .setTimestamp()
      );

      approvalStates.delete(stateKey);
      await interaction.editReply({
        content:
          `✅ <@${targetId}> aprovado como **${application.name}**.\n` +
          `• Cargos aplicados e Desconhecido removido\n` +
          `• Apelido: ${nicknameOk ? "alterado ✅" : "⚠️ não consegui alterar (cargo acima do bot ou dono do servidor)"}\n` +
          `• Mensagem no privado: ${dmSent ? "enviada ✅" : "⚠️ DM fechada"}`,
        components: [],
      });
      return;
    }

    // ----- Botão "Recusar": pede o motivo -----
    if (interaction.isButton() && action === "rcbr_wl_refuse") {
      if (!getPendingApplication(targetId)) {
        await interaction.reply({ content: "ℹ️ Esta ficha já foi analisada.", ephemeral: true });
        return;
      }
      const reason = new TextInputBuilder()
        .setCustomId("reason")
        .setLabel("Motivo da recusa")
        .setStyle(TextInputStyle.Paragraph)
        .setMinLength(5)
        .setMaxLength(300)
        .setRequired(true);
      await interaction.showModal(
        new ModalBuilder()
          .setCustomId(`rcbr_wl_refuse_modal:${targetId}`)
          .setTitle("Recusar ficha")
          .addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(reason))
      );
      return;
    }

    // ----- Motivo da recusa enviado -----
    if (interaction.isModalSubmit() && action === "rcbr_wl_refuse_modal") {
      const pending = getPendingApplication(targetId);
      if (!pending) {
        await interaction.reply({ content: "ℹ️ Esta ficha já foi analisada.", ephemeral: true });
        return;
      }
      const reason = interaction.fields.getTextInputValue("reason").trim();
      const { record, application } = pending;

      application.status = "refused";
      application.refusedBy = staff.id;
      application.refusedAt = new Date().toISOString();
      application.refusedReason = reason;
      record.application = application;

      try {
        await saveRecord(record);
      } catch (error) {
        console.error("Erro ao salvar recusa:", error);
        application.status = "pending";
        await interaction.reply({
          content: "❌ Não consegui salvar no banco. Tente de novo.",
          ephemeral: true,
        });
        return;
      }

      const targetUser = await client.users.fetch(targetId).catch(() => null);
      const dmSent = targetUser
        ? await sendDm(
            targetUser,
            new EmbedBuilder()
              .setColor(0xdc2626)
              .setTitle("❌ Ficha recusada")
              .setDescription(
                `Sua ficha de cidadania em **${guild.name}** foi recusada pela staff.\n\n` +
                  `**Motivo:** ${reason}\n\n` +
                  "Você pode corrigir e preencher uma nova ficha no canal de verificação."
              )
              .setTimestamp()
          )
        : false;

      await markFichaMessage(
        guild,
        application.whitelistMessageId,
        0xdc2626,
        `❌ Recusada por ${staff.user.tag}: ${reason}`.slice(0, 2048)
      );

      await sendLogEmbed(
        guild,
        new EmbedBuilder()
          .setColor(0xdc2626)
          .setTitle("❌ Ficha recusada")
          .addFields(
            { name: "Usuário", value: `<@${targetId}>`, inline: true },
            { name: "Personagem", value: application.name, inline: true },
            { name: "Recusada por", value: `<@${staff.id}>`, inline: true },
            { name: "Motivo", value: reason }
          )
          .setTimestamp()
      );

      await interaction.reply({
        content:
          `❌ Ficha de <@${targetId}> recusada.\n` +
          `• Mensagem no privado: ${dmSent ? "enviada ✅" : "⚠️ DM fechada"}`,
        ephemeral: true,
      });
      return;
    }
  } catch (error) {
    console.error("Erro na análise de ficha:", error);
    if (interaction.replied || interaction.deferred) {
      await interaction
        .followUp({ content: "❌ Ocorreu um erro. Tente novamente.", ephemeral: true })
        .catch(() => null);
    } else {
      await interaction
        .reply({ content: "❌ Ocorreu um erro. Tente novamente.", ephemeral: true })
        .catch(() => null);
    }
  }
}

// ---------------------------------------------------------------------------
// Sistema de punições: advertências, pontos e sanções automáticas
// ---------------------------------------------------------------------------
const WARNINGS_CHANNEL_ID = env.WARNINGS_CHANNEL_ID || "1582070424332935358";
const DAY_MS = 24 * 60 * 60 * 1000;
const WARNING_EXPIRY_MS = 30 * DAY_MS;
const MAX_WARNING_PHOTOS = 4;
const ADV_DRAFT_TTL_MS = 30 * 60 * 1000;

type WarningCategory = 1 | 2 | 3;
type WarningAction = "none" | "timeout" | "kick" | "ban";

const CATEGORY_INFO: Record<WarningCategory, { name: string; points: number[] }> = {
  1: { name: "Ética e Respeito", points: [5, 10, 30] },
  2: { name: "Quebra de Regras do Servidor", points: [10, 25, 50] },
  3: { name: "Gravíssima", points: [] },
};

interface Strike {
  count: number;
  lastAt: string;
}

interface HistoryEntry {
  at: string;
  category: WarningCategory;
  level: number;
  points: number;
  scoreAfter: number;
  by: string;
  description: string;
  photos: number;
  action: WarningAction;
}

interface WarningPlan {
  category: WarningCategory;
  level: number; // 1º, 2º ou 3º aviso (0 na categoria 3)
  points: number;
  scoreBefore: number;
  scoreAfter: number;
  action: WarningAction;
  secondChanceViolation: boolean;
  newStrikeCount: number;
}

function scoreOf(record?: UserRecord): number {
  return typeof record?.score === "number" ? record.score : INITIAL_SCORE;
}

// Calcula o que acontece com uma nova advertência, sem alterar nada
function planWarning(record: UserRecord | undefined, category: WarningCategory): WarningPlan {
  const scoreBefore = scoreOf(record);
  const secondChanceViolation = Boolean(record?.secondChance);

  if (category === 3) {
    return {
      category,
      level: 0,
      points: 0,
      scoreBefore,
      scoreAfter: scoreBefore,
      action: "ban",
      secondChanceViolation,
      newStrikeCount: 0,
    };
  }

  const strikes = (record?.strikes ?? {}) as Record<string, Strike>;
  const strike = strikes[String(category)];
  const expired = !strike || Date.now() - Date.parse(strike.lastAt) > WARNING_EXPIRY_MS;
  const previousCount = expired ? 0 : strike.count;
  const newStrikeCount = previousCount + 1;
  // do 3º aviso em diante a punição do 3º nível se repete
  const level = Math.min(newStrikeCount, 3);
  const points = CATEGORY_INFO[category].points[level - 1];
  const scoreAfter = Math.max(0, scoreBefore - points);

  let action: WarningAction = "none";
  if (secondChanceViolation) action = "ban";
  else if (scoreAfter <= 0) action = "kick";
  else if (category === 1 && level >= 3) action = "timeout";

  return {
    category,
    level,
    points,
    scoreBefore,
    scoreAfter,
    action,
    secondChanceViolation,
    newStrikeCount,
  };
}

function describeAction(plan: WarningPlan): string {
  if (plan.secondChanceViolation) return "🔨 Banimento permanente (reincidência durante a segunda chance)";
  if (plan.action === "ban") return "🔨 Banimento permanente";
  if (plan.action === "kick") return "👢 Expulsão automática (pontos zerados)";
  if (plan.action === "timeout") return "🔇 Timeout de 24 horas (sem interagir nos canais)";
  return "Apenas advertência e perda de pontos";
}

function levelLabel(plan: WarningPlan): string {
  return plan.category === 3 ? "Punição única" : `${plan.level}º aviso`;
}

// Retorna o motivo pelo qual o executor não pode punir o alvo, ou null se pode
function punishBlockReason(guild: Guild, executor: GuildMember, target: GuildMember): string | null {
  if (target.id === executor.id) return "Você não pode aplicar uma advertência em si mesmo.";
  if (target.user.bot || target.id === client.user?.id) return "Não é possível advertir um bot.";
  if (target.id === guild.ownerId) return "Não é possível advertir o dono do servidor.";
  if (
    guild.ownerId !== executor.id &&
    target.roles.highest.position >= executor.roles.highest.position
  ) {
    return "Você não pode advertir alguém com cargo igual ou superior ao seu.";
  }
  return null;
}

function actionFeasible(target: GuildMember, action: WarningAction): boolean {
  if (action === "ban") return target.bannable;
  if (action === "kick") return target.kickable;
  if (action === "timeout") return target.moderatable;
  return true;
}

async function applyWarning(params: {
  guild: Guild;
  target: GuildMember;
  executor: User;
  category: WarningCategory;
  description: string;
  photos: { name: string; buffer: Buffer }[];
}): Promise<{ plan: WarningPlan; dmSent: boolean }> {
  const { guild, target, executor, category, description, photos } = params;

  // Trabalha numa cópia: a memória só muda quando a gravação no banco der certo
  const existing = getRecord(target.id);
  const record: UserRecord = existing ? structuredClone(existing) : { userId: target.id };
  const plan = planWarning(record, category);
  if (!actionFeasible(target, plan.action)) {
    throw new Error("ACTION_NOT_FEASIBLE");
  }

  const now = new Date().toISOString();

  // 1) Atualiza e salva o registro primeiro: se o banco falhar, nada é aplicado
  record.score = plan.scoreAfter;
  record.lastWarningAt = now;
  if (category !== 3) {
    const strikes = (record.strikes ?? {}) as Record<string, Strike>;
    strikes[String(category)] = { count: plan.newStrikeCount, lastAt: now };
    record.strikes = strikes;
  }
  const history = (Array.isArray(record.history) ? record.history : []) as HistoryEntry[];
  history.push({
    at: now,
    category,
    level: plan.level,
    points: plan.points,
    scoreAfter: plan.scoreAfter,
    by: executor.id,
    description,
    photos: photos.length,
    action: plan.action,
  });
  record.history = history;
  if (plan.action === "ban") record.status = "banned";
  else if (plan.action === "kick") record.status = "expelled";
  if (plan.action === "ban" || plan.action === "kick") delete record.secondChance;
  await saveRecord(record);

  // 2) Mensagem no privado (antes da punição, pois depois pode não ser possível enviar)
  const dmTitle =
    plan.action === "ban"
      ? "🔨 Você foi banido(a)"
      : plan.action === "kick"
        ? "👢 Você foi expulso(a)"
        : "⚠️ Você recebeu uma advertência";
  const dmEmbed = new EmbedBuilder()
    .setColor(plan.action === "none" ? 0xf59e0b : 0xdc2626)
    .setTitle(dmTitle)
    .setDescription(`Servidor: **${guild.name}**`)
    .addFields(
      { name: "Categoria", value: `${category} — ${CATEGORY_INFO[category].name}`, inline: true },
      { name: "Aviso", value: levelLabel(plan), inline: true },
      { name: "Motivo", value: description },
      { name: "Pontos perdidos", value: `-${plan.points}`, inline: true },
      { name: "Pontos atuais", value: `${plan.scoreAfter}/${INITIAL_SCORE}`, inline: true }
    )
    .setTimestamp();
  if (plan.action !== "none") dmEmbed.addFields({ name: "Punição", value: describeAction(plan) });
  if (plan.action === "kick") {
    dmEmbed.addFields({
      name: "E agora?",
      value: "Você pode voltar ao servidor e abrir um ticket para pedir uma segunda chance.",
    });
  }
  const dmSent = await sendDm(target.user, dmEmbed);

  // 3) Aplica a punição automática
  const auditReason = `Advertência cat. ${category} por ${executor.tag}`.slice(0, 500);
  let actionFailed = false;
  try {
    if (plan.action === "ban") await guild.members.ban(target.id, { reason: auditReason });
    else if (plan.action === "kick") await target.kick(auditReason);
    else if (plan.action === "timeout") await target.timeout(DAY_MS, auditReason);
  } catch (error) {
    actionFailed = true;
    console.error("Erro ao aplicar a punição automática:", error);
  }

  // 4) Mensagem pública no canal de advertências
  try {
    const channel = await guild.channels.fetch(WARNINGS_CHANNEL_ID).catch(() => null);
    if (channel && channel.isTextBased()) {
      const publicEmbed = new EmbedBuilder()
        .setColor(plan.action === "none" ? 0xf59e0b : 0xdc2626)
        .setTitle("⚠️ Advertência aplicada")
        .setDescription(`<@${target.id}> recebeu uma advertência.`)
        .addFields(
          { name: "Categoria", value: `${category} — ${CATEGORY_INFO[category].name}`, inline: true },
          { name: "Aviso", value: levelLabel(plan), inline: true },
          { name: "Motivo", value: description },
          { name: "Pontos perdidos", value: `-${plan.points}`, inline: true },
          { name: "Pontos atuais", value: `${plan.scoreAfter}/${INITIAL_SCORE}`, inline: true }
        )
        .setTimestamp();
      if (plan.action !== "none") publicEmbed.addFields({ name: "Punição", value: describeAction(plan) });
      await (channel as TextChannel).send({
        content: `<@${target.id}>`,
        embeds: [publicEmbed],
      });
    }
  } catch (error) {
    console.error("Erro ao postar no canal de advertências:", error);
  }

  // 5) Log da staff, com as provas anexadas
  try {
    const logChannel = await guild.channels.fetch(TICKET_LOGS_CHANNEL_ID).catch(() => null);
    if (logChannel && logChannel.isTextBased()) {
      const logEmbed = new EmbedBuilder()
        .setColor(plan.action === "none" ? 0xf59e0b : 0xdc2626)
        .setTitle("⚠️ Advertência registrada")
        .addFields(
          { name: "Usuário", value: `<@${target.id}> (${target.user.tag})`, inline: true },
          { name: "Aplicada por", value: `<@${executor.id}>`, inline: true },
          { name: "Categoria", value: `${category} — ${CATEGORY_INFO[category].name}`, inline: true },
          { name: "Aviso", value: levelLabel(plan), inline: true },
          { name: "Pontos", value: `${plan.scoreBefore} → ${plan.scoreAfter} (-${plan.points})`, inline: true },
          {
            name: "Punição",
            value: describeAction(plan) + (actionFailed ? "\n⚠️ **A punição automática FALHOU. Aplique manualmente.**" : ""),
          },
          { name: "Motivo", value: description },
          {
            name: "Mensagem no privado",
            value: dmSent ? "✅ Enviada" : "❌ DM fechada",
            inline: true,
          },
          { name: "Provas", value: photos.length ? `${photos.length} anexo(s) abaixo` : "Nenhuma", inline: true }
        )
        .setTimestamp();
      await (logChannel as TextChannel).send({
        embeds: [logEmbed],
        ...(photos.length
          ? { files: photos.map((p) => new AttachmentBuilder(p.buffer, { name: p.name })) }
          : {}),
      });
      if (plan.action === "kick") {
        await (logChannel as TextChannel).send(
          `🚨 <@${target.id}> **zerou os pontos** e foi expulso automaticamente.`
        );
      }
    }
  } catch (error) {
    console.error("Erro ao registrar advertência nos logs:", error);
  }

  return { plan, dmSent };
}

interface AdvDraft {
  createdAt: number;
  targetId?: string;
  category?: WarningCategory;
  description?: string;
}
const advDrafts = new Map<string, AdvDraft>(); // chave: id da staff
const advInProgress = new Set<string>();

const ADV_START_BUTTON_ID = "rcbr_adv_start";
const ADV_USER_SELECT_ID = "rcbr_adv_user";
const ADV_CATEGORY_SELECT_ID = "rcbr_adv_cat";
const ADV_NEXT_BUTTON_ID = "rcbr_adv_next";
const ADV_MODAL_ID = "rcbr_adv_modal";
const ADV_CONFIRM_BUTTON_ID = "rcbr_adv_confirm";
const ADV_CANCEL_BUTTON_ID = "rcbr_adv_cancel";

function getAdvDraft(staffId: string): AdvDraft | undefined {
  const draft = advDrafts.get(staffId);
  if (draft && Date.now() - draft.createdAt > ADV_DRAFT_TTL_MS) {
    advDrafts.delete(staffId);
    return undefined;
  }
  return draft;
}

function buildAdvPanel(): { embeds: EmbedBuilder[]; components: ActionRowBuilder<ButtonBuilder>[] } {
  const embed = new EmbedBuilder()
    .setColor(0xf59e0b)
    .setTitle("⚠️ Aplicar advertência")
    .setDescription(
      "Clique no botão para abrir o formulário de advertência.\n\n" +
        "Você vai informar: **usuário**, **categoria**, **descrição** e as **fotos** de prova (até 4).\n" +
        "Só a staff consegue usar este botão."
    )
    .setFooter({ text: "RC Brasil RP · Sistema de Punições" });
  const button = new ButtonBuilder()
    .setCustomId(ADV_START_BUTTON_ID)
    .setLabel("Preencher advertência")
    .setEmoji("⚠️")
    .setStyle(ButtonStyle.Danger);
  return { embeds: [embed], components: [new ActionRowBuilder<ButtonBuilder>().addComponents(button)] };
}

function buildAdvStep1(draft: AdvDraft): {
  content: string;
  components: ActionRowBuilder<UserSelectMenuBuilder | StringSelectMenuBuilder | ButtonBuilder>[];
} {
  const user = new UserSelectMenuBuilder()
    .setCustomId(ADV_USER_SELECT_ID)
    .setPlaceholder("Usuário que levou a advertência")
    .setMinValues(1)
    .setMaxValues(1);
  if (draft.targetId) user.setDefaultUsers([draft.targetId]);

  const category = new StringSelectMenuBuilder()
    .setCustomId(ADV_CATEGORY_SELECT_ID)
    .setPlaceholder("Categoria da infração")
    .addOptions(
      ([1, 2, 3] as WarningCategory[]).map((c) => ({
        label: `Categoria ${c} — ${CATEGORY_INFO[c].name}`,
        value: String(c),
        description:
          c === 1
            ? "Falta de respeito, ofensas, provocações"
            : c === 2
              ? "Bugs, burla de sistemas, spam, alt account"
              : "Racismo, ameaças reais… (ban permanente)",
        default: draft.category === c,
      }))
    );

  const next = new ButtonBuilder()
    .setCustomId(ADV_NEXT_BUTTON_ID)
    .setLabel("Continuar")
    .setStyle(ButtonStyle.Success);

  const row = (c: UserSelectMenuBuilder | StringSelectMenuBuilder | ButtonBuilder) =>
    new ActionRowBuilder<UserSelectMenuBuilder | StringSelectMenuBuilder | ButtonBuilder>().addComponents(c);

  return {
    content: "**Advertência — passo 1:** escolha o usuário e a categoria, depois clique em **Continuar**.",
    components: [row(user), row(category), row(next)],
  };
}

async function handleWarningInteraction(interaction: Interaction): Promise<void> {
  const customId =
    interaction.isButton() ||
    interaction.isStringSelectMenu() ||
    interaction.isUserSelectMenu() ||
    interaction.isModalSubmit()
      ? interaction.customId
      : "";
  if (!customId.startsWith("rcbr_adv_")) return;
  if (!interaction.guild || !interaction.member || !interaction.isRepliable()) return;

  const guild = interaction.guild;
  const staff = interaction.member as GuildMember;
  const expired = { content: "⌛ Sessão expirada. Clique em **Preencher advertência** de novo.", ephemeral: true };

  try {
    if (!isStaffMember(staff)) {
      await interaction.reply({ content: "❗ Apenas a staff pode aplicar advertências.", ephemeral: true });
      return;
    }

    // ----- Abrir o formulário -----
    if (interaction.isButton() && customId === ADV_START_BUTTON_ID) {
      if (!dbChannel) {
        await interaction.reply({ content: "❌ Banco de dados indisponível.", ephemeral: true });
        return;
      }
      const draft: AdvDraft = { createdAt: Date.now() };
      advDrafts.set(staff.id, draft);
      await interaction.reply({ ...buildAdvStep1(draft), ephemeral: true });
      return;
    }

    // ----- Seleção de usuário / categoria -----
    if (interaction.isUserSelectMenu() && customId === ADV_USER_SELECT_ID) {
      const draft = getAdvDraft(staff.id);
      if (!draft) return void (await interaction.reply(expired));
      draft.targetId = interaction.values[0];
      await interaction.deferUpdate();
      return;
    }
    if (interaction.isStringSelectMenu() && customId === ADV_CATEGORY_SELECT_ID) {
      const draft = getAdvDraft(staff.id);
      if (!draft) return void (await interaction.reply(expired));
      draft.category = Number(interaction.values[0]) as WarningCategory;
      await interaction.deferUpdate();
      return;
    }

    // ----- Continuar -> descrição -----
    if (interaction.isButton() && customId === ADV_NEXT_BUTTON_ID) {
      const draft = getAdvDraft(staff.id);
      if (!draft) return void (await interaction.reply(expired));
      if (!draft.targetId || !draft.category) {
        await interaction.reply({ content: "❗ Escolha o **usuário** e a **categoria** primeiro.", ephemeral: true });
        return;
      }
      const description = new TextInputBuilder()
        .setCustomId("description")
        .setLabel("Descrição da infração")
        .setStyle(TextInputStyle.Paragraph)
        .setMinLength(10)
        .setMaxLength(500)
        .setRequired(true);
      if (draft.description) description.setValue(draft.description);
      await interaction.showModal(
        new ModalBuilder()
          .setCustomId(ADV_MODAL_ID)
          .setTitle("Descrição da advertência")
          .addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(description))
      );
      return;
    }

    // ----- Descrição enviada -> revisão -----
    if (interaction.isModalSubmit() && customId === ADV_MODAL_ID) {
      const draft = getAdvDraft(staff.id);
      if (!draft?.targetId || !draft.category) return void (await interaction.reply(expired));
      draft.description = interaction.fields.getTextInputValue("description").trim();

      const target = await guild.members.fetch(draft.targetId).catch(() => null);
      if (!target) {
        await interaction.reply({ content: "❗ Esse usuário não está no servidor.", ephemeral: true });
        return;
      }
      const blocked = punishBlockReason(guild, staff, target);
      if (blocked) {
        await interaction.reply({ content: `❗ ${blocked}`, ephemeral: true });
        return;
      }

      const plan = planWarning(getRecord(target.id), draft.category);
      const embed = new EmbedBuilder()
        .setColor(plan.action === "none" ? 0xf59e0b : 0xdc2626)
        .setTitle("Revise antes de aplicar")
        .addFields(
          { name: "Usuário", value: `<@${target.id}>`, inline: true },
          { name: "Categoria", value: `${draft.category} — ${CATEGORY_INFO[draft.category].name}`, inline: true },
          { name: "Aviso", value: levelLabel(plan), inline: true },
          { name: "Pontos", value: `${plan.scoreBefore} → **${plan.scoreAfter}** (-${plan.points})`, inline: true },
          { name: "Punição automática", value: describeAction(plan) },
          { name: "Descrição", value: draft.description }
        )
        .setFooter({ text: "Ao confirmar, você enviará as fotos de prova e a advertência será aplicada." });
      const confirm = new ButtonBuilder()
        .setCustomId(ADV_CONFIRM_BUTTON_ID)
        .setLabel("Confirmar e enviar provas")
        .setStyle(ButtonStyle.Danger);
      const cancel = new ButtonBuilder()
        .setCustomId(ADV_CANCEL_BUTTON_ID)
        .setLabel("Cancelar")
        .setStyle(ButtonStyle.Secondary);
      const payload = {
        content: "",
        embeds: [embed],
        components: [new ActionRowBuilder<ButtonBuilder>().addComponents(confirm, cancel)],
      };
      if (interaction.isFromMessage()) await interaction.update(payload);
      else await interaction.reply({ ...payload, ephemeral: true });
      return;
    }

    if (interaction.isButton() && customId === ADV_CANCEL_BUTTON_ID) {
      advDrafts.delete(staff.id);
      await interaction.update({ content: "✖️ Advertência cancelada.", embeds: [], components: [] });
      return;
    }

    // ----- Confirmar -> thread de provas -> aplica -----
    if (interaction.isButton() && customId === ADV_CONFIRM_BUTTON_ID) {
      const draft = getAdvDraft(staff.id);
      if (!draft?.targetId || !draft.category || !draft.description) {
        return void (await interaction.reply(expired));
      }
      if (advInProgress.has(staff.id)) {
        await interaction.reply({ content: "⏳ Você já tem uma advertência em andamento.", ephemeral: true });
        return;
      }
      if (!interaction.channel || interaction.channel.type !== ChannelType.GuildText) {
        await interaction.reply({ content: "❗ Use o painel em um canal de texto.", ephemeral: true });
        return;
      }

      const target = await guild.members.fetch(draft.targetId).catch(() => null);
      if (!target) {
        await interaction.reply({ content: "❗ Esse usuário não está mais no servidor.", ephemeral: true });
        return;
      }
      const blocked = punishBlockReason(guild, staff, target);
      if (blocked) {
        await interaction.reply({ content: `❗ ${blocked}`, ephemeral: true });
        return;
      }
      const plan = planWarning(getRecord(target.id), draft.category);
      if (!actionFeasible(target, plan.action)) {
        await interaction.reply({
          content: "❗ Não consigo aplicar a punição automática nesse usuário (o cargo dele é maior que o meu).",
          ephemeral: true,
        });
        return;
      }

      advInProgress.add(staff.id);
      await interaction.deferUpdate();
      const channel = interaction.channel as TextChannel;
      const category = draft.category;
      const description = draft.description;

      try {
        const thread = await channel.threads.create({
          name: `provas-${staff.user.username.toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 18) || "staff"}-${Date.now().toString().slice(-6)}`,
          type: ChannelType.PrivateThread,
          autoArchiveDuration: 60,
          invitable: false,
          reason: `Provas de advertência por ${staff.user.tag}`,
        });
        await thread.members.add(staff.id);
        await interaction
          .editReply({
            content: `📸 Envie as provas aqui: <#${thread.id}> (5 minutos).`,
            embeds: [],
            components: [],
          })
          .catch(() => null);
        await thread.send({
          content: `<@${staff.id}>`,
          embeds: [
            new EmbedBuilder()
              .setColor(0xf59e0b)
              .setTitle("📸 Provas da advertência")
              .setDescription(
                `Envie **até ${MAX_WARNING_PHOTOS} imagens** em **uma única mensagem** (anexadas).\n` +
                  "Se não houver provas, digite `pular`.\n" +
                  "Você tem **5 minutos**. Depois disso a advertência será aplicada."
              ),
          ],
        });

        const cleanup = (delayMs: number) => setTimeout(() => thread.delete().catch(() => null), delayMs);

        const collected = await thread.awaitMessages({
          filter: (m) =>
            m.author.id === staff.id &&
            (m.attachments.some(isImageAttachment) || m.content.trim().toLowerCase() === "pular"),
          max: 1,
          time: FICHA_PHOTO_TIMEOUT_MS,
        });
        const proofMessage = collected.first();
        if (!proofMessage) {
          await thread.send("⏰ Tempo esgotado. **Nenhuma advertência foi aplicada.**");
          cleanup(10_000);
          return;
        }

        const photos: { name: string; buffer: Buffer }[] = [];
        const images = Array.from(proofMessage.attachments.filter(isImageAttachment).values()).slice(
          0,
          MAX_WARNING_PHOTOS
        );
        for (const [index, img] of images.entries()) {
          if (img.size > MAX_PHOTO_BYTES) continue;
          const res = await fetch(img.url);
          if (!res.ok) continue;
          const ext = (img.name?.split(".").pop() ?? "png").toLowerCase().replace(/[^a-z0-9]/g, "") || "png";
          photos.push({ name: `prova-${index + 1}.${ext}`, buffer: Buffer.from(await res.arrayBuffer()) });
        }

        const result = await applyWarning({
          guild,
          target,
          executor: staff.user,
          category,
          description,
          photos,
        });
        advDrafts.delete(staff.id);

        await thread.send(
          `✅ Advertência aplicada em <@${target.id}>: ${levelLabel(result.plan)}, ` +
            `-${result.plan.points} pontos (agora ${result.plan.scoreAfter}/${INITIAL_SCORE}).\n` +
            `Mensagem no privado: ${result.dmSent ? "enviada ✅" : "⚠️ DM fechada"}`
        );
        cleanup(15_000);
      } catch (error) {
        console.error("Erro ao aplicar advertência:", error);
        await interaction
          .followUp({
            content:
              error instanceof Error && error.message === "ACTION_NOT_FEASIBLE"
                ? "❌ Não consegui aplicar a punição automática nesse usuário. Nada foi alterado."
                : "❌ Ocorreu um erro ao aplicar a advertência. Confira o `!historico` do usuário antes de tentar de novo.",
            ephemeral: true,
          })
          .catch(() => null);
      } finally {
        advInProgress.delete(staff.id);
      }
      return;
    }
  } catch (error) {
    console.error("Erro no formulário de advertência:", error);
    if (interaction.replied || interaction.deferred) {
      await interaction.followUp({ content: "❌ Ocorreu um erro. Tente novamente.", ephemeral: true }).catch(() => null);
    } else {
      await interaction.reply({ content: "❌ Ocorreu um erro. Tente novamente.", ephemeral: true }).catch(() => null);
    }
  }
}

async function handleHistory(message: Message, args: string[]): Promise<void> {
  if (!isStaffMember(message.member!)) {
    await message.reply("❗ Apenas a staff pode ver o histórico.");
    return;
  }
  const idMatch = /^<@!?(\d{17,20})>$|^(\d{17,20})$/.exec(args[0] ?? "");
  const targetId = idMatch?.[1] ?? idMatch?.[2];
  if (!targetId) {
    await message.reply("❗ Uso correto: `!historico @usuario`");
    return;
  }

  const record = getRecord(targetId);
  const history = (Array.isArray(record?.history) ? record!.history : []) as HistoryEntry[];
  if (!record || (history.length === 0 && typeof record.score !== "number")) {
    await message.reply("ℹ️ Esse usuário não tem registros.");
    return;
  }

  const strikes = (record.strikes ?? {}) as Record<string, Strike>;
  const activeStrikes = ([1, 2] as WarningCategory[])
    .map((c) => {
      const s = strikes[String(c)];
      const active = s && Date.now() - Date.parse(s.lastAt) <= WARNING_EXPIRY_MS;
      return `Cat. ${c}: **${active ? s.count : 0}**`;
    })
    .join(" · ");

  const lines = history
    .slice(-10)
    .reverse()
    .map((h) => {
      const date = new Date(h.at).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
      const level = h.category === 3 ? "ban" : `${h.level}º`;
      const desc = h.description.length > 80 ? `${h.description.slice(0, 77)}...` : h.description;
      return `**${date}** · Cat. ${h.category} (${level}) · -${h.points} → ${h.scoreAfter} · <@${h.by}>\n> ${desc}`;
    });

  const user = await client.users.fetch(targetId).catch(() => null);
  const embed = new EmbedBuilder()
    .setColor(0xf59e0b)
    .setTitle(`📚 Histórico de ${user?.tag ?? targetId}`)
    .addFields(
      { name: "Pontos", value: `${scoreOf(record)}/${INITIAL_SCORE}`, inline: true },
      { name: "Avisos ativos (30 dias)", value: activeStrikes, inline: true },
      { name: "Situação", value: record.secondChance ? "Em segunda chance" : String(record.status ?? "Normal"), inline: true }
    )
    .setDescription(lines.length ? lines.join("\n\n") : "Nenhuma advertência registrada.")
    .setFooter({ text: `Mostrando as ${Math.min(10, history.length)} mais recentes de ${history.length}` });
  await message.reply({ embeds: [embed] });
}

// ---------------------------------------------------------------------------
// Segunda chance, recuperação de pontos, timeout manual e canal de punições
// ---------------------------------------------------------------------------
const PUNISHMENTS_CHANNEL_ID = env.PUNISHMENTS_CHANNEL_ID || "1582197330524774532";
const MAX_TIMEOUT_MS = 28 * DAY_MS; // limite do Discord

// !sc <@usuario|id>: devolve ao servidor quem foi expulso por zerar os pontos, com 1 ponto
async function handleSecondChance(message: Message, args: string[]): Promise<void> {
  const guild = message.guild!;
  const staff = message.member!;
  if (!isStaffMember(staff)) {
    await message.reply("❗ Apenas a staff pode usar este comando.");
    return;
  }

  const idMatch = /^<@!?(\d{17,20})>$|^(\d{17,20})$/.exec(args[0] ?? "");
  const targetId = idMatch?.[1] ?? idMatch?.[2];
  if (!targetId) {
    await message.reply("❗ Uso correto: `!sc @usuario` ou `!sc <id>`");
    return;
  }

  const record = getRecord(targetId);
  if (!record || record.status !== "expelled") {
    await message.reply("ℹ️ Esse usuário não foi expulso por zerar os pontos, então não precisa de segunda chance.");
    return;
  }

  const member = await guild.members.fetch(targetId).catch(() => null);
  if (!member) {
    await message.reply("❗ O usuário precisa estar de volta ao servidor. Peça para ele entrar e use o comando de novo.");
    return;
  }

  // Reaplica os cargos de cidadão a partir da ficha aprovada que já está salva
  const character = record.character as
    | { name: string; gender: string; nationality: string; birth: string }
    | undefined;
  const roleIds = [CITIZEN_ROLE_ID];
  if (character) {
    const gender = GENDER_ROLES.find((r) => r.value === character.gender);
    const nationality = NATIONALITY_ROLES.find((r) => r.label === character.nationality);
    const age = ageFromBirth(character.birth);
    const ageRole = age === null ? undefined : AGE_ROLES.find((r) => r.value === suggestAgeRole(age));
    for (const role of [gender, nationality, ageRole]) if (role) roleIds.push(role.roleId);
  }

  const now = new Date().toISOString();
  const updated: UserRecord = structuredClone(record);
  updated.score = 1;
  updated.secondChance = { since: now, grantedBy: staff.id };
  updated.lastWarningAt = now;
  delete updated.status;
  try {
    await saveRecord(updated);
  } catch (error) {
    console.error("Erro ao salvar segunda chance:", error);
    await message.reply("❌ Não consegui salvar no banco. Nada foi alterado.");
    return;
  }

  let rolesOk = true;
  try {
    await member.roles.add(roleIds, `Segunda chance concedida por ${staff.user.tag}`);
    if (member.roles.cache.has(UNKNOWN_ROLE_ID)) await member.roles.remove(UNKNOWN_ROLE_ID);
  } catch (error) {
    rolesOk = false;
    console.error("Erro ao reaplicar cargos na segunda chance:", error);
  }
  const nicknameOk = character
    ? await member.setNickname(character.name.slice(0, 32)).then(() => true).catch(() => false)
    : true;

  const dmSent = await sendDm(
    member.user,
    new EmbedBuilder()
      .setColor(0xf59e0b)
      .setTitle("🔁 Segunda chance concedida")
      .setDescription(
        `A staff de **${guild.name}** aceitou você de volta.\n\n` +
          `• Você volta com **1/${INITIAL_SCORE}** ponto.\n` +
          `• Para voltar a ter ${INITIAL_SCORE} pontos, você precisa ficar **30 dias sem receber nenhuma advertência**.\n` +
          "• **Qualquer advertência durante esse período resulta em banimento permanente.**"
      )
      .setTimestamp()
  );

  await sendLogEmbed(
    guild,
    new EmbedBuilder()
      .setColor(0xf59e0b)
      .setTitle("🔁 Segunda chance concedida")
      .addFields(
        { name: "Usuário", value: `<@${targetId}>`, inline: true },
        { name: "Concedida por", value: `<@${staff.id}>`, inline: true },
        { name: "Pontos", value: `1/${INITIAL_SCORE}`, inline: true },
        { name: "Mensagem no privado", value: dmSent ? "✅ Enviada" : "❌ DM fechada", inline: true }
      )
      .setTimestamp()
  );

  await message.reply(
    `✅ Segunda chance concedida a <@${targetId}> (1/${INITIAL_SCORE} ponto).\n` +
      (character
        ? `• Cargos de cidadão: ${rolesOk ? "reaplicados ✅" : "⚠️ falhou, aplique manualmente"}\n• Apelido: ${nicknameOk ? "restaurado ✅" : "⚠️ não consegui alterar"}\n`
        : "• ⚠️ Não há ficha salva: dei só o cargo de Cidadão, defina os outros cargos manualmente.\n") +
      `• Mensagem no privado: ${dmSent ? "enviada ✅" : "⚠️ DM fechada"}`
  );
}

// Quem passa 30 dias sem advertência volta a ter 100 pontos (roda de hora em hora)
async function restoreExpiredScores(clientInstance: Client): Promise<void> {
  const guild = clientInstance.guilds.cache.first();
  for (const record of getAllRecords()) {
    if (typeof record.score !== "number" || record.score >= INITIAL_SCORE) continue;
    if (record.status) continue; // expulso/banido não recupera sozinho

    const secondChance = record.secondChance as { since: string } | undefined;
    const reference = Math.max(
      Date.parse(String(record.lastWarningAt ?? "")) || 0,
      secondChance ? Date.parse(secondChance.since) || 0 : 0
    );
    if (!reference || Date.now() - reference < WARNING_EXPIRY_MS) continue;

    const updated: UserRecord = structuredClone(record);
    updated.score = INITIAL_SCORE;
    delete updated.secondChance;
    try {
      await saveRecord(updated);
    } catch (error) {
      console.error(`Erro ao restaurar pontos de ${record.userId}:`, error);
      continue;
    }

    const user = await clientInstance.users.fetch(record.userId).catch(() => null);
    if (user) {
      await sendDm(
        user,
        new EmbedBuilder()
          .setColor(0x22c55e)
          .setTitle("✅ Pontos restaurados")
          .setDescription(
            `Você ficou 30 dias sem advertências em **${guild?.name ?? "RC Brasil"}**. ` +
              `Seus pontos voltaram para **${INITIAL_SCORE}/${INITIAL_SCORE}**.`
          )
          .setTimestamp()
      );
    }
    if (guild) {
      await sendLogEmbed(
        guild,
        new EmbedBuilder()
          .setColor(0x22c55e)
          .setTitle("✅ Pontos restaurados")
          .setDescription(`<@${record.userId}> ficou 30 dias sem advertências e voltou a ${INITIAL_SCORE}/${INITIAL_SCORE}.`)
          .setTimestamp()
      );
    }
  }
}

function parseDuration(text: string): number | null {
  const match = /^(\d{1,3})(m|h|d)$/i.exec(text);
  if (!match) return null;
  const unit = match[2].toLowerCase() === "m" ? 60_000 : match[2].toLowerCase() === "h" ? 3_600_000 : DAY_MS;
  const ms = Number(match[1]) * unit;
  return ms > 0 && ms <= MAX_TIMEOUT_MS ? ms : null;
}

function formatDuration(ms: number): string {
  if (ms % DAY_MS === 0) return `${ms / DAY_MS} dia(s)`;
  if (ms % 3_600_000 === 0) return `${ms / 3_600_000} hora(s)`;
  return `${ms / 60_000} minuto(s)`;
}

// !timeout @usuario <tempo: 30m | 2h | 1d> "motivo"   e   !untimeout @usuario
async function handleTimeout(message: Message, command: "timeout" | "untimeout", args: string[]): Promise<void> {
  const guild = message.guild!;
  const executor = message.member!;
  const channel = message.channel as TextChannel;
  const tempReply = async (text: string) => {
    const reply = await channel.send(text);
    setTimeout(() => reply.delete().catch(() => null), 6000);
  };

  if (!isStaffMember(executor)) {
    await tempReply("❗ Apenas a staff pode usar este comando.");
    return;
  }

  const idMatch = /^<@!?(\d{17,20})>$|^(\d{17,20})$/.exec(args[0] ?? "");
  const targetId = idMatch?.[1] ?? idMatch?.[2];
  const target = targetId ? await guild.members.fetch(targetId).catch(() => null) : null;

  if (command === "untimeout") {
    if (!target) {
      await tempReply("❗ Uso correto: `!untimeout @usuario` (o usuário precisa estar no servidor).");
      return;
    }
    if (!target.isCommunicationDisabled()) {
      await tempReply("ℹ️ Esse usuário não está em timeout.");
      return;
    }
    await target.timeout(null, `Timeout removido por ${message.author.tag}`).catch(() => null);
    await message.reply(`✅ Timeout de <@${target.id}> removido.`);
    return;
  }

  const duration = args[1] ? parseDuration(args[1]) : null;
  const reason = args.slice(2).join(" ").replace(/^["“”']+|["“”']+$/g, "").trim();
  if (!target || !duration || !reason) {
    await tempReply('❗ Uso correto: `!timeout @usuario 30m "motivo"` (tempo: `30m`, `2h` ou `1d`, no máximo 28 dias).');
    return;
  }
  if (reason.length > 500) {
    await tempReply("❗ O motivo pode ter no máximo 500 caracteres.");
    return;
  }
  const blocked = punishBlockReason(guild, executor, target);
  if (blocked) {
    await tempReply(`❗ ${blocked}`);
    return;
  }
  if (!target.moderatable) {
    await tempReply("❗ Eu não consigo aplicar timeout nesse usuário (o cargo dele é maior que o meu).");
    return;
  }

  try {
    await target.timeout(duration, `${reason} | por ${message.author.tag}`.slice(0, 500));
  } catch (error) {
    console.error("Erro ao aplicar timeout:", error);
    await tempReply("❌ Não foi possível aplicar o timeout.");
    return;
  }

  const dmSent = await sendDm(
    target.user,
    new EmbedBuilder()
      .setColor(0xdc2626)
      .setTitle("🔇 Você recebeu um timeout")
      .setDescription(`Você não poderá interagir em **${guild.name}** por **${formatDuration(duration)}**.`)
      .addFields({ name: "Motivo", value: reason })
      .setTimestamp()
  );
  await sendLogEmbed(
    guild,
    new EmbedBuilder()
      .setColor(0xdc2626)
      .setTitle("🔇 Timeout (!timeout)")
      .addFields(
        { name: "Usuário", value: `<@${target.id}> (${target.user.tag})`, inline: true },
        { name: "Moderador", value: `<@${message.author.id}>`, inline: true },
        { name: "Duração", value: formatDuration(duration), inline: true },
        { name: "Motivo", value: reason },
        { name: "Mensagem no privado", value: dmSent ? "✅ Enviada" : "❌ DM fechada", inline: true }
      )
      .setTimestamp()
  );
  await message.reply(
    `✅ <@${target.id}> está em timeout por ${formatDuration(duration)}. Motivo: ${reason}` +
      (dmSent ? "" : "\n⚠️ Não consegui avisar o usuário no privado (DM fechada).")
  );
}

// Mensagens fixas do canal "Sistema de Punições"
function buildPunishmentsEmbeds(): EmbedBuilder[] {
  const intro = new EmbedBuilder()
    .setColor(0xf59e0b)
    .setTitle("SISTEMA DE PUNIÇÕES")
    .setDescription(
      "**Cidadãos,**\n" +
        "O novo Sistema de Punições do RC Brasil foi implementado. A partir de agora, todas as infrações serão tratadas com categorias, níveis de gravidade e penalidades progressivas.\n\n" +
        "**COMO FUNCIONA?**\n" +
        "O sistema é dividido em 3 categorias de infração. Cada categoria tem 3 níveis de aviso antes das penalidades severas. Após o terceiro aviso em qualquer categoria, medidas rigorosas são aplicadas."
    );

  const categories = new EmbedBuilder()
    .setColor(0xf59e0b)
    .setTitle("CATEGORIAS")
    .addFields(
      {
        name: "CATEGORIA 1 - ÉTICA E RESPEITO",
        value:
          "Falta de respeito, ofensas, provocações, discussões que saem do RP e viram briga pessoal, desrespeito à Staff.\n\n" +
          "• **1º Aviso:** -5 pontos de score + Advertência verbal via bot no privado\n" +
          "• **2º Aviso:** -10 pontos de score + registro no histórico\n" +
          "• **3º Aviso:** Proibido de interagir em canais públicos por 24h + -30 pontos de score",
      },
      {
        name: "CATEGORIA 2 - QUEBRA DE REGRAS DO SERVIDOR",
        value:
          "Uso de bugs, burla de sistemas, compartilhamento de conta, alt account, spam, divulgação de outros servidores.\n\n" +
          "• **1º Aviso:** Advertência verbal + -10 pontos de score\n" +
          "• **2º Aviso:** -25 pontos de score\n" +
          "• **3º Aviso:** -50 pontos de score",
      },
      {
        name: "CATEGORIA 3 - GRAVÍSSIMA",
        value:
          "Racismo, homofobia, transfobia, apologia a crimes reais, ameaças reais, tentativa de derrubar o servidor, assédio sexual comprovado.\n\n" +
          "• **Punição única:** Ban permanente.",
      }
    );

  const changes = new EmbedBuilder()
    .setColor(0xf59e0b)
    .setTitle("O QUE MAIS MUDA")
    .setDescription(
      "• Score do cidadão é impactado diretamente pelas punições.\n" +
        "• Notificações automáticas via bot no privado do jogador a cada punição aplicada.\n" +
        "• Histórico completo de cada cidadão acessível pela Staff.\n" +
        "• Avisos expiram após 30 dias sem reincidência.\n\n" +
        "As denúncias já existentes serão analisadas e efetuadas em breve. Tudo será passado conforme as novas diretrizes, sem exceções.\n\n" +
        "Atenciosamente,\n**Equipe RC Brasil**"
    );

  return [intro, categories, changes];
}

function embedSignature(e: {
  title?: string | null;
  description?: string | null;
  fields?: { name: string; value: string }[] | null;
}): string {
  return JSON.stringify([
    e.title ?? null,
    e.description ?? null,
    (e.fields ?? []).map((f) => [f.name, f.value]),
  ]);
}

async function ensurePunishmentsMessages(clientInstance: Client): Promise<void> {
  try {
    const channel = await clientInstance.channels.fetch(PUNISHMENTS_CHANNEL_ID);
    if (!channel || channel.type !== ChannelType.GuildText) {
      console.error("Canal de punições inválido ou não encontrado:", PUNISHMENTS_CHANNEL_ID);
      return;
    }
    const textChannel = channel as TextChannel;
    const expected = buildPunishmentsEmbeds();
    const fetched = await textChannel.messages.fetch({ limit: 50 });
    const botMessages = Array.from(fetched.values())
      .filter((m) => m.author.id === clientInstance.user?.id)
      .reverse();

    const upToDate =
      botMessages.length === expected.length &&
      expected.every(
        (e, i) =>
          botMessages[i].embeds[0] &&
          embedSignature(botMessages[i].embeds[0]) === embedSignature(e.data as never)
      );
    if (upToDate) {
      console.log("Mensagens do canal de punições já estão atualizadas.");
      return;
    }

    for (const msg of botMessages) await msg.delete().catch(() => null);
    for (const embed of expected) await textChannel.send({ embeds: [embed] });
    console.log("Mensagens do canal de punições enviadas.");
  } catch (error) {
    console.error("Erro ao configurar o canal de punições:", error);
  }
}

// Idade atual do personagem: a data do jogo avança com a data real (ano + 6)
function ageFromBirth(birth: string): number | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(birth);
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  const today = getGameToday();
  const hadBirthday = month < today.month || (month === today.month && day <= today.day);
  return today.year - year - (hadBirthday ? 0 : 1);
}

async function handleProfile(message: Message, args: string[]): Promise<void> {
  const idMatch = /^<@!?(\d{17,20})>$|^(\d{17,20})$/.exec(args[0] ?? "");
  if (args[0] && !idMatch) {
    await message.reply("❗ Uso correto: `!perfil` ou `!perfil @usuario` (staff).");
    return;
  }
  const targetId = idMatch?.[1] ?? idMatch?.[2] ?? message.author.id;
  const isSelf = targetId === message.author.id;

  if (!isSelf && !isStaffMember(message.member!)) {
    await message.reply("❗ Apenas a staff pode ver o perfil de outros cidadãos.");
    return;
  }

  const record = getRecord(targetId);
  const character = record?.character as
    | { name: string; birth: string; nationality: string }
    | undefined;
  if (!character) {
    await message.reply(
      isSelf
        ? "ℹ️ Você ainda não tem um personagem aprovado. Crie o seu no canal de verificação."
        : "ℹ️ Esse usuário não tem um personagem aprovado."
    );
    return;
  }

  const score = typeof record?.score === "number" ? record.score : INITIAL_SCORE;
  const filled = Math.max(0, Math.min(10, Math.round((score / INITIAL_SCORE) * 10)));
  const bar = "▰".repeat(filled) + "▱".repeat(10 - filled);
  const color = score >= 70 ? 0x22c55e : score >= 40 ? 0xf59e0b : 0xdc2626;
  const age = ageFromBirth(character.birth);
  const user = await client.users.fetch(targetId).catch(() => null);

  const embed = new EmbedBuilder()
    .setColor(color)
    .setTitle(`📇 Perfil de ${character.name}`)
    .addFields(
      { name: "Nome completo", value: character.name, inline: true },
      { name: "Nascimento", value: character.birth, inline: true },
      { name: "Idade", value: age === null ? "-" : `${age} anos`, inline: true },
      { name: "Nacionalidade", value: character.nationality, inline: true },
      { name: "Pontos", value: `**${score}/${INITIAL_SCORE}**\n${bar}`, inline: true }
    )
    .setFooter({ text: "RC Brasil RP" });
  if (user) embed.setThumbnail(user.displayAvatarURL({ size: 256 }));

  await message.reply({ embeds: [embed] });
}

async function handleCommands(message: Message): Promise<void> {
  if (!message.guild || !message.member) return;
  if (!message.content.startsWith(PREFIX)) return;

  const args = message.content.slice(PREFIX.length).trim().split(/\s+/);
  const command = args.shift()?.toLowerCase();
  if (!command) return;

  if (command === "comandos") {
    await message.reply(buildHelpPage(0, message.author.id));
    return;
  }

  if (command === "sc") {
    await handleSecondChance(message, args);
    return;
  }

  if (command === "timeout" || command === "untimeout") {
    await handleTimeout(message, command, args);
    return;
  }

  if (command === "adv") {
    if (!isStaffMember(message.member)) {
      const reply = await (message.channel as TextChannel).send("❗ Apenas a staff pode usar este comando.");
      setTimeout(() => reply.delete().catch(() => null), 4000);
      return;
    }
    await (message.channel as TextChannel).send(buildAdvPanel());
    return;
  }

  if (command === "historico") {
    await handleHistory(message, args);
    return;
  }

  if (command === "perfil") {
    await handleProfile(message, args);
    return;
  }

  if (command === "kick" || command === "ban") {
    await handleKickBan(message, command, args);
    return;
  }

  if (command === "resetficha") {
    const channel = message.channel as TextChannel;
    if (!isStaffMember(message.member)) {
      const reply = await channel.send("❗ Apenas a staff pode usar este comando.");
      setTimeout(() => reply.delete().catch(() => null), 4000);
      return;
    }
    const idMatch = /^<@!?(\d{17,20})>$|^(\d{17,20})$/.exec(args[0] ?? "");
    const targetId = idMatch?.[1] ?? idMatch?.[2];
    if (!targetId) {
      await message.reply("❗ Uso correto: `!resetficha @usuario`");
      return;
    }
    const record = getRecord(targetId);
    if (!record?.application) {
      await message.reply("ℹ️ Esse usuário não tem ficha registrada.");
      return;
    }
    delete record.application;
    fichaDrafts.delete(targetId);
    await saveRecord(record);
    await message.reply(`✅ Ficha de <@${targetId}> apagada. Ele já pode preencher de novo.`);
    return;
  }

  if (command === "ficha") {
    if (!isStaffMember(message.member)) {
      const reply = await (message.channel as TextChannel).send("❗ Apenas a staff pode usar este comando.");
      setTimeout(() => reply.delete().catch(() => null), 4000);
      return;
    }
    const idMatch = /^<@!?(\d{17,20})>$|^(\d{17,20})$/.exec(args[0] ?? "");
    const targetId = idMatch?.[1] ?? idMatch?.[2];
    const target = targetId ? await message.guild.members.fetch(targetId).catch(() => null) : null;
    if (!target) {
      await message.reply("❗ Uso correto: `!ficha @usuario` (o usuário precisa estar no servidor).");
      return;
    }
    if (!dbChannel) {
      await message.reply("❌ O sistema de fichas está indisponível no momento.");
      return;
    }
    if (target.roles.cache.has(CITIZEN_ROLE_ID)) {
      await message.reply("ℹ️ Esse usuário já é cidadão.");
      return;
    }
    if ((getRecord(target.id)?.application as Application | undefined)?.status === "pending") {
      await message.reply("⏳ Esse usuário já tem uma ficha em análise.");
      return;
    }
    fichaDrafts.set(message.author.id, { createdAt: Date.now(), targetId: target.id });
    await message.reply({
      ...buildOriginStep(),
      content: `📝 Preenchendo a ficha de <@${target.id}> (só você consegue avançar).\n${buildOriginStep().content}`,
      allowedMentions: { parse: [] },
    });
    return;
  }

  if (command === "dbstatus") {
    if (!isStaffMember(message.member)) {
      const reply = await (message.channel as TextChannel).send(
        "❗ Apenas a staff pode usar este comando."
      );
      setTimeout(() => reply.delete().catch(() => null), 4000);
      return;
    }
    const heartbeat = getRecord(DB_HEARTBEAT_ID);
    await message.reply(
      dbChannel
        ? `🗄️ Banco de dados **conectado**.\n` +
            `• Registros: **${getAllRecords().length}**\n` +
            `• Inicializações do bot registradas: **${heartbeat?.bootCount ?? "?"}**\n` +
            `• Última inicialização: ${heartbeat?.lastBoot ?? "?"}`
        : "❌ Banco de dados **indisponível**. Veja os logs do Render."
    );
    return;
  }

  if (command === "add" || command === "testemunha") {
    if (!message.channel.isThread()) return;

    const session = await getTicketSession(message.channel, [
      ...message.mentions.users.keys(),
    ]);
    const isStaff =
      (TICKET_STAFF_ROLE_ID && message.member.roles.cache.has(TICKET_STAFF_ROLE_ID)) ||
      message.member.permissions.has(PermissionFlagsBits.ManageThreads);

    if (session && session.ownerId !== message.author.id && !isStaff) {
      await message.reply("❗ Apenas o autor do ticket ou a staff pode adicionar testemunhas.");
      return;
    }

    const mentionedMembers = Array.from(message.mentions.members?.values() ?? []).filter(
      (m) => !m.user.bot && m.id !== message.author.id
    );

    if (mentionedMembers.length === 0) {
      await message.reply("❗ Mencione quem você deseja adicionar. Ex.: `!add @usuario`");
      return;
    }

    const currentWitnesses = session?.witnessIds ?? [];
    const remainingSlots = MAX_WITNESSES_PER_TICKET - currentWitnesses.length;

    if (remainingSlots <= 0) {
      await message.reply(
        `❗ Este ticket já atingiu o limite máximo de **${MAX_WITNESSES_PER_TICKET} testemunhas**.`
      );
      return;
    }

    const toAdd = mentionedMembers.slice(0, remainingSlots);
    const addedMentions: string[] = [];

    for (const target of toAdd) {
      if (!currentWitnesses.includes(target.id)) {
        await message.channel.members.add(target.id).catch(() => null);
        currentWitnesses.push(target.id);
        addedMentions.push(`<@${target.id}>`);
      }
    }

    if (session) {
      session.witnessIds = currentWitnesses;
    }

    if (addedMentions.length > 0) {
      await message.channel.send(
        `👥 Testemunha(s) adicionada(s) ao ticket: ${addedMentions.join(", ")} (${currentWitnesses.length}/${MAX_WITNESSES_PER_TICKET}).`
      );
    } else {
      await message.reply("ℹ️ Os usuários mencionados já estão neste ticket.");
    }
    return;
  }

  if (command === "clear" || command === "limpar") {
    const currentChannel = message.channel as TextChannel;

    if (!isStaffMember(message.member)) {
      const reply = await currentChannel.send(
        "❗ Apenas a staff pode usar este comando."
      );
      setTimeout(() => reply.delete().catch(() => null), 4000);
      return;
    }

    const amount = Number(args[0]);
    if (!Number.isInteger(amount) || amount < 1 || amount > MAX_CLEAR_AMOUNT) {
      const reply = await currentChannel.send(
        `❗ Informe uma quantidade válida entre **1** e **${MAX_CLEAR_AMOUNT}**.\n` +
          "Exemplos: `!clear 10`, `!clear 10 @usuario`, `!clear 10 #canal` ou `!clear 10 @usuario #canal`"
      );
      setTimeout(() => reply.delete().catch(() => null), 5000);
      return;
    }

    const mentionedChannel = message.mentions.channels.first();
    const targetUser = message.mentions.users.first();
    const botMember = message.guild.members.me;

    if (mentionedChannel && mentionedChannel.type !== ChannelType.GuildText) {
      const reply = await currentChannel.send(
        "❗ Mencione um canal de texto válido. Ex.: `!clear 10 #canal`"
      );
      setTimeout(() => reply.delete().catch(() => null), 4000);
      return;
    }

    const targetChannel = mentionedChannel
      ? (mentionedChannel as TextChannel)
      : currentChannel;

    if (targetChannel.id === DB_CHANNEL_ID) {
      const reply = await currentChannel.send(
        "❗ Este canal guarda os dados do bot e não pode ser limpo."
      );
      setTimeout(() => reply.delete().catch(() => null), 4000);
      return;
    }

    if (!message.member.permissionsIn(targetChannel).has(PermissionFlagsBits.ManageMessages)) {
      const reply = await currentChannel.send(
        `❗ Você não tem permissão de **Gerenciar Mensagens** em <#${targetChannel.id}>.`
      );
      setTimeout(() => reply.delete().catch(() => null), 4000);
      return;
    }

    if (!botMember?.permissionsIn(targetChannel).has(PermissionFlagsBits.ManageMessages)) {
      const reply = await currentChannel.send(
        `❗ Eu não tenho permissão de **Gerenciar Mensagens** em <#${targetChannel.id}>.`
      );
      setTimeout(() => reply.delete().catch(() => null), 4000);
      return;
    }

    try {
      await message.delete().catch(() => null);

      let deletedCount = 0;
      let deletedMessages: Message[] = [];

      if (targetUser) {
        const twoWeeksAgo = Date.now() - 14 * 24 * 60 * 60 * 1000;
        const fetched = await fetchMessagesPaginated(targetChannel, 500);
        const userMessages = fetched.filter(
          (msg) =>
            Boolean(msg) &&
            !msg.partial &&
            msg.author.id === targetUser.id &&
            msg.createdTimestamp > twoWeeksAgo
        ) as Message[];
        const candidates = userMessages.slice(0, amount);

        if (candidates.length === 0) {
          const reply = await currentChannel.send(
            `ℹ️ Nenhuma mensagem recente de <@${targetUser.id}> foi encontrada em <#${targetChannel.id}>.`
          );
          setTimeout(() => reply.delete().catch(() => null), 4000);
          return;
        }

        const deleted = await targetChannel.bulkDelete(candidates, true);
        deletedCount = deleted.size;
        deletedMessages = candidates.filter((msg) => deleted.has(msg.id));
      } else {
        const fetched = await targetChannel.messages.fetch({ limit: amount });
        const candidates = Array.from(fetched.values()).filter(
          (msg) => Boolean(msg) && !msg.partial
        ) as Message[];
        const deleted = await targetChannel.bulkDelete(candidates, true);
        deletedCount = deleted.size;
        deletedMessages = candidates.filter((msg) => deleted.has(msg.id));
      }

      await sendClearLog({
        guild: message.guild,
        currentChannel,
        targetChannel,
        executor: message.author,
        targetUser,
        deletedCount,
        deletedMessages,
      });

      const targetText =
        targetUser && mentionedChannel
          ? ` de <@${targetUser.id}> em <#${targetChannel.id}>`
          : targetUser
            ? ` de <@${targetUser.id}>`
            : mentionedChannel
              ? ` em <#${targetChannel.id}>`
              : "";

      const confirmation = await currentChannel.send(
        `🧹 **${deletedCount}** ${deletedCount === 1 ? "mensagem apagada" : "mensagens apagadas"}${targetText} por <@${message.author.id}>.`
      );
      setTimeout(() => confirmation.delete().catch(() => null), 4000);
    } catch (error) {
      console.error("Erro ao executar !clear:", error);
      const reply = await currentChannel.send(
        "❌ Não foi possível apagar as mensagens (mensagens com mais de 14 dias não podem ser apagadas em massa)."
      );
      setTimeout(() => reply.delete().catch(() => null), 5000);
    }
  }
}

const ROBLOX_CHANNEL_ID = env.ROBLOX_CHANNEL_ID || "1582503046665994421";
const ROBLOX_SERVER_URL =
  env.ROBLOX_SERVER_URL ||
  "https://www.roblox.com/share?code=669e5ed19b12b645b8d2ff7c42b39e72&type=Server";

function buildRobloxMessage(guild: Guild): {
  embeds: EmbedBuilder[];
  components: ActionRowBuilder<ButtonBuilder>[];
} {
  const guildIcon = guild.iconURL({ size: 128 });
  const embed = new EmbedBuilder()
    .setColor(TICKET_COLOR)
    .setAuthor({
      name: "RC BRASIL RP · SERVIDOR PRIVADO",
      ...(guildIcon ? { iconURL: guildIcon } : {}),
    })
    .setTitle("🎮 Entre na cidade")
    .setDescription(
      "Você já faz parte da cidade! O RC Brasil Roleplay acontece em um **servidor privado do Roblox**. Para entrar:\n\n" +
        "> **1.** Clique no botão abaixo para abrir o servidor no Roblox\n" +
        "> **2.** Entre no jogo e comece (ou continue) a vida do seu personagem\n" +
        `> **3.** Respeite as regras${RULES_CHANNEL_ID ? ` em <#${RULES_CHANNEL_ID}>` : ""} e curta o RP\n\n` +
        "🔒 *O link é exclusivo dos cidadãos. Não compartilhe com quem não faz parte do servidor.*"
    )
    .setFooter({ text: "RC Brasil RP · Bom jogo!" });

  const button = new ButtonBuilder()
    .setLabel("Entrar no servidor")
    .setEmoji("🎮")
    .setStyle(ButtonStyle.Link)
    .setURL(ROBLOX_SERVER_URL);

  return {
    embeds: [embed],
    components: [new ActionRowBuilder<ButtonBuilder>().addComponents(button)],
  };
}

async function ensureRobloxMessage(clientInstance: Client): Promise<void> {
  try {
    const channel = await clientInstance.channels.fetch(ROBLOX_CHANNEL_ID);
    if (!channel || channel.type !== ChannelType.GuildText) {
      console.error("Canal do servidor privado inválido:", ROBLOX_CHANNEL_ID);
      return;
    }
    const textChannel = channel as TextChannel;
    const payload = buildRobloxMessage(textChannel.guild);
    const recent = await textChannel.messages.fetch({ limit: 20 });
    const existing = recent.find(
      (m) => m.author.id === clientInstance.user?.id && m.embeds[0]?.title === "🎮 Entre na cidade"
    );

    if (!existing) {
      await textChannel.send(payload);
      console.log("Mensagem do servidor privado enviada.");
    } else if (existing.embeds[0]?.description !== payload.embeds[0].data.description) {
      await existing.edit(payload);
      console.log("Mensagem do servidor privado atualizada.");
    }
  } catch (error) {
    console.error("Erro ao configurar a mensagem do servidor privado:", error);
  }
}

client.once(Events.ClientReady, async (readyClient) => {
  console.log(`RCBR Bot online como ${readyClient.user.tag}`);

  await initDatabase(readyClient);
  await ensureRulesMessages(readyClient);
  await ensureTicketPanelMessage(readyClient);
  await ensureVerificationMessage(readyClient);
  setInterval(() => ensureVerificationMessage(readyClient), 60 * 60 * 1000);
  await ensurePunishmentsMessages(readyClient);
  await ensureRobloxMessage(readyClient);
  await restoreExpiredScores(readyClient).catch((e) => console.error("Erro ao restaurar pontos:", e));
  setInterval(
    () => restoreExpiredScores(readyClient).catch((e) => console.error("Erro ao restaurar pontos:", e)),
    60 * 60 * 1000
  );
});

client.on(Events.InteractionCreate, async (interaction) => {
  if (!interaction.isButton()) return;
  if (!interaction.guild || !interaction.member) return;

  const isReport = interaction.customId === TICKET_REPORT_BUTTON_ID;
  const isSupport = interaction.customId === TICKET_SUPPORT_BUTTON_ID;

  if (isReport || isSupport) {
    try {
      if (!interaction.channel || interaction.channel.type !== ChannelType.GuildText) {
        await interaction.reply({
          content: "❗ Este painel só pode ser usado em um canal de texto.",
          ephemeral: true,
        });
        return;
      }

      const activeThreads = await interaction.channel.threads.fetchActive();
      const userOpenThreads = activeThreads.threads.filter(
        (thread) =>
          !thread.archived &&
          parseTicketName(thread.name)?.ownerId === interaction.user.id
      );

      if (userOpenThreads.size >= MAX_OPEN_TICKETS_PER_USER) {
        await interaction.reply({
          content: `❗ Você já atingiu o limite de **${MAX_OPEN_TICKETS_PER_USER} tickets abertos** simultaneamente. Feche um antes de abrir outro.`,
          ephemeral: true,
        });
        return;
      }

      const sanitizedUsername =
        interaction.user.username
          .toLowerCase()
          .replace(/[^a-z0-9-]/g, "")
          .slice(0, 18) || "user";

      const ticketType = isReport ? "denuncia" : "suporte";
      const threadName = `${ticketType}-${sanitizedUsername}-${interaction.user.id}`;

      const thread = await interaction.channel.threads.create({
        name: threadName,
        type: ChannelType.PrivateThread,
        autoArchiveDuration: 1440,
        invitable: false,
        reason: `Ticket (${ticketType}) aberto por ${interaction.user.tag}`,
      });

      await thread.members.add(interaction.user.id);

      ticketSessions.set(thread.id, {
        ownerId: interaction.user.id,
        type: ticketType,
        witnessIds: [],
        createdAt: Date.now(),
      });

      const ticketTitle = isReport
        ? "🚨 Atendimento de Denúncia"
        : "💬 Atendimento de Suporte";

      const ticketDescription = isReport
        ? `Olá <@${interaction.user.id}>! Sua thread privada de **Denúncia** foi aberta.\n\n` +
          "Informe o **ID/nome do denunciado**, o ocorrido e envie **provas (prints ou vídeos)**.\n" +
          `Caso precise, use \`!add @usuario\` para adicionar até **${MAX_WITNESSES_PER_TICKET} testemunhas**.`
        : `Olá <@${interaction.user.id}>! Sua thread privada de **Suporte** foi aberta.\n\n` +
          "Descreva sua dúvida, bug ou solicitação com detalhes e aguarde um membro da staff.\n" +
          `Caso precise, use \`!add @usuario\` para adicionar até **${MAX_WITNESSES_PER_TICKET} testemunhas**.`;

      const welcomeTicketEmbed = new EmbedBuilder()
        .setColor(TICKET_COLOR)
        .setTitle(ticketTitle)
        .setDescription(ticketDescription)
        .setFooter({ text: "Todas as mensagens serão salvas no transcript ao fechar." });

      const closeButton = new ButtonBuilder()
        .setCustomId(CLOSE_TICKET_BUTTON_ID)
        .setLabel("Fechar Ticket")
        .setEmoji("🔒")
        .setStyle(ButtonStyle.Danger);

      const row = new ActionRowBuilder<ButtonBuilder>().addComponents(closeButton);

      await thread.send({
        content: `<@${interaction.user.id}>${TICKET_STAFF_ROLE_ID ? ` • <@&${TICKET_STAFF_ROLE_ID}>` : ""}`,
        embeds: [welcomeTicketEmbed],
        components: [row],
      });

      await interaction.reply({
        content: `✅ Sua thread privada foi criada: <#${thread.id}>`,
        ephemeral: true,
      });
    } catch (error) {
      console.error("Erro ao abrir ticket em thread privada:", error);
      await interaction
        .reply({
          content:
            "❌ Não foi possível criar a thread privada. Verifique se o bot tem permissão de **Criar Tópicos Privados** (`CreatePrivateThreads`) e **Gerenciar Tópicos** (`ManageThreads`).",
          ephemeral: true,
        })
        .catch(() => null);
    }
    return;
  }

  if (interaction.customId === CLOSE_TICKET_BUTTON_ID) {
    try {
      if (!interaction.channel || !interaction.channel.isThread()) return;

      const thread = interaction.channel;
      const session = await getTicketSession(thread);

      const closer = interaction.member as GuildMember;
      const canClose =
        session?.ownerId === interaction.user.id ||
        (TICKET_STAFF_ROLE_ID && closer.roles.cache.has(TICKET_STAFF_ROLE_ID)) ||
        closer.permissions.has(PermissionFlagsBits.ManageThreads);

      if (!canClose) {
        await interaction.reply({
          content: "❗ Apenas o autor do ticket ou a staff pode fechá-lo.",
          ephemeral: true,
        });
        return;
      }

      await interaction.reply({
        content: "📑 Gerando transcript e fechando o ticket em 5 segundos...",
      });

      const transcriptAttachment = await generateTicketTranscript(thread, session);

      await thread.send({
        content: `📁 **Transcript salvo** por <@${interaction.user.id}>:`,
        files: [transcriptAttachment],
      });

      if (TICKET_LOGS_CHANNEL_ID) {
        const logChannel = await interaction.guild.channels
          .fetch(TICKET_LOGS_CHANNEL_ID)
          .catch(() => null);
        if (logChannel && logChannel.isTextBased()) {
          await (logChannel as TextChannel)
            .send({
              content: `📁 Transcript do ticket **${thread.name}** fechado por <@${interaction.user.id}>:`,
              files: [transcriptAttachment],
            })
            .catch(() => null);
        }
      }

      ticketSessions.delete(thread.id);

      setTimeout(async () => {
        await thread.setLocked(true).catch(() => null);
        await thread.setArchived(true).catch(() => null);
      }, 5000);
    } catch (error) {
      console.error("Erro ao fechar ticket:", error);
    }
  }
});

client.on(Events.MessageCreate, async (message) => {
  if (message.author.bot) return;
  try {
    await handleCommands(message);
  } catch (error) {
    // Um comando com erro não pode derrubar o bot
    console.error(`Erro ao executar o comando "${message.content.slice(0, 40)}":`, error);
  }
});

client.on(Events.GuildMemberAdd, async (member: GuildMember) => {
  try {
    if (!member.user.bot && !member.roles.cache.has(UNKNOWN_ROLE_ID)) {
      await member.roles.add(UNKNOWN_ROLE_ID).catch((err) =>
        console.error(`Erro ao adicionar auto cargo Desconhecido (${UNKNOWN_ROLE_ID}):`, err)
      );
    }

    const channel = await member.guild.channels.fetch(WELCOME_CHANNEL_ID);
    if (!channel || !channel.isTextBased()) return;

    const memberCount = member.guild.memberCount;
    const avatarUrl = member.user.displayAvatarURL({ size: 256 });

    const embed = new EmbedBuilder()
      .setColor(WELCOME_COLOR)
      .setAuthor({
        name: member.user.username,
        iconURL: member.user.displayAvatarURL(),
      })
      .setTitle("🇧🇷 Bem-vindo(a)")
      .setThumbnail(avatarUrl)
      .setDescription(
        `✨ Estamos felizes por ter você aqui. Este é um espaço para conhecer novas pessoas, compartilhar experiências, participar de eventos e aproveitar tudo o que nossa comunidade tem a oferecer.\n\n` +
          `❕ *Opa, mas antes não se esqueça de passar no canal* <#${VERIFICATION_CHANNEL_ID}> *para criar seu personagem e ter acesso aos outros canais.*\n\n` +
          `🎭 *Explore a cidade: temos economia, polícia, hospital, facções, empregos e muito mais esperando por você no RP.*\n\n` +
          `🪐 **- Informações**\n` +
          `👥 *Membros na comunidade:* **${memberCount}**\n` +
          `🎉 *Sua entrada:* **#${memberCount}**\n` +
          `📅 *Conta criada:* ${formatCreatedAt(member.user.createdTimestamp)}`
      )
      .setImage(WELCOME_BANNER_URL)
      .setFooter({ text: `${member.guild.name}` })
      .setTimestamp();

    await (channel as TextChannel).send({
      content: `<@${member.id}>`,
      embeds: [embed],
    });
  } catch (error) {
    console.error("Erro ao processar entrada de membro:", error);
  }
});

client.on(
  Events.GuildMemberRemove,
  async (member: GuildMember | PartialGuildMember) => {
    try {
      const channel = await member.guild.channels.fetch(LEAVE_CHANNEL_ID);
      if (!channel || !channel.isTextBased()) return;

      const username = member.user?.username ?? "Membro";
      const avatarUrl = member.user?.displayAvatarURL({ size: 256 });

      const embed = new EmbedBuilder()
        .setColor(LEAVE_COLOR)
        .setAuthor({
          name: username,
          ...(avatarUrl ? { iconURL: avatarUrl } : {}),
        })
        .setTitle("👋 Até logo")
        .setDescription(
          `🍃 **${username}** deixou a comunidade. Esperamos te ver novamente em breve pelo **RC Brasil Roleplay**!\n\n` +
            `🪐 **- Informações**\n` +
            `👥 *Membros restantes:* **${member.guild.memberCount}**` +
            (member.user?.createdTimestamp
              ? `\n📅 *Conta criada:* ${formatCreatedAt(member.user.createdTimestamp)}`
              : "")
        )
        .setImage(LEAVE_BANNER_URL)
        .setFooter({ text: `${member.guild.name}` })
        .setTimestamp();

      if (avatarUrl) {
        embed.setThumbnail(avatarUrl);
      }

      await (channel as TextChannel).send({ embeds: [embed] });
    } catch (error) {
      console.error("Erro ao enviar mensagem de saída:", error);
    }
  }
);

client.on(Events.InteractionCreate, handleVerificationInteraction);
client.on(Events.InteractionCreate, handleWhitelistInteraction);
client.on(Events.InteractionCreate, handleWarningInteraction);
client.on(Events.InteractionCreate, handleHelpInteraction);

client.login(DISCORD_TOKEN);