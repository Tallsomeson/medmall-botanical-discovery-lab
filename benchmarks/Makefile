BENCH_DIR := $(dir $(lastword $(MAKEFILE_LIST)))
BACKEND_ENV := $(BENCH_DIR)../backend/.venv
BACKEND_PYTHON := $(firstword $(wildcard $(BACKEND_ENV)/bin/python $(BACKEND_ENV)/Scripts/python.exe))
PYTHON ?= $(if $(BACKEND_PYTHON),$(BACKEND_PYTHON),python)
ARGS ?=

.PHONY: eval eval-check benchmark-data

benchmark-data:
	"$(PYTHON)" "$(BENCH_DIR)prepare_data.py"

eval: benchmark-data
	"$(PYTHON)" "$(BENCH_DIR)evaluate.py" $(ARGS)

eval-check: benchmark-data
	"$(PYTHON)" "$(BENCH_DIR)evaluate.py" --check-data
