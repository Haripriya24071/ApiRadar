import hashlib
import hmac
from datetime import datetime, timezone
from html import escape

from fastapi import Request, Response
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from config import settings
from models.login_device import LoginDevice
from models.user import User
from services.mailer import send_email


DEVICE_COOKIE = "apiradar_device"
DEVICE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365


def _device_digest(raw_device_id: str) -> str:
    return hmac.new(settings.SECRET_KEY.encode(), raw_device_id.encode(), hashlib.sha256).hexdigest()


async def register_login_device(user: User, request: Request, response: Response, db: AsyncSession) -> bool:
    """Remember this browser without persisting its raw, HttpOnly device cookie."""
    raw_device_id = request.cookies.get(DEVICE_COOKIE)
    is_new_device = not raw_device_id
    if not raw_device_id:
        import secrets
        raw_device_id = secrets.token_urlsafe(32)
        response.set_cookie(
            DEVICE_COOKIE,
            raw_device_id,
            max_age=DEVICE_COOKIE_MAX_AGE,
            httponly=True,
            secure=settings.APP_ENV.lower() in {"production", "prod"},
            samesite="lax",
            path="/",
        )

    digest = _device_digest(raw_device_id)
    result = await db.execute(select(LoginDevice).where(
        LoginDevice.user_id == user.id,
        LoginDevice.device_hash == digest,
    ))
    device = result.scalar_one_or_none()
    now = datetime.now(timezone.utc)
    if device is None:
        db.add(LoginDevice(user_id=user.id, device_hash=digest, last_seen_at=now))
        is_new_device = True
    else:
        device.last_seen_at = now
    await db.commit()
    return is_new_device


async def send_new_device_alert(email: str, user_agent: str) -> bool:
    browser = escape((user_agent or "Unknown browser")[:180])
    base_url = settings.FRONTEND_BASE_URL.rstrip("/")
    watchlist_url = f"{base_url}/dashboard/stack"
    outlook_url = f"{base_url}/dashboard/forecast"
    subject = "Your APIs change while you sleep — ApiRadar is ready"

    text_body = (
        "You're signed in to ApiRadar!\n\n"
        "Every week, third-party APIs silently deprecate endpoints, shift JSON schemas, and tighten rate limits.\n"
        "Here are 3 quick things waiting for you inside:\n"
        "  1. Run a 3-second Live Endpoint Check (paste any URL + API key to inspect Sunset headers & quota burn)\n"
        "  2. Peek at your 90-Day Risk Outlook (see which providers are trending toward breaking changes)\n"
        "  3. Watch 14+ providers or add your own custom API in one click\n\n"
        f"Put your first API on watch: {watchlist_url}\n"
        f"Check the 90-Day Outlook: {outlook_url}\n\n"
        f"Signed in from: {user_agent or 'Unknown browser'}\n"
        "This is an automated no-reply email. If you did not sign in, please update your password immediately."
    )

    html = f"""
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#F7F7F8;padding:32px 16px;color:#111111;">
      <div style="max-width:580px;margin:0 auto;background:#FFFFFF;border:1px solid #E5E7EB;border-radius:18px;padding:34px;">
        <div style="display:inline-block;padding:4px 12px;border-radius:9999px;background:#ECFDF5;border:1px solid #A7F3D0;color:#047857;font-size:11px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;">
          ● Radar Online · Sign-In Confirmed
        </div>

        <h1 style="margin:16px 0 10px;font-size:24px;line-height:1.25;letter-spacing:-0.02em;color:#111111;">
          Don’t let a silent deprecation break your Friday deploy.
        </h1>

        <p style="margin:0 0 20px;font-size:14px;line-height:1.65;color:#52525B;">
          You’re signed in to <strong>ApiRadar</strong>. While you build, upstream APIs are constantly shipping new schemas,
          tightening rate limits, and scheduling sunsets. Step inside and see what’s moving right now:
        </p>

        <div style="background:#FAFAFA;border:1px solid #E5E7EB;border-radius:14px;padding:18px 20px;margin-bottom:24px;">
          <div style="font-size:12px;font-weight:700;color:#111111;margin-bottom:10px;text-transform:uppercase;letter-spacing:0.05em;">
            3 things you can try in 30 seconds
          </div>
          <div style="font-size:13px;line-height:1.6;color:#3F3F46;margin-bottom:8px;">
            <strong style="color:#111111;">01 · Live Endpoint &amp; Key Probe</strong> — Drop in any URL + API key to inspect HTTP health, rate-limit runway, and RFC 8594 Sunset headers.
          </div>
          <div style="font-size:13px;line-height:1.6;color:#3F3F46;margin-bottom:8px;">
            <strong style="color:#111111;">02 · 90-Day Breaking Outlook</strong> — Spot providers with high change velocity and upcoming deadlines 3 months ahead.
          </div>
          <div style="font-size:13px;line-height:1.6;color:#3F3F46;">
            <strong style="color:#111111;">03 · Watch Your Stack</strong> — Follow Stripe, OpenAI, GitHub, Twilio, Supabase, Gemini, or register your own custom API.
          </div>
        </div>

        <div style="margin:24px 0;">
          <a href="{watchlist_url}" style="display:inline-block;background:#111111;color:#FFFFFF;text-decoration:none;font-size:13px;font-weight:600;padding:13px 26px;border-radius:9999px;">
            Put Your First API on Watch &rarr;
          </a>
          <a href="{outlook_url}" style="display:inline-block;margin-left:10px;background:#FFFFFF;color:#111111;border:1px solid #D4D4D8;text-decoration:none;font-size:13px;font-weight:600;padding:12px 20px;border-radius:9999px;">
            Explore 90-Day Outlook
          </a>
        </div>

        <div style="margin-top:26px;padding-top:16px;border-top:1px solid #E5E7EB;font-size:12px;color:#71717A;line-height:1.55;">
          <div><strong>Signed in from:</strong> {browser}</div>
          <div style="margin-top:6px;">
            Please do not reply to this email — this mailbox (<em>apiradar.watch</em>) is an automated no-reply address.
            If this sign-in wasn’t you, change your password right away.
          </div>
        </div>
      </div>
    </div>
    """

    return await send_email(email, subject, text_body, html, noreply=False)
