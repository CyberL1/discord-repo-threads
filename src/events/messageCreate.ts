import type { Message, ThreadChannel } from "discord.js";
import type { Event } from "../types.ts";
import { findGitLogChannel, findWebhooks } from "../utils.ts";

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

    if ((message.channel as ThreadChannel).parentId != gitLogChannel.id) {
      return;
    }

    const { gitWebhook, repoThreadsWebhook } =
      await findWebhooks(gitLogChannel);

    if (!gitWebhook || !repoThreadsWebhook) {
      return;
    }

    if (![gitWebhook.id, repoThreadsWebhook.id].includes(message.author.id)) {
      message.delete();
      return;
    }

    if (message.author.id === gitWebhook.id) {
      const activationMessage = (await message.channel.messages.fetch()).find(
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
