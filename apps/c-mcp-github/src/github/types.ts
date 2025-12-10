// GitHub API types

export interface ListIssuesOptions {
  state?: "open" | "closed" | "all";
  labels?: string;
  sort?: "created" | "updated" | "comments";
  direction?: "asc" | "desc";
  since?: string;
  per_page?: number;
  page?: number;
}

export interface GetIssueParams {
  owner: string;
  repo: string;
  issue_number: number;
}

export interface CreateIssueParams {
  owner: string;
  repo: string;
  title: string;
  body?: string;
  labels?: string[];
  assignees?: string[];
  milestone?: number;
}

export interface UpdateIssueParams {
  owner: string;
  repo: string;
  issue_number: number;
  title?: string;
  body?: string;
  state?: "open" | "closed";
  labels?: string[];
  assignees?: string[];
  milestone?: number;
}

export interface ListCommentsParams {
  owner: string;
  repo: string;
  issue_number: number;
  since?: string;
  per_page?: number;
  page?: number;
}

export interface AddCommentParams {
  owner: string;
  repo: string;
  issue_number: number;
  body: string;
}

export interface AddLabelsParams {
  owner: string;
  repo: string;
  issue_number: number;
  labels: string[];
}

export interface RemoveLabelsParams {
  owner: string;
  repo: string;
  issue_number: number;
  labels: string[];
}

export interface GitHubIssue {
  id: number;
  number: number;
  title: string;
  body?: string;
  state: string;
  user: {
    login: string;
    id: number;
  };
  labels: Array<{
    id: number;
    name: string;
    color: string;
  }>;
  assignees: Array<{
    login: string;
    id: number;
  }>;
  created_at: string;
  updated_at: string;
  closed_at?: string;
  html_url: string;
}

export interface GitHubComment {
  id: number;
  user: {
    login: string;
    id: number;
  };
  body: string;
  created_at: string;
  updated_at: string;
  html_url: string;
}
