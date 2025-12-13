#!/bin/bash
set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Script directory
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(dirname "$SCRIPT_DIR")"

cd "$ROOT_DIR"

echo -e "${BLUE}╔════════════════════════════════════════════╗${NC}"
echo -e "${BLUE}║       ChatMQ Local Docker Deployment       ║${NC}"
echo -e "${BLUE}╚════════════════════════════════════════════╝${NC}"
echo ""

# Parse command line arguments
BUILD_IMAGES=false
SKIP_KEYCLOAK=false
DETACH=true

while [[ "$#" -gt 0 ]]; do
  case $1 in
    --build) BUILD_IMAGES=true ;;
    --skip-keycloak) SKIP_KEYCLOAK=true ;;
    --foreground|-f) DETACH=false ;;
    --help|-h)
      echo "Usage: $0 [options]"
      echo ""
      echo "Options:"
      echo "  --build          Build Docker images before starting"
      echo "  --skip-keycloak  Skip Keycloak realm configuration"
      echo "  --foreground, -f Run in foreground (show logs)"
      echo "  --help, -h       Show this help message"
      exit 0
      ;;
    *) echo "Unknown option: $1"; exit 1 ;;
  esac
  shift
done

# Compose files
COMPOSE_FILES="-f docker-compose.yml -f docker-compose.local.yml"

# ============================================
# Helper Functions
# ============================================

