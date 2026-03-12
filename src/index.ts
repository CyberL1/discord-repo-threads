import { Client, Collection } from "discord.js";
import "dotenv/config";
import { readdirSync } from "node:fs";

const client = new Client({
  intents: ["Guilds", "GuildMessages", "MessageContent"],
});

client.commands = new Collection();
client.components = new Collection();

const eventFiles = readdirSync(`${import.meta.dirname}/events`);

for (const file of eventFiles) {
  const { default: event } = await import(
    `${import.meta.dirname}/events/${file}`
  );

  const eventName = event.name || file.split(".")[0];

  console.log("Loading", eventName, "event");

  if (event.once) {
    client.once(eventName, event.run);
  } else {
    client.on(eventName, event.run);
  }
}

const commandFiles = readdirSync(`${import.meta.dirname}/commands`);

for (const file of commandFiles) {
  const { default: command } = await import(
    `${import.meta.dirname}/commands/${file}`
  );

  const commandName = command.name || file.split(".")[0];

  console.log("Loading", commandName, "command");
  client.commands.set(commandName, command);
}

const componentFiles = readdirSync(`${import.meta.dirname}/components`, {
  recursive: true,
  withFileTypes: true,
});

for (const file of componentFiles) {
  if (file.isFile()) {
    const { default: component } = await import(
      `${file.parentPath}/${file.name}`
    );

    const commandName =
      file.parentPath.split("/")[file.parentPath.split("/").length - 1];
    const componentName = `${commandName}:${component.name || file.name.split(".")[0]}`;

    console.log("Loading", componentName, "component");
    client.components.set(componentName, component);
  }
}

client.login(process.env.DISCORD_BOT_TOKEN);
