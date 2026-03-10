import {
  ChannelType,
  Collection,
  ForumChannel,
  type GuildBasedChannel,
  ThreadChannel,
} from "discord.js";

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
