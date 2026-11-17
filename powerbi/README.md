# Power BI dashboard

The original project shipped a Power BI report (`customer_segmentation.pbix`). Version 2 keeps Power BI as a first-class front end and adds a theme, ready-made DAX measures and a page-by-page build guide that mirrors the web dashboard.

## Files

| File | What it is |
| --- | --- |
| `customer_segmentation.pbix` | The report file. **Copy it here from the v1 repository** (`output/customer_segmentation.pbix`) or save your rebuilt report under this name. |
| `rfm_compass_theme.json` | Colour theme matching the web dashboard. *View > Themes > Browse for themes.* |
| `measures.dax` | All measures used by the pages below. |

## Connect the data

1. Run the pipeline: `rfm-compass run --input data/raw/sales_sample.csv` (or your own file).
2. In Power BI Desktop: *Get data > Text/CSV* and load these files from `data/processed/`:
   * `rfm_customers.csv` (one row per customer: scores, segment, churn risk, CLV, next action)
   * `segment_summary.csv`, `country_summary.csv`, `monthly_trend.csv`
   * `cohort_retention.csv`, `segment_migration_by_country.csv`
3. Create a relationship `country_summary[country]` 1 → * `rfm_customers[country]`.
4. Paste the measures from `measures.dax`. Add the `Segment Order` column and set *Sort by column* on `segment`.
5. Apply `rfm_compass_theme.json`.

If your old `.pbix` pointed to `output/rfm_asia.csv`, use *Transform data > Data source settings > Change source* and point it to `data/processed/rfm_customers.csv`. Column names from v1 (`id`, `country`, `recency`, `frequency`, `monetary`, `r`, `f`, `m`, `fm`, `segment`) are unchanged, so existing visuals keep working.

## Pages

**1. Customer segmentation (overview)**
* Matrix: rows `r` (descending), columns `fm`, values `Customers`, conditional formatting by `segment` colour. This is the segment map.
* Cards: `Revenue`, `Value At Risk`, `Customers`, `Healthy Share`.
* Treemap: `segment` by `Revenue`.
* Slicer: `country` (top right), as in v1.

**2. Call list**
* Table sorted by `priority` descending: `customer_key`, `country`, `segment`, `recency`, `frequency`, `monetary`, `churn_risk` (data bars), `value_at_risk`, `next_action`, `channel`.
* Slicers: `segment`, `country`, `churn_risk` (between).
* This replaces v1's "need attention" and "at risk" pages with one ranked list.

**3. Movement**
* Matrix `previous_segment` × `segment` with `Customers`, or the free *Sankey Chart* visual from AppSource using `segment_migration_by_country`.

**4. Cohorts**
* Matrix from `cohort_retention.csv` (unpivot columns `0..18` in Power Query), conditional background colour scale.

**5. Win-back what-if**
* Two What-if parameters (`Win Back Rate`, `Cost Per Contact`) and cards for `Recovered Revenue`, `Campaign Cost`, `Net Win Back`.

**6. Reference**
* Table from `segment_summary.csv` plus the playbook text (copy from `src/rfmcompass/config.py`).

## Publishing

*File > Publish > Publish to Power BI* and share the workspace with country managers. Use row-level security on `country` if each manager should only see their market.
