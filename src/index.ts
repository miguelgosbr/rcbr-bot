import { SoundCloudExtractor, SpotifyExtractor } from "@discord-player/extractor";
import { Player, QueryType, useQueue } from "discord-player";
import {
  Client,
  EmbedBuilder,
  Events,
  GatewayIntentBits,
  Guild,
  GuildMember,
  Message,
  MessageReaction,
  PartialGuildMember,
  PartialMessageReaction,
  PartialUser,
  Partials,
  TextChannel,
  User,
} from "discord.js";
import "dotenv/config";
import ffmpegStatic from "ffmpeg-static";
import http from "node:http";

if (ffmpegStatic) {
  process.env.FFMPEG_PATH = ffmpegStatic;
}

const {
  DISCORD_TOKEN,
  WELCOME_CHANNEL_ID,
  LEAVE_CHANNEL_ID,
  RULES_CHANNEL_ID,
  PORT,
} = process.env;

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
    GatewayIntentBits.GuildVoiceStates,
  ],
  partials: [
    Partials.Message,
    Partials.Channel,
    Partials.Reaction,
    Partials.User,
  ],
});

const player = new Player(client);

const PREFIX = "!";
const WELCOME_COLOR = 0x22c55e;
const LEAVE_COLOR = 0x15803d;
const REGISTER_COLOR = 0x22c55e;
const RULES_COLOR = 0x22c55e;
const MUSIC_COLOR = 0x1db954;

const REGISTER_CHANNEL_ID = "1580716660216561744";
const UNKNOWN_ROLE_ID = "1580724932260798567";
const CITIZEN_ROLE_ID = "1580715504606117889";

const WELCOME_BANNER_URL =
  "https://raw.githubusercontent.com/miguelgosbr/rcbr-bot/main/assets/BoasVindas.jpeg";
const LEAVE_BANNER_URL =
  "https://raw.githubusercontent.com/miguelgosbr/rcbr-bot/main/assets/ByeBye.jpeg";
const RULES_BANNER_URL =
  "https://raw.githubusercontent.com/miguelgosbr/rcbr-bot/main/assets/Regras.jpeg";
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

interface RoleOption {
  emoji: string;
  roleId: string;
  description?: string;
}

interface RegisterMessageConfig {
  key: "notice" | "gender" | "age" | "nationality" | "access";
  title: string;
  description: string;
  exclusive?: boolean;
  thumbnailUrl?: string;
  bannerUrl?: string;
  options: RoleOption[];
}

const REGISTER_MESSAGES: RegisterMessageConfig[] = [
  {
    key: "notice",
    title: "📋 Aviso Importante • Registro de RP",
    description:
      "Todos os cargos deste canal devem ser escolhidos de acordo com o **seu personagem no jogo (RP)**, e **não** com os dados da sua vida real.\n\n" +
      "Siga a ordem das mensagens abaixo para configurar o seu personagem e liberar o acesso ao servidor.",
    exclusive: false,
    thumbnailUrl: undefined,
    bannerUrl: undefined,
    options: [],
  },
  {
    key: "gender",
    title: "⚧️ Qual é o gênero do seu personagem?",
    description:
      "Reaja com o emoji correspondente ao gênero do seu personagem (apenas uma opção por vez):\n\n" +
      `♀️ • <@&1580717574327636058>\n` +
      `♂️ • <@&1580718016621183208>`,
    exclusive: true,
    thumbnailUrl: undefined,
    bannerUrl: undefined,
    options: [
      { emoji: "♀️", roleId: "1580717574327636058" },
      { emoji: "♂️", roleId: "1580718016621183208" },
    ],
  },
  {
    key: "age",
    title: "🎂 Qual é a idade do seu personagem?",
    description:
      "Reaja com a faixa etária do seu personagem no RP (apenas uma opção por vez):\n\n" +
      `🍼 • <@&1580718272234520756> — 0 a 11 anos e 11 meses.\n` +
      `🕹️ • <@&1580718365880877179> — 12 a 17 anos.\n` +
      `🍺 • <@&1580718572139978792> — 18 a 49 anos.`,
    exclusive: true,
    thumbnailUrl: undefined,
    bannerUrl: undefined,
    options: [
      {
        emoji: "🍼",
        roleId: "1580718272234520756",
        description: "0 a 11 anos e 11 meses.",
      },
      {
        emoji: "🕹️",
        roleId: "1580718365880877179",
        description: "12 a 17 anos.",
      },
      {
        emoji: "🍺",
        roleId: "1580718572139978792",
        description: "18 a 49 anos.",
      },
    ],
  },
  {
    key: "nationality",
    title: "🌍 Qual é a nacionalidade do seu personagem?",
    description:
      "Reaja com a bandeira correspondente à nacionalidade do seu personagem (apenas uma opção por vez):\n\n" +
      `🇵🇹 • <@&1580719444332650528>\n` +
      `🇧🇷 • <@&1580719598221795409>`,
    exclusive: true,
    thumbnailUrl: undefined,
    bannerUrl: undefined,
    options: [
      { emoji: "🇵🇹", roleId: "1580719444332650528" },
      { emoji: "🇧🇷", roleId: "1580719598221795409" },
    ],
  },
  {
    key: "access",
    title: "🔓 Liberação de Acesso ao Servidor",
    description:
      "Clique na reação abaixo para liberar o seu acesso ao servidor:\n\n" +
      `✅ • <@&${CITIZEN_ROLE_ID}>`,
    exclusive: false,
    thumbnailUrl: undefined,
    bannerUrl: undefined,
    options: [{ emoji: "✅", roleId: CITIZEN_ROLE_ID }],
  },
];

