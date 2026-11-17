# Changelog

All notable changes to this project are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).

## [2.0.0] - 2026-11-17

### Added
* `rfmcompass` Python package with a command-line tool (`rfm-compass run`, `rfm-compass sample`).
* Churn risk per customer based on each customer's own buying rhythm.
* 12-month customer value, value at risk and a 0-100 call priority.
* Next best action and channel for every customer, from a segment playbook.
* Segment migration: where each customer was six months ago and where they are now.
* Monthly cohort retention.
* Revenue concentration (Pareto) analysis.
* Interactive web dashboard (no build step, works offline and on GitHub Pages):
  * animated R × FM segment map that filters every view
  * ranked call list with sorting, churn filter and CSV export
  * customer profile with churn gauge, 12-month sparkline, copyable call brief and a contacted tracker
  * segment movement Sankey diagram
  * cohort heatmap
  * win-back campaign simulator
  * segment playbook
  * light and dark themes, keyboard shortcuts, shareable URLs
* Synthetic, privacy-safe sample dataset and generator.
* Power BI theme, DAX measures and page build guide.
* Test suite, GitHub Actions CI and GitHub Pages deployment.

### Changed
* Quintile scoring breaks ties by rank so frequency bins no longer collapse.
* Customers with only returns (net revenue ≤ 0) are excluded from scoring.
* Repository restructured into `src/`, `data/`, `dashboard/`, `notebooks/`, `powerbi/`, `docs/`.

## [1.0.0] - 2021

* Original RFM analysis in a Colab notebook with a Power BI dashboard.
