"""Central configuration: segment map, colours and the action playbook."""

from __future__ import annotations

from dataclasses import dataclass, field

#: Analysis window in days (the "last 365 days" of the original project).
WINDOW_DAYS = 365

#: Days between the current snapshot and the comparison snapshot used for
#: segment-migration analysis.
MIGRATION_LAG_DAYS = 182

SEGMENT_ORDER = [
    "champions",
    "loyal customers",
    "potential loyalists",
    "recent customers",
    "promising",
    "need attention",
    "about to sleep",
    "at risk",
    "can't lose",
    "hibernating",
    "lost",
]


def segment_for(r: int, fm: int) -> str:
    """Map an ``r`` score and an ``fm`` score (both 1-5) to a segment name.

    This reproduces the 11-segment map of the original project::

        fm →    1               2               3               4             5
        r=5  recent cust.   potential loy.  potential loy.  champions     champions
        r=4  promising      potential loy.  potential loy.  loyal         loyal
        r=3  about to sleep about to sleep  need attention  loyal         loyal
        r=2  lost           hibernating     at risk         at risk       can't lose
        r=1  lost           hibernating     at risk         at risk       can't lose
    """
    if not (1 <= r <= 5 and 1 <= fm <= 5):
        raise ValueError(f"scores must be in 1..5, got r={r}, fm={fm}")
    if r <= 2:
        return {1: "lost", 2: "hibernating", 3: "at risk", 4: "at risk", 5: "can't lose"}[fm]
    if r == 3:
        return {1: "about to sleep", 2: "about to sleep", 3: "need attention"}.get(fm, "loyal customers")
    if r == 4:
        return {1: "promising", 2: "potential loyalists", 3: "potential loyalists"}.get(fm, "loyal customers")
    return {1: "recent customers", 2: "potential loyalists", 3: "potential loyalists"}.get(fm, "champions")


@dataclass(frozen=True)
class Play:
    description: str
    action: str
    channel: str
    urgency: int  # 1 (low) .. 5 (act today)
    color: str


PLAYBOOK: dict[str, Play] = {
    "champions": Play(
        "Bought recently, buy often and spend the most.",
        "Reward them. Offer early access and ask for referrals or a case study.",
        "Account manager call", 2, "#0E7C66"),
    "loyal customers": Play(
        "Buy on a regular basis and respond to promotions.",
        "Upsell higher-value products and invite them to a loyalty tier.",
        "Personal email", 2, "#2A9D8F"),
    "potential loyalists": Play(
        "Recent customers with average frequency.",
        "Offer a membership or bundle to lift order frequency.",
        "Email sequence", 3, "#5FB49C"),
    "recent customers": Play(
        "Bought most recently, but not often.",
        "Onboard well: welcome call, usage tips, second-order incentive.",
        "Welcome call", 3, "#8CC7A1"),
    "promising": Play(
        "Recent shoppers who haven't spent much yet.",
        "Build awareness with a free trial or a sample of a second line.",
        "Email", 2, "#B5D99C"),
    "need attention": Play(
        "Above-average recency, frequency and value, but slipping.",
        "Send a limited-time offer based on their past purchases.",
        "Phone + email", 4, "#E9C46A"),
    "about to sleep": Play(
        "Below-average recency and frequency.",
        "Share popular products and a reactivation discount.",
        "Email", 3, "#F4A261"),
    "at risk": Play(
        "Purchased often, but a long time ago.",
        "Reach out personally with a renewal offer before they go.",
        "Phone call", 5, "#E76F51"),
    "can't lose": Play(
        "Used to buy a lot and often; haven't returned in a long time.",
        "Escalate to a senior manager. Win them back with a tailored deal.",
        "Senior manager visit", 5, "#C8553D"),
    "hibernating": Play(
        "Last purchase long ago with a low number of orders.",
        "Include them in low-cost campaigns; don't over-invest.",
        "Newsletter", 1, "#A3A7B5"),
    "lost": Play(
        "Bought once a long time ago and never came back.",
        "Try one win-back campaign, then stop spending on them.",
        "Automated email", 1, "#7C8091"),
}


@dataclass
class PipelineConfig:
    window_days: int = WINDOW_DAYS
    migration_lag_days: int = MIGRATION_LAG_DAYS
    spark_months: int = 12
    cohort_months: int = 18
    top_customers_in_json: int | None = None  # None = all customers
    extra: dict = field(default_factory=dict)
