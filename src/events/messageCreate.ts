import type { Message, ThreadChannel } from "discord.js";
import type { Event } from "../types.ts";
import {
  findGitLogChannel,
  findWebhooks,
  generateRepoEmbed,
} from "../utils.ts";

export default {
  name: "messageCreate",
  run: async (message: Message) => {
    if (!message.guild) {
      return;
    }

    const gitLogChannel = await findGitLogChannel(message.guild.channels.cache);

    if (!gitLogChannel) {
      return;
    }

    const channel = message.channel as ThreadChannel;

    if (channel.parentId != gitLogChannel.id) {
      return;
    }

    const { gitWebhook, repoThreadsWebhook } =
      await findWebhooks(gitLogChannel);

    if (!gitWebhook || !repoThreadsWebhook) {
      return;
    }

    if (![gitWebhook.id, repoThreadsWebhook.id].includes(message.author.id)) {
      if (message.deletable) {
        message.delete();
      }
      return;
    }

    if (message.author.id === gitWebhook.id) {
      const starterMessage = await channel.fetchStarterMessage();

      const repoReq = await fetch(
        `https://api.github.com/repos/${starterMessage.embeds[0].author.name}`,
      );

      const repo = await repoReq.json();

      repoThreadsWebhook.editMessage(starterMessage.id, {
        threadId: message.channelId,
        embeds: [generateRepoEmbed(repo)],
      });

      const activationMessage = (await channel.messages.fetch()).find(
        (message) =>
          message.author.id === repoThreadsWebhook.id &&
          message.content.startsWith("Activate thread"),
      );

      if (activationMessage) {
        repoThreadsWebhook.deleteMessage(
          activationMessage.id,
          activationMessage.channelId,
        );
      }
    }
  },
} as Event;
