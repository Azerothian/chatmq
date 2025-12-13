#!/bin/bash
set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Script directory
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(dirname "$SCRIPT_DIR")"

cd "$ROOT_DIR"

# Compose files
COMPOSE_FILES="-f docker-compose.yml -f docker-compose.local.yml"

# Parse arguments
CLEAN_VOLUMES=false

while [[ "$#" -gt 0 ]]; do
  case $1 in
    --clean|-c) CLEAN_VOLUMES=true ;;
    --help|-h)
      echo "Usage: $0 [options]"
      echo ""
      echo "Options:"
      echo "  --clean, -c  Remove volumes (database data)"
      echo "  --help, -h   Show this help message"
      exit 0
      ;;
    *) echo "Unknown option: $1"; exit 1 ;;
  esac
  shift
done

echo -e "${YELLOW}Stopping ChatMQ services...${NC}"

if [ "$CLEAN_VOLUMES" = true ]; then
  echo -e "${RED}Removing volumes (all data will be deleted)...${NC}"
  docker compose $COMPOSE_FILES down -v
else
  docker compose $COMPOSE_FILES down
fi

echo -e "${GREEN}ChatMQ stopped${NC}"
