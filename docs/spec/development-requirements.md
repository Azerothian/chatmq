# Development Requirements

## Language

typescript

## Package Manager

pnpm

## Frameworks

- turborepo
- socketcluster
- nextjs
- @tanstack/react-query

## Application Dependencies

- redis
- mongodb
- postgres
- keycloak

## External Services

metrics endpoint: http://10.1.3.26:8000/metrics
openai endpoint: http://10.1.3.26:8000/v1/


## End to End Testing

### Test Execution
- every feature must be tested via e2e test case
- e2e test cases should be run by script `/scripts/e2e-tests.sh`
- tests can also run via `pnpm test:e2e`

### Environment Setup
- script starts docker-compose with all dependencies
- health checks ensure services are ready before tests run
- test database seeded with fixture data
- environment variables loaded from `.env.test`

### Test Framework
- use Playwright for browser automation
- login and configure requirements via Playwright
- parallel test execution where possible

### Artifacts
- screenshot for every step stored at `/images/[test name]/`
- video recording for failed tests
- HTML test report generated after run
- JUnit XML for CI integration

### CI/CD Integration
- e2e tests run on every PR
- tests must pass before merge
- retry failed tests up to 2 times (handle flakiness)

### Test Data
- each test responsible for its own data setup/teardown
- use factories for test data generation
- no shared state between tests


## Guidelines

### Code Quality
- use ESLint with recommended TypeScript rules
- use Prettier for code formatting
- pre-commit hooks via Husky + lint-staged
- all code must pass linting before commit

### Testing
- unit tests must have at least 80% coverage
- use Vitest for unit testing
- mock external services in unit tests

### Git Workflow
- use conventional commits (feat:, fix:, docs:, chore:, test:, refactor:)
- feature branches from main
- PRs require at least one approval
- squash merge to main

### Code Organization
- all reusable code in `packages/shared`
- each app in `apps/` directory
- no circular dependencies between packages

### Documentation
- README.md in each app/package
- JSDoc comments for public APIs
- update docs/spec when adding features

### Error Handling
- use typed errors with error codes
- log errors with context
- never swallow errors silently

### Logging
- use structured JSON logging
- include correlation IDs for request tracing
- log levels: error, warn, info, debug

### Security
- no secrets in code or git
- use environment variables for configuration
- validate all external input
- sanitize data before database queries

### Environment
- `.env.example` checked into git (template without secrets)
- `.env` files in .gitignore
- separate configs for dev/test/prod

### Development Setup
- devcontainer for consistent environment
- docker-compose.yml for all dependencies
- VSCode debug configurations for server + clients
- run `pnpm upgrade` before starting work
