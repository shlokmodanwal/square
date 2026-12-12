def format_inr(paise: int) -> str:
    """Format integer paise into INR string for emails/logs."""
    rupees = paise / 100
    if paise % 100 == 0:
        return f"₹{int(rupees):,}"
    return f"₹{rupees:,.2f}"


def calculate_gst_inclusive(total_paise: int, rate_percent: int = 12) -> int:
    """Extract inclusive GST component in integer paise using half-up rounding."""
    if total_paise <= 0 or rate_percent <= 0:
        return 0
    return (total_paise * rate_percent + (100 + rate_percent) // 2) // (100 + rate_percent)
