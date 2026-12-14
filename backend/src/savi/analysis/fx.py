"""Static dated FX conversion table for currency normalization."""

from __future__ import annotations

from savi.config import get_settings

# Rates represent USD per 1 unit of currency (dated FX_TABLE_DATE)
FX_TO_USD: dict[str, float] = {
    "USD": 1.0,
    "INR": 0.0118,
    "GBP": 1.27,
    "EUR": 1.06,
    "CAD": 0.71,
    "AUD": 0.65,
    "SGD": 0.74,
    "CHF": 1.13,
    "NZD": 0.59,
    "PLN": 0.25,
    "MXN": 0.049,
    "BRL": 0.17,
    "ZAR": 0.055,
}

CURRENCY_SYMBOLS: dict[str, str] = {
    "USD": "$",
    "INR": "₹",
    "GBP": "£",
    "EUR": "€",
    "CAD": "CA$",
    "AUD": "A$",
    "SGD": "S$",
    "CHF": "CHF ",
    "NZD": "NZ$",
    "PLN": "zł",
    "MXN": "MX$",
    "BRL": "R$",
    "ZAR": "R",
}


def convert_currency(amount: float, from_currency: str, to_currency: str) -> tuple[float, bool]:
    """Convert `amount` between currencies using the static FX table.

    Returns `(converted_amount, was_converted)`.
    """
    src = from_currency.upper()
    dst = to_currency.upper()
    if src == dst:
        return amount, False
    src_rate = FX_TO_USD.get(src)
    dst_rate = FX_TO_USD.get(dst)
    if not src_rate or not dst_rate:
        return amount, False
    usd_val = amount * src_rate
    return usd_val / dst_rate, True


def format_money(amount: float, currency: str) -> str:
    """Format annual salary: INR in lakhs (`₹12.4L`), others in K/M (`$118K`)."""
    cur = currency.upper()
    sym = CURRENCY_SYMBOLS.get(cur, f"{cur} ")
    if cur == "INR":
        if amount >= 10_000_000:
            return f"{sym}{amount / 10_000_000:.2f}Cr"
        if amount >= 100_000:
            return f"{sym}{amount / 100_000:.1f}L"
        return f"{sym}{round(amount / 1000):,}K"
    if amount >= 1_000_000:
        return f"{sym}{amount / 1_000_000:.2f}M"
    if amount >= 1_000:
        return f"{sym}{round(amount / 1_000):,}K"
    return f"{sym}{round(amount):,}"


def fx_note() -> str:
    """Return dated FX provenance note."""
    return f"converted at FX table dated {get_settings().FX_TABLE_DATE}"
