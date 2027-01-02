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
Log in as admin, add a staff member, log out, then log in with the staff account.

On Mac or Linux use `.venv/bin/python` and `cp`.

## Start the server on a Mac
Unzip the project, open Terminal in its folder, and run:

    bash start-server-mac.sh

The first run installs backend dependencies, creates a private `.env` with a generated JWT secret,
and prompts you to create the first admin account. It then prints the address to use in the phone app.
Keep the Mac and phone on the same Wi-Fi and keep the Terminal window open. Press Control+C to stop.

Tests: `cd backend` then `.venv\Scripts\python -m pytest`

## Admin dashboard
Admins can review submission trends, search and filter inspections, inspect checklist answers and photos, and download the PDF report. **Export filtered to Excel** downloads the currently visible inspections, including summary details, checklist answers, and additional form/table data in separate workbook sheets.

## Deploy the backend on Render
1. In Render choose **New > PostgreSQL**, create a database, and keep it in the same region as the web service. Copy its **Internal Database URL**.
   Render's free Postgres is temporary (it expires after 30 days); choose a paid database for records you need to keep.
2. Choose **New > Web Service**, connect `Maharaja18/CheckList-App`, select branch `main`, and set the root directory to `backend`.
3. Use build command `pip install -r requirements.txt` and start command `uvicorn app.main:app --host 0.0.0.0 --port $PORT`.
4. Add environment variables in the service:
   - `JWT_SECRET`: generate a long random secret in Render.
   - `DATABASE_URL`: the database's **Internal Database URL**. The backend converts Render's PostgreSQL URL to the installed psycopg driver.
   - `STORAGE`: set to `drive` to save inspection files to Google Drive, or `local` only when using a paid Web Service with a persistent disk.
5. To use Drive, authorize the account on a trusted computer with `python -m app.connect_drive client_secret.json`, then add the resulting `drive_token.json` in Render as a secret file at `/etc/secrets/drive_token.json` and set `DRIVE_TOKEN_FILE=/etc/secrets/drive_token.json`. Never commit either OAuth file.
   If you choose `STORAGE=local`, attach a paid persistent disk mounted at `/var/data` and set `STORAGE_DIR=/var/data`.
6. Deploy and open `https://YOUR-SERVICE.onrender.com/`; it should return `{"status":"ok"}`. On a paid Web Service, open **Shell** and run `python -m app.create_admin` once to create the cloud admin account. Render does not provide Shell for Free Web Services.
7. Set the GitHub Actions variable `VITE_API_URL` to `https://YOUR-SERVICE.onrender.com`, run **Actions > Build APK**, and install the new APK.

Render's free web service sleeps after inactivity and has ephemeral local files; its free Postgres also expires after 30 days and Free Web Services do not provide Shell access. This is suitable only for a temporary demo, not durable inspection records. For ongoing use, use a paid Web Service and paid persistent Postgres; save inspection files to Google Drive or a paid persistent disk. Every push to `main` can trigger a Render redeploy; the GitHub Actions APK workflow also builds a new APK, which you must distribute to phones when the app changes.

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

3. On GitHub open **Actions > Build APK**. Wait for the green tick.
4. Open that run and download **site-checklist-apk**. Unzip it to get `app-debug.apk`.

Before building, set the repository Actions variable `VITE_API_URL` to the backend base URL
(for example, `https://api.example.com`). For a local Wi-Fi test, use the computer's LAN IP and
port, such as `http://192.168.1.5:8000`. If the variable is blank, the APK asks for the server
address on first launch and provides a **Change** link on the login screen.

## Install on an Android phone
1. Send `app-debug.apk` to the phone (USB cable, Drive or WhatsApp document).
2. Tap the file. When asked, allow that app to "install unknown apps".
3. Tap **Install**.

## Connect the phone to the server
The APK needs the backend running. For a test:
1. Put the computer and the phone on the same Wi-Fi.
2. Start the backend (**Run all**). Allow it through Windows Firewall (private network).
3. On the computer run `ipconfig` and note the IPv4 address, for example `192.168.1.5`.
4. On first launch, enter the server address printed by the server, such as `http://192.168.1.5:8000`.
   You can also set `VITE_API_URL` in GitHub Actions before building to preconfigure that address.

