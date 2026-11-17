# Contributing

Thanks for taking the time to improve RFM Compass.

## Set up

```bash
git clone https://github.com/YOUR-USERNAME/customer-segmentation-rfm.git
cd customer-segmentation-rfm
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -e ".[dev,notebook]"
```

## Before opening a pull request

```bash
ruff check src tests scripts
pytest
rfm-compass run              # rebuild dashboard data
make dashboard               # check the UI at http://localhost:8000
```

* Keep the pipeline dependency-light: `pandas` and `numpy` only.
* The dashboard has no build step. Plain HTML, CSS and JavaScript in `dashboard/`.
* Never commit real customer data. Use `scripts/generate_sample_data.py` for examples.
* Add or update a test for any change to scoring, segmentation or predictions.
* Update `CHANGELOG.md` under "Unreleased".

## Ideas we'd welcome

* Fitted CLV with BG/NBD and Gamma-Gamma as an optional extra
* Configurable segment maps loaded from YAML
* Product-level recommendations per segment
* Translations of the dashboard
