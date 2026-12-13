import asyncio
import smtplib
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from html import escape
from typing import List

import httpx

from config import settings


def _send_via_smtp_sync(
    to_email: str,
    subject: str,
    text_body: str,
    html_body: str,
    noreply: bool = True,
) -> None:
    sender = settings.EMAIL_FROM or settings.SMTP_USER
    msg = MIMEMultipart("alternative")
    msg["Subject"] = subject
    msg["From"] = f"ApiRadar (No-Reply) <{sender}>" if noreply else f"ApiRadar <{sender}>"
    if noreply:
        msg["Reply-To"] = f"no-reply@{sender.split('@')[-1]}" if "@" in sender else sender
        msg["Auto-Submitted"] = "auto-generated"
    msg["To"] = to_email
    msg.attach(MIMEText(text_body, "plain", "utf-8"))
    msg.attach(MIMEText(html_body, "html", "utf-8"))

    password = settings.SMTP_PASSWORD.replace(" ", "")
    with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=15) as server:
        server.ehlo()
        server.starttls()
        server.ehlo()
        server.login(settings.SMTP_USER, password)
        server.sendmail(sender, [to_email], msg.as_string())


async def send_email(
    to_email: str,
    subject: str,
    text_body: str,
    html_body: str,
    noreply: bool = True,
) -> bool:
    if settings.SMTP_USER and settings.SMTP_PASSWORD:
        try:
            await asyncio.to_thread(_send_via_smtp_sync, to_email, subject, text_body, html_body, noreply)
            return True
        except Exception as exc:
            print(f"[Mailer] SMTP delivery failed: {type(exc).__name__}: {exc}")

    if settings.RESEND_API_KEY and settings.EMAIL_FROM:
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                response = await client.post(
                    "https://api.resend.com/emails",
                    headers={"Authorization": f"Bearer {settings.RESEND_API_KEY}", "Content-Type": "application/json"},
                    json={
                        "from": settings.EMAIL_FROM,
                        "to": [to_email],
                        "subject": subject,
                        "html": html_body,
                    },
                )
                response.raise_for_status()
            return True
        except Exception as exc:
            print(f"[Mailer] Resend delivery failed: {type(exc).__name__}")

    return False


async def send_immediate_endpoint_alert(
    email: str,
    endpoint_name: str,
    endpoint_url: str,
    status_label: str,
    summary: str,
) -> bool:
    base_url = settings.FRONTEND_BASE_URL.rstrip("/")
    watchlist_url = f"{base_url}/dashboard/stack"
    safe_name = escape(endpoint_name)
    safe_url = escape(endpoint_url)
    safe_summary = escape(summary or "An issue or configuration problem was detected.")
    is_broken = status_label == "broken"
    badge_text = "ACTION NEEDED · ENDPOINT BROKEN" if is_broken else "WARNING · CHECK CONFIGURATION"
    badge_bg = "#FEF2F2" if is_broken else "#FFFBEB"
    badge_fg = "#B91C1C" if is_broken else "#B45309"

    subject = f"[ApiRadar Alert] {endpoint_name}: {status_label.upper()} — action may be needed"
    text_body = (
        f"Immediate ApiRadar Alert for {endpoint_name}\n"
        f"Status: {status_label.upper()}\n"
        f"Endpoint: {endpoint_url}\n"
        f"Details: {summary}\n\n"
        f"Review & fix configuration in your Watchlist: {watchlist_url}\n\n"
        "This is an automated no-reply alert from ApiRadar."
    )
    html_body = f"""
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#F7F7F8;padding:32px 16px;color:#111111;">
      <div style="max-width:580px;margin:0 auto;background:#FFFFFF;border:1px solid #E5E7EB;border-radius:18px;padding:32px;">
        <div style="display:inline-block;padding:4px 12px;border-radius:9999px;background:{badge_bg};color:{badge_fg};font-size:11px;font-weight:700;letter-spacing:0.05em;">
          {badge_text}
        </div>
        <h2 style="margin:14px 0 8px;font-size:21px;color:#111111;">{safe_name} needs your attention</h2>
        <p style="margin:0 0 14px;font-size:13px;font-family:monospace;color:#52525B;">{safe_url}</p>
        <div style="background:#FAFAFA;border:1px solid #E5E7EB;border-radius:12px;padding:16px;font-size:14px;color:#27272A;line-height:1.55;">
          {safe_summary}
        </div>
        <div style="margin:24px 0;">
          <a href="{watchlist_url}" style="display:inline-block;background:#111111;color:#FFFFFF;text-decoration:none;font-size:13px;font-weight:600;padding:12px 24px;border-radius:9999px;">
            Inspect &amp; Re-Check Endpoint &rarr;
          </a>
        </div>
        <div style="margin-top:20px;padding-top:14px;border-top:1px solid #E5E7EB;font-size:12px;color:#71717A;">
          Automated no-reply alert from ApiRadar. Please do not reply to this email.
        </div>
      </div>
    </div>
    """
    return await send_email(email, subject, text_body, html_body, noreply=True)


