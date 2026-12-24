from modules.loyalty.hooks import register_rate_boosts

from .services import rate_boost_provider

register_rate_boosts(rate_boost_provider)
