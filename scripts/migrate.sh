#!/bin/bash
# Migration script for ChatMQ
set -e

# Run migrations from the shared package
pnpm --filter @chatmq/shared run migrate "$@"
