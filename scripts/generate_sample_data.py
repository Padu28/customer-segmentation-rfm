"""Generate a realistic, privacy-safe sample sales dataset.

The output mirrors the schema of the original ``sales_asia.csv`` used in the
first version of this project::

    country,id,week.year,revenue,units

* one row per order
* ``week.year`` is the week of the year (``%W``, weeks start on Monday) and year
* returns appear as negative revenue / units
* the same numeric customer id can exist in several countries (this is why the
  pipeline builds a composite ``id+`` key)

Usage::

    python scripts/generate_sample_data.py --customers 4000 --seed 7
"""

from __future__ import annotations

import argparse
from datetime import date, timedelta
from pathlib import Path

import numpy as np
import pandas as pd

COUNTRIES = {
    # code: (relative market size, price multiplier)
    "CN": (1.8, 1.10), "JP": (1.5, 1.30), "IN": (1.6, 0.80), "KR": (1.0, 1.20),
    "ID": (1.1, 0.85), "TR": (0.9, 1.00), "VN": (0.8, 0.80), "TH": (0.8, 0.90),
    "MY": (0.7, 0.95), "PH": (0.7, 0.80), "PK": (0.6, 0.75), "SA": (0.6, 1.25),
    "BD": (0.5, 0.70), "IR": (0.4, 0.90), "IQ": (0.3, 0.95), "MM": (0.3, 0.70),
    "UZ": (0.3, 0.80), "AF": (0.2, 0.70),
}

# archetype: (share, orders/yr range, avg order value scale, churn probability)
ARCHETYPES = {
    "whale":      (0.03, (25, 120), 4.0, 0.10),
    "regular":    (0.22, (8, 40),   1.8, 0.20),
    "occasional": (0.35, (1, 8),    1.0, 0.45),
    "one_off":    (0.25, (1, 2),    0.8, 0.85),
    "newcomer":   (0.15, (3, 20),   1.3, 0.05),
}

START = date(2019, 1, 7)   # first Monday of week 1, 2019
END = date(2020, 11, 30)


def week_label(d: date) -> str:
    """Return the ``WW.YYYY`` label using ``%W`` semantics."""
    return f"{int(d.strftime('%W')):02d}.{d.year}"


def generate(n_customers: int, seed: int) -> pd.DataFrame:
    rng = np.random.default_rng(seed)
    codes = list(COUNTRIES)
    weights = np.array([COUNTRIES[c][0] for c in codes])
    weights = weights / weights.sum()

    names = list(ARCHETYPES)
    shares = np.array([ARCHETYPES[a][0] for a in names])
    shares = shares / shares.sum()

    total_days = (END - START).days
    # ids look like the originals: 6-7 digit multiples of 6
    id_pool = rng.choice(np.arange(100_003, 760_000), size=n_customers, replace=False) * 6

    rows: list[tuple] = []
    for i in range(n_customers):
        country = rng.choice(codes, p=weights)
        price_mult = COUNTRIES[country][1]
        arche = rng.choice(names, p=shares)
        _, (lo, hi), value_scale, churn_p = ARCHETYPES[arche]

        cid = int(id_pool[i])
        # ~1.5% of ids are re-used in a second country (the id+ problem)
        if i > 50 and rng.random() < 0.015:
            cid = int(id_pool[rng.integers(0, i)])

        if arche == "newcomer":
            first = int(rng.integers(total_days - 220, total_days - 7))
        else:
            first = int(rng.integers(0, int(total_days * 0.75)))
        last = total_days
        if rng.random() < churn_p:
            last = int(rng.integers(first, total_days))

        active_years = max((last - first) / 365, 1 / 52)
        rate = rng.uniform(lo, hi)
        n_orders = max(1, int(rng.poisson(rate * active_years)))
        if arche == "one_off":
            n_orders = int(rng.integers(1, 3))

        base_value = rng.lognormal(mean=6.7, sigma=0.55) * value_scale * price_mult
        days = np.sort(rng.integers(first, last + 1, size=n_orders))
        for dd in days:
            d = START + timedelta(days=int(dd))
            d = d - timedelta(days=d.weekday())  # orders are booked per week
            if d < START:
                d = START
            units = int(max(1, rng.geometric(0.6 if arche != "whale" else 0.3)))
            unit_price = base_value * rng.uniform(0.85, 1.15)
            revenue = round(units * unit_price, 2)
            rows.append((country, cid, week_label(d), revenue, units))
            # occasional return
            if rng.random() < 0.02 and d + timedelta(days=7) <= END:
                r_units = -int(rng.integers(1, units + 1))
                rows.append((country, cid, week_label(d + timedelta(days=7)),
                             round(r_units * unit_price, 2), r_units))

    df = pd.DataFrame(rows, columns=["country", "id", "week.year", "revenue", "units"])
    return df.sample(frac=1.0, random_state=seed).reset_index(drop=True)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--customers", type=int, default=4000)
    parser.add_argument("--seed", type=int, default=7)
    parser.add_argument("--out", type=Path,
                        default=Path(__file__).resolve().parents[1] / "data" / "raw" / "sales_sample.csv")
    args = parser.parse_args()

    df = generate(args.customers, args.seed)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(args.out, index=False)
    print(f"Wrote {len(df):,} orders for {df['id'].nunique():,} ids -> {args.out}")


if __name__ == "__main__":
    main()
