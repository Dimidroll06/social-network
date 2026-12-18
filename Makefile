SHELL := bash
.DEFAULT_GOAL := help

COMPOSE ?= docker compose
DEV_OVERLAY := deploy/compose/dev.yaml
INFRA_SERVICES := auth-db users-db posts-db rabbitmq redis
SECRETS_DIR := .secrets
TURBO_CACHE := .turbo/cache

.PHONY: help install env auth-keys dev-env up down ps logs shell dev migrate health build lint lint-fix format check cache-clean types test db-generate ci

help: ## Show available targets
	@grep -E '^[a-zA-Z0-9_-]+:.*?## ' $(MAKEFILE_LIST) \
		| awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-16s\033[0m %s\n", $$1, $$2}'

install: ## Install dependencies
	pnpm install

.env:
	cp .env.example .env

env: .env ## Create .env from .env.example if missing

auth-keys: env ## Generate the local JWT RSA key pair and store it in .env
	@mkdir -p $(SECRETS_DIR)
	@if [ ! -f $(SECRETS_DIR)/jwt-private.pem ]; then \
		openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048 \
			-out $(SECRETS_DIR)/jwt-private.pem 2>/dev/null; \
		openssl rsa -pubout -in $(SECRETS_DIR)/jwt-private.pem \
			-out $(SECRETS_DIR)/jwt-public.pem 2>/dev/null; \
		echo "generated $(SECRETS_DIR)/jwt-private.pem"; \
	fi
	@sed -i '/^JWT_PRIVATE_KEY_BASE64=/d' .env
	@printf 'JWT_PRIVATE_KEY_BASE64=%s\n' "$$(base64 -w0 $(SECRETS_DIR)/jwt-private.pem)" >> .env
	@sed -i '/^JWT_PUBLIC_KEY_BASE64=/d' .env
	@printf 'JWT_PUBLIC_KEY_BASE64=%s\n' "$$(base64 -w0 $(SECRETS_DIR)/jwt-public.pem)" >> .env

dev-env: env auth-keys ## Write per-app .env files for local development
	@set -a; . ./.env; set +a; \
	if [ ! -f apps/auth-service/.env ]; then \
		printf 'DATABASE_URL=postgresql://%s:%s@localhost:%s/auth\nRABBITMQ_URL=amqp://%s:%s@localhost:%s\nREDIS_URL=redis://localhost:%s\nJWT_PRIVATE_KEY_BASE64=%s\nJWT_PUBLIC_KEY_BASE64=%s\nJWT_KEY_ID=%s\nJWT_ISSUER=%s\nJWT_AUDIENCE=%s\n' \
			"$$AUTH_DB_USER" "$$AUTH_DB_PASSWORD" "$${AUTH_DB_PORT:-5435}" \
			"$$RABBITMQ_USER" "$$RABBITMQ_PASSWORD" "$${RABBITMQ_PORT:-5672}" \
			"$${REDIS_PORT:-6379}" \
			"$$JWT_PRIVATE_KEY_BASE64" "$$JWT_PUBLIC_KEY_BASE64" \
			"$${JWT_KEY_ID:-dev}" "$${JWT_ISSUER:-social-network}" "$${JWT_AUDIENCE:-social-network-api}" \
			> apps/auth-service/.env; \
	fi; \
	if [ ! -f apps/users-service/.env ]; then \
		printf 'DATABASE_URL=postgresql://%s:%s@localhost:%s/users\nRABBITMQ_URL=amqp://%s:%s@localhost:%s\nREDIS_URL=redis://localhost:%s\n' \
			"$$USERS_DB_USER" "$$USERS_DB_PASSWORD" "$${USERS_DB_PORT:-5433}" \
			"$$RABBITMQ_USER" "$$RABBITMQ_PASSWORD" "$${RABBITMQ_PORT:-5672}" \
			"$${REDIS_PORT:-6379}" \
			> apps/users-service/.env; \
	fi; \
	if [ ! -f apps/api-gateway/.env ]; then \
		printf 'RABBITMQ_URL=amqp://%s:%s@localhost:%s\nREDIS_URL=redis://localhost:%s\nJWT_PUBLIC_KEY_BASE64=%s\nJWT_KEY_ID=%s\nJWT_ISSUER=%s\nJWT_AUDIENCE=%s\n' \
			"$$RABBITMQ_USER" "$$RABBITMQ_PASSWORD" "$${RABBITMQ_PORT:-5672}" \
			"$${REDIS_PORT:-6379}" \
			"$$JWT_PUBLIC_KEY_BASE64" \
			"$${JWT_KEY_ID:-dev}" "$${JWT_ISSUER:-social-network}" "$${JWT_AUDIENCE:-social-network-api}" \
			> apps/api-gateway/.env; \
	fi; \
	if [ ! -f apps/posts-service/.env ]; then \
		printf 'DATABASE_URL=postgresql://%s:%s@localhost:%s/posts\nRABBITMQ_URL=amqp://%s:%s@localhost:%s\nREDIS_URL=redis://localhost:%s\n' \
			"$$POSTS_DB_USER" "$$POSTS_DB_PASSWORD" "$${POSTS_DB_PORT:-5434}" \
			"$$RABBITMQ_USER" "$$RABBITMQ_PASSWORD" "$${RABBITMQ_PORT:-5672}" \
			"$${REDIS_PORT:-6379}" \
			> apps/posts-service/.env; \
	fi; \
	if [ ! -f apps/web/.env ]; then \
		printf 'VITE_API_GATEWAY_URL=http://localhost:3001\n' > apps/web/.env; \
	fi

up: env auth-keys ## Build and start the full stack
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
	$(COMPOSE) run --rm --build auth-migrate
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

ci: check build ## Lint, type-check, format check and build

cache-clean: ## Remove the local Turbo cache
	rm -rf $(TURBO_CACHE)

types: ## Type-check all packages
	pnpm check-types

test: ## Run unit and contract tests; FORCE=--force drops the Turbo cache
	@if [ "$(FORCE)" = "--force" ]; then \
		echo "clearing $(TURBO_CACHE)"; \
		rm -rf $(TURBO_CACHE); \
	fi
	pnpm test

db-generate: ## Generate Prisma clients
	pnpm exec turbo run db:generate
