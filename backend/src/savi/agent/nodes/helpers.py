"""Shared helpers for loading prompt markdown templates and location/country mappings."""

from __future__ import annotations

from pathlib import Path

from savi.config import COUNTRY_DEFAULT_CURRENCY, SUPPORTED_ADZUNA_COUNTRIES

_PROMPTS_DIR = Path(__file__).resolve().parents[1] / "prompts"

CITY_TO_COUNTRY: dict[str, str] = {
    # India
    "bangalore": "in",
    "bengaluru": "in",
    "mumbai": "in",
    "delhi": "in",
    "new delhi": "in",
    "ncr": "in",
    "gurgaon": "in",
    "gurugram": "in",
    "noida": "in",
    "hyderabad": "in",
    "chennai": "in",
    "pune": "in",
    "kolkata": "in",
    "ahmedabad": "in",
    "coimbatore": "in",
    "kochi": "in",
    "jaipur": "in",
    "indore": "in",
    "chandigarh": "in",
    "india": "in",
    "karnataka": "in",
    "maharashtra": "in",
    "tamil nadu": "in",
    "telangana": "in",
    # US
    "austin": "us",
    "new york": "us",
    "nyc": "us",
    "san francisco": "us",
    "seattle": "us",
    "boston": "us",
    "chicago": "us",
    "los angeles": "us",
    "dallas": "us",
    "houston": "us",
    "atlanta": "us",
    "denver": "us",
    "texas": "us",
    "california": "us",
    "florida": "us",
    "united states": "us",
    "usa": "us",
    "us": "us",
    # UK
    "london": "gb",
    "manchester": "gb",
    "birmingham": "gb",
    "edinburgh": "gb",
    "bristol": "gb",
    "leeds": "gb",
    "uk": "gb",
    "united kingdom": "gb",
    "england": "gb",
    "scotland": "gb",
    # Other supported Adzuna countries
    "toronto": "ca",
    "vancouver": "ca",
    "montreal": "ca",
    "canada": "ca",
    "sydney": "au",
    "melbourne": "au",
    "brisbane": "au",
    "australia": "au",
    "singapore": "sg",
    "berlin": "de",
    "munich": "de",
    "frankfurt": "de",
    "germany": "de",
    "paris": "fr",
    "france": "fr",
    "amsterdam": "nl",
    "netherlands": "nl",
    "dubai": "gb",  # not supported by Adzuna; falls back only if explicit
    "zurich": "ch",
    "switzerland": "ch",
    "auckland": "nz",
    "new zealand": "nz",
    "madrid": "es",
    "spain": "es",
    "milan": "it",
    "italy": "it",
    "warsaw": "pl",
    "poland": "pl",
    "mexico city": "mx",
    "mexico": "mx",
    "sao paulo": "br",
    "brazil": "br",
    "johannesburg": "za",
    "cape town": "za",
    "south africa": "za",
    "vienna": "at",
    "austria": "at",
    "brussels": "be",
    "belgium": "be",
}
CITY_TO_COUNTRY.pop("dubai", None)

REGION_LOCATIONS: dict[str, list[str]] = {
    "texas": ["Austin", "Dallas", "Houston"],
    "california": ["San Francisco", "Los Angeles", "San Diego"],
    "florida": ["Miami", "Tampa", "Orlando"],
    "karnataka": ["Bangalore", "Mysuru", "Mangaluru"],
    "maharashtra": ["Mumbai", "Pune", "Nagpur"],
    "tamil nadu": ["Chennai", "Coimbatore", "Madurai"],
    "telangana": ["Hyderabad", "Warangal"],
    "england": ["London", "Manchester", "Birmingham"],
    "scotland": ["Edinburgh", "Glasgow"],
}

CITY_TO_REGION: dict[str, str] = {
    "bangalore": "Karnataka",
    "bengaluru": "Karnataka",
    "coimbatore": "Tamil Nadu",
    "chennai": "Tamil Nadu",
    "mumbai": "Maharashtra",
    "pune": "Maharashtra",
    "hyderabad": "Telangana",
    "austin": "Texas",
    "dallas": "Texas",
    "houston": "Texas",
    "san francisco": "California",
    "los angeles": "California",
    "london": "England",
    "manchester": "England",
}

COUNTRY_NAMES: dict[str, str] = {
    "in": "India",
    "us": "United States",
    "gb": "United Kingdom",
    "ca": "Canada",
    "au": "Australia",
    "sg": "Singapore",
    "de": "Germany",
    "fr": "France",
    "nl": "Netherlands",
}


def load_prompt(filename: str) -> str:
    """Read a prompt markdown template from `agent/prompts/`."""
    return (_PROMPTS_DIR / filename).read_text(encoding="utf-8").strip()


def infer_country(location_raw: str, llm_country: str | None = None) -> str | None:
    """Infer valid 2-letter Adzuna country code from location text or LLM suggestion."""
    loc_l = location_raw.strip().lower()
    for token, code in CITY_TO_COUNTRY.items():
        if token == loc_l or f" {token}" in f" {loc_l}" or f"{token}," in loc_l:
            return code
    if llm_country and llm_country.lower() in SUPPORTED_ADZUNA_COUNTRIES:
        return llm_country.lower()
    return None


def resolve_currency(
    explicit_currency: str | None,
    preferences: dict,
    country: str | None,
) -> str:
    """Resolve display currency: request -> Store memory -> country default -> USD."""
    if explicit_currency and len(explicit_currency.strip()) == 3:
        return explicit_currency.strip().upper()
    pref_cur = preferences.get("currency")
    if isinstance(pref_cur, str) and len(pref_cur.strip()) == 3:
        return pref_cur.strip().upper()
    if country and country.lower() in COUNTRY_DEFAULT_CURRENCY:
        return COUNTRY_DEFAULT_CURRENCY[country.lower()]
    return "USD"
