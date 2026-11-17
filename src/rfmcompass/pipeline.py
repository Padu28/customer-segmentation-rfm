"""End-to-end pipeline: raw orders CSV -> segmented customers + dashboard data."""

from __future__ import annotations

import json
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path

import pandas as pd

from . import __version__
from .analytics import (
    cohort_retention,
    country_summary,
    monthly_spend_matrix,
    monthly_trend,
    monthly_trend_by_country,
    pareto_curve,
    segment_migration,
    segment_summary,
)
from .config import PLAYBOOK, SEGMENT_ORDER, PipelineConfig
from .data import load_orders
from .predict import add_predictions
from .rfm import build_segments


@dataclass
class PipelineResult:
    orders: pd.DataFrame
    customers: pd.DataFrame
    segments: pd.DataFrame
    countries: pd.DataFrame
    trend: pd.DataFrame
    cohorts: pd.DataFrame
    migration: pd.DataFrame
    dashboard: dict


def run(orders: pd.DataFrame, config: PipelineConfig | None = None) -> PipelineResult:
    cfg = config or PipelineConfig()
    snapshot = orders["date"].max()

    scored = build_segments(orders, snapshot, cfg.window_days)
    customers = add_predictions(scored, orders)
    flows, previous = segment_migration(orders, cfg.migration_lag_days, cfg.window_days)
    customers["previous_segment"] = customers["customer_key"].map(previous).fillna("new")
    customers = customers.sort_values("priority", ascending=False).reset_index(drop=True)

    segments = segment_summary(customers)
    countries = country_summary(customers)
    trend = monthly_trend(orders)
    cohorts = cohort_retention(orders, cfg.cohort_months)
    spark = monthly_spend_matrix(orders, cfg.spark_months)

    dashboard = _dashboard_payload(orders, customers, segments, countries, trend,
                                   cohorts, flows, spark, cfg)
    return PipelineResult(orders, customers, segments, countries, trend, cohorts, flows, dashboard)


def _dashboard_payload(orders, customers, segments, countries, trend, cohorts, flows,
                       spark, cfg: PipelineConfig) -> dict:
    snapshot = orders["date"].max()
    cust = customers if cfg.top_customers_in_json is None else customers.head(cfg.top_customers_in_json)
    spark_lookup = spark.round(0).astype(int)
    seg_index = {s: i for i, s in enumerate(SEGMENT_ORDER)}

    rows = []
    for c in cust.itertuples(index=False):
        sp = spark_lookup.loc[c.customer_key].tolist() if c.customer_key in spark_lookup.index else []
        rows.append([
            c.customer_key, int(c.id), c.country, int(c.recency), int(c.frequency),
            round(float(c.monetary), 2), int(c.r), int(c.f), int(c.m), int(c.fm),
            seg_index[c.segment], float(c.churn_risk), float(c.clv_12m),
            float(c.value_at_risk), float(c.priority), float(c.avg_gap_days),
            c.last.strftime("%Y-%m-%d"),
            seg_index.get(c.previous_segment, -1 if c.previous_segment == "new" else -2),
            sp,
        ])

    grid = (customers.groupby(["r", "fm"])
            .agg(n=("customer_key", "size"), revenue=("monetary", "sum")).reset_index())

    return {
        "meta": {
            "generated": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
            "version": __version__,
            "snapshot": snapshot.strftime("%Y-%m-%d"),
            "window_days": cfg.window_days,
            "migration_lag_days": cfg.migration_lag_days,
            "first_order": orders["date"].min().strftime("%Y-%m-%d"),
            "orders": int(len(orders)),
            "spark_months": [str(p) for p in spark.columns],
        },
        "segments": SEGMENT_ORDER,
        "playbook": {k: vars(v) for k, v in PLAYBOOK.items()},
        "customer_fields": ["key", "id", "country", "recency", "frequency", "monetary", "r",
                            "f", "m", "fm", "segment", "churn", "clv", "var", "priority",
                            "gap", "last", "prev", "spark"],
        "customers": rows,
        "segment_summary": segments.to_dict(orient="records"),
        "countries": countries.to_dict(orient="records"),
        "trend": trend.to_dict(orient="records"),
        "trend_by_country": monthly_trend_by_country(orders).values.tolist(),
        "grid": grid.to_dict(orient="records"),
        "cohorts": {
            "labels": cohorts.index.tolist(),
            "size": cohorts["size"].astype(int).tolist(),
            "values": cohorts.drop(columns="size").fillna(-1).values.tolist(),
        },
        "migration": flows.values.tolist(),
        "migration_fields": flows.columns.tolist(),
        "pareto": pareto_curve(customers),
    }


def run_from_csv(input_path: str | Path, output_dir: str | Path,
                 dashboard_path: str | Path | None = None,
                 config: PipelineConfig | None = None) -> PipelineResult:
    orders = load_orders(input_path)
    result = run(orders, config)

    out = Path(output_dir)
    out.mkdir(parents=True, exist_ok=True)
    export = result.customers.drop(columns=["last"]).copy()
    export.insert(0, "last_purchase", result.customers["last"].dt.strftime("%Y-%m-%d"))
    export.to_csv(out / "rfm_customers.csv", index=False, float_format="%.2f")
    result.segments.to_csv(out / "segment_summary.csv", index=False)
    result.countries.to_csv(out / "country_summary.csv", index=False)
    result.trend.to_csv(out / "monthly_trend.csv", index=False)
    result.cohorts.to_csv(out / "cohort_retention.csv")
    (result.migration.groupby(["source", "target"], as_index=False)[["customers", "revenue"]].sum()
     .to_csv(out / "segment_migration.csv", index=False))
    result.migration.to_csv(out / "segment_migration_by_country.csv", index=False)

    if dashboard_path:
        dp = Path(dashboard_path)
        dp.parent.mkdir(parents=True, exist_ok=True)
        payload = json.dumps(result.dashboard, separators=(",", ":"), allow_nan=False)
        if dp.suffix == ".js":
            dp.write_text("window.RFM_DATA=" + payload + ";\n", encoding="utf-8")
        else:
            dp.write_text(payload, encoding="utf-8")
    return result
