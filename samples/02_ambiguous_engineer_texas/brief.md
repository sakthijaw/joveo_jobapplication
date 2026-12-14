# Talent Market Brief: Software Engineer — Austin

**Country:** US · **Currency:** USD · **Window:** 2026-11-12 to 2026-12-11 · **Generated:** 2026-12-12T10:24:54.551392+00:00

## Summary

The Austin software engineer market shows active hiring volume with a high share of recent postings and broad employer participation. Disclosed salary data is limited, so pay figures should be treated as directional only. The hiring outlook score indicates a competitive environment.

## Key Insights

| ID | Dimension | Insight | Confidence | Postings |
|---|---|---|---|---|
| I1 | demand | There are 48 relevant active postings, with 40 (83%) created in the recent window, and hiring is spread across employers including Elastic (10), Oracle (4), and Charles Schwab (3). | High | 48 |
| I2 | compensation | Median annual pay is $169K, spanning from $139K at the lower quartile to $220K at the upper quartile, with a salary spread ratio of 0.48; this is directional only due to limited evidence. | Low | 6 |
| I3 | skills | Leading skills mentioned in postings include Java and Python at 10% and 10% share respectively, followed by C/C++ at 8%, Cloud-Native at 8%, and AI at 6%. | Medium | 14 |
| I4 | demand | The hiring outlook score is 59/100, reflecting volume, freshness, employer spread, and repost rate signals across the capture window 2026-11-12 to 2026-12-11. | High | 48 |

## Recommendations

- **Suggested Job Title:** Software Engineer — Matches the requested role and aligns with the high volume of relevant postings 48.
- **Target Salary Band (USD/year):** $139K – $220K (P25–P75 of 6 disclosed annualised salaries)
- **Top Skills to Lead With:**
  - Java (10.4% of postings, n=5, [F12])
  - Python (10.4% of postings, n=5, [F13])
  - C/C++ (8.3% of postings, n=4, [F14])
  - Cloud-Native (8.3% of postings, n=4, [F15])
  - AI (6.2% of postings, n=3, [F16])

## Hiring Outlook

- **Verdict:** **Competitive** (Score: 58.9/100)
- **Reason:** Competitive due to strong volume 48, high freshness 40 (83%), and broad employer spread Elastic (10)Oracle (4)Charles Schwab (3).
- **Signals:** Volume 62.6 · Freshness 83.3 · Employer Spread 81.2 · Repost Rate 0.0

## Run Notes

- **Postings:** fetched=250, unique=50, relevant=48, analysed=48, disclosed_salary=6, predicted_salary=42
- **Adzuna Source:** fixture
- **Models:** main=`nvidia/nemotron-3.5-super-vl-120b-a12b`, worker=`nvidia/nemotron-3.5-lightning-30b-a3b`, fallback_used=False
- **Clarifications / Edits:**
  - Round 1: Which kind of Engineer do you mean? → **Software Engineer**
  - Round 1: Do you want the whole of Texas, or a specific city? → **Austin**
- **Assumptions:**
  - 4 salaries had no stated period; inferred by magnitude.
- **Warnings:** FIXTURE_SUBSTITUTED

## Facts Table (Source-Audited)

| Fact ID | Metric | Value | n | Confidence | Method |
|---|---|---|---|---|---|
| F1 | Relevant active postings | 48 | 48 | High | deduplicated and title-relevance filtered postings |
| F2 | Postings from last 14 days | 40 (83%) | 40 | High | postings created within 14 days of newest capture |
| F3 | Top employer #1 (Elastic) | Elastic (10) | 10 | High | normalised employer posting count rank #1 |
| F4 | Top employer #2 (Oracle) | Oracle (4) | 4 | High | normalised employer posting count rank #2 |
| F5 | Top employer #3 (Charles Schwab) | Charles Schwab (3) | 3 | High | normalised employer posting count rank #3 |
| F6 | Disclosed-salary share | 12% | 6 | Medium | share of relevant postings with non-predicted salary |
| F7 | Estimated (predicted) salary count | 42 | 42 | High | Adzuna-predicted salaries excluded from pay statistics |
| F8 | Median annual pay | $169K | 6 | Low | median of 6 disclosed, non-predicted annualised salaries |
| F9 | 25th percentile annual pay (P25) | $139K | 6 | Low | NumPy linear P25 of disclosed annualised salaries |
| F10 | 75th percentile annual pay (P75) | $220K | 6 | Low | NumPy linear P75 of disclosed annualised salaries |
| F11 | Salary spread (IQR / median) | 0.48 | 6 | Low | (P75 - P25) / median of disclosed salaries |
| F12 | Skill share: Java | 10% | 5 | Medium | unique postings mentioning Java / 48 analysed postings |
| F13 | Skill share: Python | 10% | 5 | Medium | unique postings mentioning Python / 48 analysed postings |
| F14 | Skill share: C/C++ | 8% | 4 | Medium | unique postings mentioning C/C++ / 48 analysed postings |
| F15 | Skill share: Cloud-Native | 8% | 4 | Medium | unique postings mentioning Cloud-Native / 48 analysed postings |
| F16 | Skill share: AI | 6% | 3 | Medium | unique postings mentioning AI / 48 analysed postings |
| F17 | Hiring outlook score | 59/100 | 48 | High | 0.35*volume + 0.20*freshness + 0.25*employer_spread + 0.20*repost_rate |
| F18 | Posting capture window | 2026-11-12 to 2026-12-11 | 48 | High | earliest to newest posting creation date in dataset |
