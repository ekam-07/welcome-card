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

`vercel.json` tells Vercel to serve the `docs/` folder. Every push to `main` redeploys the card.
The admin page only works on your computer; online it can't save.

## Or GitHub Pages

1. On GitHub: **Settings → Pages → Build and deployment**, choose **Deploy from a branch**, branch `main`, folder `/docs`, then **Save**.
2. After a minute the card is live at `https://<your-username>.github.io/welcome-card/`.

To update the live card: edit in the local admin, then commit and push `docs/`.
The admin page only works on your computer; on GitHub Pages it can't save.
