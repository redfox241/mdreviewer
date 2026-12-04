SHELL := /bin/bash
.DEFAULT_GOAL := help

.PHONY: help install dev build run-local test typecheck clean

help:
	@echo "mdreviewer"
	@echo ""
	@echo "  make install    安装前端依赖"
	@echo "  make dev        启动 Wails 开发模式（需要 Wails CLI）"
	@echo "  make build      构建当前平台的安装包（需要 Wails CLI）"
	@echo "  make run-local  不依赖 Wails CLI，直接打包一个 macOS .app"
	@echo "  make test       Go + 前端测试"
	@echo "  make typecheck  前端类型检查"
	@echo "  make clean      清理构建产物"

install:
	cd frontend && npm install

dev:
	wails dev

build:
	wails build

run-local:
	./scripts/build-mac-app.sh

frontend/dist/index.html:
	cd frontend && npm run build

test: frontend/dist/index.html
	go test ./...
	cd frontend && npm test

typecheck:
	cd frontend && npm run typecheck

clean:
	rm -rf build/bin frontend/dist
