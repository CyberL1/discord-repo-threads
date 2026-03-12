import {
  ChannelType,
  Collection,
  ForumChannel,
  type GuildBasedChannel,
  ThreadChannel,
} from "discord.js";
import type { GithubRepo } from "./types.ts";

export const findGitLogChannel = async (
  channelsCache: Collection<string, GuildBasedChannel>,
) => {
  return channelsCache.find(
    (channel) =>
      channel.type === ChannelType.GuildForum && channel.name === "git-log",
  ) as ForumChannel;
};

export const findWebhooks = async (gitLogChannel: ForumChannel) => {
  const webhooks = await gitLogChannel.fetchWebhooks();

  const clientId = atob(process.env.DISCORD_BOT_TOKEN!.split(".")[0]);

  const repoThreadsWebhook = webhooks.find(
    (webhook) => webhook.applicationId === clientId,
  );

  const gitWebhook = webhooks.find((webhook) => webhook.isUserCreated());

  return { repoThreadsWebhook, gitWebhook };
};

export const sendActivateMessage = async (
  gitLogChannel: ForumChannel,
  thread: ThreadChannel,
) => {
  const starterMessage = await thread.fetchStarterMessage();

  if (!starterMessage) {
    return;
  }

  const repoFullName = starterMessage.embeds[0].author?.name;

  const { repoThreadsWebhook, gitWebhook } = await findWebhooks(gitLogChannel);

  if (!repoThreadsWebhook || !gitWebhook) {
    return;
  }

  await repoThreadsWebhook.send({
    threadId: thread.id,
    content: `Activate thread:\n
1. Go to https://github.com/${repoFullName}/settings/hooks/new
2. Set \`Payload URL\` to \`${gitWebhook.url}/github?thread_id=${thread.id}\`
3. Set \`Content type\` to \`application/json\`
4. Select \`Send me everything.\` under \`Which events would you like to trigger this webhook?\`
5. Click \`Add Webhook\`
-# This message will be deleted when the first message from git webhook is received`,
  });
};

export const generateRepoEmbed = (repo: GithubRepo) => {
  return {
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
  };
};
