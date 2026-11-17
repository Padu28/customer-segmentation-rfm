<div align="center">

<img src="dashboard/assets/favicon.svg" width="64" alt="RFM Compass logo">

# RFM Compass

### Customer segmentation with RFM analysis that tells sales teams who to call next, what they're worth and what to say

[![CI](https://github.com/Padu28/customer-segmentation-rfm/actions/workflows/ci.yml/badge.svg)](https://github.com/Padu28/customer-segmentation-rfm/actions/workflows/ci.yml)
[![Dashboard](https://img.shields.io/badge/live%20dashboard-GitHub%20Pages-0E7C66)](https://Padu28.github.io/customer-segmentation-rfm/)
![Python](https://img.shields.io/badge/python-3.9%2B-17212B)
![Power BI](https://img.shields.io/badge/Power%20BI-ready-E0A526)
[![License: MIT](https://img.shields.io/badge/license-MIT-7C8091)](LICENSE)

**[Open the live dashboard](https://Padu28.github.io/customer-segmentation-rfm/)** &nbsp;|&nbsp; [Methodology](docs/methodology.md) &nbsp;|&nbsp; [Notebook](notebooks/customer_segmentation.ipynb) &nbsp;|&nbsp; [Power BI guide](powerbi/README.md)

<img src="docs/images/hero.gif" width="900" alt="The dashboard loading: the segment map fills in square by square while the headline figures count up">

</div>

---

## Table of contents

- [Why this project](#why-this-project)
- [What's new in version 2](#whats-new-in-version-2)
- [Dashboard tour](#dashboard-tour)
- [Quick start](#quick-start)
- [How it works](#how-it-works)
- [The 11 segments](#the-11-segments)
- [Project structure](#project-structure)
- [Using your own data](#using-your-own-data)
- [Power BI](#power-bi)
- [Testing and CI](#testing-and-ci)
- [Roadmap](#roadmap)
- [References](#references)
- [About](#about)

## Why this project

Picture a company that sells to thousands of customers across 18 Asian markets. Each country's sales manager needs a tool that answers one question every morning: **which customers should I contact next to grow sales and keep customers from leaving?**

**RFM** (recency, frequency, monetary) analysis scores every customer on how recently they bought, how often, and how much they spent, then groups them into segments with a clear action for each. Version 1 of this project did that in a Colab notebook and a Power BI report.

Version 2 turns it into a reusable Python package and an interactive dashboard that goes beyond segments: it estimates **churn risk** and **value at risk** for every customer, ranks a **daily call list**, shows **how customers moved between segments**, and lets managers **simulate a win-back campaign** before spending a cent.

## What's new in version 2

| | Version 1 | Version 2 |
| --- | --- | --- |
| Pipeline | One notebook | Installable package, CLI, notebook, tests |
| Segments | 11 RFM segments | Same 11 segments, plus tie-safe quintile scoring |
| Per customer | R, F, M scores and segment | + churn risk, 12-month value, value at risk, priority, next best action, previous segment |
| Portfolio views | Segment counts | + segment migration, cohort retention, revenue concentration, country health |
| Front end | Power BI report | Animated web dashboard (no install, works on GitHub Pages) **and** Power BI kit |
| Action | Filter by segment | Ranked call list, CSV export, copyable call brief, contacted tracker, win-back simulator |
| Data | Real (altered) orders | Privacy-safe synthetic sample with a generator; original data still supported |

### Features at a glance

- **Segment map** — the classic R × FM grid, animated, clickable, and wired to every other view.
- **Call first today** — the six customers with the most revenue at stake, refreshed by country and segment.
- **Churn risk per customer** — based on each customer's *own* buying rhythm, not a global cut-off.
- **Value at risk and 12-month value** — money on the table if you do nothing, and what the customer is likely worth next year.
- **Priority score (0-100)** — one number to sort by, mixing value at risk, segment urgency and expected value.
- **Customer profile** — churn gauge, R/F/M pips, 12-month spend sparkline, segment movement and next best action.
- **Copy call brief** — one click puts a ready-to-read summary on the clipboard for the call or CRM note.
- **Contacted tracker** — mark customers as contacted; they drop off today's list (saved in the browser).
- **Movement Sankey** — where every customer was six months ago versus today, including new and lost customers.
- **Cohort heatmap** — do first-time buyers come back?
- **Win-back simulator** — set win-back rates and cost per contact, see recovered revenue and return on spend.
- **Playbook** — what each segment means, what to do, through which channel, and how urgently.
- **Built for daily use** — country filter, search, sortable tables, CSV export, shareable URLs, light and dark themes, keyboard shortcuts, responsive layout, reduced-motion support.

## Dashboard guide

The dashboard has six views, switched with the tabs at the top or the keys <kbd>1</kbd> to <kbd>6</kbd>. The country menu (top right) and any segment you select apply to every view, so you can narrow everything to, say, *at risk customers in India* in two clicks.

### 1. Overview: where your customers stand today

<img src="docs/images/overview.png" alt="Overview with segment map, headline figures and call-first list">

This is the first screen a sales manager sees each morning.

- **Segment map (left).** The classic RFM grid. Rows are the **recency score** (5 = bought very recently, 1 = long ago). Columns are the **frequency-and-value score** (1 = rarely and low spend, 5 = often and high spend). Each square is coloured by its segment, and the coloured fill shows how many customers are in it. Green squares at the top right are your best customers; red squares at the bottom right are big spenders who have gone quiet.
- **Headline figures (top right).** Revenue in the last 365 days, the part of that revenue **at risk of churning**, the number of active customers, and the share who are champions or loyal customers.
- **Call first today.** The six customers with the most revenue at stake right now, with their segment, country and days since their last order. Click any name to open their profile.
- **Further down:** customers vs revenue by segment, the monthly revenue trend, revenue concentration (how much comes from your top 20% of customers), and a country table you can click to filter.

### 2. Focus on any group

<img src="docs/images/overview-filtered.png" alt="Overview filtered to one square of the segment map">

Click a square on the map, or a segment name in the legend below it, and **every number on the page recalculates for just that group**. The other squares fade, a dark pill at the top right shows what you're filtering by, and **Clear** resets it. In the example, the selected *at risk* square holds 52 customers carrying 914K of revenue, 79% of which is at risk.

### 3. Call list: who to contact, in order

<img src="docs/images/calls.png" alt="Ranked call list table">

Every customer in the current filter, **ranked by priority (0–100)**. Priority combines three things: how much revenue you'd lose if they left, how urgent their segment is, and how much they're likely to spend next year.

- Each row shows country, segment, days since the last order, number of orders, revenue, a **churn risk bar** (green, amber or red), revenue at risk, expected value for the next 12 months, and a **mini chart of the last 12 months of spending**.
- Click any column heading to sort by it.
- Use the menus to show only one segment, or only customers above a churn risk level.
- **Download list as CSV** exports the whole filtered list, including the recommended action for each customer, ready for Excel or a CRM.
- Type in the search box (or press <kbd>/</kbd>) to find a customer by id.

### 4. Customer profile: everything you need before the call

<img src="docs/images/customer-profile.png" alt="Customer profile drawer">

Click any customer to open their profile.

- **Segment movement:** which segment they were in six months ago and where they are now, so you can see whether they're improving or slipping.
- **Recency, frequency, monetary:** the actual values, with five-step bars showing their scores.
- **Buys every:** their usual number of days between orders. This is what the churn risk is based on.
- **Churn risk gauge:** compares how long they've been silent with their normal rhythm. A customer who usually orders every 27 days and has been quiet for 92 is a real worry; one who orders twice a year is not.
- **Monthly revenue chart:** their spending over the last 12 months. Hover a bar to see the amount.
- **Next best action:** what to do, through which channel, and why.
- **Copy call brief** puts a short summary on your clipboard to read before the call or paste into a CRM note.
- **Mark as contacted** removes the customer from *Call first today*. This is saved in your browser.

### 5. Movement: how customers moved in six months

<img src="docs/images/movement.png" alt="Sankey diagram of segment movement">

Segments six months ago on the left, today on the right. Each band is a group of customers who moved from one segment to another, and its thickness is the number of customers.

- **The four figures at the top** count customers who moved to a healthier segment, slipped to a weaker one, are new, or stopped buying.
- **Hover a segment** to highlight only its flows. For example, hover *Champions* on the left to see how many are still champions and how many have started to slip.
- **New customers** (left) were not buying six months ago. **No longer active** (right) were buying then but not now.

### 6. Cohorts: do new customers come back?

<img src="docs/images/cohorts.png" alt="Cohort retention heatmap">

Each row is the month customers made their **first** purchase. Each column shows the share of that group who bought again that many months later (+1, +2 and so on). Darker green means more customers came back. Read along a row to see how one group behaved over time, or down a column to see whether newer customers return more or less often than older ones. Blank cells are months that haven't happened yet.

### 7. Win-back simulator: what is a campaign worth?

<img src="docs/images/simulator.png" alt="Win-back simulator with sliders">

Plan a campaign before spending money on it.

- **Left:** one slider per slipping segment (need attention, about to sleep, at risk, can't lose, hibernating, lost). Set the share of customers you expect to win back.
- **Cost per contact (bottom right):** what each call, email or visit costs.
- **Net revenue recovered** updates as you move the sliders: recovered revenue minus campaign cost, plus the return on every 1 spent. The bars show which segments the money would come from.

Recovered revenue is based on each customer's own spending last year, so winning back a few *can't lose* customers can be worth more than winning back hundreds of *lost* ones.

### 8. Playbook: what to do with each segment

<img src="docs/images/playbook.png" alt="Segment playbook cards">

One card per segment with what it means, the recommended action, the best channel, how many customers and how much revenue it covers, and an **urgency bar** (five bars = act today). **Show these customers** jumps to the call list filtered to that segment.

### Dark theme, mobile and shortcuts

<table>
<tr>
<td width="68%"><img src="docs/images/overview-dark.png" alt="Overview in dark theme"></td>
<td width="32%"><img src="docs/images/mobile.png" alt="Dashboard on a phone"></td>
</tr>
<tr>
<td><b>Dark theme.</b> Press <kbd>T</kbd> or the moon button. Your choice is remembered.</td>
<td><b>Mobile.</b> The layout adapts to phones and tablets.</td>
</tr>
</table>

| Key | Action |
| --- | --- |
| <kbd>/</kbd> | Search for a customer |
| <kbd>1</kbd> to <kbd>6</kbd> | Switch view |
| <kbd>T</kbd> | Light or dark theme |
| <kbd>Esc</kbd> | Close the customer profile |

Filters are saved in the page address, so you can copy the URL and send a colleague exactly what you're looking at.

## Quick start

You need Python 3.9 or newer. The only libraries the pipeline uses are pandas and numpy.

### Windows with VS Code

1. Download the code: `git clone https://github.com/Padu28/customer-segmentation-rfm.git`, or use *Code > Download ZIP* on GitHub and unzip it.
2. Open the project folder in VS Code (*File > Open Folder*), then open a terminal (*Terminal > New Terminal*).
3. Create and activate a virtual environment, and install:
   ```powershell
   python -m venv .venv
   Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass   # only needed if PowerShell blocks the next line
   .venv\Scripts\activate
   pip install -e ".[dev,notebook]"
   ```
4. Run the analysis. The segment summary prints in the terminal and the output files are written to `data/processed/` and `dashboard/data/`:
   ```powershell
   rfm-compass run
   ```
5. Start the dashboard and open **http://localhost:8000** in Chrome or Edge:
   ```powershell
   python -m http.server 8000 --bind 127.0.0.1 --directory dashboard
   ```
   Or simply double-click `dashboard/index.html`.

### macOS / Linux

```bash
git clone https://github.com/Padu28/customer-segmentation-rfm.git
cd customer-segmentation-rfm
python3 -m venv .venv && source .venv/bin/activate
pip install -e ".[dev,notebook]"

rfm-compass run                                    # data/processed/*.csv + dashboard/data/rfm_data.js
python3 -m http.server 8000 --directory dashboard  # open http://localhost:8000
```

No server is required: you can also open `dashboard/index.html` directly.

<details>
<summary>Example output</summary>

```
RFM Compass  ·  snapshot 2020-11-30  ·  0.6s
  orders read              43,663
  active customers          3,452
  revenue (window)        145.61M
  value at risk            28.11M

  segment               customers    revenue share
  champions                  474     67.8% ███████████████████████████
  loyal customers            625     24.9% ██████████
  potential loyalists        399      1.4% █
  ...
```
</details>

**Prefer notebooks?** Open [`notebooks/customer_segmentation.ipynb`](notebooks/customer_segmentation.ipynb) locally or in [Google Colab](https://colab.research.google.com/). It runs the same package step by step with charts.

**Use it from Python:**

```python
import rfmcompass as rc

orders = rc.load_orders("data/raw/sales_sample.csv")
result = rc.run(orders)

result.customers.head()          # one row per customer, sorted by priority
result.segments                  # segment summary
result.migration                 # segment movement over six months
```

## How it works

```mermaid
flowchart LR
    A[Orders CSV<br/>country, id, week.year,<br/>revenue, units] --> B[Clean<br/>week to date,<br/>country+id key]
    B --> C[RFM values<br/>last 365 days]
    C --> D[Quintile scores<br/>R, F, M, FM]
    D --> E[11 segments]
    E --> F[Predictions<br/>churn risk, CLV,<br/>value at risk, priority]
    B --> G[Portfolio analytics<br/>trend, cohorts,<br/>migration, Pareto]
    F --> H[(data/processed/*.csv)]
    G --> H
    F --> I[(dashboard/data/rfm_data.js)]
    G --> I
    H --> J[Power BI]
    I --> K[Web dashboard]
```

1. **Prepare.** Week labels like `03.2019` become dates (Monday of that week). A `country + id` key fixes ids shared across countries.
2. **Measure.** For the last 365 days: *recency* (days since last order), *frequency* (orders) and *monetary* (net revenue).
3. **Score.** Each measure is split into quintiles (1-5); recency is reversed. `fm` is the truncated mean of `f` and `m`.
4. **Segment.** The (`r`, `fm`) pair maps to one of 11 segments.
5. **Predict.** Churn risk compares how long a customer has been silent with their own usual gap between orders. From that come 12-month value, value at risk and a 0-100 priority.
6. **Compare.** The pipeline runs again six months earlier to show segment movement, and builds cohort and concentration views.

Full formulas and assumptions: [docs/methodology.md](docs/methodology.md).

## The 11 segments

| Segment | Who they are | What to do | Urgency |
| --- | --- | --- | --- |
| Champions | Bought recently, buy often, spend the most | Reward them; ask for referrals or a case study | ●●○○○ |
| Loyal customers | Buy regularly, respond to promotions | Upsell; invite to a loyalty tier | ●●○○○ |
| Potential loyalists | Recent, average frequency | Offer a membership or bundle | ●●●○○ |
| Recent customers | Bought most recently, not often | Onboard well; second-order incentive | ●●●○○ |
| Promising | Recent, low spend so far | Free trial or sample of a second line | ●●○○○ |
| Need attention | Above average, but slipping | Limited-time offer based on past purchases | ●●●●○ |
| About to sleep | Below-average recency and frequency | Popular products and a reactivation discount | ●●●○○ |
| At risk | Bought often, but long ago | Personal outreach with a renewal offer | ●●●●● |
| Can't lose | Used to buy a lot, haven't returned | Senior manager; tailored win-back deal | ●●●●● |
| Hibernating | Long ago, few orders | Low-cost campaigns only | ●○○○○ |
| Lost | Bought once, long ago | One win-back attempt, then stop | ●○○○○ |

Edit actions, channels, urgency and colours in [`src/rfmcompass/config.py`](src/rfmcompass/config.py); the dashboard picks them up on the next run.

## Project structure

```
customer-segmentation-rfm/
├── src/rfmcompass/            Python package
│   ├── data.py                load and clean orders, week.year parsing, customer key
│   ├── rfm.py                 RFM values, quintile scores, segments
│   ├── predict.py             churn risk, 12-month value, value at risk, priority
│   ├── analytics.py           trend, cohorts, migration, Pareto, country summary
│   ├── pipeline.py            end-to-end run and exports
│   ├── config.py              segment map, playbook, colours
│   └── cli.py                 `rfm-compass` command
├── dashboard/                 static web dashboard (deployed to GitHub Pages)
│   ├── index.html
│   ├── css/styles.css
│   ├── js/app.js, js/charts.js
│   └── data/rfm_data.js       generated by the pipeline
├── data/
│   ├── raw/sales_sample.csv   synthetic sample orders
│   └── processed/             pipeline outputs used by Power BI
├── notebooks/customer_segmentation.ipynb
├── powerbi/                   theme, DAX measures, page guide (+ your .pbix)
├── scripts/generate_sample_data.py
├── tests/test_rfm.py
├── docs/                      methodology and screenshots
└── .github/workflows/         CI and GitHub Pages deployment
```

## Using your own data

Any CSV with these columns works, including the original v1 `sales_asia.csv`:

| Column | Example | Notes |
| --- | --- | --- |
| `country` | `KR` | Two-letter country code |
| `id` | `702234` | Customer id |
| `week.year` | `03.2019` | Order week, weeks starting Monday |
| `revenue` | `808.08` | Negative for returns |
| `units` | `1` | Negative for returns |

```bash
rfm-compass run --input data/raw/sales_asia.csv            # default 365-day window
rfm-compass run --input data/raw/sales_asia.csv --window 180 --lag 90
rfm-compass sample --customers 10000 --seed 42             # new synthetic dataset
```

Files named `private_*` or `*_private.csv` are git-ignored, so real customer data stays off GitHub.

## Power BI

Power BI remains a supported front end. The [`powerbi/`](powerbi/README.md) folder contains a matching colour theme, ready-to-paste DAX measures (including a win-back what-if) and a page-by-page build guide for the overview, call list, movement, cohorts, what-if and reference pages. Place your `customer_segmentation.pbix` there and point it to `data/processed/rfm_customers.csv`; column names from v1 are unchanged.

## Testing and CI

```bash
pip install -e ".[dev]"
ruff check src tests scripts
pytest
```

GitHub Actions runs linting, tests on Python 3.10, 3.12 and 3.13, and a pipeline smoke test on every push. A second workflow rebuilds the dashboard data and deploys `dashboard/` to GitHub Pages.

**To turn on the live dashboard:** in your repository go to *Settings > Pages* and set *Source* to *GitHub Actions*. The next push to `main` publishes it.

## Roadmap

- [ ] Optional fitted CLV (BG/NBD + Gamma-Gamma) alongside the heuristic
- [ ] Product-level next best offer per customer
- [ ] Segment map configurable from YAML
- [ ] Scheduled refresh and email digest for country managers

Contributions welcome — see [CONTRIBUTING.md](CONTRIBUTING.md).

## References

- Guillaume Martin, [RFM Segmentation with Python](https://guillaume-martin.github.io/rfm-segmentation-with-python.html)
- Google Cloud, [Predicting Customer Lifetime Value with AI Platform](https://cloud.google.com/architecture/clv-prediction-with-offline-training-intro)
- Fader, Hardie and Lee (2005), *"Counting Your Customers" the Easy Way: An Alternative to the Pareto/NBD Model*
- Header illustration in v1 by vectorjuice, [freepik.com](https://www.freepik.com/vectors/business)

## About

Built by **Padmashree Shah** ([GitHub @Padu28](https://github.com/Padu28) · [Padmashreeshah@gmail.com](mailto:Padmashreeshah@gmail.com)). Released under the [MIT License](LICENSE).

Version 2 builds on the original RFM segmentation project by [Daniel Isidro](https://github.com/daniel-isidro/customer_segmentation), which provided the segment map, the dataset schema and the first Power BI report.

The sample data in this repository is synthetic. Country codes reflect the original project's markets; ids, revenue and dates are generated.
