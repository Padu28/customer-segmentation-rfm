"""Recency, frequency, monetary values, quintile scores and segments."""

from __future__ import annotations

import math

import pandas as pd

from .config import WINDOW_DAYS, segment_for


def compute_rfm(orders: pd.DataFrame, snapshot: pd.Timestamp | None = None,
                window_days: int = WINDOW_DAYS) -> pd.DataFrame:
    """Aggregate orders into one row per customer for the trailing window.

    * **recency**  – days since the most recent purchase (relative to snapshot)
    * **frequency** – number of orders (rows with positive units) in the window
    * **monetary** – net revenue in the window (returns included)

    Customers whose net revenue is ``<= 0`` (only returns) are dropped.
    """
    if snapshot is None:
        snapshot = orders["date"].max()
    start = snapshot - pd.Timedelta(days=window_days)
    win = orders[(orders["date"] > start) & (orders["date"] <= snapshot)]
    purchases = win[win["units"] > 0]

    grouped = win.groupby("customer_key").agg(
        id=("id", "first"), country=("country", "first"), monetary=("monetary", "sum"))
    pg = purchases.groupby("customer_key").agg(
        last=("date", "max"), frequency=("date", "size"))
    rfm = grouped.join(pg, how="inner")
    rfm["recency"] = (snapshot - rfm["last"]).dt.days.clip(lower=0) + 1
    rfm = rfm[rfm["monetary"] > 0]
    rfm = rfm.reset_index()[["customer_key", "id", "country", "recency", "frequency",
                             "monetary", "last"]]
    rfm["monetary"] = rfm["monetary"].round(2)
    return rfm


def _quintile(values: pd.Series, ascending: bool = True) -> pd.Series:
    """Score values into 1..5 using quintiles. Ties are broken by rank order so
    heavily repeated values (e.g. frequency = 1) don't collapse the bins."""
    if len(values) < 5:
        ranks = values.rank(method="average", pct=True)
        scores = (ranks * 5).apply(math.ceil).clip(1, 5)
    else:
        ranked = values.rank(method="first")
        scores = pd.qcut(ranked, 5, labels=[1, 2, 3, 4, 5]).astype(int)
    return scores if ascending else 6 - scores


def score_rfm(rfm: pd.DataFrame) -> pd.DataFrame:
    """Add ``r``, ``f``, ``m``, ``rfm_score``, ``fm`` and ``segment`` columns."""
    out = rfm.copy()
    out["r"] = _quintile(out["recency"], ascending=False)  # lower recency = better
    out["f"] = _quintile(out["frequency"])
    out["m"] = _quintile(out["monetary"])
    out["rfm_score"] = out["r"].astype(str) + out["f"].astype(str) + out["m"].astype(str)
    out["fm"] = ((out["f"] + out["m"]) / 2).apply(math.trunc).astype(int)
    out["segment"] = [segment_for(r, fm) for r, fm in zip(out["r"], out["fm"])]
    return out


def build_segments(orders: pd.DataFrame, snapshot: pd.Timestamp | None = None,
                   window_days: int = WINDOW_DAYS) -> pd.DataFrame:
    """Convenience wrapper: ``compute_rfm`` followed by ``score_rfm``."""
    return score_rfm(compute_rfm(orders, snapshot, window_days))