const registerMessageMap = new Map<string, RegisterMessageConfig>();

interface MusicMetadata {
  channel: TextChannel;
  requestedBy: User;
}

function normalizeQuery(rawQuery: string): {
  query: string;
  isSpotifyUrl: boolean;
  isAnyUrl: boolean;
} {
  const trimmed = rawQuery.trim();
  const isSpotifyUrl =
    trimmed.includes("open.spotify.com/") || trimmed.startsWith("spotify:");

  if (isSpotifyUrl) {
    const cleaned = trimmed.replace(
      /open\.spotify\.com\/intl-[a-z]{2}\//i,
      "open.spotify.com/"
    );
    return { query: cleaned, isSpotifyUrl: true, isAnyUrl: true };
  }

  const isAnyUrl = /^https?:\/\//i.test(trimmed);
  return { query: trimmed, isSpotifyUrl: false, isAnyUrl };
}

function setupMusicEvents(): void {
  player.events.on("playerStart", (queue, track) => {
    const metadata = queue.metadata as MusicMetadata | undefined;
    if (!metadata?.channel) return;

    const embed = new EmbedBuilder()
      .setColor(MUSIC_COLOR)
      .setTitle("🎵 Tocando agora")
      .setDescription(`**[${track.title}](${track.url})**\nArtista: **${track.author}**`)
      .addFields(
        { name: "Duração", value: track.duration || "Desconhecida", inline: true },
        { name: "Pedido por", value: `<@${metadata.requestedBy.id}>`, inline: true }
      )
      .setThumbnail(track.thumbnail || null);

    metadata.channel.send({ embeds: [embed] }).catch(() => null);
  });

  player.events.on("emptyQueue", (queue) => {
    const metadata = queue.metadata as MusicMetadata | undefined;
    if (!metadata?.channel) return;

    const embed = new EmbedBuilder()
      .setColor(MUSIC_COLOR)
      .setDescription("✅ A fila de músicas acabou. Saindo do canal de voz.");

    metadata.channel.send({ embeds: [embed] }).catch(() => null);
  });

  player.events.on("playerError", (queue, error) => {
    console.error("Erro durante reprodução de áudio:", error);
    const metadata = queue.metadata as MusicMetadata | undefined;
    if (!metadata?.channel) return;

    metadata.channel
      .send("❌ Não consegui reproduzir essa faixa. Pulando para a próxima...")
      .catch(() => null);
  });

  player.events.on("error", (_queue, error) => {
    console.error("Erro na fila do player:", error);
  });
}

function formatCreatedAt(timestamp: number): string {
  const seconds = Math.floor(timestamp / 1000);
  return `<t:${seconds}:R>`;
}

