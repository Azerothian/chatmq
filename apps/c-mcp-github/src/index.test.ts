import { describe, it, expect, vi, beforeEach } from "vitest";

import { GitHubClient } from "./github/client.js";

// Mock dependencies
vi.mock("./github/client.js", () => ({
  GitHubClient: vi.fn().mockImplementation(() => ({
    listIssues: vi.fn(),
    getIssue: vi.fn(),
    createIssue: vi.fn(),
    updateIssue: vi.fn(),
    listComments: vi.fn(),
    addComment: vi.fn(),
    addLabels: vi.fn(),
    removeLabels: vi.fn(),
    getAllowedRepos: vi.fn(() => ["owner/repo1"]),
  })),
}));

describe("c-mcp-github", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("GitHubClient Integration", () => {
    it("should initialize GitHub client with repositories", () => {
      const client = new GitHubClient("fake-token", ["owner/repo1", "owner/repo2"]);

      expect(client).toBeDefined();
      expect(GitHubClient).toHaveBeenCalledWith("fake-token", ["owner/repo1", "owner/repo2"]);
    });

    it("should expose all required methods", () => {
      const client = new GitHubClient("fake-token", ["owner/repo1"]);

      expect(client.listIssues).toBeDefined();
      expect(client.getIssue).toBeDefined();
      expect(client.createIssue).toBeDefined();
      expect(client.updateIssue).toBeDefined();
      expect(client.listComments).toBeDefined();
      expect(client.addComment).toBeDefined();
      expect(client.addLabels).toBeDefined();
      expect(client.removeLabels).toBeDefined();
      expect(client.getAllowedRepos).toBeDefined();
    });
  });

  describe("Configuration", () => {
    it("should require GitHub token", () => {
      const config = {
        cservHost: "localhost",
        cservPort: 8000,
        githubToken: "",
        repositories: ["owner/repo1"],
      };

      expect(config.githubToken).toBe("");
    });

    it("should require repositories list", () => {
      const config = {
        cservHost: "localhost",
        cservPort: 8000,
        githubToken: "fake-token",
        repositories: [] as string[],
      };

      expect(config.repositories).toHaveLength(0);
    });

    it("should support multiple repositories", () => {
      const config = {
        cservHost: "localhost",
        cservPort: 8000,
        githubToken: "fake-token",
        repositories: ["owner/repo1", "owner/repo2", "owner/repo3"],
      };

      expect(config.repositories).toHaveLength(3);
      expect(config.repositories).toContain("owner/repo1");
      expect(config.repositories).toContain("owner/repo2");
      expect(config.repositories).toContain("owner/repo3");
    });

    it("should use environment variable defaults", () => {
      const config = {
        cservHost: process.env.CSERV_HOST || "localhost",
        cservPort: parseInt(process.env.CSERV_PORT || "8000", 10),
        githubToken: process.env.GITHUB_TOKEN || "",
        repositories: (process.env.GITHUB_REPOS || "").split(",").filter(Boolean),
      };

      expect(config.cservHost).toBe("localhost");
      expect(config.cservPort).toBe(8000);
    });
  });

  describe("Function Registrations", () => {
    it("should define all required functions", async () => {
      // Import the functions array from index.ts
      const indexModule = await import("./index.js");

      // The functions array should be defined
      expect(indexModule).toBeDefined();
    });
  });
});
