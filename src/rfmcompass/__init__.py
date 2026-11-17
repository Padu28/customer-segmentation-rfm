"""RFM Compass – customer segmentation with RFM analysis.

Quick start::

    from rfmcompass import load_orders, run
    result = run(load_orders("data/raw/sales_sample.csv"))
    result.customers.head()
"""

__version__ = "2.0.0"

from .data import load_orders, parse_week_year  # noqa: E402
from .pipeline import run, run_from_csv  # noqa: E402
from .rfm import build_segments, compute_rfm, score_rfm  # noqa: E402

__all__ = ["load_orders", "parse_week_year", "compute_rfm", "score_rfm",
           "build_segments", "run", "run_from_csv", "__version__"]
