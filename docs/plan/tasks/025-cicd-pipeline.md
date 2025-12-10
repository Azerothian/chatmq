# Task 025: CI/CD Pipeline

## Overview
Set up GitHub Actions CI/CD pipeline for automated testing, building, and deployment.

## Dependencies
- Task 023: E2E infrastructure
- Task 024: E2E test suite

## Acceptance Criteria
- [ ] CI runs on every PR
- [ ] Lint, build, and test stages
- [ ] E2E tests with retry
- [ ] Test reports published
- [ ] PR status checks enforced

## Files to Create

### Workflow Files
```
.github/
└── workflows/
    ├── ci.yml
    ├── e2e.yml
    └── release.yml
```

## Implementation Details

### CI Workflow
```yaml
# .github/workflows/ci.yml
name: CI

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

jobs:
  lint:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v2
        with:
          version: 9
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: 'pnpm'
      - run: pnpm install
      - run: pnpm lint
      - run: pnpm format:check

  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v2
        with:
          version: 9
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: 'pnpm'
      - run: pnpm install
      - run: pnpm build

  test:
    runs-on: ubuntu-latest
    needs: build
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v2
        with:
          version: 9
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: 'pnpm'
      - run: pnpm install
      - run: pnpm test -- --coverage
      - uses: codecov/codecov-action@v3
        with:
          files: ./coverage/lcov.info
```

### E2E Workflow
```yaml
# .github/workflows/e2e.yml
name: E2E Tests

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

jobs:
  e2e:
    runs-on: ubuntu-latest
    timeout-minutes: 30

    services:
      redis:
        image: redis:7-alpine
        ports:
          - 6379:6379
      mongodb:
        image: mongo:7
        ports:
          - 27017:27017
        env:
          MONGO_INITDB_ROOT_USERNAME: test
          MONGO_INITDB_ROOT_PASSWORD: test
      postgres:
        image: postgres:16-alpine
        ports:
          - 5432:5432
        env:
          POSTGRES_USER: test
          POSTGRES_PASSWORD: test
          POSTGRES_DB: chatmq_test

    steps:
      - uses: actions/checkout@v4

      - uses: pnpm/action-setup@v2
        with:
          version: 9

      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: 'pnpm'

      - run: pnpm install

      - name: Install Playwright browsers
        run: pnpm playwright install --with-deps chromium

      - name: Start Keycloak
        run: |
          docker run -d --name keycloak \
            -p 8080:8080 \
            -e KC_BOOTSTRAP_ADMIN_USERNAME=admin \
            -e KC_BOOTSTRAP_ADMIN_PASSWORD=admin \
            quay.io/keycloak/keycloak:26.0 start-dev

      - name: Wait for services
        run: |
          timeout 60 bash -c 'until curl -s http://localhost:8080; do sleep 2; done'

      - name: Run E2E tests
        run: pnpm test:e2e
        env:
          MONGODB_URI: mongodb://test:test@localhost:27017/chatmq_test
          POSTGRES_URI: postgresql://test:test@localhost:5432/chatmq_test
          REDIS_URI: redis://localhost:6379

      - uses: actions/upload-artifact@v4
        if: always()
        with:
          name: playwright-report
          path: playwright-report/
          retention-days: 7

      - uses: actions/upload-artifact@v4
        if: always()
        with:
          name: test-screenshots
          path: images/
          retention-days: 7

      - name: Publish Test Report
        uses: dorny/test-reporter@v1
        if: always()
        with:
          name: E2E Test Results
          path: test-results/junit.xml
          reporter: java-junit
```

### Release Workflow
```yaml
# .github/workflows/release.yml
name: Release

on:
  push:
    tags:
      - 'v*'

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - uses: pnpm/action-setup@v2
        with:
          version: 9

      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: 'pnpm'

      - run: pnpm install
      - run: pnpm build

      - name: Build Docker images
        run: |
          docker build -t chatmq/cserv:${{ github.ref_name }} -f apps/cserv/Dockerfile .
          docker build -t chatmq/cdata:${{ github.ref_name }} -f apps/cdata/Dockerfile .
          docker build -t chatmq/cllm:${{ github.ref_name }} -f apps/cllm/Dockerfile .
          docker build -t chatmq/cwebchat:${{ github.ref_name }} -f apps/cwebchat/Dockerfile .

      - name: Push Docker images
        run: |
          echo ${{ secrets.DOCKER_PASSWORD }} | docker login -u ${{ secrets.DOCKER_USERNAME }} --password-stdin
          docker push chatmq/cserv:${{ github.ref_name }}
          docker push chatmq/cdata:${{ github.ref_name }}
          docker push chatmq/cllm:${{ github.ref_name }}
          docker push chatmq/cwebchat:${{ github.ref_name }}
```

### Branch Protection Rules
Configure in GitHub repository settings:
- Require status checks to pass (lint, build, test, e2e)
- Require branches to be up to date
- Require at least 1 approval
- Dismiss stale reviews on new commits

## Unit Tests
N/A - This is CI/CD configuration

## E2E Tests
The E2E workflow itself runs E2E tests

## Regression Checks
```bash
# Verify workflows are valid YAML
pnpm dlx yaml-lint .github/workflows/*.yml

# Test CI locally with act (optional)
act -j lint
```

## On Completion
Update `docs/progress.md`:
- Mark task 025 as `[x]`
- Add regression test row
- Update summary counts
