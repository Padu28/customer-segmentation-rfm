"""Portfolio-level analytics: trends, cohorts, migration, concentration."""

from __future__ import annotations

import numpy as np
import pandas as pd

from .config import SEGMENT_ORDER, WINDOW_DAYS
from .rfm import build_segments


def monthly_trend(orders: pd.DataFrame) -> pd.DataFrame:
    """Revenue, units, orders and active customers per month."""
    m = orders.assign(month=orders["date"].dt.to_period("M"))
    pos = m[m["units"] > 0]
    out = pd.DataFrame({
        "revenue": m.groupby("month")["monetary"].sum(),
        "units": m.groupby("month")["units"].sum(),
        "orders": pos.groupby("month").size(),
        "customers": pos.groupby("month")["customer_key"].nunique(),
    }).fillna(0)
    out.index = out.index.astype(str)
    return out.reset_index()


def monthly_trend_by_country(orders: pd.DataFrame) -> pd.DataFrame:
    """Revenue and active customers per country and month (long format)."""
    m = orders.assign(month=orders["date"].dt.to_period("M").astype(str))
    rev = m.groupby(["country", "month"])["monetary"].sum().rename("revenue")
    cust = (m[m["units"] > 0].groupby(["country", "month"])["customer_key"]
            .nunique().rename("customers"))
    out = pd.concat([rev, cust], axis=1).fillna(0).reset_index()
    out["revenue"] = out["revenue"].round(2)
    out["customers"] = out["customers"].astype(int)
    return out


def cohort_retention(orders: pd.DataFrame, max_months: int = 18) -> pd.DataFrame:
    """Share of each first-purchase cohort that bought again ``k`` months later."""
    p = orders[orders["units"] > 0][["customer_key", "date"]].copy()
    p["month"] = p["date"].dt.to_period("M")
    first = p.groupby("customer_key")["month"].min().rename("cohort")
    p = p.join(first, on="customer_key")
    p["age"] = (p["month"] - p["cohort"]).apply(lambda x: x.n)
    p = p[p["age"] <= max_months]
    active = p.groupby(["cohort", "age"])["customer_key"].nunique().unstack(fill_value=0)
    size = active[0]
    retention = active.div(size, axis=0).round(4).astype(float)
    # months that haven't happened yet for recent cohorts are unknown, not 0%
    last = p["month"].max()
    for cohort in retention.index:
        observable = (last - cohort).n
        retention.loc[cohort, retention.columns > observable] = np.nan
    retention.insert(0, "size", size)
    retention.index = retention.index.astype(str)
    return retention


def segment_migration(orders: pd.DataFrame, lag_days: int,
                      window_days: int = WINDOW_DAYS) -> tuple[pd.DataFrame, pd.Series]:
    """Compare segments now vs ``lag_days`` ago.

    Returns ``(flows, previous_segment)`` where flows has columns
    ``source, target, customers, revenue`` and ``previous_segment`` maps
    customer_key -> segment at the earlier snapshot ("new" if absent).
    """
    now = orders["date"].max()
    before = now - pd.Timedelta(days=lag_days)
    cur = build_segments(orders, now, window_days)[["customer_key", "segment", "monetary"]]
    prev = build_segments(orders, before, window_days)[["customer_key", "segment"]]
    merged = cur.merge(prev, on="customer_key", how="outer", suffixes=("", "_prev"))
    merged["segment_prev"] = merged["segment_prev"].fillna("new")
    merged["segment"] = merged["segment"].fillna("inactive")
    merged["monetary"] = merged["monetary"].fillna(0)
    country_of = orders.drop_duplicates("customer_key").set_index("customer_key")["country"]
    merged["country"] = merged["customer_key"].map(country_of)
    flows = (merged.groupby(["country", "segment_prev", "segment"])
             .agg(customers=("customer_key", "size"), revenue=("monetary", "sum"))
             .reset_index()
             .rename(columns={"segment_prev": "source", "segment": "target"}))
    flows["revenue"] = flows["revenue"].round(2)
    previous = merged.set_index("customer_key")["segment_prev"]
    return flows, previous


def segment_summary(scored: pd.DataFrame) -> pd.DataFrame:
    total_c = len(scored)
    total_m = scored["monetary"].sum()
    g = scored.groupby("segment").agg(
        customers=("customer_key", "size"),
        revenue=("monetary", "sum"),
        avg_recency=("recency", "mean"),
        avg_frequency=("frequency", "mean"),
        avg_monetary=("monetary", "mean"),
        value_at_risk=("value_at_risk", "sum"),
        clv_12m=("clv_12m", "sum"),
        avg_churn=("churn_risk", "mean"),
    )
    g["customer_share"] = g["customers"] / total_c
    g["revenue_share"] = g["revenue"] / total_m
    g = g.reindex([s for s in SEGMENT_ORDER if s in g.index])
    return g.round(4).reset_index()


def pareto_curve(scored: pd.DataFrame, points: int = 50) -> list[list[float]]:
    """Cumulative revenue share vs cumulative customer share (sorted by value)."""
    m = np.sort(scored["monetary"].to_numpy())[::-1]
    cum = np.cumsum(m) / m.sum()
    xs = np.linspace(0, 1, points + 1)
    idx = np.clip((xs * len(m)).astype(int) - 1, 0, len(m) - 1)
    ys = np.where(xs == 0, 0, cum[idx])
    return [[round(float(x), 4), round(float(y), 4)] for x, y in zip(xs, ys)]


def country_summary(scored: pd.DataFrame) -> pd.DataFrame:
    g = scored.groupby("country").agg(
        customers=("customer_key", "size"),
        revenue=("monetary", "sum"),
        value_at_risk=("value_at_risk", "sum"),
        avg_churn=("churn_risk", "mean"),
    )
    healthy = scored[scored["segment"].isin(["champions", "loyal customers"])]
    g["healthy_share"] = healthy.groupby("country").size().reindex(g.index).fillna(0) / g["customers"]
    return g.sort_values("revenue", ascending=False).round(4).reset_index()


def monthly_spend_matrix(orders: pd.DataFrame, months: int) -> pd.DataFrame:
    """Net revenue per customer for each of the last ``months`` months."""
    end = orders["date"].max().to_period("M")
    periods = pd.period_range(end - months + 1, end, freq="M")
    m = orders.assign(month=orders["date"].dt.to_period("M"))
    m = m[m["month"].isin(periods)]
    mat = m.pivot_table(index="customer_key", columns="month", values="monetary",
                        aggfunc="sum", fill_value=0)
    return mat.reindex(columns=periods, fill_value=0)
