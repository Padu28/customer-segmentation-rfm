"""Loading and cleaning raw order data."""

from __future__ import annotations

from pathlib import Path

import pandas as pd

REQUIRED_COLUMNS = {"country", "id", "week.year", "revenue", "units"}


def parse_week_year(series: pd.Series) -> pd.Series:
    """Convert ``WW.YYYY`` labels into the Monday of that week.

    Uses ``%W`` semantics (weeks start on Monday; days before the first Monday
    are week 0), which matches the original notebook: ``03.2019 -> 2019-01-21``.
    Labels such as ``3.2019`` (no zero padding) and floats read from CSV
    (``3.2019`` parsed as a number) are handled too.
    """
    s = series.astype(str).str.strip()
    parts = s.str.split(".", n=1, expand=True)
    week = parts[0].str.zfill(2)
    year = parts[1].str.ljust(4, "0")  # 3.201 -> "201" when read as float 3.2010
    return pd.to_datetime(year + "-" + week + "-1", format="%Y-%W-%w", errors="coerce")


def load_orders(path: str | Path) -> pd.DataFrame:
    """Load an orders CSV in the original ``sales_asia.csv`` schema.

    Returns a tidy frame with columns
    ``country, id, customer_key, monetary, units, date``.
    """
    df = pd.read_csv(path, dtype={"week.year": str, "country": str})
    missing = REQUIRED_COLUMNS - set(df.columns)
    if missing:
        raise ValueError(f"{path} is missing columns: {sorted(missing)}")
    return clean_orders(df)


def clean_orders(df: pd.DataFrame) -> pd.DataFrame:
    out = df.copy()
    out["date"] = parse_week_year(out["week.year"])
    bad = out["date"].isna().sum()
    if bad:
        out = out[out["date"].notna()]
    out = out.rename(columns={"revenue": "monetary"})
    out["country"] = out["country"].str.upper().str.strip()
    out["id"] = out["id"].astype("int64")
    # The same customer id can exist in several countries: build a unique key.
    out["customer_key"] = out["country"] + out["id"].astype(str)
    out = out[["country", "id", "customer_key", "monetary", "units", "date"]]
    out.attrs["dropped_bad_dates"] = int(bad)
    return out.sort_values("date").reset_index(drop=True)
