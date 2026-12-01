SHELL := bash
.DEFAULT_GOAL := help

COMPOSE ?= docker compose
DEV_OVERLAY := deploy/compose/dev.yaml
INFRA_SERVICES := users-db posts-db rabbitmq

.PHONY: help install env dev-env up down ps logs shell dev migrate health build lint lint-fix format check types test test-e2e db-generate

help: ## Show available targets
	@grep -E '^[a-zA-Z0-9_-]+:.*?## ' $(MAKEFILE_LIST) \
		| awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-16s\033[0m %s\n", $$1, $$2}'

install: ## Install dependencies
	pnpm install

.env:
	cp .env.example .env

env: .env ## Create .env from .env.example if missing

dev-env: env ## Write per-app .env files for local development
	@set -a; . ./.env; set +a; \
	if [ ! -f apps/users-service/.env ]; then \
		printf 'DATABASE_URL=postgresql://%s:%s@localhost:%s/users\nRABBITMQ_URL=amqp://%s:%s@localhost:%s\n' \
			"$$USERS_DB_USER" "$$USERS_DB_PASSWORD" "$${USERS_DB_PORT:-5433}" \
			"$$RABBITMQ_USER" "$$RABBITMQ_PASSWORD" "$${RABBITMQ_PORT:-5672}" \
			> apps/users-service/.env; \
	fi; \
	if [ ! -f apps/posts-service/.env ]; then \
		printf 'DATABASE_URL=postgresql://%s:%s@localhost:%s/posts\nRABBITMQ_URL=amqp://%s:%s@localhost:%s\n' \
			"$$POSTS_DB_USER" "$$POSTS_DB_PASSWORD" "$${POSTS_DB_PORT:-5434}" \
			"$$RABBITMQ_USER" "$$RABBITMQ_PASSWORD" "$${RABBITMQ_PORT:-5672}" \
			> apps/posts-service/.env; \
	fi; \
	if [ ! -f apps/web/.env ]; then \
		printf 'VITE_API_GATEWAY_URL=http://localhost:3001\n' > apps/web/.env; \
	fi

up: env ## Build and start the full stack
	$(COMPOSE) up --build -d

down: ## Stop the stack and remove containers
	$(COMPOSE) down

ps: ## Show container status
	$(COMPOSE) ps

logs: ## Follow logs, optionally SERVICE=web
	$(COMPOSE) logs -f $(SERVICE)

shell: ## Open a shell in a running service: make shell SERVICE=api-gateway
	@test -n "$(SERVICE)" || { echo "usage: make shell SERVICE=<service>"; exit 1; }
	$(COMPOSE) exec $(SERVICE) sh

dev: dev-env ## Run infra in Docker and apps with watch mode
	$(COMPOSE) -f compose.yaml -f $(DEV_OVERLAY) up -d $(INFRA_SERVICES)
	pnpm dev

migrate: env ## Apply pending migrations in containers
	$(COMPOSE) run --rm --build users-migrate
	$(COMPOSE) run --rm --build posts-migrate

health: env ## Check API readiness through the web port
	@set -a; . ./.env; set +a; \
	curl -fsS "http://localhost:$${WEB_PORT:-8080}/api/health/ready"; echo

build: ## Build all packages
	pnpm build

lint: ## Lint with oxlint and ESLint
	pnpm lint

lint-fix: ## Apply lint fixes
	pnpm lint:fix

format: ## Format with Prettier
	pnpm format

check: ## Lint, type-check and format check
	pnpm check

types: ## Type-check all packages
	pnpm check-types

test: ## Run unit tests
	pnpm -r --if-present test

test-e2e: ## Run e2e tests
	pnpm -r --if-present test:e2e

db-generate: ## Generate Prisma clients
	pnpm exec turbo run db:generate
