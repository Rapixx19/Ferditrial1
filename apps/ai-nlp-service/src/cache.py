"""Response caching for AI operations.

Provides:
- Redis-based caching for AI responses
- Hash-based cache keys for request deduplication
- Configurable TTLs per operation type
- Fallback to in-memory cache when Redis unavailable
"""

import hashlib
import json
import time
from typing import Any, Optional
from collections import OrderedDict

from .config import settings
from .logging_config import get_logger
from .metrics import record_cache_operation, CACHE_ITEMS_COUNT

logger = get_logger(__name__)


class LRUCache:
    """Simple LRU cache for fallback when Redis is unavailable."""

    def __init__(self, max_size: int = 1000):
        self.cache: OrderedDict[str, tuple[Any, float]] = OrderedDict()
        self.max_size = max_size

    def get(self, key: str) -> Optional[Any]:
        """Get value from cache if not expired."""
        if key not in self.cache:
            return None

        value, expiry = self.cache[key]
        if time.time() > expiry:
            del self.cache[key]
            return None

        # Move to end (most recently used)
        self.cache.move_to_end(key)
        return value

    def set(self, key: str, value: Any, ttl: int) -> None:
        """Set value in cache with TTL."""
        expiry = time.time() + ttl

        if key in self.cache:
            self.cache.move_to_end(key)
        self.cache[key] = (value, expiry)

        # Evict oldest entries if over max size
        while len(self.cache) > self.max_size:
            self.cache.popitem(last=False)

    def delete(self, key: str) -> bool:
        """Delete key from cache."""
        if key in self.cache:
            del self.cache[key]
            return True
        return False

    def clear(self) -> None:
        """Clear all cache entries."""
        self.cache.clear()

    def size(self) -> int:
        """Get current cache size."""
        return len(self.cache)


