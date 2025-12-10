import { ValidationError } from "@chatmq/shared";
import { describe, it, expect, vi, beforeEach } from "vitest";


import type { GitHubClient } from "../github/client.js";
import type { GitHubComment } from "../github/types.js";

import { createCommentsHandler } from "./comments.js";

// Mock GitHubClient
vi.mock("../github/client.js");

describe("Comments Handler", () => {
  let mockGitHubClient: GitHubClient;
  let commentsHandler: ReturnType<typeof createCommentsHandler>;
  const mockContext = {
    userId: "user123",
    roles: ["user"],
    permissions: ["mcp.github.read"],
  };

  beforeEach(() => {
    mockGitHubClient = {
      listComments: vi.fn(),
      addComment: vi.fn(),
    } as unknown as GitHubClient;

    commentsHandler = createCommentsHandler(mockGitHubClient);
  });

  describe("list", () => {
    it("should list comments with default parameters", async () => {
      const mockComments: GitHubComment[] = [
        {
          id: 1,
          user: { login: "commenter1", id: 123 },
          body: "First comment",
          created_at: "2024-01-01T00:00:00Z",
          updated_at: "2024-01-01T00:00:00Z",
          html_url: "https://github.com/owner/repo/issues/1#comment-1",
        },
        {
          id: 2,
          user: { login: "commenter2", id: 456 },
          body: "Second comment",
          created_at: "2024-01-02T00:00:00Z",
          updated_at: "2024-01-02T00:00:00Z",
          html_url: "https://github.com/owner/repo/issues/1#comment-2",
        },
      ];

      vi.mocked(mockGitHubClient.listComments).mockResolvedValue(mockComments);

      const result = await commentsHandler.list(
        {
          owner: "owner",
          repo: "repo",
          issue_number: 1,
        },
        mockContext
      );

      expect(result.comments).toHaveLength(2);
      expect(result.comments[0]).toEqual({
        id: 1,
        user: "commenter1",
        body: "First comment",
        created_at: "2024-01-01T00:00:00Z",
        updated_at: "2024-01-01T00:00:00Z",
        html_url: "https://github.com/owner/repo/issues/1#comment-1",
      });
      expect(result.hasMore).toBe(false);
      expect(mockGitHubClient.listComments).toHaveBeenCalledWith({
        owner: "owner",
        repo: "repo",
        issue_number: 1,
        page: undefined,
        per_page: 30,
      });
    });

    it("should list comments with pagination", async () => {
      const mockComments = Array(50).fill({
        id: 1,
        user: { login: "user", id: 1 },
        body: "Comment",
        created_at: "2024-01-01T00:00:00Z",
        updated_at: "2024-01-01T00:00:00Z",
        html_url: "https://github.com/owner/repo/issues/1#comment-1",
      }) as GitHubComment[];

      vi.mocked(mockGitHubClient.listComments).mockResolvedValue(mockComments);

      const result = await commentsHandler.list(
        {
          owner: "owner",
          repo: "repo",
          issue_number: 1,
          page: 2,
          per_page: 50,
        },
        mockContext
      );

      expect(result.hasMore).toBe(true);
      expect(mockGitHubClient.listComments).toHaveBeenCalledWith({
        owner: "owner",
        repo: "repo",
        issue_number: 1,
        page: 2,
        per_page: 50,
      });
    });

    it("should handle empty comments list", async () => {
      vi.mocked(mockGitHubClient.listComments).mockResolvedValue([]);

      const result = await commentsHandler.list(
        {
          owner: "owner",
          repo: "repo",
          issue_number: 1,
        },
        mockContext
      );

      expect(result.comments).toHaveLength(0);
      expect(result.hasMore).toBe(false);
    });

    it("should handle validation errors", async () => {
      vi.mocked(mockGitHubClient.listComments).mockRejectedValue(
        new ValidationError("Repository not in allowed list", {
          repository: "owner/repo",
        })
      );

      await expect(
        commentsHandler.list(
          { owner: "owner", repo: "repo", issue_number: 1 },
          mockContext
        )
      ).rejects.toThrow(ValidationError);
    });

    it("should indicate hasMore correctly with exact page size", async () => {
      const mockComments = Array(30).fill({
        id: 1,
        user: { login: "user", id: 1 },
        body: "Comment",
        created_at: "2024-01-01T00:00:00Z",
        updated_at: "2024-01-01T00:00:00Z",
        html_url: "https://github.com/owner/repo/issues/1#comment-1",
      }) as GitHubComment[];

      vi.mocked(mockGitHubClient.listComments).mockResolvedValue(mockComments);

      const result = await commentsHandler.list(
        {
          owner: "owner",
          repo: "repo",
          issue_number: 1,
        },
        mockContext
      );

      expect(result.hasMore).toBe(true);
    });

    it("should indicate hasMore as false with less than page size", async () => {
      const mockComments = Array(15).fill({
        id: 1,
        user: { login: "user", id: 1 },
        body: "Comment",
        created_at: "2024-01-01T00:00:00Z",
        updated_at: "2024-01-01T00:00:00Z",
        html_url: "https://github.com/owner/repo/issues/1#comment-1",
      }) as GitHubComment[];

      vi.mocked(mockGitHubClient.listComments).mockResolvedValue(mockComments);

      const result = await commentsHandler.list(
        {
          owner: "owner",
          repo: "repo",
          issue_number: 1,
        },
        mockContext
      );

      expect(result.hasMore).toBe(false);
    });
  });

  describe("add", () => {
    it("should add a comment to an issue", async () => {
      const mockComment: GitHubComment = {
        id: 123,
        user: { login: "testuser", id: 456 },
        body: "New comment",
        created_at: "2024-01-01T00:00:00Z",
        updated_at: "2024-01-01T00:00:00Z",
        html_url: "https://github.com/owner/repo/issues/1#comment-123",
      };

      vi.mocked(mockGitHubClient.addComment).mockResolvedValue(mockComment);

      const result = await commentsHandler.add(
        {
          owner: "owner",
          repo: "repo",
          issue_number: 1,
          body: "New comment",
        },
        mockContext
      );

      expect(result).toEqual({
        id: 123,
        user: "testuser",
        body: "New comment",
        created_at: "2024-01-01T00:00:00Z",
        updated_at: "2024-01-01T00:00:00Z",
        html_url: "https://github.com/owner/repo/issues/1#comment-123",
      });
      expect(mockGitHubClient.addComment).toHaveBeenCalledWith({
        owner: "owner",
        repo: "repo",
        issue_number: 1,
        body: "New comment",
      });
    });

    it("should add multiline comment", async () => {
      const multilineBody = "Line 1\nLine 2\nLine 3";
      const mockComment: GitHubComment = {
        id: 123,
        user: { login: "testuser", id: 456 },
        body: multilineBody,
        created_at: "2024-01-01T00:00:00Z",
        updated_at: "2024-01-01T00:00:00Z",
        html_url: "https://github.com/owner/repo/issues/1#comment-123",
      };

      vi.mocked(mockGitHubClient.addComment).mockResolvedValue(mockComment);

      const result = await commentsHandler.add(
        {
          owner: "owner",
          repo: "repo",
          issue_number: 1,
          body: multilineBody,
        },
        mockContext
      );

      expect(result.body).toBe(multilineBody);
    });

    it("should handle API errors when adding comment", async () => {
      vi.mocked(mockGitHubClient.addComment).mockRejectedValue(
        new Error("Issue is locked")
      );

      await expect(
        commentsHandler.add(
          {
            owner: "owner",
            repo: "repo",
            issue_number: 1,
            body: "Comment",
          },
          mockContext
        )
      ).rejects.toThrow("Issue is locked");
    });

    it("should handle validation errors when adding comment", async () => {
      vi.mocked(mockGitHubClient.addComment).mockRejectedValue(
        new ValidationError("Repository not in allowed list", {
          repository: "owner/repo",
        })
      );

      await expect(
        commentsHandler.add(
          {
            owner: "owner",
            repo: "repo",
            issue_number: 1,
            body: "Comment",
          },
          mockContext
        )
      ).rejects.toThrow(ValidationError);
    });
  });

  describe("formatComment", () => {
    it("should format comment with all fields", async () => {
      const mockComment: GitHubComment = {
        id: 999,
        user: { login: "commentauthor", id: 789 },
        body: "Detailed comment",
        created_at: "2024-01-01T10:00:00Z",
        updated_at: "2024-01-01T12:00:00Z",
        html_url: "https://github.com/owner/repo/issues/42#comment-999",
      };

      vi.mocked(mockGitHubClient.addComment).mockResolvedValue(mockComment);

      const result = await commentsHandler.add(
        {
          owner: "owner",
          repo: "repo",
          issue_number: 42,
          body: "Detailed comment",
        },
        mockContext
      );

      expect(result).toEqual({
        id: 999,
        user: "commentauthor",
        body: "Detailed comment",
        created_at: "2024-01-01T10:00:00Z",
        updated_at: "2024-01-01T12:00:00Z",
        html_url: "https://github.com/owner/repo/issues/42#comment-999",
      });
    });
  });
});
