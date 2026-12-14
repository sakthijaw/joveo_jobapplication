"""Deterministic seeded synthetic Adzuna responses for unit tests (`ADZUNA_MODE=mock`)."""

from __future__ import annotations

import hashlib
import random
from datetime import UTC, datetime, timedelta
from typing import Any

_COMPANIES_IN = [
    "Acme Analytics Pvt Ltd",
    "Indus Data Systems",
    "Bengaluru CloudWorks",
    "Nakshatra FinTech",
    "Kaveri Retail AI",
    "Deccan Mobility",
    "Veridian Insights",
    "Zeta Metrics",
]

_COMPANIES_US = [
    "LoneStar Tech Inc",
    "Austin Grid Systems",
    "Brazos Cloud Corp",
    "RedRiver AI",
    "HillCountry Data",
    "Travis Logistics",
    "Summit HealthTech",
    "Bluebonnet Labs",
]

_SKILLS_POOL = [
    "Python",
    "SQL",
    "PostgreSQL",
    "Tableau",
    "Power BI",
    "Excel",
    "AWS",
    "Docker",
    "Kubernetes",
    "FastAPI",
    "React",
    "TypeScript",
]


def generate_mock_adzuna_response(
    country: str,
    what: str,
    where: str,
    page: int,
    results_per_page: int = 50,
    max_days_old: int = 30,
) -> dict[str, Any]:
    """Generate deterministic synthetic Adzuna JSON matching live schema."""
    what_l = what.lower()
    if "marine" in what_l or "zoologist" in what_l or "oceanograph" in what_l:
        # Simulate thin niche market so broaden retries trigger predictably
        total_available = 8 if max_days_old <= 30 else (16 if max_days_old <= 60 else 24)
        per_page = total_available if page == 1 else 0
    else:
        total_available = 140
        per_page = min(results_per_page, max(0, total_available - (page - 1) * results_per_page))

    seed_str = f"{country}|{what_l}|{where.lower()}|{page}|{max_days_old}"
    seed_int = int(hashlib.sha256(seed_str.encode("utf-8")).hexdigest()[:8], 16)
    rng = random.Random(seed_int)

    is_in = country.lower() == "in"
    companies = _COMPANIES_IN if is_in else _COMPANIES_US
    loc_label = where or ("India" if is_in else "United States")
    base_dt = datetime(2026, 12, 10, 12, 0, 0, tzinfo=UTC)

    results: list[dict[str, Any]] = []
    for idx in range(per_page):
        global_idx = (page - 1) * results_per_page + idx + 1
        posting_id = f"mock_{country}_{seed_int % 10000}_{global_idx}"
        company = companies[idx % len(companies)]
        age_days = rng.randint(0, max(1, min(max_days_old, 45)))
        created_dt = base_dt - timedelta(days=age_days)

        # ~65% disclosed salary, ~15% predicted, ~20% none
        sal_roll = rng.random()
        sal_min: float | None = None
        sal_max: float | None = None
        predicted = "0"
        if sal_roll < 0.80:
            if is_in:
                base = rng.randint(800_000, 1_800_000)
                sal_min = float(base)
                sal_max = float(base + rng.randint(200_000, 500_000))
            else:
                base = rng.randint(85_000, 145_000)
                sal_min = float(base)
                sal_max = float(base + rng.randint(15_000, 35_000))
            if sal_roll >= 0.65:
                predicted = "1"

        chosen_skills = rng.sample(_SKILLS_POOL, k=4)
        work_mode = rng.choice(["hybrid", "onsite", "remote"])
        spec = rng.choice(["Platform", "Core", "Cloud", "API", "Enterprise", "Product", "Growth", "Infra"])
        results.append(
            {
                "id": posting_id,
                "title": f"{what.title()} - {spec} ({global_idx})",
                "company": {"display_name": company},
                "location": {"display_name": loc_label, "area": [country.upper(), loc_label]},
                "description": (
                    f"Seeking a {what} in {loc_label} ({work_mode}). "
                    f"Required skills: {', '.join(chosen_skills)}."
                ),
                "created": created_dt.strftime("%Y-%m-%dT%H:%M:%SZ"),
                "salary_min": sal_min,
                "salary_max": sal_max,
                "salary_is_predicted": predicted,
                "contract_time": "full_time",
                "contract_type": "permanent",
                "category": {"label": "IT Jobs"},
                "redirect_url": f"https://www.adzuna.com/details/{posting_id}",
            }
        )

    return {"results": results, "count": total_available}
