"""Where photos, PDF and answer data are kept: local folder or the admin's Google Drive."""
import io

from .config import DRIVE_TOKEN_FILE, STORAGE, STORAGE_DIR

SCOPES = ["https://www.googleapis.com/auth/drive.file"]


class LocalStorage:
    root = STORAGE_DIR / "files"

    def save(self, folder: str, name: str, content: bytes, mime: str) -> str:
        path = self.root / folder / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(content)
        return f"{folder}/{name}"

    def read(self, ref: str) -> bytes:
        return (self.root / ref).read_bytes()


class DriveStorage:
    def _service(self):
        from google.oauth2.credentials import Credentials
        from googleapiclient.discovery import build

        creds = Credentials.from_authorized_user_file(str(DRIVE_TOKEN_FILE), SCOPES)
        return build("drive", "v3", credentials=creds, cache_discovery=False)

    def _find(self, drive, name: str, parent: str):
        safe = name.replace("\\", "\\\\").replace("'", "\\'")
        query = f"name='{safe}' and '{parent}' in parents and trashed=false"
        found = drive.files().list(q=query, fields="files(id)").execute()["files"]
        return found[0]["id"] if found else None

    def save(self, folder: str, name: str, content: bytes, mime: str) -> str:
        from googleapiclient.http import MediaIoBaseUpload

        drive, parent = self._service(), "root"
        for part in ["SiteInspections", *folder.split("/")]:
            child = self._find(drive, part, parent)
            if not child:
                meta = {"name": part, "parents": [parent], "mimeType": "application/vnd.google-apps.folder"}
                child = drive.files().create(body=meta, fields="id").execute()["id"]
            parent = child
        media = MediaIoBaseUpload(io.BytesIO(content), mimetype=mime)
        existing = self._find(drive, name, parent)  # a retry replaces, never duplicates
        if existing:
            drive.files().update(fileId=existing, media_body=media).execute()
            return existing
        meta = {"name": name, "parents": [parent]}
        return drive.files().create(body=meta, media_body=media, fields="id").execute()["id"]

    def read(self, ref: str) -> bytes:
        return self._service().files().get_media(fileId=ref).execute()


storage = DriveStorage() if STORAGE == "drive" else LocalStorage()
