# c-mcp-github

SocketCluster client - GitHub MCP integration.

## Core Features
- SocketCluster client
- Interfaces with GitHub issues
- Provides MCP endpoint over cserv

## GitHub API Integration
- Issues: create, read, update, close
- Comments: add, list, edit
- Labels: add, remove, list
- Repository scope configuration

## MCP Tools to Expose
- `github.issues.list` - List issues with filters
- `github.issues.get` - Get single issue details
- `github.issues.create` - Create new issue
- `github.issues.update` - Update issue (title, body, state)
- `github.comments.list` - List comments on issue
- `github.comments.add` - Add comment to issue
- `github.labels.add` - Add label to issue
- `github.labels.remove` - Remove label from issue

## Authentication
- GitHub Personal Access Token or GitHub App
- Token stored securely (environment variable)
- Scoped to specific repositories

## RBAC Requirements
- Read operations: basic authenticated role
- Write operations (create, update): elevated role
- Destructive operations (close, delete): admin role
