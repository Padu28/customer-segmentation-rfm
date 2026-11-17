.PHONY: help install sample run test dashboard clean

PY ?= python

help:          ## Show this help
	@grep -E '^[a-z]+:.*##' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*## "}; {printf "  %-10s %s\n", $$1, $$2}'

install:       ## Install the package with dev extras
	$(PY) -m pip install -e ".[dev,notebook]"

sample:        ## Regenerate the synthetic sample dataset
	$(PY) scripts/generate_sample_data.py --customers 4000 --seed 7

run:           ## Run the pipeline on the sample data
	$(PY) -m rfmcompass run --input data/raw/sales_sample.csv

test:          ## Run the test suite
	$(PY) -m pytest

dashboard:     ## Serve the dashboard at http://localhost:8000
	$(PY) -m http.server 8000 --directory dashboard

clean:         ## Remove caches
	rm -rf .pytest_cache **/__pycache__ src/*.egg-info build dist