function buildRegisterEmbed(config: RegisterMessageConfig, guildName: string): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setColor(REGISTER_COLOR)
    .setTitle(config.title)
    .setDescription(config.description)
    .setFooter({ text: `${guildName} • Registro de Personagem` });

  if (config.thumbnailUrl) {
    embed.setThumbnail(config.thumbnailUrl);
  }

  if (config.bannerUrl) {
    embed.setImage(config.bannerUrl);
  }

  return embed;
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
          currentEmbed?.title === expectedEmbed.data.title &&
          currentEmbed?.description === expectedEmbed.data.description &&
          currentEmbed?.image?.url === expectedEmbed.data.image?.url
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

    console.log("Sequência de 5 mensagens de regras enviada com sucesso.");
  } catch (error) {
    console.error("Erro ao configurar mensagens de regras:", error);
  }
}

async function ensureRegisterMessages(clientInstance: Client): Promise<void> {
  try {
    const channel = await clientInstance.channels.fetch(REGISTER_CHANNEL_ID);
    if (!channel || !channel.isTextBased()) {
      console.error("Canal de registro inválido ou não encontrado:", REGISTER_CHANNEL_ID);
      return;
    }

    const textChannel = channel as TextChannel;
    const fetchedMessages = await textChannel.messages.fetch({ limit: 50 });
    const botMessages = Array.from(fetchedMessages.values())
      .filter((msg) => msg.author.id === clientInstance.user?.id)
      .reverse();

    registerMessageMap.clear();

    const hasExactSequence =
      botMessages.length === REGISTER_MESSAGES.length &&
      REGISTER_MESSAGES.every((cfg, index) => {
        const existingTitle = botMessages[index]?.embeds[0]?.title;
        return existingTitle === cfg.title;
      });

    if (hasExactSequence) {
      for (let i = 0; i < REGISTER_MESSAGES.length; i++) {
        const msg = botMessages[i];
        const cfg = REGISTER_MESSAGES[i];
        registerMessageMap.set(msg.id, cfg);

        for (const opt of cfg.options) {
          const alreadyReacted = msg.reactions.cache.some(
            (r) => r.emoji.name === opt.emoji && r.me
          );
          if (!alreadyReacted) {
            await msg.react(opt.emoji);
          }
        }
      }
      console.log("Mensagens de registro já existentes vinculadas com sucesso.");
      return;
    }

    if (botMessages.length > 0) {
      for (const msg of botMessages) {
        await msg.delete().catch(() => null);
      }
    }

    for (const cfg of REGISTER_MESSAGES) {
      const embed = buildRegisterEmbed(cfg, textChannel.guild.name);
      const sentMessage = await textChannel.send({ embeds: [embed] });
      registerMessageMap.set(sentMessage.id, cfg);

      for (const opt of cfg.options) {
        await sentMessage.react(opt.emoji);
      }
    }

    console.log("Sequência de 5 mensagens de registro enviada com sucesso.");
  } catch (error) {
    console.error("Erro ao configurar mensagens de registro:", error);
  }
}

async function resolveFullReaction(
  reaction: MessageReaction | PartialMessageReaction,
  user: User | PartialUser
): Promise<{
  message: Message;
  fullUser: User;
  guild: Guild;
  member: GuildMember;
} | null> {
  if (user.bot) return null;

  const message = reaction.message.partial
    ? await reaction.message.fetch()
    : reaction.message;

  if (!message.guild) return null;

  const fullUser = user.partial ? await user.fetch() : user;
  const member = await message.guild.members.fetch(fullUser.id).catch(() => null);
  if (!member) return null;

  return {
    message,
    fullUser,
    guild: message.guild,
    member,
  };
}

