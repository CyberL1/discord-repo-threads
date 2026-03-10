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
