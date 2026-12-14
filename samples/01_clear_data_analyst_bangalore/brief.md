# Talent Market Brief: Data Analyst — Bangalore

**Country:** IN · **Currency:** INR · **Window:** 2026-11-12 to 2026-12-12 · **Generated:** 2026-12-12T10:24:10.263891+00:00

## Summary

Current hiring activity for Data Analyst in Bangalore reflects 25 relevant postings, with 19 (76%) posted recently. Overall market conditions are assessed as Competitive at 62/100.

## Key Insights

| ID | Dimension | Insight | Confidence | Postings |
|---|---|---|---|---|
| I1 | demand | Active market demand covers 25 relevant openings, including 19 (76%) recent listings. | Medium | 25 |
| I2 | compensation | Disclosed pay across 8% of postings centers on ₹17.0L annually, spanning ₹15.8L to ₹18.2L. Sample is limited and directional only. | Low | 2 |
| I3 | skills | Employers most frequently specify SQL at 24% across analysed descriptions. | Medium | 6 |
| I4 | employers | Leading hiring volume comes from Euromonitor (2) among active employers. | Medium | 2 |

## Recommendations

- **Suggested Job Title:** Data Analyst — Aligns directly with employer demand across 25 active listings.
- **Target Salary Band (INR/year):** ₹15.8L – ₹18.2L (P25–P75 of 2 disclosed annualised salaries)
- **Top Skills to Lead With:**
  - SQL (24.0% of postings, n=6, [F12])
  - Data Analytics (12.0% of postings, n=3, [F13])
  - Data Modeling (12.0% of postings, n=3, [F14])
  - Dashboards (8.0% of postings, n=2, [F15])
  - Data Analysis (8.0% of postings, n=2, [F16])

## Hiring Outlook

- **Verdict:** **Competitive** (Score: 61.7/100)
- **Reason:** Market outlook is Competitive at 62/100 based on volume and employer competition.
- **Signals:** Volume 52.4 · Freshness 76.0 · Employer Spread 100.0 · Repost Rate 16.0

## Run Notes

- **Postings:** fetched=250, unique=49, relevant=47, analysed=25, disclosed_salary=2, predicted_salary=0
- **Adzuna Source:** fixture
- **Models:** main=`nvidia/nemotron-3.5-super-vl-120b-a12b`, worker=`nvidia/nemotron-3.5-lightning-30b-a3b`, fallback_used=True
- **Assumptions:**
  - 2 salaries had no stated period; inferred by magnitude.
- **Warnings:** FIXTURE_SUBSTITUTED, BRIEF_TEMPLATE_FALLBACK

## Facts Table (Source-Audited)

| Fact ID | Metric | Value | n | Confidence | Method |
|---|---|---|---|---|---|
| F1 | Relevant active postings | 25 | 25 | Medium | deduplicated and title-relevance filtered postings |
| F2 | Postings from last 14 days | 19 (76%) | 19 | Medium | postings created within 14 days of newest capture |
| F3 | Top employer #1 (Euromonitor) | Euromonitor (2) | 2 | Medium | normalised employer posting count rank #1 |
| F4 | Top employer #2 (Smiths Detection) | Smiths Detection (2) | 2 | Medium | normalised employer posting count rank #2 |
| F5 | Top employer #3 (3M) | 3M (1) | 1 | Medium | normalised employer posting count rank #3 |
| F6 | Disclosed-salary share | 8% | 2 | Medium | share of relevant postings with non-predicted salary |
| F7 | Estimated (predicted) salary count | 0 | 0 | Medium | Adzuna-predicted salaries excluded from pay statistics |
| F8 | Median annual pay | ₹17.0L | 2 | Low | median of 2 disclosed, non-predicted annualised salaries |
| F9 | 25th percentile annual pay (P25) | ₹15.8L | 2 | Low | NumPy linear P25 of disclosed annualised salaries |
| F10 | 75th percentile annual pay (P75) | ₹18.2L | 2 | Low | NumPy linear P75 of disclosed annualised salaries |
| F11 | Salary spread (IQR / median) | 0.15 | 2 | Low | (P75 - P25) / median of disclosed salaries |
| F12 | Skill share: SQL | 24% | 6 | Medium | unique postings mentioning SQL / 25 analysed postings |
| F13 | Skill share: Data Analytics | 12% | 3 | Medium | unique postings mentioning Data Analytics / 25 analysed postings |
| F14 | Skill share: Data Modeling | 12% | 3 | Medium | unique postings mentioning Data Modeling / 25 analysed postings |
| F15 | Skill share: Dashboards | 8% | 2 | Medium | unique postings mentioning Dashboards / 25 analysed postings |
| F16 | Skill share: Data Analysis | 8% | 2 | Medium | unique postings mentioning Data Analysis / 25 analysed postings |
| F17 | Hiring outlook score | 62/100 | 25 | Medium | 0.35*volume + 0.20*freshness + 0.25*employer_spread + 0.20*repost_rate |
| F18 | Posting capture window | 2026-11-12 to 2026-12-12 | 25 | Medium | earliest to newest posting creation date in dataset |
