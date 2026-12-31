#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/backend"

find_python() {
  for candidate in python3.14 python3.13 python3.12 python3.11 python3; do
    if command -v "$candidate" >/dev/null &&
      "$candidate" -c 'import sys; sys.exit(sys.version_info < (3, 11))' 2>/dev/null; then
      echo "$candidate"
      return
    fi
  done
  return 0
}

if [ ! -f .venv/ready ]; then
  PYTHON=$(find_python)
  if [ -z "$PYTHON" ]; then
    echo "This server needs Python 3.11 or newer. Install Python and run this again."
    exit 1
  fi
  echo "Installing the server's Python packages (first run only)..."
  "$PYTHON" -m venv .venv
  .venv/bin/python -m pip install -r requirements.txt
  touch .venv/ready
fi

if [ ! -f .env ]; then
  SECRET=$(.venv/bin/python -c 'import secrets; print(secrets.token_urlsafe(48))')
  (umask 077 && sed "s|^JWT_SECRET=.*|JWT_SECRET=$SECRET|" .env.example > .env)
fi

if ! .venv/bin/python -c 'import sys
from app.db import Base, Session, User, engine
Base.metadata.create_all(engine)
with Session() as db:
    sys.exit(db.query(User).filter_by(role="admin").first() is None)'; then
  echo
  echo "Create the admin account for this server."
  .venv/bin/python -m app.create_admin
fi

PORT=${PORT:-8000}
IP=$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || true)
echo
echo "Phone server address: ${IP:-YOUR-MAC-IP}:$PORT"
echo "Keep this window open. Press Control+C to stop the server."
echo

COMMAND=(.venv/bin/python -m uvicorn app.main:app --host 0.0.0.0 --port "$PORT")
if command -v caffeinate >/dev/null; then
  exec caffeinate -i "${COMMAND[@]}"
fi
exec "${COMMAND[@]}"
