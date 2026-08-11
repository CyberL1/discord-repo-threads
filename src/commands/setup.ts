import {
  ButtonStyle,
  ChannelType,
  ChatInputCommandInteraction,
  ComponentType,
} from "discord.js";
import type { Command, GithubRepo } from "../types.ts";
import {
  findGitLogChannel,
  findWebhooks,
  generateRepoEmbed,
  sendActivateMessage,
} from "../utils.ts";

export default {
  name: "setup",
  run: async (interaction) => {
    if (!interaction.guild) {
      return;
    }

    let gitLogChannel = await findGitLogChannel(
      interaction.guild.channels.cache,
    );

    const fetchWebhookButton = {
      type: ComponentType.Button,
      label: "Fetch the webhook",
      custom_id: "setup:fetch-webhook",
      style: ButtonStyle.Primary,
    };

    await interaction.reply("Fetching git log channel");

    if (gitLogChannel) {
      interaction.editReply("Git log channel found");
    } else {
      await interaction.editReply("Git log channel not found, creating");

      gitLogChannel = await interaction.guild.channels.create({
        type: ChannelType.GuildForum,
        name: "git-log",
      });
    }

    interaction.editReply("Fetching repo threads webhook");

    let { repoThreadsWebhook } = await findWebhooks(gitLogChannel);

    if (!repoThreadsWebhook) {
      repoThreadsWebhook = await gitLogChannel.createWebhook({
        name: "Repo threads",
      });
    }

    const username = (
      interaction as ChatInputCommandInteraction
    ).options.getString("username");

    const reposReq = await fetch(
      `https://api.github.com/users/${username}/repos?per_page=100`,
    );

    if (!reposReq.ok) {
      await interaction.editReply(`User \`${username}\` not found`);
      return;
    }

    const allRepos = (await reposReq.json()) as GithubRepo[];

    await interaction.editReply("Fetching git log channel threds");
    await gitLogChannel.threads.fetch({ archived: { fetchAll: true } });

    const newRepos = allRepos.filter((repo) =>
      gitLogChannel.threads.cache.every((thread) => thread.name != repo.name),
    );

    if (newRepos.length > 0) {
      interaction.editReply("Creating repository threads");

      for (const repo of newRepos) {
        const message = await repoThreadsWebhook.send({
          threadName: repo.name,
          content: `<@${interaction.user.id}>`,
        });

        await repoThreadsWebhook.editMessage(message.id, {
          content: "",
          embeds: [generateRepoEmbed(repo)],
          threadId: message.channelId,
          components: [
            {
              type: ComponentType.ActionRow,
              components: [
                {
                  type: ComponentType.Button,
                  style: ButtonStyle.Link,
                  label: "Open repository",
                  url: repo.html_url,
                },
              ],
            },
          ],
        });
      }
    }

    await interaction.editReply("Fetching git webhook");

    const { gitWebhook } = await findWebhooks(gitLogChannel);

    if (gitWebhook) {
      await interaction.editReply(
        "Git webhook found, sending activation instructions",
      );

      for (const [_, thread] of gitLogChannel.threads.cache.entries()) {
        const lastMessage = (await thread.messages.fetch()).first();
        const starterMessage = await thread.fetchStarterMessage();

        if (!starterMessage || !lastMessage) {
          continue;
        }

        if (lastMessage.id === starterMessage.id) {
          await sendActivateMessage(gitLogChannel, thread);
        }
      }

      await interaction.editReply(
        "Activation instructions have been sent to each thread, follow them setup the logs",
      );
    } else {
      await interaction.editReply({
        content: `Create a webhook for git messages in the <#${gitLogChannel.id}> channel (Edit Channel > Integrations > Webhooks > New Webhook) and click the button below this message`,
        components: [
          {
            type: ComponentType.ActionRow,
            components: [fetchWebhookButton],
          },
        ],
      });
    }
  },
} as Command;
