# Welcome card website

The site lives in `docs/`: the card (`index.html`), its text (`data.json`) and photos (`uploads/`).

## Edit it on your computer

Needs Node.js 18+, nothing to install:

    node server.js

- Card: http://localhost:3000
- Admin: http://localhost:3000/admin (default password: `india2026`)

To change the password in PowerShell:

    $env:ADMIN_PASSWORD = "your-secret"; node server.js

## Online on Vercel

`vercel.json` tells Vercel to serve the `docs/` folder; the `api/` folder holds the admin functions.
Online edits are saved in Vercel Blob storage. One-time setup in the Vercel project:

1. **Storage** → **Create** → **Blob**, choose **Public** access, and connect it to this project.
2. **Settings** → **Environment Variables** → add `ADMIN_PASSWORD` with your own password.
3. **Deployments** → **Redeploy** the latest deployment.

Then edit at `https://<your-site>.vercel.app/admin`. Changes show on the card straight away, no push needed.

## Or GitHub Pages

1. On GitHub: **Settings → Pages → Build and deployment**, choose **Deploy from a branch**, branch `main`, folder `/docs`, then **Save**.
2. After a minute the card is live at `https://<your-username>.github.io/welcome-card/`.

To update the live card: edit in the local admin, then commit and push `docs/`.
The admin page only works on your computer; on GitHub Pages it can't save.
