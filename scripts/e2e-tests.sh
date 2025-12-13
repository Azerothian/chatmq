#!/bin/bash
set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Save the root directory at script start
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(dirname "$SCRIPT_DIR")"

echo -e "${GREEN}Starting E2E Test Infrastructure${NC}"

# Load test environment variables
if [ -f "$ROOT_DIR/.env.test" ]; then
  export $(cat "$ROOT_DIR/.env.test" | grep -v '^#' | xargs)
fi

# Kill any existing processes on required ports before starting
echo -e "${YELLOW}Cleaning up any existing processes...${NC}"
# Kill by process name first
pkill -9 -f "tsx.*watch" 2>/dev/null || true
pkill -9 -f "tsx watch" 2>/dev/null || true
pkill -9 -f "tsx server" 2>/dev/null || true
pkill -9 -f "next" 2>/dev/null || true
sleep 2
# Then kill by port - try multiple times to ensure sockets are released
for attempt in 1 2 3 4 5; do
  lsof -ti:3000 2>/dev/null | xargs -r kill -9 2>/dev/null || true
  lsof -ti:8000 2>/dev/null | xargs -r kill -9 2>/dev/null || true
  lsof -ti:9090 2>/dev/null | xargs -r kill -9 2>/dev/null || true
  lsof -ti:9091 2>/dev/null | xargs -r kill -9 2>/dev/null || true
  lsof -ti:9092 2>/dev/null | xargs -r kill -9 2>/dev/null || true
  lsof -ti:9093 2>/dev/null | xargs -r kill -9 2>/dev/null || true
  sleep 2
done
# Extra wait for socket cleanup
sleep 5

# Verify all ports are free
echo "Verifying ports are free..."
for port in 3000 8000 9090 9091 9092 9093; do
  if lsof -ti:$port >/dev/null 2>&1; then
    echo -e "${RED}Port $port is still in use!${NC}"
    lsof -i:$port 2>/dev/null || true
    exit 1
  fi
done
echo "All ports are free"
echo "Process cleanup complete"

# Create .env.local for cwebchat (Next.js needs it as a file)
create_cwebchat_env() {
  local env_file="$ROOT_DIR/apps/cwebchat/.env.local"
  echo "Creating $env_file for E2E tests..."
  cat > "$env_file" << 'EOF'
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=test-secret-key-for-e2e-testing
KEYCLOAK_ID=chatmq
KEYCLOAK_SECRET=chatmq-secret
KEYCLOAK_ISSUER=http://localhost:8080/realms/chatmq
EOF
}

# Health check function - polls until service is ready
wait_for_url() {
  local url=$1
  local name=$2
  local max_attempts=${3:-30}
  local attempt=1

  echo -n "Waiting for $name..."
  while [ $attempt -le $max_attempts ]; do
    if curl -s -o /dev/null -w "%{http_code}" "$url" 2>/dev/null | grep -qE "^(200|301|302|307|400|404)$"; then
      echo -e " ${GREEN}ready${NC} (${attempt}s)"
      return 0
    fi
    echo -n "."
    sleep 1
    attempt=$((attempt + 1))
  done
  echo -e " ${RED}timeout${NC}"
  return 1
}

# Health check function that verifies service is healthy AND connected to cserv
wait_for_service_healthy() {
  local url=$1
  local name=$2
  local max_attempts=${3:-30}
  local attempt=1

  echo -n "Waiting for $name to be healthy..."
  while [ $attempt -le $max_attempts ]; do
    # Check health endpoint returns 200 (healthy)
    local http_code
    http_code=$(curl -s -o /dev/null -w "%{http_code}" "$url" 2>/dev/null || echo "000")
    if [ "$http_code" = "200" ]; then
      echo -e " ${GREEN}healthy${NC} (${attempt}s)"
      return 0
    fi
    echo -n "."
    sleep 1
    attempt=$((attempt + 1))
  done
  echo -e " ${RED}timeout${NC}"
  # Show why it's unhealthy
  curl -s "$url" 2>/dev/null || true
  return 1
}

# Wait for Docker service health checks
wait_for_docker_healthy() {
  local max_attempts=${1:-60}
  local attempt=1

  echo -n "Waiting for Docker services to be healthy..."
  while [ $attempt -le $max_attempts ]; do
    # Count services that are NOT healthy yet
    local status_output
    status_output=$(docker compose -f "$ROOT_DIR/docker-compose.test.yml" ps 2>/dev/null)
    local total
    total=$(echo "$status_output" | grep -c "chatmq-" 2>/dev/null || echo 0)
    local healthy
    healthy=$(echo "$status_output" | grep -c "(healthy)" 2>/dev/null || echo 0)

    if [ "$total" -gt 0 ] 2>/dev/null && [ "$total" -eq "$healthy" ] 2>/dev/null; then
      echo -e " ${GREEN}all healthy${NC} (${attempt}s)"
      return 0
    fi
    echo -n "."
    sleep 1
    attempt=$((attempt + 1))
  done
  echo -e " ${RED}timeout${NC}"
  docker compose -f "$ROOT_DIR/docker-compose.test.yml" ps
  return 1
}

