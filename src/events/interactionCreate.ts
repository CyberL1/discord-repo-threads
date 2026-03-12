import type { Component, Event } from "../types.ts";

export default {
  name: "interactionCreate",
  run: async (interaction) => {
    if (interaction.isCommand()) {
      const command = interaction.client.commands.get(interaction.commandName);

      if (command) {
        command.run(interaction);
      }
    } else if (interaction.isMessageComponent()) {
      const compomnent = interaction.client.components.get(
        interaction.customId,
      ) as Component;

      if (compomnent) {
        compomnent.run(interaction);
      }
    }
  },
} as Event;
