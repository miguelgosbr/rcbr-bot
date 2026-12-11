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
import http from "node:http";

const { DISCORD_TOKEN, WELCOME_CHANNEL_ID, LEAVE_CHANNEL_ID, PORT } = process.env;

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
    GatewayIntentBits.GuildMessageReactions,
  ],
  partials: [
    Partials.Message,
    Partials.Channel,
    Partials.Reaction,
    Partials.User,
  ],
});

const WELCOME_COLOR = 0x22c55e;
const LEAVE_COLOR = 0x15803d;
const REGISTER_COLOR = 0x22c55e;

const REGISTER_CHANNEL_ID = "1580716660216561744";
const UNKNOWN_ROLE_ID = "1580724932260798567";
const CITIZEN_ROLE_ID = "1580715504606117889";

const WELCOME_BANNER_URL =
  "https://raw.githubusercontent.com/miguelgosbr/rcbr-bot/main/assets/BoasVindas.jpg";
const LEAVE_BANNER_URL =
  "https://raw.githubusercontent.com/miguelgosbr/rcbr-bot/main/assets/ByeBye.jpg";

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

client.once(Events.ClientReady, async (readyClient) => {
  console.log(`RCBR Bot online como ${readyClient.user.tag}`);
  await ensureRegisterMessages(readyClient);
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
      .setTitle("🌙! Bem-vindo(a)")
      .setThumbnail(avatarUrl)
      .setDescription(
        `\` ˋ . ♈ \` ✨ \` . ˊ— \` Estamos felizes por ter você aqui. Este é um espaço para conhecer novas pessoas, compartilhar experiências, participar de eventos e aproveitar tudo o que nossa comunidade tem a oferecer. \` 🌀 .’ \`\n\n` +
          `\` ˋ . ♈ \` ❕ \` . ˊ— \` *Opa, mas antes não se esqueça de passar no canal* <#${REGISTER_CHANNEL_ID}> *para configurar seu personagem e ter acesso aos outros canais.* \` 🌀 .’ \`\n\n` +
          `\` ˋ . ♈ \` 🎭 \` . ˊ— \` *Explore a cidade: temos economia, polícia, hospital, facções, empregos e muito mais esperando por você no RP.* \` 🌀 .’ \`\n\n` +
          `🪐 **- Informações**\n` +
          `\` ˋ . ♈ \` 👥 \` . ˊ— \` *Membros na comunidade:* **${memberCount}**\n` +
          `\` ˋ . ♈ \` 🎉 \` . ˊ— \` *Sua entrada:* **#${memberCount}**\n` +
          `\` ˋ . ♈ \` 📅 \` . ˊ— \` *Conta criada:* ${formatCreatedAt(member.user.createdTimestamp)}`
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
        .setTitle("👋! Até logo")
        .setDescription(
          `\` ˋ . ♈ \` 🍃 \` . ˊ— \` **${username}** deixou a comunidade. Esperamos te ver novamente em breve pelo **RC Brasil Roleplay**! \` 🌀 .’ \`\n\n` +
            `🪐 **- Informações**\n` +
            `\` ˋ . ♈ \` 👥 \` . ˊ— \` *Membros restantes:* **${member.guild.memberCount}**` +
            (member.user?.createdTimestamp
              ? `\n\` ˋ . ♈ \` 📅 \` . ˊ— \` *Conta criada:* ${formatCreatedAt(member.user.createdTimestamp)}`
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