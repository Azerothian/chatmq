import type { UserContext } from "@chatmq/shared";

import type { GitHubClient } from "../github/client.js";
import type {
  GetIssueParams,
  CreateIssueParams,
  UpdateIssueParams,
  ListIssuesOptions,
  GitHubIssue,
} from "../github/types.js";

/**
 * Formatted issue for MCP response
 */
export interface MCPIssue {
  number: number;
  title: string;
  body: string | undefined;
  state: string;
  labels: string[];
  assignees: string[];
  created_at: string;
  updated_at: string;
  html_url: string;
  user: string;
}

/**
 * List issues parameters
 */
export interface ListIssuesParams {
  owner: string;
  repo: string;
  state?: "open" | "closed" | "all";
  labels?: string[];
  page?: number;
  per_page?: number;
}

/**
 * List issues response
 */
export interface ListIssuesResponse {
  issues: MCPIssue[];
  hasMore: boolean;
}

/**
 * Create issues handler
 */
export function createIssuesHandler(github: GitHubClient) {
  return {
    /**
     * List issues for a repository
     */
    async list(params: ListIssuesParams, _context: UserContext): Promise<ListIssuesResponse> {
      const { owner, repo, state, labels, page, per_page } = params;

      const options: ListIssuesOptions = {
        state: state ?? "open",
        labels: labels?.join(","),
        page,
        per_page: per_page ?? 30,
      };

      const issues = await github.listIssues(owner, repo, options);

      return {
        issues: issues.map(formatIssue),
        hasMore: issues.length === (per_page ?? 30),
      };
    },

    /**
     * Get a single issue
     */
    async get(params: GetIssueParams, _context: UserContext): Promise<MCPIssue> {
      const issue = await github.getIssue(params);
      return formatIssue(issue);
    },

    /**
     * Create a new issue
     */
    async create(params: CreateIssueParams, _context: UserContext): Promise<MCPIssue> {
      const issue = await github.createIssue(params);
      return formatIssue(issue);
    },

    /**
     * Update an existing issue
     */
    async update(params: UpdateIssueParams, _context: UserContext): Promise<MCPIssue> {
      const issue = await github.updateIssue(params);
      return formatIssue(issue);
    },
  };
}

/**
 * Format GitHub issue for MCP response
 */
function formatIssue(issue: GitHubIssue): MCPIssue {
  return {
    number: issue.number,
    title: issue.title,
    body: issue.body,
    state: issue.state,
    labels: issue.labels.map((l) => l.name),
    assignees: issue.assignees?.map((a) => a.login) ?? [],
    created_at: issue.created_at,
    updated_at: issue.updated_at,
    html_url: issue.html_url,
    user: issue.user.login,
  };
}
