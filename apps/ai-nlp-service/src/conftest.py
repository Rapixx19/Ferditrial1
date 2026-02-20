"""
Pytest configuration for AI NLP Service tests.
Sets up test environment and disables rate limiting.
"""
import os
import pytest

# Set environment variables before importing the app
os.environ["ENVIRONMENT"] = "test"
os.environ["RATE_LIMIT_ENABLED"] = "false"
os.environ["CACHE_ENABLED"] = "false"
os.environ["CIRCUIT_BREAKER_ENABLED"] = "false"
os.environ["METRICS_ENABLED"] = "false"


@pytest.fixture(scope="session", autouse=True)
def setup_test_environment():
    """Set up test environment variables before running tests."""
    yield
