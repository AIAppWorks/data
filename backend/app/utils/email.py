"""Email sending via SMTP (stdlib)."""
import logging
import smtplib
from email.mime.text import MIMEText

from app.config import SMTP_FROM_ADDR, SMTP_HOST, SMTP_PASSWORD, SMTP_PORT, SMTP_USE_TLS, SMTP_USER

logger = logging.getLogger(__name__)


def _get_smtp_connection():
    if not SMTP_HOST:
        return None
    if SMTP_USE_TLS:
        server = smtplib.SMTP(SMTP_HOST, SMTP_PORT)
        server.ehlo()
        server.starttls()
    else:
        server = smtplib.SMTP(SMTP_HOST, SMTP_PORT)
    if SMTP_USER and SMTP_PASSWORD:
        server.login(SMTP_USER, SMTP_PASSWORD)
    return server


def send_verification_email(to_email: str, code: str) -> bool:
    if not SMTP_HOST:
        logger.warning("SMTP not configured, logging verification code: %s -> %s", to_email, code)
        return True  # return True in dev so flow continues

    msg = MIMEText(
        f"<p>Your verification code is: <strong>{code}</strong></p><p>This code expires in 5 minutes.</p>",
        "html",
        "utf-8",
    )
    msg["Subject"] = "Your Verification Code"
    msg["From"] = SMTP_FROM_ADDR or SMTP_USER
    msg["To"] = to_email

    try:
        server = _get_smtp_connection()
        server.sendmail(msg["From"], [to_email], msg.as_string())
        server.quit()
        return True
    except Exception:
        logger.exception("Failed to send verification email to %s", to_email)
        return False
