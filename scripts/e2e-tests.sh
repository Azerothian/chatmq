#!/bin/bash
set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${GREEN}Starting E2E Test Infrastructure${NC}"

# Load test environment variables
if [ -f .env.test ]; then
  export $(cat .env.test | grep -v '^#' | xargs)
fi

# Cleanup function
cleanup() {
  echo -e "${YELLOW}Cleaning up...${NC}"

  # Stop applications
  echo "Stopping applications..."
  pkill -f "tsx watch" || true
  pkill -f "next dev" || true

  # Stop test dependencies
  echo "Stopping test dependencies..."
  docker compose -f docker-compose.test.yml down -v

  echo -e "${GREEN}Cleanup completed${NC}"
}

# Set up trap to run cleanup on exit
trap cleanup EXIT

# Start test dependencies
echo -e "${YELLOW}Starting test dependencies...${NC}"
docker compose -f docker-compose.test.yml up -d

# Wait for services to be healthy
echo "Waiting for services to be healthy..."
docker compose -f docker-compose.test.yml ps

echo "Waiting 30 seconds for all services to initialize..."
sleep 30

# Verify services are running
echo -e "${YELLOW}Verifying services...${NC}"
docker compose -f docker-compose.test.yml ps

# Build all packages first
echo -e "${YELLOW}Building packages...${NC}"
pnpm build

# Start applications in background
echo -e "${YELLOW}Starting applications...${NC}"

# Note: Uncomment these when the services are implemented
# pnpm --filter @chatmq/cserv dev &
# CSERV_PID=$!
# pnpm --filter @chatmq/cdata dev &
# CDATA_PID=$!
# pnpm --filter @chatmq/cllm dev &
# CLLM_PID=$!
# pnpm --filter @chatmq/cwebchat dev &
# CWEBCHAT_PID=$!

# echo "Waiting for applications to start..."
# sleep 15

# Run E2E tests
echo -e "${YELLOW}Running E2E tests...${NC}"
pnpm playwright test "$@"
TEST_EXIT_CODE=$?

if [ $TEST_EXIT_CODE -eq 0 ]; then
  echo -e "${GREEN}E2E tests passed!${NC}"
else
  echo -e "${RED}E2E tests failed!${NC}"
fi

exit $TEST_EXIT_CODE