For real use, deploy the backend with HTTPS and set `VITE_API_URL` to that HTTPS address before building the APK.
Plain `http` sends passwords unprotected, so use it only for testing on your own Wi-Fi.
On Android, PDF and Excel downloads open the system **Save to** dialog.

This is a test (debug) APK. A newer build may refuse to install over an older one; uninstall first
(submit unsent inspections before that). For daily use, make a signed release APK and keep the key safe.

## Deploy the backend on an Ubuntu VPS (22.04 or 24.04)
You need: the VPS IP address, SSH access, and a domain or subdomain whose **A record** points to that IP
(a free DuckDNS subdomain also works). Replace `api.example.com` below with your name.

### 1. Install the software
    ssh root@YOUR-VPS-IP
    apt update && apt install -y python3-venv python3-pip git caddy ufw

### 2. Get the code
    adduser --system --group --home /opt/checklist checklist
    git clone https://github.com/Maharaja18/CheckList-App.git /opt/checklist/app
    cd /opt/checklist/app/backend
    python3 -m venv .venv
    .venv/bin/pip install -r requirements.txt

If the repository is private, first create a key with `ssh-keygen -t ed25519`, add the `.pub` file in
GitHub under **Settings > Deploy keys** (read only), and clone with `git@github.com:Maharaja18/CheckList-App.git`.

### 3. Settings and first admin
    cp .env.example .env
    sed -i "s|^JWT_SECRET=.*|JWT_SECRET=$(python3 -c 'import secrets;print(secrets.token_urlsafe(48))')|" .env
    .venv/bin/python -m app.create_admin
    chown -R checklist:checklist /opt/checklist
    chmod 600 .env

### 4. Keep the backend running
    cat > /etc/systemd/system/checklist.service <<'UNIT'
    [Unit]
    Description=Checklist API
    After=network.target

    [Service]
    User=checklist
    WorkingDirectory=/opt/checklist/app/backend
    ExecStart=/opt/checklist/app/backend/.venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000
    Restart=always

    [Install]
    WantedBy=multi-user.target
    UNIT
    systemctl daemon-reload && systemctl enable --now checklist
    curl http://127.0.0.1:8000/

### 5. HTTPS
    printf 'api.example.com {\n    reverse_proxy 127.0.0.1:8000\n}\n' > /etc/caddy/Caddyfile
    systemctl restart caddy
    ufw allow OpenSSH && ufw allow 80 && ufw allow 443 && ufw --force enable

Open `https://api.example.com/` in a browser. It must show `{"status":"ok"}`.
If your VPS provider has its own firewall, open ports 80 and 443 there too.
If SSH uses a port other than 22, allow that port before enabling `ufw`.

### 6. Point the app to the server
Set the GitHub Actions variable `VITE_API_URL` to `https://api.example.com` and run **Build APK** again.
When set, the address is embedded in the build. If unset, the APK asks for the server address on first
launch; the **Change** link on the login screen lets you update it later without showing it in the form.

### Google Drive on the server
Connect Drive on your own computer (steps above), copy `drive_token.json` to
`/opt/checklist/app/backend/`, set `STORAGE=drive` in `.env`, then run:

    chown checklist:checklist drive_token.json && chmod 600 drive_token.json
    systemctl restart checklist

### Update and back up
    cd /opt/checklist/app && git -c safe.directory=/opt/checklist/app pull
    backend/.venv/bin/pip install -r backend/requirements.txt
    systemctl restart checklist

Copy `backend/storage/` and `backend/.env` off the server regularly. The database and local files are in `storage/`.

## Before real use
- An engineer must check `QUESTION_REVIEW.csv`: the wording, and which answer counts as a problem.
  Corrections go in `backend/data/checklists/*.json`.
- Wording follows the printed pages of `6. Checklist R3.doc`.

## Not built yet
- Gmail login button in the app (the server side `/auth/google` is ready)
- Microsoft SharePoint storage
- Voice and free-text AI answers