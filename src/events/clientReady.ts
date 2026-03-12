import { type Client, Routes } from "discord.js";
import commands from "../commands.json" with { type: "json" };
import type { Event } from "../types.ts";

export default {
  name: "clientReady",
  once: true,
  run: async (client: Client) => {
    console.log("Ready");

    const shouldDeploy =
      (await client.application?.commands.fetch())?.size != commands.length;

    if (shouldDeploy) {
      const done = await client.rest.put(
        Routes.applicationCommands(client.user!.id),
        { body: commands },
      );

      if (done) {
        console.log("commands deployed");
      }
    }
  },
} as Event;
