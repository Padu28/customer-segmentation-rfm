"""Lightweight, explainable predictions on top of RFM.

These are deliberately simple heuristics that need no extra dependencies and can
be explained to a sales manager in one sentence each:

* **churn risk** – each customer has their own buying rhythm (average days
  between orders, ``gap``). If an active customer buys at random with that
  rhythm (a Poisson process), the chance of seeing *no* order for ``t`` days is
  ``exp(-t / gap)``. Starting from a prior belief that 90% of customers in the
  window are still active, Bayes' rule gives::

      P(active | silent for t days) = 0.9·e^(-t/gap) / (0.9·e^(-t/gap) + 0.1)

  Churn risk is one minus that. ``t`` is recency minus one week, because orders
  are booked weekly.
* **12-month CLV** – average order value × orders in the last year ×
  probability the customer is still active.
* **value at risk** – last-year revenue × churn risk. This is what the call list
  is sorted by: the money you lose if you do nothing.
* **priority** – a 0-100 score mixing value at risk, segment urgency and CLV.
"""

from __future__ import annotations

import numpy as np
import pandas as pd

from .config import PLAYBOOK

#: Prior probability that a customer seen in the analysis window is still active.
PRIOR_ACTIVE = 0.9


def purchase_gaps(orders: pd.DataFrame) -> pd.Series:
    """Average number of days between distinct purchase dates, per customer."""
    p = orders[orders["units"] > 0][["customer_key", "date"]].drop_duplicates()
    stats = p.groupby("customer_key")["date"].agg(["min", "max", "nunique"])
    gap = (stats["max"] - stats["min"]).dt.days / (stats["nunique"] - 1)
    return gap.replace([np.inf], np.nan)


def add_predictions(scored: pd.DataFrame, orders: pd.DataFrame) -> pd.DataFrame:
    out = scored.copy()
    gaps = purchase_gaps(orders)
    population_gap = float(gaps.dropna().median()) if gaps.notna().any() else 90.0
    gap = out["customer_key"].map(gaps)
    # single-order customers: use the population rhythm, slightly penalised
    gap = gap.fillna(population_gap * 1.5).clip(lower=7)
    out["avg_gap_days"] = gap.round(1)

    silent = (out["recency"] - 7).clip(lower=0)
    likelihood = PRIOR_ACTIVE * np.exp(-silent / gap)
    p_alive = likelihood / (likelihood + (1 - PRIOR_ACTIVE))
    out["churn_risk"] = (1 - p_alive).clip(0, 1).round(3)

    out["aov"] = (out["monetary"] / out["frequency"]).round(2)
    out["clv_12m"] = (out["aov"] * out["frequency"] * (1 - out["churn_risk"])).round(2)
    out["value_at_risk"] = (out["monetary"] * out["churn_risk"]).round(2)

    urgency = out["segment"].map(lambda s: PLAYBOOK[s].urgency) / 5
    var_rank = out["value_at_risk"].rank(pct=True)
    clv_rank = out["clv_12m"].rank(pct=True)
    out["priority"] = (100 * (0.5 * var_rank + 0.3 * urgency + 0.2 * clv_rank)).round(1)
    out["next_action"] = out["segment"].map(lambda s: PLAYBOOK[s].action)
    out["channel"] = out["segment"].map(lambda s: PLAYBOOK[s].channel)
    return out
