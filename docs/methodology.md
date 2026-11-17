# Methodology

## 1. Preparing the orders

* Each row of the input is one order.
* `week.year` (`WW.YYYY`) becomes the Monday of that week using `%W` semantics, so `03.2019` is 21 January 2019, matching v1.
* `revenue` is renamed `monetary`.
* A composite key `customer_key = country + id` fixes the v1 issue where the same id existed in several countries.
* Rows with unreadable dates are dropped and counted.

## 2. RFM values

Only orders in the trailing window (default 365 days up to the last order date) are used.

| Value | Definition |
| --- | --- |
| Recency | Days since the last purchase, plus one (so a purchase on the snapshot date is 1) |
| Frequency | Number of orders with positive units |
| Monetary | Net revenue including returns |

Customers whose net revenue is zero or negative (only returns) are excluded.

## 3. Scores

Each value is split into quintiles, giving a score from 1 to 5. Ties are broken by rank order so that values shared by many customers (frequency = 1 is common) don't collapse the bins. Recency is reversed: fewer days is better.

`fm` is the truncated mean of `f` and `m`. The pair (`r`, `fm`) is mapped to one of 11 segments:

| r \ fm | 1 | 2 | 3 | 4 | 5 |
| --- | --- | --- | --- | --- | --- |
| **5** | recent customers | potential loyalists | potential loyalists | champions | champions |
| **4** | promising | potential loyalists | potential loyalists | loyal customers | loyal customers |
| **3** | about to sleep | about to sleep | need attention | loyal customers | loyal customers |
| **2** | lost | hibernating | at risk | at risk | can't lose |
| **1** | lost | hibernating | at risk | at risk | can't lose |

## 4. Predictions (new in v2)

All predictions are simple enough to explain to a sales manager and need no extra libraries.

**Churn risk.** Each customer's rhythm is the average number of days between their distinct purchase dates (`gap`). Single-purchase customers get the population median × 1.5. If an active customer buys at random with that rhythm, the chance of seeing no order for `t` days is `exp(-t / gap)`. With a prior that 90% of customers in the window are active:

```
P(active | silent t days) = 0.9 · e^(-t/gap) / (0.9 · e^(-t/gap) + 0.1)
churn risk = 1 - P(active)
```

`t` is recency minus seven days because orders are booked weekly.

**12-month value (CLV).** Average order value × orders in the last year × (1 − churn risk).

**Value at risk.** Last-year revenue × churn risk.

**Priority (0-100).** `50% × percentile(value at risk) + 30% × segment urgency + 20% × percentile(CLV)`. Urgency comes from the playbook (1-5).

These are heuristics, not fitted models. For statistically fitted CLV, the `lifetimes` (BG/NBD + Gamma-Gamma) package is a natural next step and can replace `predict.py` without touching the rest of the pipeline.

## 5. Segment migration

The full pipeline is run twice: once at the latest date and once 182 days earlier, each with its own 365-day window and quintiles. Customers are matched by `customer_key`. Customers absent from the earlier snapshot are "new"; customers absent today are "no longer active". A move is "healthier" or "weaker" according to this order: champions, loyal, potential loyalists, recent, promising, need attention, about to sleep, at risk / can't lose, hibernating, lost.

## 6. Cohorts

Customers are grouped by the month of their first purchase. Each cell shows the share of a cohort that placed at least one order `k` months later. Months that haven't happened yet for recent cohorts are left blank.
