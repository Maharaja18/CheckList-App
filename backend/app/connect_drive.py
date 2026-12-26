"""Run once on your computer:  python -m app.connect_drive client_secret.json"""
import sys

from google_auth_oauthlib.flow import InstalledAppFlow

from .config import DRIVE_TOKEN_FILE
from .storage import SCOPES

if len(sys.argv) != 2:
    raise SystemExit(__doc__)
creds = InstalledAppFlow.from_client_secrets_file(sys.argv[1], SCOPES).run_local_server(port=0)
DRIVE_TOKEN_FILE.write_text(creds.to_json())
print(f"Saved {DRIVE_TOKEN_FILE}. Now set STORAGE=drive in .env")
