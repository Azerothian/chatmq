import type { UserContext } from "@chatmq/shared";

import type { GitHubClient } from "../github/client.js";
import type { AddLabelsParams, RemoveLabelsParams } from "../github/types.js";

/**
 * Labels operation response
 */
export interface LabelsResponse {
  success: boolean;
}

/**
 * Create labels handler
 */
export function createLabelsHandler(github: GitHubClient) {
  return {
    /**
     * Add labels to an issue
     */
    async add(params: AddLabelsParams, _context: UserContext): Promise<LabelsResponse> {
      await github.addLabels(params);
      return { success: true };
    },

    /**
     * Remove labels from an issue
     */
    async remove(params: RemoveLabelsParams, _context: UserContext): Promise<LabelsResponse> {
      await github.removeLabels(params);
      return { success: true };
    },
  };
}