def build_monthly_checkin_html(provider_names: List[str], endpoint_rows: List[dict]) -> str:
    base_url = settings.FRONTEND_BASE_URL.rstrip("/")
    outlook_url = f"{base_url}/dashboard/forecast"
    providers_str = ", ".join(escape(p) for p in provider_names) if provider_names else "None yet"

    ep_html = ""
    for ep in endpoint_rows:
        st = ep.get("status", "healthy")
        color = "#047857" if st == "healthy" else "#B45309" if st == "warning" else "#B91C1C"
        ep_html += (
            f"<li style='margin-bottom:6px;font-size:13px;color:#27272A;'>"
            f"<strong>{escape(ep['name'])}</strong> — "
            f"<span style='color:{color};font-weight:600;text-transform:uppercase;'>{escape(st)}</span> "
            f"<span style='color:#71717A;'>({escape(ep.get('summary') or 'Healthy')})</span></li>"
        )
    if not ep_html:
        ep_html = "<li style='font-size:13px;color:#71717A;'>No live endpoints saved yet.</li>"

    return f"""
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#F7F7F8;padding:32px 16px;color:#111111;">
      <div style="max-width:580px;margin:0 auto;background:#FFFFFF;border:1px solid #E5E7EB;border-radius:18px;padding:32px;">
        <div style="display:inline-block;padding:4px 12px;border-radius:9999px;background:#ECFDF5;color:#047857;font-size:11px;font-weight:700;letter-spacing:0.05em;">
          ● MONTHLY API CHECK-IN
        </div>
        <h2 style="margin:14px 0 10px;font-size:22px;color:#111111;">Your monthly ApiRadar status report</h2>
        <p style="margin:0 0 16px;font-size:14px;color:#52525B;line-height:1.6;">
          Here is your monthly health check-in for the APIs you keep on watch.
        </p>
        <div style="background:#FAFAFA;border:1px solid #E5E7EB;border-radius:12px;padding:16px;margin-bottom:18px;">
          <div style="font-size:12px;font-weight:700;color:#111111;margin-bottom:6px;">WATCHED PROVIDERS</div>
          <div style="font-size:13px;color:#3F3F46;">{providers_str}</div>
        </div>
        <div style="background:#FAFAFA;border:1px solid #E5E7EB;border-radius:12px;padding:16px;margin-bottom:22px;">
          <div style="font-size:12px;font-weight:700;color:#111111;margin-bottom:8px;">LIVE ENDPOINTS</div>
          <ul style="margin:0;padding-left:18px;">{ep_html}</ul>
        </div>
        <a href="{outlook_url}" style="display:inline-block;background:#111111;color:#FFFFFF;text-decoration:none;font-size:13px;font-weight:600;padding:12px 24px;border-radius:9999px;">
          View 90-Day Outlook &rarr;
        </a>
        <div style="margin-top:22px;padding-top:14px;border-top:1px solid #E5E7EB;font-size:12px;color:#71717A;">
          Automated monthly no-reply check-in from ApiRadar. Please do not reply to this email.
        </div>
      </div>
    </div>
    """


async def send_monthly_checkin_email(
    email: str,
    provider_names: List[str],
    endpoint_rows: List[dict],
) -> bool:
    subject = "ApiRadar Monthly Check-In — Your watched APIs status"
    text_body = (
        "ApiRadar Monthly Check-In\n\n"
        f"Watched Providers: {', '.join(provider_names) if provider_names else 'None'}\n"
        f"Live Endpoints Checked: {len(endpoint_rows)}\n\n"
        f"View your 90-Day Outlook: {settings.FRONTEND_BASE_URL.rstrip('/')}/dashboard/forecast\n\n"
        "Automated monthly no-reply check-in from ApiRadar."
    )
    html_body = build_monthly_checkin_html(provider_names, endpoint_rows)
    return await send_email(email, subject, text_body, html_body, noreply=True)
