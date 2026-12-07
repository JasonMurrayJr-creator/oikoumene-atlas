# Synodikon Atlas of Councils and Synods

An open, citable digital humanities atlas mapping the bishops and episcopal sees recorded in the surviving subscription lists of early Christian councils and synods.

- **Author:** Jason Murray, University of Notre Dame
- **Live Site (once published):** `https://jasonmurrayjr-creator.github.io/synodikon-atlas/`

## Folder Structure

```text
synodikon-atlas/
├── index.html                           # Homepage with project intro, council cards, and citation
├── nicaea-325.html                      # First Council of Nicaea (AD 325) — 206 sees (self-contained)
├── dadisho-424.html                     # Synod of Mar Dadishoʿ (AD 424) — 50 sees (self-contained)
├── data/
│   ├── nicaea_325_sees.geojson          # Open GeoJSON dataset for Nicaea (206 features)
│   └── synod_of_dadisho_424_sees.geojson # Open GeoJSON dataset for Dadishoʿ (50 features)
└── README.md                            # Project overview and GitHub Pages publishing guide
```

Every HTML page is self-contained (all basemap geometry and scholarly datasets are embedded directly in the page), so the site works both when hosted on GitHub Pages and when opened locally by double-clicking `index.html`, `nicaea-325.html`, or `dadisho-424.html`.

## How to Publish Free on GitHub Pages (Step by Step)

### Option A: Upload in the Browser (No Command Line Needed)

1. Sign in to GitHub as **JasonMurrayjr-Creator**.
2. Click the **+** icon in the top-right corner and choose **New repository**.
3. Name the repository **`synodikon-atlas`** (or any name you prefer), set visibility to **Public**, and click **Create repository**.
4. On the empty repository page, click **uploading an existing file**.
5. Drag and drop all files and folders from inside `synodikon-atlas/` (`index.html`, `nicaea-325.html`, `dadisho-424.html`, `README.md`, and the `data/` folder) into the upload area.
6. Enter a commit message (for example, `Initial publish of Synodikon Atlas`) and click **Commit changes**.
7. Open the repository's **Settings** tab, then select **Pages** in the left sidebar.
8. Under **Build and deployment → Source**, choose **Deploy from a branch**.
9. Under **Branch**, select **`main`** and folder **`/ (root)`**, then click **Save**.
10. Wait 1–2 minutes and refresh the **Pages** settings page. Your live site will appear at:
    `https://jasonmurrayjr-creator.github.io/synodikon-atlas/`

### Option B: Push with Git from the Command Line

```bash
cd synodikon-atlas
git init -b main
git add .
git commit -m "Initial publish of Synodikon Atlas"
git remote add origin https://github.com/JasonMurrayjr-Creator/synodikon-atlas.git
git push -u origin main
```

Then enable **Settings → Pages → Deploy from a branch → `main` / `(root)`** as in steps 7–10 above.

> **Tip:** If you name the repository something other than `synodikon-atlas`, update the citation URL in `index.html` to match `https://jasonmurrayjr-creator.github.io/<your-repo-name>/`.

## Adding Future Councils

To add a new council map later:

1. Place the new self-contained `<council-year>.html` file in the root folder and its `.geojson` file in `data/`.
2. Add a matching link in the `<nav class="site-nav">` bar across `index.html` and the map pages.
3. Add a new `<article class="council-card">` card on `index.html`.
4. Commit and push — GitHub Pages automatically redeploys within a minute.

## How to Cite

> Murray, Jason. *Synodikon Atlas of Councils and Synods*. University of Notre Dame, 2026. https://jasonmurrayjr-creator.github.io/synodikon-atlas/.
