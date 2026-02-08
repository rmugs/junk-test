Photo Gallery Demo (beginner-friendly)

Quick steps

1. Upload your photos to Dropbox in a folder.
2. For each photo: right-click → Share → Create link → Copy link.
   - A typical share link looks like: `https://www.dropbox.com/s/<id>/photo.jpg?dl=0`
3. Open `script.js` and add each share link to the `images` array.
4. Double-click `index.html` to open it in your browser and preview.

Notes

- If an image doesn't load, edit the shared URL and replace `dl=0` with `raw=1`, or let the script do it automatically.
- To publish online: create a GitHub repository, push these files, and enable GitHub Pages (branch `main` / folder `/`).

Need help? Tell me where your images are (Dropbox folder) and I can paste prepared links or help deploy.

Dropbox albums (automatic extraction)

- You can paste individual Dropbox file share links into the `images` array in `script.js` as before.
- If you have a Dropbox album/folder share link, add it to the new `albums` array in `script.js`. The page will try to fetch the album and extract image links automatically.
- If album links don't load due to cross-origin (CORS) restrictions, run the Node helper to extract links locally and paste them into `script.js`:

```bash
node scripts/fetch_dropbox_album.js "https://www.dropbox.com/sh/yourAlbumId?dl=0"
```

This command prints one image share link per line. Copy those into the `images` array in `script.js`.

Requirements for helper: Node 18+ (or any Node with global `fetch` available).