import type { ChatInputCommandInteraction, Interaction } from "discord.js";

export interface GithubRepo {
  name: string;
  full_name: string;
  description: string;
  url: string;
  owner: { avatar_url: string };
  html_url: string;
  created_at: string;
  pushed_at: string;
  updated_at: string;
}

export interface Event {
  name?: string;
  once?: boolean;
  run: (...args: any) => void;
}

export interface Command {
  name?: string;
  run: (interaction: ChatInputCommandInteraction) => void;
}

export interface Component<T = Interaction> {
  name?: string;
  run: (interaction: T) => void;
}