async function handleMusicCommand(message: Message): Promise<void> {
  if (!message.guild || !message.member) return;
  if (!message.content.startsWith(PREFIX)) return;

  const args = message.content.slice(PREFIX.length).trim().split(/\s+/);
  const command = args.shift()?.toLowerCase();
  if (!command) return;

  const textChannel = message.channel as TextChannel;

  if (command === "music" || command === "ajuda") {
    const embed = new EmbedBuilder()
      .setColor(MUSIC_COLOR)
      .setTitle("🎧 Comandos de Música (Spotify)")
      .setDescription(
        "`!play <link ou nome no Spotify>` — Toca uma música, álbum ou playlist\n" +
          "`!skip` — Pula a música atual\n" +
          "`!pause` — Pausa a música\n" +
          "`!resume` — Continua a música pausada\n" +
          "`!queue` — Mostra a fila atual\n" +
          "`!stop` — Para a música e desconecta o bot"
      );
    await textChannel.send({ embeds: [embed] });
    return;
  }

  const voiceChannel = message.member.voice.channel;
  const botVoiceChannel = message.guild.members.me?.voice.channel;

  if (command === "play" || command === "p") {
    const rawQuery = args.join(" ").trim();
    if (!rawQuery) {
      await textChannel.send(
        "❗ Informe o link ou o nome da música no Spotify. Ex.: `!play https://open.spotify.com/track/...`"
      );
      return;
    }

    if (!voiceChannel) {
      await textChannel.send("❗ Você precisa estar em um canal de voz para pedir músicas.");
      return;
    }

    if (botVoiceChannel && botVoiceChannel.id !== voiceChannel.id) {
      await textChannel.send("❗ Já estou tocando música em outro canal de voz.");
      return;
    }

    const { query, isSpotifyUrl, isAnyUrl } = normalizeQuery(rawQuery);

    try {
      let searchResult = await player.search(query, {
        requestedBy: message.author,
        searchEngine: isSpotifyUrl
          ? QueryType.AUTO
          : isAnyUrl
            ? QueryType.AUTO
            : QueryType.SPOTIFY_SEARCH,
      });

      if ((!searchResult || !searchResult.hasTracks()) && !isAnyUrl) {
        searchResult = await player.search(query, {
          requestedBy: message.author,
          searchEngine: QueryType.SOUNDCLOUD_SEARCH,
        });
      }

      if (!searchResult || !searchResult.hasTracks()) {
        await textChannel.send(
          "❌ Nenhuma música encontrada no Spotify para essa busca."
        );
        return;
      }

      const { track } = await player.play(voiceChannel, searchResult, {
        nodeOptions: {
          metadata: {
            channel: textChannel,
            requestedBy: message.author,
          } satisfies MusicMetadata,
          leaveOnEmpty: true,
          leaveOnEmptyCooldown: 60_000,
          leaveOnEnd: true,
          leaveOnEndCooldown: 60_000,
          selfDeaf: true,
        },
      });

      if (searchResult.playlist) {
        const embed = new EmbedBuilder()
          .setColor(MUSIC_COLOR)
          .setTitle("📑 Playlist/Álbum do Spotify adicionado")
          .setDescription(
            `**[${searchResult.playlist.title}](${searchResult.playlist.url})**\nTotal de faixas adicionadas: **${searchResult.playlist.tracks.length}**`
          )
          .setThumbnail(searchResult.playlist.thumbnail || null);

        await textChannel.send({ embeds: [embed] });
      } else {
        const embed = new EmbedBuilder()
          .setColor(MUSIC_COLOR)
          .setTitle("➕ Adicionado à fila")
          .setDescription(`**[${track.title}](${track.url})** — ${track.author}`)
          .setThumbnail(track.thumbnail || null);

        await textChannel.send({ embeds: [embed] });
      }
    } catch (error) {
      console.error("Erro no comando !play:", error);
      await textChannel.send("❌ Ocorreu um erro ao tentar tocar essa faixa do Spotify.");
    }
    return;
  }

  const queue = useQueue(message.guild.id);

  if (command === "skip" || command === "s") {
    if (!voiceChannel || !queue || !queue.isPlaying()) {
      await textChannel.send("❗ Não há nenhuma música tocando no momento.");
      return;
    }

    queue.node.skip();
    await textChannel.send("⏭️ Música pulada!");
    return;
  }

  if (command === "pause") {
    if (!voiceChannel || !queue || !queue.isPlaying()) {
      await textChannel.send("❗ Não há nenhuma música tocando no momento.");
      return;
    }

    queue.node.setPaused(true);
    await textChannel.send("⏸️ Música pausada.");
    return;
  }

  if (command === "resume") {
    if (!voiceChannel || !queue) {
      await textChannel.send("❗ Não há nenhuma música na fila.");
      return;
    }

    queue.node.setPaused(false);
    await textChannel.send("▶️ Reprodução retomada.");
    return;
  }

  if (command === "stop") {
    if (!voiceChannel || !queue) {
      await textChannel.send("❗ Não estou tocando nada no momento.");
      return;
    }

    queue.delete();
    await textChannel.send("⏹️ Reprodução encerrada e fila limpa.");
    return;
  }

  if (command === "queue" || command === "q") {
    if (!queue || !queue.currentTrack) {
      await textChannel.send("📭 A fila de músicas está vazia.");
      return;
    }

    const upcoming = queue.tracks
      .toArray()
      .slice(0, 10)
      .map((t, idx) => `**${idx + 1}.** [${t.title}](${t.url}) — ${t.author}`)
      .join("\n");

    const embed = new EmbedBuilder()
      .setColor(MUSIC_COLOR)
      .setTitle("🎶 Fila de Reprodução")
      .setDescription(
        `**Tocando agora:**\n[${queue.currentTrack.title}](${queue.currentTrack.url}) — ${queue.currentTrack.author}\n\n` +
          (upcoming
            ? `**Próximas na fila:**\n${upcoming}`
            : "*Nenhuma próxima música na fila.*")
      );

    await textChannel.send({ embeds: [embed] });
  }
}

