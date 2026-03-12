import { Collection } from "discord.js";
import type { Command, Component } from "./src/types.ts";

declare module "discord.js" {
  export interface Client {
    commands: Collection<string, Commmand>;
    components: Collection<string, Component>;
  }
}
