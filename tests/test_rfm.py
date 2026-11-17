import sys
from pathlib import Path

import pandas as pd
import pytest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))
sys.path.insert(0, str(ROOT / "scripts"))

from generate_sample_data import generate  # noqa: E402
from rfmcompass import build_segments, parse_week_year, run  # noqa: E402
from rfmcompass.config import SEGMENT_ORDER, segment_for  # noqa: E402
from rfmcompass.data import clean_orders  # noqa: E402


@pytest.fixture(scope="module")
def orders():
    return clean_orders(generate(600, seed=1))


def test_week_year_matches_original_notebook():
    got = parse_week_year(pd.Series(["03.2019", "06.2019", "08.2019", "09.2019"]))
    assert got.dt.strftime("%Y-%m-%d").tolist() == ["2019-01-21", "2019-02-11", "2019-02-25", "2019-03-04"]


def test_week_year_handles_unpadded_and_bad_values():
    got = parse_week_year(pd.Series(["3.2019", "nonsense"]))
    assert got.iloc[0] == pd.Timestamp("2019-01-21")
    assert pd.isna(got.iloc[1])


@pytest.mark.parametrize("r,fm,expected", [
    (4, 4, "loyal customers"), (2, 1, "lost"), (2, 2, "hibernating"),
    (5, 3, "potential loyalists"), (3, 3, "need attention"), (1, 5, "can't lose"),
    (5, 5, "champions"), (5, 1, "recent customers"), (4, 1, "promising"),
    (3, 1, "about to sleep"), (1, 4, "at risk"),
])
def test_segment_map(r, fm, expected):
    assert segment_for(r, fm) == expected


def test_segment_map_covers_all_cells():
    seen = {segment_for(r, fm) for r in range(1, 6) for fm in range(1, 6)}
    assert seen == set(SEGMENT_ORDER)


def test_segment_map_rejects_out_of_range():
    with pytest.raises(ValueError):
        segment_for(0, 3)


def test_customer_key_separates_countries():
    df = pd.DataFrame({
        "country": ["KR", "JP"], "id": [702234, 702234],
        "week.year": ["03.2019", "03.2019"], "revenue": [100.0, 200.0], "units": [1, 1],
    })
    out = clean_orders(df)
    assert out["customer_key"].nunique() == 2


def test_scores_are_valid(orders):
    seg = build_segments(orders)
    for col in ("r", "f", "m", "fm"):
        assert seg[col].between(1, 5).all()
    assert (seg["monetary"] > 0).all()
    assert seg["customer_key"].is_unique
    # a strictly more recent customer never gets a worse r score
    g = seg.groupby("recency")["r"].agg(["min", "max"]).sort_index()
    assert (g["min"].values[:-1] >= g["max"].values[1:]).all()


def test_pipeline_outputs(orders):
    res = run(orders)
    c = res.customers
    assert c["churn_risk"].between(0, 1).all()
    assert (c["value_at_risk"] <= c["monetary"] + 0.01).all()
    assert c["priority"].between(0, 100).all()
    assert abs(res.segments["customer_share"].sum() - 1) < 1e-3
    d = res.dashboard
    assert len(d["customers"]) == len(c)
    assert set(d) >= {"meta", "segments", "playbook", "grid", "cohorts", "migration", "pareto"}
    # migration accounts for every current customer
    flows = res.migration
    assert flows[flows["target"] != "inactive"]["customers"].sum() == len(c)
