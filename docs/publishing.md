# Publishing this project on GitHub

1. **Replace the placeholder.** Search the repository for `YOUR-USERNAME` and replace it with your GitHub username (README, `pyproject.toml`, `CONTRIBUTING.md`). If you rename the repository, also replace `customer-segmentation-rfm`.
2. **Add your Power BI file (optional).** Copy `customer_segmentation.pbix` into `powerbi/`.
3. **Create the repository** on GitHub (empty: no README, no licence, no .gitignore).
4. **Push:**

   ```bash
   git init
   git add .
   git commit -m "RFM Compass v2.0.0"
   git branch -M main
   git remote add origin https://github.com/YOUR-USERNAME/customer-segmentation-rfm.git
   git push -u origin main
   ```

5. **Turn on the live dashboard:** *Settings > Pages > Source: GitHub Actions*. Re-run the "Deploy dashboard to GitHub Pages" workflow from the *Actions* tab if it ran before Pages was enabled.
6. **Polish the repository page:** add a description ("RFM customer segmentation with churn risk, CLV and an interactive call-list dashboard"), the Pages URL as the website, and topics such as `rfm-analysis`, `customer-segmentation`, `churn-prediction`, `customer-lifetime-value`, `power-bi`, `data-visualization`, `python`, `pandas`.
7. **Tag the release:** *Releases > Draft a new release*, tag `v2.0.0`, and paste the 2.0.0 section of `CHANGELOG.md`.
