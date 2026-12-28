import logging
import smtplib
from email.message import EmailMessage
from .config import settings

log = logging.getLogger(__name__)

def send_reset_email(to: str, link: str) -> None:
    """Send the reset link by SMTP; without SMTP settings it is written to the server log (development)."""
    if not settings.smtp_host:
        log.warning("SMTP not configured. Password reset link for %s: %s", to, link)
        return
    msg = EmailMessage()
    msg["Subject"], msg["From"], msg["To"] = "Reset your ContextOps password", settings.smtp_from, to
    msg.set_content(f"Use this link to choose a new password (valid for 30 minutes):\n\n{link}\n\nIf you did not ask for this, ignore this email.")
    with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=15) as server:
        server.starttls()
        if settings.smtp_user:
            server.login(settings.smtp_user, settings.smtp_password)
        server.send_message(msg)