client.once(Events.ClientReady, async (readyClient) => {
  console.log(`RCBR Bot online como ${readyClient.user.tag}`);

  await player.extractors.register(SpotifyExtractor, {});
  await player.extractors.register(SoundCloudExtractor, {});
  setupMusicEvents();
  console.log("Extractors de música (Spotify + SoundCloud) carregados.");

  await ensureRegisterMessages(readyClient);
  await ensureRulesMessages(readyClient);
});

client.on(Events.MessageCreate, async (message) => {
  if (message.author.bot) return;
  await handleMusicCommand(message);
});

client.on(Events.MessageReactionAdd, async (reaction, user) => {
  try {
    const resolved = await resolveFullReaction(reaction, user);
    if (!resolved) return;

    const { message, fullUser, member } = resolved;
    const config = registerMessageMap.get(message.id);
    if (!config || config.options.length === 0) return;

    const emojiName = reaction.emoji.name;
    const selectedOption = config.options.find((opt) => opt.emoji === emojiName);

    if (!selectedOption) {
      await reaction.users.remove(fullUser.id).catch(() => null);
      return;
    }

    if (config.exclusive) {
      for (const opt of config.options) {
        if (opt.roleId !== selectedOption.roleId) {
          if (member.roles.cache.has(opt.roleId)) {
            await member.roles.remove(opt.roleId).catch((err) =>
              console.error(`Erro ao remover cargo ${opt.roleId}:`, err)
            );
          }

          const otherReaction = message.reactions.cache.find(
            (r) => r.emoji.name === opt.emoji
          );
          if (otherReaction) {
            await otherReaction.users.remove(fullUser.id).catch(() => null);
          }
        }
      }
    }

    if (!member.roles.cache.has(selectedOption.roleId)) {
      await member.roles.add(selectedOption.roleId).catch((err) =>
        console.error(`Erro ao adicionar cargo ${selectedOption.roleId}:`, err)
      );
    }

    if (config.key === "access" && member.roles.cache.has(UNKNOWN_ROLE_ID)) {
      await member.roles.remove(UNKNOWN_ROLE_ID).catch((err) =>
        console.error(`Erro ao remover cargo Desconhecido (${UNKNOWN_ROLE_ID}):`, err)
      );
    }
  } catch (error) {
    console.error("Erro no evento MessageReactionAdd:", error);
  }
});

client.on(Events.MessageReactionRemove, async (reaction, user) => {
  try {
    const resolved = await resolveFullReaction(reaction, user);
    if (!resolved) return;

    const { message, member } = resolved;
    const config = registerMessageMap.get(message.id);
    if (!config || config.options.length === 0) return;

    const emojiName = reaction.emoji.name;
    const selectedOption = config.options.find((opt) => opt.emoji === emojiName);
    if (!selectedOption) return;

    if (member.roles.cache.has(selectedOption.roleId)) {
      await member.roles.remove(selectedOption.roleId).catch((err) =>
        console.error(`Erro ao remover cargo ao tirar reação (${selectedOption.roleId}):`, err)
      );
    }
  } catch (error) {
    console.error("Erro no evento MessageReactionRemove:", error);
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
          `❕ *Opa, mas antes não se esqueça de passar no canal* <#${REGISTER_CHANNEL_ID}> *para configurar seu personagem e ter acesso aos outros canais.*\n\n` +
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

client.login(DISCORD_TOKEN);