import { ValidationError } from "@chatmq/shared";
import { describe, it, expect, vi, beforeEach } from "vitest";

import { GitHubClient } from "./client.js";

// Mock @octokit/rest
vi.mock("@octokit/rest", () => ({
  Octokit: vi.fn().mockImplementation(() => ({
    issues: {
      listForRepo: vi.fn(),
      get: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      listComments: vi.fn(),
      createComment: vi.fn(),
      addLabels: vi.fn(),
      removeLabel: vi.fn(),
    },
  })),
}));

describe("GitHubClient", () => {
  let client: GitHubClient;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let mockOctokit: any;

  beforeEach(() => {
    const allowedRepos = ["owner/repo1", "owner/repo2"];
    client = new GitHubClient("fake-token", allowedRepos);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    mockOctokit = (client as any).octokit;
  });

  describe("validateRepo", () => {
    it("should allow repositories in the allowed list", async () => {
      mockOctokit.issues.listForRepo.mockResolvedValue({
        data: [],
      });

      await expect(client.listIssues("owner", "repo1")).resolves.toBeDefined();
    });

    it("should reject repositories not in the allowed list", async () => {
      await expect(client.listIssues("owner", "unauthorized-repo")).rejects.toThrow(
        ValidationError
      );
      await expect(client.listIssues("owner", "unauthorized-repo")).rejects.toThrow(
        "Repository owner/unauthorized-repo not in allowed list"
      );
    });
  });

  describe("listIssues", () => {
    it("should list issues for a repository", async () => {
      const mockIssues = [
        {
          id: 1,
          number: 1,
          title: "Test issue",
          state: "open",
          user: { login: "testuser", id: 123 },
          labels: [],
          assignees: [],
          created_at: "2024-01-01T00:00:00Z",
          updated_at: "2024-01-01T00:00:00Z",
          html_url: "https://github.com/owner/repo1/issues/1",
        },
      ];

      mockOctokit.issues.listForRepo.mockResolvedValue({ data: mockIssues });

      const result = await client.listIssues("owner", "repo1");

      expect(result).toEqual(mockIssues);
      expect(mockOctokit.issues.listForRepo).toHaveBeenCalledWith({
        owner: "owner",
        repo: "repo1",
      });
    });

    it("should pass options to the API", async () => {
      mockOctokit.issues.listForRepo.mockResolvedValue({ data: [] });

      await client.listIssues("owner", "repo1", {
        state: "closed",
        labels: "bug",
        per_page: 50,
      });

      expect(mockOctokit.issues.listForRepo).toHaveBeenCalledWith({
        owner: "owner",
        repo: "repo1",
        state: "closed",
        labels: "bug",
        per_page: 50,
      });
    });
  });

  describe("getIssue", () => {
    it("should get a single issue", async () => {
      const mockIssue = {
        id: 1,
        number: 42,
        title: "Test issue",
        state: "open",
        user: { login: "testuser", id: 123 },
        labels: [],
        assignees: [],
        created_at: "2024-01-01T00:00:00Z",
        updated_at: "2024-01-01T00:00:00Z",
        html_url: "https://github.com/owner/repo1/issues/42",
      };

      mockOctokit.issues.get.mockResolvedValue({ data: mockIssue });

      const result = await client.getIssue({
        owner: "owner",
        repo: "repo1",
        issue_number: 42,
      });

      expect(result).toEqual(mockIssue);
      expect(mockOctokit.issues.get).toHaveBeenCalledWith({
        owner: "owner",
        repo: "repo1",
        issue_number: 42,
      });
    });
  });

  describe("createIssue", () => {
    it("should create a new issue", async () => {
      const mockIssue = {
        id: 1,
        number: 1,
        title: "New issue",
        body: "Issue body",
        state: "open",
        user: { login: "testuser", id: 123 },
        labels: [],
        assignees: [],
        created_at: "2024-01-01T00:00:00Z",
        updated_at: "2024-01-01T00:00:00Z",
        html_url: "https://github.com/owner/repo1/issues/1",
      };

      mockOctokit.issues.create.mockResolvedValue({ data: mockIssue });

      const result = await client.createIssue({
        owner: "owner",
        repo: "repo1",
        title: "New issue",
        body: "Issue body",
        labels: ["bug"],
      });

      expect(result).toEqual(mockIssue);
      expect(mockOctokit.issues.create).toHaveBeenCalledWith({
        owner: "owner",
        repo: "repo1",
        title: "New issue",
        body: "Issue body",
        labels: ["bug"],
        assignees: undefined,
        milestone: undefined,
      });
    });
  });

  describe("updateIssue", () => {
    it("should update an existing issue", async () => {
      const mockIssue = {
        id: 1,
        number: 42,
        title: "Updated title",
        state: "closed",
        user: { login: "testuser", id: 123 },
        labels: [],
        assignees: [],
        created_at: "2024-01-01T00:00:00Z",
        updated_at: "2024-01-02T00:00:00Z",
        html_url: "https://github.com/owner/repo1/issues/42",
      };

      mockOctokit.issues.update.mockResolvedValue({ data: mockIssue });

      const result = await client.updateIssue({
        owner: "owner",
        repo: "repo1",
        issue_number: 42,
        title: "Updated title",
        state: "closed",
      });

      expect(result).toEqual(mockIssue);
      expect(mockOctokit.issues.update).toHaveBeenCalledWith({
        owner: "owner",
        repo: "repo1",
        issue_number: 42,
        title: "Updated title",
        state: "closed",
        body: undefined,
        labels: undefined,
        assignees: undefined,
        milestone: undefined,
      });
    });
  });

  describe("listComments", () => {
    it("should list comments for an issue", async () => {
      const mockComments = [
        {
          id: 1,
          user: { login: "testuser", id: 123 },
          body: "Test comment",
          created_at: "2024-01-01T00:00:00Z",
          updated_at: "2024-01-01T00:00:00Z",
          html_url: "https://github.com/owner/repo1/issues/42#issuecomment-1",
        },
      ];

      mockOctokit.issues.listComments.mockResolvedValue({ data: mockComments });

      const result = await client.listComments({
        owner: "owner",
        repo: "repo1",
        issue_number: 42,
      });

      expect(result).toEqual(mockComments);
      expect(mockOctokit.issues.listComments).toHaveBeenCalledWith({
        owner: "owner",
        repo: "repo1",
        issue_number: 42,
        since: undefined,
        per_page: undefined,
        page: undefined,
      });
    });
  });

  describe("addComment", () => {
    it("should add a comment to an issue", async () => {
      const mockComment = {
        id: 1,
        user: { login: "testuser", id: 123 },
        body: "New comment",
        created_at: "2024-01-01T00:00:00Z",
        updated_at: "2024-01-01T00:00:00Z",
        html_url: "https://github.com/owner/repo1/issues/42#issuecomment-1",
      };

      mockOctokit.issues.createComment.mockResolvedValue({ data: mockComment });

      const result = await client.addComment({
        owner: "owner",
        repo: "repo1",
        issue_number: 42,
        body: "New comment",
      });

      expect(result).toEqual(mockComment);
      expect(mockOctokit.issues.createComment).toHaveBeenCalledWith({
        owner: "owner",
        repo: "repo1",
        issue_number: 42,
        body: "New comment",
      });
    });
  });

  describe("addLabels", () => {
    it("should add labels to an issue", async () => {
      mockOctokit.issues.addLabels.mockResolvedValue({ data: [] });

      await client.addLabels({
        owner: "owner",
        repo: "repo1",
        issue_number: 42,
        labels: ["bug", "priority"],
      });

      expect(mockOctokit.issues.addLabels).toHaveBeenCalledWith({
        owner: "owner",
        repo: "repo1",
        issue_number: 42,
        labels: ["bug", "priority"],
      });
    });
  });

  describe("removeLabels", () => {
    it("should remove labels from an issue", async () => {
      mockOctokit.issues.removeLabel.mockResolvedValue({ data: {} });

      await client.removeLabels({
        owner: "owner",
        repo: "repo1",
        issue_number: 42,
        labels: ["bug", "priority"],
      });

      expect(mockOctokit.issues.removeLabel).toHaveBeenCalledTimes(2);
      expect(mockOctokit.issues.removeLabel).toHaveBeenCalledWith({
        owner: "owner",
        repo: "repo1",
        issue_number: 42,
        name: "bug",
      });
      expect(mockOctokit.issues.removeLabel).toHaveBeenCalledWith({
        owner: "owner",
        repo: "repo1",
        issue_number: 42,
        name: "priority",
      });
    });
  });

  describe("getAllowedRepos", () => {
    it("should return a copy of allowed repositories", () => {
      const repos = client.getAllowedRepos();

      expect(repos).toEqual(["owner/repo1", "owner/repo2"]);

      // Ensure it's a copy, not the original array
      repos.push("owner/repo3");
      expect(client.getAllowedRepos()).toEqual(["owner/repo1", "owner/repo2"]);
    });
  });
});
