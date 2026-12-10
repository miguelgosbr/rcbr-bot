import {
  Client,
  EmbedBuilder,
  Events,
  GatewayIntentBits,
  GuildMember,
  PartialGuildMember,
  TextChannel,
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
  ],
});

const WELCOME_COLOR = 0x22c55e;
const LEAVE_COLOR = 0x15803d;

function formatCreatedAt(timestamp: number): string {
  const seconds = Math.floor(timestamp / 1000);
  return `<t:${seconds}:R>`;
}

client.once(Events.ClientReady, (readyClient) => {
  console.log(`RCBR Bot online como ${readyClient.user.tag}`);
});

client.on(Events.GuildMemberAdd, async (member: GuildMember) => {
  try {
    const channel = await member.guild.channels.fetch(WELCOME_CHANNEL_ID);
    if (!channel || !channel.isTextBased()) return;

    const embed = new EmbedBuilder()
      .setColor(WELCOME_COLOR)
      .setAuthor({
        name: member.user.username,
        iconURL: member.user.displayAvatarURL(),
      })
      .setTitle("Bem-vindo(a) à comunidade!")
      .setThumbnail(member.user.displayAvatarURL({ size: 256 }))
      .setDescription(
        `Ficamos felizes em ter você aqui, <@${member.id}>!\n\n` +
          `• **Membros no servidor:** ${member.guild.memberCount}\n` +
          `• **Conta criada:** ${formatCreatedAt(member.user.createdTimestamp)}`
      )
      .setFooter({ text: `${member.guild.name} • Entrada de membro` })
      .setTimestamp();

    await (channel as TextChannel).send({
      content: `<@${member.id}>`,
      embeds: [embed],
    });
  } catch (error) {
    console.error("Erro ao enviar mensagem de boas-vindas:", error);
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
        .setTitle("Um membro saiu do servidor")
        .setDescription(
          `**${username}** deixou a comunidade.\n\n` +
            `• **Membros restantes:** ${member.guild.memberCount}` +
            (member.user?.createdTimestamp
              ? `\n• **Conta criada:** ${formatCreatedAt(member.user.createdTimestamp)}`
              : "")
        )
        .setFooter({ text: `${member.guild.name} • Saída de membro` })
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