"""Thread-safe in-memory sliding-window rate limiter for authentication."""

import threading
import time
from collections import defaultdict, deque

from fastapi import HTTPException, status


class LoginRateLimiter:
    """Sliding-window brute-force protection keyed by normalized email and client IP."""

    def __init__(
        self,
        max_email_attempts: int = 5,
        max_ip_attempts: int = 15,
        window_seconds: int = 300,
    ) -> None:
        self.max_email_attempts = max_email_attempts
        self.max_ip_attempts = max_ip_attempts
        self.window_seconds = window_seconds
        self._email_failures: dict[str, deque[float]] = defaultdict(deque)
        self._ip_failures: dict[str, deque[float]] = defaultdict(deque)
        self._lock = threading.Lock()

    def _prune(self, dq: deque[float], now: float) -> None:
        cutoff = now - self.window_seconds
        while dq and dq[0] <= cutoff:
            dq.popleft()

    def check_allowed(self, email: str, client_ip: str | None) -> None:
        """Raise 429 Too Many Requests if email or IP exceeded failed-attempt limits."""
        now = time.monotonic()
        norm_email = email.strip().lower()
        ip_key = (client_ip or "unknown").strip()

        with self._lock:
            email_dq = self._email_failures[norm_email]
            self._prune(email_dq, now)
            if len(email_dq) >= self.max_email_attempts:
                retry_after = max(1, int(self.window_seconds - (now - email_dq[0])))
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail="Too many failed login attempts for this account. Please try again later.",
                    headers={"Retry-After": str(retry_after)},
                )

            ip_dq = self._ip_failures[ip_key]
            self._prune(ip_dq, now)
            if len(ip_dq) >= self.max_ip_attempts:
                retry_after = max(1, int(self.window_seconds - (now - ip_dq[0])))
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail="Too many failed login attempts from this IP. Please try again later.",
                    headers={"Retry-After": str(retry_after)},
                )

    def record_failure(self, email: str, client_ip: str | None) -> None:
        """Record a failed login attempt for both email and IP."""
        now = time.monotonic()
        norm_email = email.strip().lower()
        ip_key = (client_ip or "unknown").strip()

        with self._lock:
            email_dq = self._email_failures[norm_email]
            self._prune(email_dq, now)
            email_dq.append(now)

            ip_dq = self._ip_failures[ip_key]
            self._prune(ip_dq, now)
            ip_dq.append(now)

    def reset(self, email: str, client_ip: str | None) -> None:
        """Clear failed-attempt counters after a successful login."""
        norm_email = email.strip().lower()
        ip_key = (client_ip or "unknown").strip()
        with self._lock:
            self._email_failures.pop(norm_email, None)
            self._ip_failures.pop(ip_key, None)

    def clear_all(self) -> None:
        """Clear all tracked attempts (used by tests)."""
        with self._lock:
            self._email_failures.clear()
            self._ip_failures.clear()


login_rate_limiter = LoginRateLimiter()