wait_for_url() {
  local url=$1
  local name=$2
  local max_attempts=${3:-60}
  local attempt=1

  echo -n "Waiting for $name..."
  while [ $attempt -le $max_attempts ]; do
    if curl -sf -o /dev/null "$url" 2>/dev/null; then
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

wait_for_container() {
  local container=$1
  local max_attempts=${2:-60}
  local attempt=1

  echo -n "Waiting for container $container..."
  while [ $attempt -le $max_attempts ]; do
    local status
    status=$(docker inspect -f '{{.State.Health.Status}}' "$container" 2>/dev/null || echo "not_found")
    if [ "$status" = "healthy" ]; then
      echo -e " ${GREEN}healthy${NC} (${attempt}s)"
      return 0
    elif [ "$status" = "not_found" ]; then
      echo -n "."
    elif [ "$status" = "unhealthy" ]; then
      echo -e " ${RED}unhealthy${NC}"
      return 1
    else
      echo -n "."
    fi
    sleep 1
    attempt=$((attempt + 1))
  done
  echo -e " ${YELLOW}timeout (status: $status)${NC}"
  return 1
}

setup_keycloak() {
  echo -e "\n${YELLOW}Configuring Keycloak...${NC}"

  local KEYCLOAK_CONTAINER
  KEYCLOAK_CONTAINER=$(docker compose $COMPOSE_FILES ps -q keycloak 2>/dev/null)

  if [ -z "$KEYCLOAK_CONTAINER" ]; then
    echo -e "${RED}Keycloak container not found${NC}"
    return 1
  fi

  # Wait for Keycloak to be fully ready
  echo "Waiting for Keycloak admin API..."
  local max_attempts=60
  local attempt=1
  while [ $attempt -le $max_attempts ]; do
    if docker exec "$KEYCLOAK_CONTAINER" /opt/keycloak/bin/kcadm.sh config credentials \
        --server http://localhost:8080 \
        --realm master \
        --user admin \
        --password admin 2>/dev/null; then
      break
    fi
    sleep 2
    attempt=$((attempt + 1))
  done

  if [ $attempt -gt $max_attempts ]; then
    echo -e "${RED}Keycloak admin API not ready${NC}"
    return 1
  fi

  # Check if realm exists
  echo "Checking if chatmq realm exists..."
  if docker exec "$KEYCLOAK_CONTAINER" /opt/keycloak/bin/kcadm.sh get realms/chatmq \
      --server http://localhost:8080 \
      --realm master \
      --user admin \
      --password admin 2>/dev/null | grep -q "chatmq"; then
    echo -e "${GREEN}Realm 'chatmq' already exists${NC}"
    return 0
  fi

  # Create realm from JSON
  echo "Creating chatmq realm..."
  local REALM_FILE="$ROOT_DIR/tests/e2e/fixtures/keycloak-realm.json"

  if [ ! -f "$REALM_FILE" ]; then
    echo -e "${RED}Realm file not found: $REALM_FILE${NC}"
    return 1
  fi

  # Copy realm file to container
  docker cp "$REALM_FILE" "$KEYCLOAK_CONTAINER:/tmp/keycloak-realm.json"

  # Import realm
  if docker exec "$KEYCLOAK_CONTAINER" /opt/keycloak/bin/kcadm.sh create realms \
      -f /tmp/keycloak-realm.json \
      --server http://localhost:8080 \
      --realm master \
      --user admin \
      --password admin; then
    echo -e "${GREEN}Realm 'chatmq' created successfully${NC}"
  else
    echo -e "${YELLOW}Realm creation returned error (may already exist)${NC}"
  fi

  # Verify realm was created
  if docker exec "$KEYCLOAK_CONTAINER" /opt/keycloak/bin/kcadm.sh get realms/chatmq \
      --server http://localhost:8080 \
      --realm master \
      --user admin \
      --password admin 2>/dev/null | grep -q "chatmq"; then
    echo -e "${GREEN}Realm 'chatmq' verified${NC}"
  else
    echo -e "${RED}Failed to verify realm creation${NC}"
    return 1
  fi

  echo ""
  echo -e "${GREEN}Keycloak configured with:${NC}"
  echo "  - Realm: chatmq"
  echo "  - Client: chatmq (secret: chatmq-secret)"
  echo "  - Test users:"
  echo "    - testuser / testpassword"
  echo "    - testuser2 / testpassword2"
  echo "    - admin / admin123 (admin role)"
}

# ============================================
# Main Script
# ============================================

# Step 1: Build images if requested
if [ "$BUILD_IMAGES" = true ]; then
  echo -e "\n${YELLOW}Building Docker images...${NC}"
  docker compose $COMPOSE_FILES build
  echo -e "${GREEN}Build complete${NC}"
fi

# Step 2: Start infrastructure services first
echo -e "\n${YELLOW}Starting infrastructure services...${NC}"
docker compose $COMPOSE_FILES up -d redis mongodb mongodb-init postgres keycloak

# Step 3: Wait for infrastructure
echo -e "\n${YELLOW}Waiting for infrastructure to be ready...${NC}"

# Wait for Redis
wait_for_url "http://localhost:6379" "Redis (port check)" 30 || {
  # Redis doesn't have HTTP, just check if port is open
  echo -n "Checking Redis connection..."
  for i in {1..30}; do
    if docker compose $COMPOSE_FILES exec -T redis redis-cli ping 2>/dev/null | grep -q PONG; then
      echo -e " ${GREEN}ready${NC}"
      break
    fi
    sleep 1
  done
}

# Wait for MongoDB
echo -n "Waiting for MongoDB..."
for i in {1..60}; do
  if docker compose $COMPOSE_FILES exec -T mongodb mongosh --eval "db.adminCommand('ping')" 2>/dev/null | grep -q "ok"; then
    echo -e " ${GREEN}ready${NC}"
    break
  fi
  echo -n "."
  sleep 1
done

# Wait for MongoDB replica set initialization
echo -n "Waiting for MongoDB replica set..."
for i in {1..30}; do
  if docker compose $COMPOSE_FILES ps mongodb-init 2>/dev/null | grep -q "exited"; then
    echo -e " ${GREEN}initialized${NC}"
    break
  fi
  echo -n "."
  sleep 1
done

# Wait for PostgreSQL
echo -n "Waiting for PostgreSQL..."
for i in {1..30}; do
  if docker compose $COMPOSE_FILES exec -T postgres pg_isready -U chatmq 2>/dev/null | grep -q "accepting"; then
    echo -e " ${GREEN}ready${NC}"
    break
  fi
  echo -n "."
  sleep 1
done

# Wait for Keycloak
wait_for_url "http://localhost:8080" "Keycloak" 120

# Step 4: Configure Keycloak
if [ "$SKIP_KEYCLOAK" = false ]; then
  setup_keycloak
fi

# Step 5: Start application services
echo -e "\n${YELLOW}Starting application services...${NC}"
docker compose $COMPOSE_FILES up -d cserv

# Wait for cserv to be healthy
echo -n "Waiting for cserv..."
for i in {1..60}; do
  if curl -sf "http://localhost:9100/health" 2>/dev/null | grep -q "healthy"; then
    echo -e " ${GREEN}ready${NC}"
    break
  fi
  echo -n "."
  sleep 1
done

# Start remaining services
docker compose $COMPOSE_FILES up -d cdata cllm cingest c-mcp-router c-mcp-github cwebchat

# Step 6: Wait for all services
echo -e "\n${YELLOW}Waiting for all services to be healthy...${NC}"

# Wait for each service
for service in cdata cllm cingest cwebchat; do
  echo -n "Waiting for $service..."
  for i in {1..60}; do
    local port
    case $service in
      cdata) port=9101 ;;
      cllm) port=9102 ;;
      cingest) port=9103 ;;
      cwebchat) port=3000 ;;
    esac

    if [ "$service" = "cwebchat" ]; then
      if curl -sf "http://localhost:$port/api/health" 2>/dev/null | grep -q "healthy"; then
        echo -e " ${GREEN}ready${NC}"
        break
      fi
    else
      if curl -sf "http://localhost:$port/health" 2>/dev/null | grep -q "healthy"; then
        echo -e " ${GREEN}ready${NC}"
        break
      fi
    fi
    echo -n "."
    sleep 1
  done
done

# Step 7: Print status
echo ""
echo -e "${GREEN}╔════════════════════════════════════════════╗${NC}"
echo -e "${GREEN}║         ChatMQ is now running!             ║${NC}"
echo -e "${GREEN}╚════════════════════════════════════════════╝${NC}"
echo ""
echo -e "${BLUE}Services:${NC}"
echo "  - Web UI:      http://localhost:3000"
echo "  - Keycloak:    http://localhost:8080 (admin/admin)"
echo "  - cserv:       ws://localhost:8000"
echo ""
echo -e "${BLUE}Test Credentials:${NC}"
echo "  - Username: testuser"
echo "  - Password: testpassword"
echo ""
echo -e "${BLUE}Commands:${NC}"
echo "  View logs:     docker compose $COMPOSE_FILES logs -f"
echo "  Stop:          docker compose $COMPOSE_FILES down"
echo "  Stop + clean:  docker compose $COMPOSE_FILES down -v"
echo ""

# If foreground mode, attach to logs
if [ "$DETACH" = false ]; then
  echo -e "${YELLOW}Attaching to logs (Ctrl+C to detach)...${NC}"
  docker compose $COMPOSE_FILES logs -f
fi
