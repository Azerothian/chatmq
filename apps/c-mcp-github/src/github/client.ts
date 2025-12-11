import { ValidationError } from "@chatmq/shared";
import { Octokit } from "@octokit/rest";

import type {
  ListIssuesOptions,
  GetIssueParams,
  CreateIssueParams,
  UpdateIssueParams,
  ListCommentsParams,
  AddCommentParams,
  AddLabelsParams,
  RemoveLabelsParams,
  GitHubIssue,
  GitHubComment,
} from "./types.js";

export class GitHubClient {
  private octokit: Octokit;
  private allowedRepos: string[];

  constructor(token: string, allowedRepos: string[]) {
    this.octokit = new Octokit({ auth: token });
    this.allowedRepos = allowedRepos;
  }

  /**
   * Validate that a repository is in the allowed list
   */
  private validateRepo(owner: string, repo: string): void {
    const fullName = `${owner}/${repo}`;
    if (!this.allowedRepos.includes(fullName)) {
      throw new ValidationError(`Repository ${fullName} not in allowed list`, {
        repository: fullName,
        allowedRepos: this.allowedRepos,
      });
    }
  }

  /**
   * List issues for a repository
   */
  async listIssues(
    owner: string,
    repo: string,
    options?: ListIssuesOptions
  ): Promise<GitHubIssue[]> {
    this.validateRepo(owner, repo);

    const response = await this.octokit.issues.listForRepo({
      owner,
      repo,
      ...options,
    });

    return response.data as GitHubIssue[];
  }

  /**
   * Get a single issue
   */
  async getIssue(params: GetIssueParams): Promise<GitHubIssue> {
    this.validateRepo(params.owner, params.repo);

    const response = await this.octokit.issues.get({
      owner: params.owner,
      repo: params.repo,
      issue_number: params.issue_number,
    });

    return response.data as GitHubIssue;
  }

  /**
   * Create a new issue
   */
  async createIssue(params: CreateIssueParams): Promise<GitHubIssue> {
    this.validateRepo(params.owner, params.repo);

    const response = await this.octokit.issues.create({
      owner: params.owner,
      repo: params.repo,
      title: params.title,
      body: params.body,
      labels: params.labels,
      assignees: params.assignees,
      milestone: params.milestone,
    });

    return response.data as GitHubIssue;
  }

  /**
   * Update an existing issue
   */
  async updateIssue(params: UpdateIssueParams): Promise<GitHubIssue> {
    this.validateRepo(params.owner, params.repo);

    const response = await this.octokit.issues.update({
      owner: params.owner,
      repo: params.repo,
      issue_number: params.issue_number,
      title: params.title,
      body: params.body,
      state: params.state,
      labels: params.labels,
      assignees: params.assignees,
      milestone: params.milestone,
    });

    return response.data as GitHubIssue;
  }

  /**
   * List comments on an issue
   */
  async listComments(params: ListCommentsParams): Promise<GitHubComment[]> {
    this.validateRepo(params.owner, params.repo);

    const response = await this.octokit.issues.listComments({
      owner: params.owner,
      repo: params.repo,
      issue_number: params.issue_number,
      since: params.since,
      per_page: params.per_page,
      page: params.page,
    });

    return response.data as GitHubComment[];
  }

  /**
   * Add a comment to an issue
   */
  async addComment(params: AddCommentParams): Promise<GitHubComment> {
    this.validateRepo(params.owner, params.repo);

    const response = await this.octokit.issues.createComment({
      owner: params.owner,
      repo: params.repo,
      issue_number: params.issue_number,
      body: params.body,
    });

    return response.data as GitHubComment;
  }

  /**
   * Add labels to an issue
   */
  async addLabels(params: AddLabelsParams): Promise<void> {
    this.validateRepo(params.owner, params.repo);

    await this.octokit.issues.addLabels({
      owner: params.owner,
      repo: params.repo,
      issue_number: params.issue_number,
      labels: params.labels,
    });
  }

  /**
   * Remove labels from an issue
   */
  async removeLabels(params: RemoveLabelsParams): Promise<void> {
    this.validateRepo(params.owner, params.repo);

    for (const label of params.labels) {
      await this.octokit.issues.removeLabel({
        owner: params.owner,
        repo: params.repo,
        issue_number: params.issue_number,
        name: label,
      });
    }
  }

  /**
   * Get allowed repositories
   */
  getAllowedRepos(): string[] {
    return [...this.allowedRepos];
  }

  /**
   * Get GitHub API rate limit information
   */
  async getRateLimit(): Promise<{ remaining: number; limit: number; reset: number }> {
    const response = await this.octokit.rateLimit.get();
    return {
      remaining: response.data.rate.remaining,
      limit: response.data.rate.limit,
      reset: response.data.rate.reset,
    };
  }
}
