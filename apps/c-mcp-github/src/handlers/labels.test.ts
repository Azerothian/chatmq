import { ValidationError } from "@chatmq/shared";
import { describe, it, expect, vi, beforeEach } from "vitest";


import type { GitHubClient } from "../github/client.js";

import { createLabelsHandler } from "./labels.js";

// Mock GitHubClient
vi.mock("../github/client.js");

describe("Labels Handler", () => {
  let mockGitHubClient: GitHubClient;
  let labelsHandler: ReturnType<typeof createLabelsHandler>;
  const mockContext = {
    userId: "user123",
    roles: ["user"],
    permissions: ["mcp.github.admin"],
  };

  beforeEach(() => {
    mockGitHubClient = {
      addLabels: vi.fn(),
      removeLabels: vi.fn(),
    } as unknown as GitHubClient;

    labelsHandler = createLabelsHandler(mockGitHubClient);
  });

  describe("add", () => {
    it("should add labels to an issue", async () => {
      vi.mocked(mockGitHubClient.addLabels).mockResolvedValue();

      const result = await labelsHandler.add(
        {
          owner: "owner",
          repo: "repo",
          issue_number: 1,
          labels: ["bug", "feature"],
        },
        mockContext
      );

      expect(result).toEqual({ success: true });
      expect(mockGitHubClient.addLabels).toHaveBeenCalledWith({
        owner: "owner",
        repo: "repo",
        issue_number: 1,
        labels: ["bug", "feature"],
      });
    });

    it("should add a single label", async () => {
      vi.mocked(mockGitHubClient.addLabels).mockResolvedValue();

      const result = await labelsHandler.add(
        {
          owner: "owner",
          repo: "repo",
          issue_number: 1,
          labels: ["bug"],
        },
        mockContext
      );

      expect(result).toEqual({ success: true });
      expect(mockGitHubClient.addLabels).toHaveBeenCalledWith({
        owner: "owner",
        repo: "repo",
        issue_number: 1,
        labels: ["bug"],
      });
    });

    it("should add multiple labels", async () => {
      vi.mocked(mockGitHubClient.addLabels).mockResolvedValue();

      const result = await labelsHandler.add(
        {
          owner: "owner",
          repo: "repo",
          issue_number: 42,
          labels: ["bug", "feature", "high-priority", "documentation"],
        },
        mockContext
      );

      expect(result).toEqual({ success: true });
      expect(mockGitHubClient.addLabels).toHaveBeenCalledWith({
        owner: "owner",
        repo: "repo",
        issue_number: 42,
        labels: ["bug", "feature", "high-priority", "documentation"],
      });
    });

    it("should handle validation errors", async () => {
      vi.mocked(mockGitHubClient.addLabels).mockRejectedValue(
        new ValidationError("Repository not in allowed list", {
          repository: "owner/repo",
        })
      );

      await expect(
        labelsHandler.add(
          {
            owner: "owner",
            repo: "repo",
            issue_number: 1,
            labels: ["bug"],
          },
          mockContext
        )
      ).rejects.toThrow(ValidationError);
    });

    it("should handle API errors", async () => {
      vi.mocked(mockGitHubClient.addLabels).mockRejectedValue(
        new Error("Label does not exist")
      );

      await expect(
        labelsHandler.add(
          {
            owner: "owner",
            repo: "repo",
            issue_number: 1,
            labels: ["nonexistent-label"],
          },
          mockContext
        )
      ).rejects.toThrow("Label does not exist");
    });

    it("should handle issue not found", async () => {
      vi.mocked(mockGitHubClient.addLabels).mockRejectedValue(
        new Error("Issue not found")
      );

      await expect(
        labelsHandler.add(
          {
            owner: "owner",
            repo: "repo",
            issue_number: 999,
            labels: ["bug"],
          },
          mockContext
        )
      ).rejects.toThrow("Issue not found");
    });
  });

  describe("remove", () => {
    it("should remove labels from an issue", async () => {
      vi.mocked(mockGitHubClient.removeLabels).mockResolvedValue();

      const result = await labelsHandler.remove(
        {
          owner: "owner",
          repo: "repo",
          issue_number: 1,
          labels: ["bug", "wontfix"],
        },
        mockContext
      );

      expect(result).toEqual({ success: true });
      expect(mockGitHubClient.removeLabels).toHaveBeenCalledWith({
        owner: "owner",
        repo: "repo",
        issue_number: 1,
        labels: ["bug", "wontfix"],
      });
    });

    it("should remove a single label", async () => {
      vi.mocked(mockGitHubClient.removeLabels).mockResolvedValue();

      const result = await labelsHandler.remove(
        {
          owner: "owner",
          repo: "repo",
          issue_number: 1,
          labels: ["bug"],
        },
        mockContext
      );

      expect(result).toEqual({ success: true });
      expect(mockGitHubClient.removeLabels).toHaveBeenCalledWith({
        owner: "owner",
        repo: "repo",
        issue_number: 1,
        labels: ["bug"],
      });
    });

    it("should remove multiple labels", async () => {
      vi.mocked(mockGitHubClient.removeLabels).mockResolvedValue();

      const result = await labelsHandler.remove(
        {
          owner: "owner",
          repo: "repo",
          issue_number: 42,
          labels: ["bug", "feature", "wip"],
        },
        mockContext
      );

      expect(result).toEqual({ success: true });
      expect(mockGitHubClient.removeLabels).toHaveBeenCalledWith({
        owner: "owner",
        repo: "repo",
        issue_number: 42,
        labels: ["bug", "feature", "wip"],
      });
    });

    it("should handle validation errors", async () => {
      vi.mocked(mockGitHubClient.removeLabels).mockRejectedValue(
        new ValidationError("Repository not in allowed list", {
          repository: "owner/repo",
        })
      );

      await expect(
        labelsHandler.remove(
          {
            owner: "owner",
            repo: "repo",
            issue_number: 1,
            labels: ["bug"],
          },
          mockContext
        )
      ).rejects.toThrow(ValidationError);
    });

    it("should handle API errors", async () => {
      vi.mocked(mockGitHubClient.removeLabels).mockRejectedValue(
        new Error("Label not found on issue")
      );

      await expect(
        labelsHandler.remove(
          {
            owner: "owner",
            repo: "repo",
            issue_number: 1,
            labels: ["nonexistent"],
          },
          mockContext
        )
      ).rejects.toThrow("Label not found on issue");
    });

    it("should handle issue not found", async () => {
      vi.mocked(mockGitHubClient.removeLabels).mockRejectedValue(
        new Error("Issue not found")
      );

      await expect(
        labelsHandler.remove(
          {
            owner: "owner",
            repo: "repo",
            issue_number: 999,
            labels: ["bug"],
          },
          mockContext
        )
      ).rejects.toThrow("Issue not found");
    });
  });

  describe("success response", () => {
    it("should return success response for add operation", async () => {
      vi.mocked(mockGitHubClient.addLabels).mockResolvedValue();

      const result = await labelsHandler.add(
        {
          owner: "owner",
          repo: "repo",
          issue_number: 1,
          labels: ["test"],
        },
        mockContext
      );

      expect(result).toHaveProperty("success", true);
      expect(Object.keys(result)).toEqual(["success"]);
    });

    it("should return success response for remove operation", async () => {
      vi.mocked(mockGitHubClient.removeLabels).mockResolvedValue();

      const result = await labelsHandler.remove(
        {
          owner: "owner",
          repo: "repo",
          issue_number: 1,
          labels: ["test"],
        },
        mockContext
      );

      expect(result).toHaveProperty("success", true);
      expect(Object.keys(result)).toEqual(["success"]);
    });
  });
});
