"""Command-line interface.

Examples::

    rfm-compass run --input data/raw/sales_sample.csv
    rfm-compass run --input data/raw/sales_asia.csv --window 180
    python -m rfmcompass run --input data/raw/sales_sample.csv
"""

from __future__ import annotations

import argparse
import sys
import time
from pathlib import Path

from .config import PipelineConfig

ROOT = Path.cwd()


def _fmt_money(x: float) -> str:
    for unit, div in (("B", 1e9), ("M", 1e6), ("K", 1e3)):
        if abs(x) >= div:
            return f"{x / div:,.2f}{unit}"
    return f"{x:,.0f}"


def cmd_run(args: argparse.Namespace) -> int:
    from .pipeline import run_from_csv

    cfg = PipelineConfig(window_days=args.window, migration_lag_days=args.lag)
    t0 = time.perf_counter()
    res = run_from_csv(args.input, args.output, args.dashboard, cfg)
    dt = time.perf_counter() - t0

    c = res.customers
    print(f"\nRFM Compass  ·  snapshot {res.dashboard['meta']['snapshot']}  ·  {dt:.1f}s")
    print(f"  orders read        {len(res.orders):>12,}")
    print(f"  active customers   {len(c):>12,}")
    print(f"  revenue (window)   {_fmt_money(c['monetary'].sum()):>12}")
    print(f"  value at risk      {_fmt_money(c['value_at_risk'].sum()):>12}")
    print("\n  segment               customers    revenue share")
    for row in res.segments.itertuples():
        bar = "█" * int(round(row.revenue_share * 40))
        print(f"  {row.segment:<20} {row.customers:>9,}    {row.revenue_share:>6.1%} {bar}")
    print(f"\n  CSV outputs  -> {Path(args.output).resolve()}")
    if args.dashboard:
        print(f"  dashboard    -> {Path(args.dashboard).resolve()}")
    return 0


def cmd_sample(args: argparse.Namespace) -> int:
    sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "scripts"))
    from generate_sample_data import generate  # type: ignore

    df = generate(args.customers, args.seed)
    Path(args.out).parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(args.out, index=False)
    print(f"Wrote {len(df):,} orders -> {args.out}")
    return 0


def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(prog="rfm-compass",
                                description="RFM customer segmentation toolkit")
    sub = p.add_subparsers(dest="command", required=True)

    r = sub.add_parser("run", help="Run the segmentation pipeline")
    r.add_argument("--input", "-i", default="data/raw/sales_sample.csv",
                   help="orders CSV (country,id,week.year,revenue,units)")
    r.add_argument("--output", "-o", default="data/processed",
                   help="folder for CSV outputs")
    r.add_argument("--dashboard", "-d", default="dashboard/data/rfm_data.js",
                   help="dashboard data file (.js or .json); empty string to skip")
    r.add_argument("--window", type=int, default=365, help="analysis window in days")
    r.add_argument("--lag", type=int, default=182,
                   help="days back for the segment-migration comparison")
    r.set_defaults(func=cmd_run)

    s = sub.add_parser("sample", help="Generate a synthetic sample dataset")
    s.add_argument("--customers", type=int, default=4000)
    s.add_argument("--seed", type=int, default=7)
    s.add_argument("--out", default="data/raw/sales_sample.csv")
    s.set_defaults(func=cmd_sample)
    return p


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    return args.func(args)


if __name__ == "__main__":
    raise SystemExit(main())
