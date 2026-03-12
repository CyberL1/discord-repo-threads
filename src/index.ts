import {
  ButtonStyle,
  ChannelType,
  ChatInputCommandInteraction,
  Client,
  ComponentType,
  Routes,
  ThreadChannel,
} from "discord.js";
import "dotenv/config";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { GithubRepo } from "./types.ts";
import {
  findGitLogChannel,
  findWebhooks,
  sendActivateMessage,
} from "./utils.ts";

const client = new Client({
  intents: ["Guilds", "GuildMessages", "MessageContent"],
});

client.on("clientReady", async () => {
  console.log("Ready");

  const commands = readFileSync(
    join(import.meta.dirname, "commands.json"),
    "utf-8",
  );

  const shouldDeploy =
    (await client.application?.commands.fetch())?.size === commands.length;

  if (shouldDeploy) {
    const done = await client.rest.put(
      Routes.applicationCommands(client.user!.id),
      { body: JSON.parse(commands) },
    );

    if (done) {
      console.log("commands deployed");
    }
  }
});

client.on("interactionCreate", async (interaction) => {
  if (!interaction.guild) {
    return;
  }

  let gitLogChannel = await findGitLogChannel(interaction.guild.channels.cache);

  const fetchWebhookButton = {
    type: ComponentType.Button,
    label: "Fetch the webhook",
    custom_id: "setup-fetch-webhook",
    style: ButtonStyle.Primary,
  };

  if (interaction.isCommand()) {
    if (interaction.commandName === "setup") {
      await interaction.reply({ content: "Initializing setup" });

      if (gitLogChannel) {
        interaction.editReply({
          content: "A git log channel was found",
        });
      } else {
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

      const allRepos = (await reposReq.json()) as GithubRepo[];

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
            embeds: [
              {
                fields: [
                  {
                    name: "Created",
                    value: `<t:${Date.parse(repo.created_at) / 1000}:R>`,
                    inline: true,
                  },
                  {
                    name: "Pushed",
                    value: `<t:${Date.parse(repo.pushed_at) / 1000}:R>`,
                    inline: true,
                  },
                  {
                    name: "Updated",
                    value: `<t:${Date.parse(repo.updated_at) / 1000}:R>`,
                    inline: true,
                  },
                ],
                color: 5763719,
                author: {
                  name: repo.full_name,
                  icon_url: repo.owner.avatar_url,
                },
              },
            ],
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

      await interaction.editReply({ content: "Fetching git webhook" });

      const { gitWebhook } = await findWebhooks(gitLogChannel);

      if (gitWebhook) {
        await interaction.editReply({
          content: "Git webhook found, sending activation instructions",
        });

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

        await interaction.editReply({
          content:
            "Activation instructions have been sent to each thread, follow them setup the logs",
          components: [],
        });
      } else {
        await interaction.editReply({
          content: `Create a webhook for git messages in the <#${gitLogChannel.id}> channel (Edit Channel > Integrations > Webhooks > New Webhook) and click the button below this message`,
          components: [
            { type: ComponentType.ActionRow, components: [fetchWebhookButton] },
          ],
        });
      }
    }
  } else if (interaction.isMessageComponent()) {
    if (interaction.customId === "setup-fetch-webhook") {
      const fetchWebhookButtonDisabled = {
        ...fetchWebhookButton,
        disabled: true,
      };

      await interaction.update({
        components: [
          {
            type: ComponentType.ActionRow,
            components: [fetchWebhookButtonDisabled],
          },
        ],
      });

      const { gitWebhook } = await findWebhooks(gitLogChannel);

      if (!gitWebhook) {
        interaction.editReply({
          content:
            "Unable to find git webhook (any webhook not created by the bot)",
          components: [
            { type: ComponentType.ActionRow, components: [fetchWebhookButton] },
          ],
        });
        return;
      }

      for (const [_, thread] of gitLogChannel.threads.cache.entries()) {
        await sendActivateMessage(gitLogChannel, thread);
      }

      await interaction.editReply({
        content:
          "Activation instructions have been sent to each thread, follow them setup the logs",
        components: [],
      });
    }
  }
});

client.on("messageCreate", async (message) => {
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

  const { gitWebhook, repoThreadsWebhook } = await findWebhooks(gitLogChannel);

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
      activationMessage.delete();
    }
  }
});

client.login(process.env.DISCORD_BOT_TOKEN);
