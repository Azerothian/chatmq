# Task 021: c-mcp-github Tools Implementation

## Overview
Implement all GitHub MCP tools for issue and comment management.

## Dependencies
- Task 020: c-mcp-github scaffold

## Acceptance Criteria
- [ ] Issues: list, get, create, update
- [ ] Comments: list, add
- [ ] Labels: add, remove
- [ ] Proper error handling
- [ ] Input validation

## Files to Modify/Create

### New Files
- `apps/c-mcp-github/src/handlers/issues.ts`
- `apps/c-mcp-github/src/handlers/comments.ts`
- `apps/c-mcp-github/src/handlers/labels.ts`
- `apps/c-mcp-github/src/handlers/*.test.ts`

### Modified Files
- `apps/c-mcp-github/src/index.ts` - Register handlers

## Implementation Details

### Issues Handler
```typescript
// apps/c-mcp-github/src/handlers/issues.ts
import type { GitHubClient } from '../github/client';
import type { UserContext } from '@chatmq/shared';

export function createIssuesHandler(github: GitHubClient) {
  return {
    // github.issues.list
    async list(params: ListIssuesParams, context: UserContext) {
      const { owner, repo, state, labels, page, per_page } = params;
      const response = await github.listIssues(owner, repo, {
        state: state ?? 'open',
        labels: labels?.join(','),
        page,
        per_page: per_page ?? 30,
      });
      return {
        issues: response.data.map(formatIssue),
        hasMore: response.headers.link?.includes('rel="next"'),
      };
    },

    // github.issues.get
    async get(params: GetIssueParams, context: UserContext) {
      const { owner, repo, issue_number } = params;
      const response = await github.getIssue(owner, repo, issue_number);
      return formatIssue(response.data);
    },

    // github.issues.create
    async create(params: CreateIssueParams, context: UserContext) {
      const { owner, repo, title, body, labels, assignees } = params;
      const response = await github.createIssue(owner, repo, {
        title,
        body,
        labels,
        assignees,
      });
      return formatIssue(response.data);
    },

    // github.issues.update
    async update(params: UpdateIssueParams, context: UserContext) {
      const { owner, repo, issue_number, title, body, state } = params;
      const response = await github.updateIssue(owner, repo, issue_number, {
        title,
        body,
        state,
      });
      return formatIssue(response.data);
    },
  };
}

function formatIssue(issue: GitHubIssue): MCP Issue {
  return {
    number: issue.number,
    title: issue.title,
    body: issue.body,
    state: issue.state,
    labels: issue.labels.map((l) => typeof l === 'string' ? l : l.name),
    assignees: issue.assignees?.map((a) => a.login) ?? [],
    created_at: issue.created_at,
    updated_at: issue.updated_at,
    html_url: issue.html_url,
  };
}
```

### Comments Handler
```typescript
// apps/c-mcp-github/src/handlers/comments.ts
export function createCommentsHandler(github: GitHubClient) {
  return {
    // github.comments.list
    async list(params: ListCommentsParams, context: UserContext) {
      const { owner, repo, issue_number, page, per_page } = params;
      const response = await github.listComments(owner, repo, issue_number, {
        page,
        per_page: per_page ?? 30,
      });
      return {
        comments: response.data.map(formatComment),
        hasMore: response.headers.link?.includes('rel="next"'),
      };
    },

    // github.comments.add
    async add(params: AddCommentParams, context: UserContext) {
      const { owner, repo, issue_number, body } = params;
      const response = await github.createComment(owner, repo, issue_number, body);
      return formatComment(response.data);
    },
  };
}
```

### Labels Handler
```typescript
// apps/c-mcp-github/src/handlers/labels.ts
export function createLabelsHandler(github: GitHubClient) {
  return {
    // github.labels.add
    async add(params: AddLabelParams, context: UserContext) {
      const { owner, repo, issue_number, labels } = params;
      await github.addLabels(owner, repo, issue_number, labels);
      return { success: true };
    },

    // github.labels.remove
    async remove(params: RemoveLabelParams, context: UserContext) {
      const { owner, repo, issue_number, label } = params;
      await github.removeLabel(owner, repo, issue_number, label);
      return { success: true };
    },
  };
}
```

### Handler Registration
```typescript
// apps/c-mcp-github/src/index.ts
const issuesHandler = createIssuesHandler(github);
const commentsHandler = createCommentsHandler(github);
const labelsHandler = createLabelsHandler(github);

// Listen for incoming RPC calls
(async () => {
  for await (const request of socket.procedure('github.issues.list')) {
    try {
      const result = await issuesHandler.list(request.data.params, request.data.context);
      request.end({ success: true, data: result });
    } catch (error) {
      request.error(formatError(error));
    }
  }
})();
// ... repeat for other handlers
```

## Unit Tests
- [ ] List issues returns formatted data
- [ ] Get issue returns single issue
- [ ] Create issue with all fields
- [ ] Update issue state change
- [ ] List comments paginated
- [ ] Add comment to issue
- [ ] Add/remove labels
- [ ] Invalid repo rejected
- [ ] GitHub API errors handled

**Coverage Target: 80%**

## E2E Tests
- [ ] LLM can list issues
- [ ] LLM can create issue
- [ ] LLM can add comment
- [ ] Permission denied for unauthorized user

## Regression Checks
```bash
pnpm build
pnpm lint
pnpm test --filter @chatmq/c-mcp-github
```

## On Completion
Update `docs/progress.md`:
- Mark task 021 as `[x]`
- Mark Unit Tests as `[x]`
- Mark E2E Tests as `[x]` when applicable
- Add regression test row
- Update summary counts