class AICache:
    """Cache for AI operation responses.

    Uses Redis when available, falls back to in-memory LRU cache.
    Implements consistent hashing for cache keys.
    """

    # Default TTLs per operation type (in seconds)
    DEFAULT_TTLS = {
        "intent_classification": 3600,  # 1 hour
        "sentiment_analysis": 3600,     # 1 hour
        "entity_extraction": 3600,      # 1 hour
        "response_generation": 1800,    # 30 minutes
        "conversation_summary": 7200,   # 2 hours
        "full_analysis": 1800,          # 30 minutes
    }

    def __init__(self):
        """Initialize cache with Redis or fallback."""
        self.redis = None
        self.local_cache = LRUCache(max_size=settings.cache_max_items)
        self._connect_redis()

    def _connect_redis(self) -> None:
        """Attempt to connect to Redis."""
        if not settings.redis_url:
            logger.info("Redis URL not configured, using local cache")
            return

        try:
            import redis
            self.redis = redis.from_url(
                settings.redis_url,
                decode_responses=True,
                socket_timeout=5,
                socket_connect_timeout=5,
            )
            # Test connection
            self.redis.ping()
            logger.info("Connected to Redis cache")
        except Exception as e:
            logger.warning(
                "Failed to connect to Redis, using local cache",
                error=str(e),
            )
            self.redis = None

    def _hash_request(self, operation: str, data: dict) -> str:
        """Generate a unique hash for a request.

        Args:
            operation: Operation type
            data: Request data

        Returns:
            Hash string for cache key
        """
        # Normalize data by sorting keys
        normalized = json.dumps(data, sort_keys=True, default=str)
        content = f"{operation}:{normalized}"
        return hashlib.sha256(content.encode()).hexdigest()[:32]

    def _make_key(self, operation: str, request_hash: str) -> str:
        """Generate Redis key."""
        return f"ai:cache:{operation}:{request_hash}"

    def _get_ttl(self, operation: str) -> int:
        """Get TTL for an operation type."""
        return self.DEFAULT_TTLS.get(operation, settings.cache_default_ttl)

    async def get(
        self,
        operation: str,
        data: dict,
    ) -> Optional[dict]:
        """Get cached response for an AI operation.

        Args:
            operation: Operation type
            data: Request data

        Returns:
            Cached response if found, None otherwise
        """
        start_time = time.perf_counter()
        request_hash = self._hash_request(operation, data)
        key = self._make_key(operation, request_hash)

        try:
            if self.redis:
                cached = self.redis.get(key)
                if cached:
                    duration = time.perf_counter() - start_time
                    record_cache_operation("get", "hit", duration)
                    logger.debug(
                        "cache_hit",
                        operation=operation,
                        key=key[:16],
                    )
                    return json.loads(cached)
            else:
                cached = self.local_cache.get(key)
                if cached:
                    duration = time.perf_counter() - start_time
                    record_cache_operation("get", "hit", duration)
                    logger.debug(
                        "cache_hit",
                        operation=operation,
                        key=key[:16],
                    )
                    return cached

            duration = time.perf_counter() - start_time
            record_cache_operation("get", "miss", duration)
            return None

        except Exception as e:
            duration = time.perf_counter() - start_time
            record_cache_operation("get", "error", duration)
            logger.warning(
                "cache_get_error",
                operation=operation,
                error=str(e),
            )
            return None

    async def set(
        self,
        operation: str,
        data: dict,
        response: dict,
        ttl: Optional[int] = None,
    ) -> bool:
        """Cache a response for an AI operation.

        Args:
            operation: Operation type
            data: Request data
            response: Response to cache
            ttl: Time-to-live in seconds (optional)

        Returns:
            True if cached successfully
        """
        start_time = time.perf_counter()
        request_hash = self._hash_request(operation, data)
        key = self._make_key(operation, request_hash)
        cache_ttl = ttl or self._get_ttl(operation)

        try:
            if self.redis:
                self.redis.setex(
                    key,
                    cache_ttl,
                    json.dumps(response, default=str),
                )
            else:
                self.local_cache.set(key, response, cache_ttl)
                CACHE_ITEMS_COUNT.labels(cache_type="local").set(
                    self.local_cache.size()
                )

            duration = time.perf_counter() - start_time
            record_cache_operation("set", "success", duration)
            logger.debug(
                "cache_set",
                operation=operation,
                key=key[:16],
                ttl=cache_ttl,
            )
            return True

        except Exception as e:
            duration = time.perf_counter() - start_time
            record_cache_operation("set", "error", duration)
            logger.warning(
                "cache_set_error",
                operation=operation,
                error=str(e),
            )
            return False

    async def invalidate(
        self,
        operation: str,
        data: dict,
    ) -> bool:
        """Invalidate a cached response.

        Args:
            operation: Operation type
            data: Request data

        Returns:
            True if key was deleted
        """
        start_time = time.perf_counter()
        request_hash = self._hash_request(operation, data)
        key = self._make_key(operation, request_hash)

        try:
            if self.redis:
                deleted = self.redis.delete(key) > 0
            else:
                deleted = self.local_cache.delete(key)

            duration = time.perf_counter() - start_time
            record_cache_operation("delete", "success" if deleted else "miss", duration)
            return deleted

        except Exception as e:
            duration = time.perf_counter() - start_time
            record_cache_operation("delete", "error", duration)
            logger.warning(
                "cache_invalidate_error",
                operation=operation,
                error=str(e),
            )
            return False

    async def clear_operation(self, operation: str) -> int:
        """Clear all cached entries for an operation type.

        Args:
            operation: Operation type to clear

        Returns:
            Number of keys deleted
        """
        try:
            if self.redis:
                pattern = self._make_key(operation, "*")
                keys = self.redis.keys(pattern)
                if keys:
                    return self.redis.delete(*keys)
            else:
                # For local cache, we can't easily pattern match
                # Just clear all
                self.local_cache.clear()
                CACHE_ITEMS_COUNT.labels(cache_type="local").set(0)
            return 0
        except Exception as e:
            logger.warning(
                "cache_clear_error",
                operation=operation,
                error=str(e),
            )
            return 0

    def is_available(self) -> bool:
        """Check if caching is available."""
        if self.redis:
            try:
                self.redis.ping()
                return True
            except Exception:
                return False
        return True  # Local cache is always available


# Singleton cache instance
cache = AICache()


def get_cache() -> AICache:
    """Get the global cache instance."""
    return cache
