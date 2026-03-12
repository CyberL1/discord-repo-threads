import {
  ActionRow,
  ButtonComponent,
  ButtonInteraction,
  ComponentType,
} from "discord.js";
import type { Component } from "../../../types.ts";
import {
  findGitLogChannel,
  findWebhooks,
  sendActivateMessage,
} from "../../../utils.ts";

export default {
  name: "fetch-webhook",
  run: async (interaction) => {
    if (!interaction.guild) {
      return;
    }

    const fetchWebhookButton = (
      interaction.message.components[0] as ActionRow<ButtonComponent>
    ).components[0].data;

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

    const gitLogChannel = await findGitLogChannel(
      interaction.guild.channels.cache,
    );

    const { gitWebhook } = await findWebhooks(gitLogChannel);

    if (!gitWebhook) {
      interaction.editReply({
        content:
          "Unable to find git webhook (any webhook not created by the bot)",
        components: [
          {
            type: ComponentType.ActionRow,
            components: [fetchWebhookButton],
          },
        ],
      });
      return;
    }

    await interaction.editReply({
      content: "Git webhook found, sending activation instructions",
      components: [],
    });

    for (const [_, thread] of gitLogChannel.threads.cache.entries()) {
      await sendActivateMessage(gitLogChannel, thread);
    }

    await interaction.editReply({
      content:
        "Activation instructions have been sent to each thread, follow them setup the logs",
      components: [],
    });
  },
} as Component<ButtonInteraction>;
