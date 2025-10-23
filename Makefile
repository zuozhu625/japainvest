# Financial Insight JP - Makefile
# ===================================

.PHONY: help install dev build start test lint clean docker-build docker-up docker-down setup

# Default target
help:
	@echo "Financial Insight JP - Available Commands:"
	@echo ""
	@echo "Setup & Installation:"
	@echo "  make install     - Install all dependencies"
	@echo "  make setup       - Complete project setup"
	@echo ""
	@echo "Development:"
	@echo "  make dev         - Start all services in development mode"
	@echo "  make dev-backend - Start only backend service"
	@echo "  make dev-ai      - Start only AI analysis service"
	@echo "  make dev-frontend- Start only frontend service"
	@echo ""
	@echo "Building:"
	@echo "  make build       - Build all services"
	@echo "  make build-backend - Build backend service"
	@echo "  make build-frontend - Build frontend service"
	@echo ""
	@echo "Production:"
	@echo "  make start       - Start all services in production mode"
	@echo ""
	@echo "Testing:"
	@echo "  make test        - Run all tests"
	@echo "  make test-backend - Run backend tests"
	@echo "  make test-frontend - Run frontend tests"
	@echo ""
	@echo "Code Quality:"
	@echo "  make lint        - Run linting for all services"
	@echo "  make format      - Format code for all services"
	@echo ""
	@echo "Database:"
	@echo "  make db-migrate  - Run database migrations"
	@echo "  make db-seed     - Seed database with sample data"
	@echo "  make db-reset    - Reset database"
	@echo ""
	@echo "Docker:"
	@echo "  make docker-build - Build Docker images"
	@echo "  make docker-up   - Start services with Docker Compose"
	@echo "  make docker-down - Stop Docker services"
	@echo "  make docker-logs - View Docker logs"
	@echo ""
	@echo "Maintenance:"
	@echo "  make clean       - Clean all build artifacts"
	@echo "  make logs        - View application logs"
	@echo "  make health      - Check service health"

# Setup & Installation
install:
	@echo "Installing dependencies for all services..."
	npm install
	cd backend && npm install
	cd frontend && npm install
	cd ai-analysis && pip install -r requirements.txt

setup: install
	@echo "Setting up project..."
	cp .env.example .env
	cd backend && cp .env.example .env
	cd ai-analysis && cp .env.example .env
	cd frontend && cp .env.example .env
	@echo "Setup complete! Please update .env files with your configuration."

# Development
dev:
	@echo "Starting all services in development mode..."
	npm run dev

dev-backend:
	@echo "Starting backend service..."
	cd backend && npm run dev

dev-ai:
	@echo "Starting AI analysis service..."
	cd ai-analysis && python start.py

dev-frontend:
	@echo "Starting frontend service..."
	cd frontend && npm run dev

# Building
build:
	@echo "Building all services..."
	npm run build

build-backend:
	@echo "Building backend service..."
	cd backend && npm run build

build-frontend:
	@echo "Building frontend service..."
	cd frontend && npm run build

# Production
start:
	@echo "Starting all services in production mode..."
	npm run start

# Testing
test:
	@echo "Running all tests..."
	npm run test

test-backend:
	@echo "Running backend tests..."
	cd backend && npm test

test-frontend:
	@echo "Running frontend tests..."
	cd frontend && npm test

# Code Quality
lint:
	@echo "Running linting for all services..."
	npm run lint

format:
	@echo "Formatting code for all services..."
	cd backend && npm run format
	cd frontend && npm run format
	cd ai-analysis && black . && isort .

# Database
db-migrate:
	@echo "Running database migrations..."
	cd backend && npm run db:migrate

db-seed:
	@echo "Seeding database..."
	cd backend && npm run db:seed

db-reset:
	@echo "Resetting database..."
	cd backend && npm run db:reset

# Docker
docker-build:
	@echo "Building Docker images..."
	docker-compose build

docker-up:
	@echo "Starting services with Docker Compose..."
	docker-compose up -d

docker-down:
	@echo "Stopping Docker services..."
	docker-compose down

docker-logs:
	@echo "Viewing Docker logs..."
	docker-compose logs -f

# Maintenance
clean:
	@echo "Cleaning build artifacts..."
	npm run clean
	docker system prune -f

logs:
	@echo "Viewing application logs..."
	@echo "Backend logs:"
	@tail -n 50 backend/logs/app.log 2>/dev/null || echo "No backend logs found"
	@echo ""
	@echo "AI Analysis logs:"
	@tail -n 50 ai-analysis/logs/analysis.log 2>/dev/null || echo "No AI analysis logs found"
	@echo ""
	@echo "Frontend logs:"
	@tail -n 50 frontend/logs/app.log 2>/dev/null || echo "No frontend logs found"

health:
	@echo "Checking service health..."
	@echo "Backend Health:"
	@curl -s http://localhost:3000/health || echo "Backend not responding"
	@echo ""
	@echo "AI Analysis Health:"
	@curl -s http://localhost:8000/health || echo "AI Analysis not responding"
	@echo ""
	@echo "Frontend Health:"
	@curl -s http://localhost:4321 > /dev/null && echo "Frontend OK" || echo "Frontend not responding"

# Environment specific targets
dev-env:
	@echo "Setting up development environment..."
	cp .env.example .env.dev
	@echo "Development environment file created: .env.dev"

prod-env:
	@echo "Setting up production environment..."
	cp .env.example .env.prod
	@echo "Production environment file created: .env.prod"
	@echo "Please update .env.prod with production values!"

# Quick start for new developers
quickstart: setup dev
	@echo ""
	@echo "🚀 Quick start complete!"
	@echo ""
	@echo "Services running at:"
	@echo "  Frontend:    http://localhost:4321"
	@echo "  Backend API: http://localhost:3000"
	@echo "  AI Analysis: http://localhost:8000"
	@echo ""
	@echo "To stop services: Ctrl+C"
	@echo "To view logs: make logs"
	@echo "To check health: make health"

# Backup
backup:
	@echo "Creating backup..."
	@mkdir -p backups
	@timestamp=$$(date +%Y%m%d_%H%M%S) && \
	tar -czf backups/backup_$$timestamp.tar.gz \
		--exclude=node_modules \
		--exclude=__pycache__ \
		--exclude=.git \
		--exclude=logs \
		--exclude=dist \
		--exclude=build \
		.
	@echo "Backup created in backups/ directory"

# Security scan
security:
	@echo "Running security scans..."
	cd backend && npm audit
	cd frontend && npm audit
	cd ai-analysis && pip-audit