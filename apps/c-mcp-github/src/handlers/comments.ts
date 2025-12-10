import type { UserContext } from "@chatmq/shared";

import type { GitHubClient } from "../github/client.js";
import type {
  ListCommentsParams,
  AddCommentParams,
  GitHubComment,
} from "../github/types.js";

/**
 * Formatted comment for MCP response
 */
export interface MCPComment {
  id: number;
  user: string;
  body: string;
  created_at: string;
  updated_at: string;
  html_url: string;
}

/**
 * List comments response
 */
export interface ListCommentsResponse {
  comments: MCPComment[];
  hasMore: boolean;
}

/**
 * Create comments handler
 */
export function createCommentsHandler(github: GitHubClient) {
  return {
    /**
     * List comments on an issue
     */
    async list(params: ListCommentsParams, _context: UserContext): Promise<ListCommentsResponse> {
      const { owner, repo, issue_number, page, per_page } = params;

      const comments = await github.listComments({
        owner,
        repo,
        issue_number,
        page,
        per_page: per_page ?? 30,
      });

      return {
        comments: comments.map(formatComment),
        hasMore: comments.length === (per_page ?? 30),
      };
    },

    /**
     * Add a comment to an issue
     */
    async add(params: AddCommentParams, _context: UserContext): Promise<MCPComment> {
      const comment = await github.addComment(params);
      return formatComment(comment);
    },
  };
}

/**
 * Format GitHub comment for MCP response
 */
function formatComment(comment: GitHubComment): MCPComment {
  return {
    id: comment.id,
    user: comment.user.login,
    body: comment.body,
    created_at: comment.created_at,
    updated_at: comment.updated_at,
    html_url: comment.html_url,
  };
}
