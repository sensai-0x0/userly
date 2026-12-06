"""Fictional input and simulated reviewer decisions, not customer evidence."""
from dataclasses import asdict
from handoff import ACTION, DESTINATION, Brief, Review, Source, digest

SOURCE = Source("synthetic:checkout-observation-01", "v1", "synthetic-only",
                "In the fictional checkout walkthrough, the delivery date was absent before payment.")
SOURCES = {SOURCE.id: SOURCE}
BRIEF = Brief(
    "your-app", "cq-checkout-date", "finding-checkout-date-01", SOURCE.id, SOURCE.version,
    digest(asdict(SOURCE)), SOURCE.supported_observation, "synthetic-observed",
    "An earlier date may help shoppers decide whether to continue.",
    ("checkout.order_summary",), ACTION,
    ("Display the estimated delivery date in order summary before payment.",
     "If no estimate is available, show a clear unavailable state, not a promise."),
    "retest-checkout-date-01", DESTINATION
)

def simulated_reviews(draft):
    return (Review("fixture-product-01", "product", draft.fingerprint, True),
            Review("fixture-engineering-01", "engineering", draft.fingerprint, True))
