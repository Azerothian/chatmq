import { ValidationError } from "@chatmq/shared";
import { describe, it, expect, vi, beforeEach } from "vitest";


import type { GitHubClient } from "../github/client.js";
import type { GitHubIssue } from "../github/types.js";

import { createIssuesHandler } from "./issues.js";

// Mock GitHubClient
vi.mock("../github/client.js");

describe("Issues Handler", () => {
  let mockGitHubClient: GitHubClient;
  let issuesHandler: ReturnType<typeof createIssuesHandler>;
  const mockContext = {
    userId: "user123",
    roles: ["user"],
    permissions: ["mcp.github.read"],
  };

  beforeEach(() => {
    mockGitHubClient = {
      listIssues: vi.fn(),
      getIssue: vi.fn(),
      createIssue: vi.fn(),
      updateIssue: vi.fn(),
    } as unknown as GitHubClient;

    issuesHandler = createIssuesHandler(mockGitHubClient);
  });

  describe("list", () => {
    it("should list issues with default parameters", async () => {
      const mockIssues: GitHubIssue[] = [
        {
          id: 1,
          number: 1,
          title: "Test Issue",
          body: "Test body",
          state: "open",
          user: { login: "testuser", id: 123 },
          labels: [{ id: 1, name: "bug", color: "red" }],
          assignees: [{ login: "assignee1", id: 456 }],
          created_at: "2024-01-01T00:00:00Z",
          updated_at: "2024-01-02T00:00:00Z",
          html_url: "https://github.com/owner/repo/issues/1",
        },
      ];

      vi.mocked(mockGitHubClient.listIssues).mockResolvedValue(mockIssues);

      const result = await issuesHandler.list(
        {
          owner: "owner",
          repo: "repo",
        },
        mockContext
      );

      expect(result.issues).toHaveLength(1);
      expect(result.issues[0]).toEqual({
        number: 1,
        title: "Test Issue",
        body: "Test body",
        state: "open",
        labels: ["bug"],
        assignees: ["assignee1"],
        created_at: "2024-01-01T00:00:00Z",
        updated_at: "2024-01-02T00:00:00Z",
        html_url: "https://github.com/owner/repo/issues/1",
        user: "testuser",
      });
      expect(result.hasMore).toBe(false);
      expect(mockGitHubClient.listIssues).toHaveBeenCalledWith("owner", "repo", {
        state: "open",
        labels: undefined,
        page: undefined,
        per_page: 30,
      });
    });

    it("should list issues with custom state and labels", async () => {
      vi.mocked(mockGitHubClient.listIssues).mockResolvedValue([]);

      await issuesHandler.list(
        {
          owner: "owner",
          repo: "repo",
          state: "closed",
          labels: ["bug", "feature"],
          page: 2,
          per_page: 50,
        },
        mockContext
      );

      expect(mockGitHubClient.listIssues).toHaveBeenCalledWith("owner", "repo", {
        state: "closed",
        labels: "bug,feature",
        page: 2,
        per_page: 50,
      });
    });

    it("should indicate hasMore when full page returned", async () => {
      const mockIssues = Array(30).fill({
        id: 1,
        number: 1,
        title: "Test",
        state: "open",
        user: { login: "user", id: 1 },
        labels: [],
        assignees: [],
        created_at: "2024-01-01T00:00:00Z",
        updated_at: "2024-01-02T00:00:00Z",
        html_url: "https://github.com/owner/repo/issues/1",
      }) as GitHubIssue[];

      vi.mocked(mockGitHubClient.listIssues).mockResolvedValue(mockIssues);

      const result = await issuesHandler.list(
        { owner: "owner", repo: "repo" },
        mockContext
      );

      expect(result.hasMore).toBe(true);
    });

    it("should handle validation errors", async () => {
      vi.mocked(mockGitHubClient.listIssues).mockRejectedValue(
        new ValidationError("Repository not in allowed list", {
          repository: "owner/repo",
        })
      );

      await expect(
        issuesHandler.list({ owner: "owner", repo: "repo" }, mockContext)
      ).rejects.toThrow(ValidationError);
    });
  });

  describe("get", () => {
    it("should get a single issue", async () => {
      const mockIssue: GitHubIssue = {
        id: 1,
        number: 42,
        title: "Test Issue",
        body: "Test body",
        state: "open",
        user: { login: "testuser", id: 123 },
        labels: [
          { id: 1, name: "bug", color: "red" },
          { id: 2, name: "priority", color: "blue" },
        ],
        assignees: [],
        created_at: "2024-01-01T00:00:00Z",
        updated_at: "2024-01-02T00:00:00Z",
        html_url: "https://github.com/owner/repo/issues/42",
      };

      vi.mocked(mockGitHubClient.getIssue).mockResolvedValue(mockIssue);

      const result = await issuesHandler.get(
        {
          owner: "owner",
          repo: "repo",
          issue_number: 42,
        },
        mockContext
      );

      expect(result).toEqual({
        number: 42,
        title: "Test Issue",
        body: "Test body",
        state: "open",
        labels: ["bug", "priority"],
        assignees: [],
        created_at: "2024-01-01T00:00:00Z",
        updated_at: "2024-01-02T00:00:00Z",
        html_url: "https://github.com/owner/repo/issues/42",
        user: "testuser",
      });
    });

    it("should handle issue not found", async () => {
      vi.mocked(mockGitHubClient.getIssue).mockRejectedValue(
        new Error("Not found")
      );

      await expect(
        issuesHandler.get(
          { owner: "owner", repo: "repo", issue_number: 999 },
          mockContext
        )
      ).rejects.toThrow("Not found");
    });
  });

  describe("create", () => {
    it("should create issue with all fields", async () => {
      const mockIssue: GitHubIssue = {
        id: 1,
        number: 1,
        title: "New Issue",
        body: "New issue body",
        state: "open",
        user: { login: "creator", id: 123 },
        labels: [{ id: 1, name: "bug", color: "red" }],
        assignees: [{ login: "assignee1", id: 456 }],
        created_at: "2024-01-01T00:00:00Z",
        updated_at: "2024-01-01T00:00:00Z",
        html_url: "https://github.com/owner/repo/issues/1",
      };

      vi.mocked(mockGitHubClient.createIssue).mockResolvedValue(mockIssue);

      const result = await issuesHandler.create(
        {
          owner: "owner",
          repo: "repo",
          title: "New Issue",
          body: "New issue body",
          labels: ["bug"],
          assignees: ["assignee1"],
        },
        mockContext
      );

      expect(result.number).toBe(1);
      expect(result.title).toBe("New Issue");
      expect(result.labels).toEqual(["bug"]);
      expect(mockGitHubClient.createIssue).toHaveBeenCalledWith({
        owner: "owner",
        repo: "repo",
        title: "New Issue",
        body: "New issue body",
        labels: ["bug"],
        assignees: ["assignee1"],
      });
    });

    it("should create issue with minimal fields", async () => {
      const mockIssue: GitHubIssue = {
        id: 1,
        number: 1,
        title: "Minimal Issue",
        state: "open",
        user: { login: "creator", id: 123 },
        labels: [],
        assignees: [],
        created_at: "2024-01-01T00:00:00Z",
        updated_at: "2024-01-01T00:00:00Z",
        html_url: "https://github.com/owner/repo/issues/1",
      };

      vi.mocked(mockGitHubClient.createIssue).mockResolvedValue(mockIssue);

      const result = await issuesHandler.create(
        {
          owner: "owner",
          repo: "repo",
          title: "Minimal Issue",
        },
        mockContext
      );

      expect(result.number).toBe(1);
      expect(result.labels).toEqual([]);
      expect(result.assignees).toEqual([]);
    });
  });

  describe("update", () => {
    it("should update issue state", async () => {
      const mockIssue: GitHubIssue = {
        id: 1,
        number: 1,
        title: "Test Issue",
        body: "Test body",
        state: "closed",
        user: { login: "testuser", id: 123 },
        labels: [],
        assignees: [],
        created_at: "2024-01-01T00:00:00Z",
        updated_at: "2024-01-02T00:00:00Z",
        html_url: "https://github.com/owner/repo/issues/1",
      };

      vi.mocked(mockGitHubClient.updateIssue).mockResolvedValue(mockIssue);

      const result = await issuesHandler.update(
        {
          owner: "owner",
          repo: "repo",
          issue_number: 1,
          state: "closed",
        },
        mockContext
      );

      expect(result.state).toBe("closed");
      expect(mockGitHubClient.updateIssue).toHaveBeenCalledWith({
        owner: "owner",
        repo: "repo",
        issue_number: 1,
        state: "closed",
      });
    });

    it("should update issue title and body", async () => {
      const mockIssue: GitHubIssue = {
        id: 1,
        number: 1,
        title: "Updated Title",
        body: "Updated body",
        state: "open",
        user: { login: "testuser", id: 123 },
        labels: [],
        assignees: [],
        created_at: "2024-01-01T00:00:00Z",
        updated_at: "2024-01-02T00:00:00Z",
        html_url: "https://github.com/owner/repo/issues/1",
      };

      vi.mocked(mockGitHubClient.updateIssue).mockResolvedValue(mockIssue);

      const result = await issuesHandler.update(
        {
          owner: "owner",
          repo: "repo",
          issue_number: 1,
          title: "Updated Title",
          body: "Updated body",
        },
        mockContext
      );

      expect(result.title).toBe("Updated Title");
      expect(result.body).toBe("Updated body");
    });
  });

  describe("formatIssue", () => {
    it("should handle issues with undefined body", async () => {
      const mockIssue: GitHubIssue = {
        id: 1,
        number: 1,
        title: "No Body",
        body: undefined,
        state: "open",
        user: { login: "testuser", id: 123 },
        labels: [],
        assignees: [],
        created_at: "2024-01-01T00:00:00Z",
        updated_at: "2024-01-02T00:00:00Z",
        html_url: "https://github.com/owner/repo/issues/1",
      };

      vi.mocked(mockGitHubClient.getIssue).mockResolvedValue(mockIssue);

      const result = await issuesHandler.get(
        { owner: "owner", repo: "repo", issue_number: 1 },
        mockContext
      );

      expect(result.body).toBeUndefined();
    });

    it("should handle empty assignees array", async () => {
      const mockIssue: GitHubIssue = {
        id: 1,
        number: 1,
        title: "No Assignees",
        state: "open",
        user: { login: "testuser", id: 123 },
        labels: [],
        assignees: [],
        created_at: "2024-01-01T00:00:00Z",
        updated_at: "2024-01-02T00:00:00Z",
        html_url: "https://github.com/owner/repo/issues/1",
      };

      vi.mocked(mockGitHubClient.getIssue).mockResolvedValue(mockIssue);

      const result = await issuesHandler.get(
        { owner: "owner", repo: "repo", issue_number: 1 },
        mockContext
      );

      expect(result.assignees).toEqual([]);
    });
  });
});
