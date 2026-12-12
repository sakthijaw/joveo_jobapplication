.PHONY: install dev-api test lint check-secrets samples graph

install:
	cd backend && uv venv .venv --python 3.11 && uv pip install --python .venv/Scripts/python.exe -e ".[dev]"

dev-api:
	cd backend && .venv/Scripts/uvicorn.exe savi.api.main:app --reload --port 8000

test:
	cd backend && .venv/Scripts/python.exe -m pytest -q

lint:
	cd backend && .venv/Scripts/ruff.exe check src tests

check-secrets:
	backend/.venv/Scripts/python.exe scripts/check_no_secrets.py --all

samples:
	cd backend && .venv/Scripts/python.exe scripts/make_samples.py

graph:
	cd backend && .venv/Scripts/python.exe scripts/export_graph.py
