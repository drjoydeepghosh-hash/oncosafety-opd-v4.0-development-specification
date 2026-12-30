# Deployment

The app has **not** been deployed; no hosting account was available. The `dist` folder is ready to upload. It is a static site with no server code or database.

## Requirements
- HTTPS. Without it, offline use and installation do not work.
- Upload the **contents** of `dist`, keeping the folder structure.
- Serve `sw.js` and `index.html` with `Cache-Control: no-cache`, so updates arrive.
- Turn off any analytics, ads or script injection the host offers.

## Netlify or Cloudflare Pages
Drag the `dist` folder into a new site. Headers are read from the included `_headers` file.

## Hospital server (nginx)
```nginx
server {
  listen 443 ssl; server_name oncosafety.example.org;   # add your certificate lines
  root /var/www/oncosafety;
  add_header X-Content-Type-Options nosniff always;
  add_header X-Frame-Options DENY always;
  add_header Referrer-Policy no-referrer always;
  location = /sw.js { add_header Cache-Control no-cache; }
  location = /index.html { add_header Cache-Control no-cache; }
}
```
Make sure `.webmanifest` is served as `application/manifest+json`.

## After upload
1. Open the address on a computer and generate one test report.
2. Turn off the network and reload. The app should still open.
3. Install it on a real iPhone and repeat, including a Word download.

## Updating
Upload the new `dist` over the old one. Open copies show "A new version is ready" and update when the user agrees.
