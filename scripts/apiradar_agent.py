"""
ApiRadar Mini-Agent (Zero-Key)
Run inside your own app/build/CI. Uses your local env keys to probe your APIs
and sends ONLY sanitized status/header reports to ApiRadar (never your keys).

Usage:
  python apiradar_agent.py --name "dae - Groq" --url "https://api.groq.com/openai/v1/models" --key-env GROQ_API_KEY --guest-id YOUR_ID --once
"""
import argparse
import os
import time
import httpx


def probe_and_report(apiradar_url: str, name: str, target_url: str, key_env: str | None, guest_id: str) -> None:
    headers = {"Accept": "application/json", "User-Agent": "ApiRadar-MiniAgent/1.0"}
    if key_env and os.getenv(key_env):
        headers["Authorization"] = f"Bearer {os.getenv(key_env)}"

    started = time.perf_counter()
    status = "healthy"
    status_code = None
    error = None
    deprecation = None
    sunset = None
    rl_limit = None
    rl_rem = None
    summary = "Endpoint healthy"

    try:
        r = httpx.get(target_url, headers=headers, timeout=12.0, follow_redirects=True)
        latency_ms = int((time.perf_counter() - started) * 1000)
        status_code = r.status_code
        deprecation = r.headers.get("deprecation") or r.headers.get("x-deprecation")
        sunset = r.headers.get("sunset")
        if r.headers.get("x-ratelimit-limit"):
            rl_limit = int(float(r.headers["x-ratelimit-limit"]))
        if r.headers.get("x-ratelimit-remaining"):
            rl_rem = int(float(r.headers["x-ratelimit-remaining"]))

        if status_code >= 400:
            status = "warning" if status_code == 429 else "broken"
            error = f"HTTP {status_code}"
            summary = f"Endpoint returned HTTP {status_code}"
        elif sunset or deprecation:
            status = "warning"
            summary = f"Deprecation/Sunset header detected ({sunset or deprecation})"
    except Exception as exc:
        latency_ms = int((time.perf_counter() - started) * 1000)
        status = "broken"
        error = str(exc)[:200]
        summary = f"Connection failed: {error}"

    payload = {
        "name": name,
        "url": target_url,
        "method": "GET",
        "status": status,
        "status_code": status_code,
        "latency_ms": latency_ms,
        "error": error,
        "deprecation_header": deprecation,
        "sunset_header": sunset,
        "rate_limit_limit": rl_limit,
        "rate_limit_remaining": rl_rem,
        "diff_summary": summary,
    }
    resp = httpx.post(
        f"{apiradar_url.rstrip('/')}/api/endpoints/ingest",
        json=payload,
        headers={"X-Guest-Id": guest_id},
        timeout=10.0,
    )
    resp.raise_for_status()
    print(f"[ApiRadar Agent] {name} -> {status.upper()} ({status_code}, {latency_ms}ms)")


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--apiradar", default="http://127.0.0.1:8000")
    p.add_argument("--name", required=True)
    p.add_argument("--url", required=True)
    p.add_argument("--key-env", default=None)
    p.add_argument("--guest-id", default="local-agent")
    p.add_argument("--interval", type=int, default=3600)
    p.add_argument("--once", action="store_true")
    args = p.parse_args()

    while True:
        probe_and_report(args.apiradar, args.name, args.url, args.key_env, args.guest_id)
        if args.once:
            break
        time.sleep(max(60, args.interval))