# Cleanup function
cleanup() {
  # Disable exit on error during cleanup
  set +e

  echo -e "${YELLOW}Cleaning up...${NC}"

  # Stop applications (suppress output since SIGTERM is expected)
  echo "Stopping applications..."
  # Kill all tsx processes (cserv, cdata, cllm, cingest, cwebchat server)
  pkill -f "tsx watch" 2>/dev/null
  pkill -f "tsx server.ts" 2>/dev/null
  pkill -f "next dev" 2>/dev/null

  # Wait a moment for processes to terminate
  sleep 2

  # Force kill any remaining processes on our ports
  for port in 3000 8000 9090 9091 9092 9093; do
    lsof -ti:$port 2>/dev/null | xargs -r kill -9 2>/dev/null || true
  done

  # Stop test dependencies
  echo "Stopping test dependencies..."
  docker compose -f "$ROOT_DIR/docker-compose.test.yml" down -v 2>/dev/null

  # Remove test .env.local file
  rm -f "$ROOT_DIR/apps/cwebchat/.env.local" 2>/dev/null

  echo -e "${GREEN}Cleanup completed${NC}"

  # Re-enable exit on error
  set -e
}

# Set up trap to run cleanup on exit
trap cleanup EXIT

# Change to root directory for all operations
cd "$ROOT_DIR"

# Start test dependencies
echo -e "${YELLOW}Starting test dependencies...${NC}"
docker compose -f docker-compose.test.yml up -d

# Wait for Docker services to be healthy (with health checks)
wait_for_docker_healthy 60

# Verify services are running
echo -e "${YELLOW}Verifying services...${NC}"
docker compose -f docker-compose.test.yml ps

# Build all packages first
echo -e "${YELLOW}Building packages...${NC}"
pnpm build

# Create .env.local for cwebchat before starting
create_cwebchat_env

# Start applications in background (redirect output to suppress SIGTERM messages on cleanup)
echo -e "${YELLOW}Starting applications...${NC}"

# Start cserv first - it's the central message broker
# Use dotenv-cli to ensure environment variables are loaded
pnpm dotenv -e .env.test -- pnpm --filter @chatmq/cserv dev > /tmp/cserv.log 2>&1 &
CSERV_PID=$!

# Wait for cserv to be ready before starting dependent services
# cserv exposes health endpoint on metrics port 9091
echo -e "${YELLOW}Waiting for cserv to be ready...${NC}"
wait_for_url "http://localhost:9091/health" "cserv" 30

# Wait for mock OpenAI service to be ready (needed by cllm)
echo -e "${YELLOW}Waiting for mock OpenAI service...${NC}"
wait_for_url "http://localhost:11435/health" "mock-openai" 30

# Start services that connect to cserv
pnpm dotenv -e .env.test -- pnpm --filter @chatmq/cdata dev > /tmp/cdata.log 2>&1 &
CDATA_PID=$!
pnpm dotenv -e .env.test -- pnpm --filter @chatmq/cllm dev > /tmp/cllm.log 2>&1 &
CLLM_PID=$!
pnpm dotenv -e .env.test -- pnpm --filter @chatmq/cingest dev > /tmp/cingest.log 2>&1 &
CINGEST_PID=$!

# Wait for services to be healthy (connected to cserv)
echo -e "${YELLOW}Waiting for services to connect to cserv...${NC}"
wait_for_service_healthy "http://localhost:9092/health" "cdata" 30
wait_for_service_healthy "http://localhost:9090/health" "cllm" 30
wait_for_service_healthy "http://localhost:9093/health" "cingest" 30

# Start cwebchat with custom Socket.io server in production mode
# Note: We run 'next start' with the custom server rather than 'next dev' because:
# 1. The custom server in dev mode has clientReferenceManifest issues in Next.js 15.5.7
# 2. Socket.io IS needed for e2e tests since all backend communication uses it
# The build was already done above by 'pnpm build', so we can run the production server
echo -e "${YELLOW}Starting cwebchat with Socket.io server...${NC}"
cd "$ROOT_DIR/apps/cwebchat"
NODE_ENV=production pnpm dotenv -e "$ROOT_DIR/.env.test" -- tsx server.ts > /tmp/cwebchat.log 2>&1 &
CWEBCHAT_PID=$!
cd "$ROOT_DIR"

# Wait for applications to be ready (poll instead of fixed sleep)
echo -e "${YELLOW}Waiting for applications to be ready...${NC}"

# Wait for cwebchat to be healthy (connected to cserv)
# Uses the /api/health endpoint which returns 200 only when connected to cserv
wait_for_service_healthy "http://localhost:3000/api/health" "cwebchat" 60

wait_for_url "http://localhost:8080" "keycloak" 30

# Run E2E tests
echo -e "${YELLOW}Running E2E tests...${NC}"
cd "$ROOT_DIR/tests/e2e" && npx playwright test "$@"
TEST_EXIT_CODE=$?

# Return to root for cleanup
cd "$ROOT_DIR"

if [ $TEST_EXIT_CODE -eq 0 ]; then
  echo -e "${GREEN}E2E tests passed!${NC}"
else
  echo -e "${RED}E2E tests failed!${NC}"
  echo -e "${YELLOW}Service logs (tail):${NC}"
  echo "--- cserv ---" && tail -30 /tmp/cserv.log 2>/dev/null || true
  echo "--- cdata ---" && tail -30 /tmp/cdata.log 2>/dev/null || true
  echo "--- cllm ---" && tail -30 /tmp/cllm.log 2>/dev/null || true
  echo "--- cingest ---" && tail -30 /tmp/cingest.log 2>/dev/null || true
  echo "--- cwebchat ---" && tail -30 /tmp/cwebchat.log 2>/dev/null || true
fi

exit $TEST_EXIT_CODE
