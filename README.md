# Site Inspection Checklist App

## Install first
- Python 3.11 or newer
- Node.js 20 or newer
- VS Code
- Android Studio (only to build the APK)

## Run in VS Code (Windows)
Open the `checklist-app` folder in VS Code, then open a terminal.

Backend, one time:

    cd backend
    python -m venv .venv
    .venv\Scripts\python -m pip install -r requirements.txt
    copy .env.example .env
    .venv\Scripts\python -c "import secrets;print(secrets.token_urlsafe(48))"

Put the printed text after `JWT_SECRET=` in `backend/.env`, then:

    .venv\Scripts\python -m app.create_admin

App, one time (new terminal):

    cd mobile
    npm install
    copy .env.example .env

Every time: menu **Terminal > Run Task > Run all**. Open http://localhost:5173.
Log in as admin, add an employee, log out, log in as the employee.

On Mac or Linux use `.venv/bin/python` and `cp`.

Tests: `cd backend` then `.venv\Scripts\python -m pytest`

## Save to Google Drive
1. In Google Cloud Console create a project and enable the Google Drive API.
2. Configure the OAuth consent screen and set it to **In production** (Testing tokens expire in 7 days).
3. Create an OAuth client of type **Desktop app** and download the JSON file into `backend/`.
4. Run `.venv\Scripts\python -m app.connect_drive client_secret.json` and log in as the admin.
5. Set `STORAGE=drive` in `.env` and restart the backend.

Files appear in Drive under `SiteInspections/<Project>/<Wall>/<Date_Checklist_ID>/`.

## Get the APK without Android Studio (GitHub builds it)
1. Create a **private** repository on github.com.
2. Upload the contents of this folder, including the hidden `.github` folder. With Git:

       git init
       git add .
       git commit -m "Checklist app"
       git branch -M main
       git remote add origin https://github.com/YOUR-NAME/YOUR-REPO.git
       git push -u origin main

3. Deploy the backend with HTTPS, then in the repository open **Settings > Secrets and variables > Actions > Variables** and add `VITE_API_URL` with its base URL (for example, `https://api.example.com`).
4. On GitHub open **Actions > Build APK**. Wait for the green tick.
5. Open that run and download **site-checklist-apk**. Unzip it to get `app-debug.apk`.

If `VITE_API_URL` is not set when the APK is built, it defaults to `http://localhost:8000`; enter the deployed server address on the login screen instead.

## Install on an Android phone
1. Send `app-debug.apk` to the phone (USB cable, Drive or WhatsApp document).
2. Tap the file. When asked, allow that app to "install unknown apps".
3. Tap **Install**.

## Connect the phone to the server
The APK needs the backend running. For a test:
1. Put the computer and the phone on the same Wi-Fi.
2. Start the backend (**Run all**). Allow it through Windows Firewall (private network).
3. On the computer run `ipconfig` and note the IPv4 address, for example `192.168.1.5`.
4. In the app's login screen set **Server address** to `http://192.168.1.5:8000`.

For real use, deploy the backend with HTTPS and type that address instead.
Plain `http` sends passwords unprotected, so use it only for testing on your own Wi-Fi.

This is a test (debug) APK. A newer build may refuse to install over an older one; uninstall first
(submit unsent inspections before that). For daily use, make a signed release APK and keep the key safe.

## Deploy the backend
Start command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
Set `JWT_SECRET` and `DATABASE_URL` (PostgreSQL: `postgresql+psycopg://user:password@host/db`).
Upload `drive_token.json` as a secret file. With `STORAGE=local` the disk must be persistent.

## Before real use
- An engineer must check `QUESTION_REVIEW.csv`: the wording, and which answer counts as a problem.
  Corrections go in `backend/data/checklists/*.json`.
- Wording follows the printed pages of `6. Checklist R3.doc`.

## Not built yet
- Gmail login button in the app (the server side `/auth/google` is ready)
- PDF download inside the APK (works in a desktop browser; the file is also in storage or Drive)
- Microsoft SharePoint storage
- Voice and free-text AI answers
- Pending-inspection count and charts on the dashboard
