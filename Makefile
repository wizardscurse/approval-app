# Approval App (standalone FE) — common tasks.
# Two run paths: npm (no Docker) or docker compose. Both read .env.
#
#   make help     list targets
#   make dev      npm path: install deps (once) + start the dev server
#   make up       docker path: build + start in the background
#
# Prereq for either: corporate VPN connected (PT is internal-only) and a .env
# with the M2M secret. `make env` scaffolds .env from .env.example.

# Port published on the host (override: make dev PORT=5180). Falls back to .env
# / the 5173 default baked into vite.config.ts when unset.
PORT ?=

.DEFAULT_GOAL := help
.PHONY: help env install dev build preview up down logs restart clean

help: ## List available targets
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) \
		| awk 'BEGIN{FS=":.*?## "}{printf "  \033[36m%-10s\033[0m %s\n", $$1, $$2}'

env: ## Create .env from .env.example (won't overwrite an existing .env)
	@if [ -f .env ]; then \
		echo ".env already exists — leaving it untouched."; \
	else \
		cp .env.example .env; \
		echo "Created .env — now paste AUTH_TOKEN_CLIENT_SECRET (from the facilitator)."; \
	fi

install: ## Install npm dependencies
	npm install

# ---- npm path -------------------------------------------------------------

dev: env install ## npm: start the Vite dev server (hot reload)
	@if [ -n "$(PORT)" ]; then APPROVAL_WEB_PORT=$(PORT) npm run dev; else npm run dev; fi

build: install ## npm: type-check + production build into dist/
	npm run build

preview: ## npm: serve the production build locally
	npm run preview

# ---- docker path ----------------------------------------------------------

up: env ## docker: build + start approval-web in the background
	docker compose up -d --build

down: ## docker: stop and remove the container
	docker compose down

logs: ## docker: tail the container logs
	docker compose logs -f approval-web

restart: ## docker: recreate the container
	docker compose up -d --force-recreate

# ---- housekeeping ---------------------------------------------------------

clean: ## Remove build output and local deps
	rm -rf dist node_modules
