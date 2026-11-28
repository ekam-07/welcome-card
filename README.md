# Welcome to India — card website

Run it (needs Node.js 18+, nothing to install):

    node server.js

- Welcome card: http://localhost:3000
- Admin panel:  http://localhost:3000/admin  (default password: `india2026`)

Change the password by setting `ADMIN_PASSWORD` before starting, e.g. in PowerShell:

    $env:ADMIN_PASSWORD = "your-secret"; node server.js

Text is stored in `data.json`, uploaded photos in `uploads/`.
