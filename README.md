# IITM MLT Week Wise Questions

An unofficial, student-created Machine Learning Techniques question portal for the IIT Madras BS in Data Science and Applications. Includes question PDFs and answer keys for Weeks 1–12, an interactive PDF reader, and individual topic guides.

Live site: https://shiva-yadav-ds.github.io/MLT_weekwise_questions/

## SEO and content updates

The homepage keeps the simple week grid and original footer, with SEO metadata in the document head. Its static week links work without JavaScript. Topic guides remain on separate week pages; no extra topic cards, revision paragraphs or FAQs are added to the homepage. Each `week-N.html` has its own topic summary, revision guidance, title, description, canonical URL, social preview, LearningResource schema and breadcrumb schema. `sitemap.xml` lists the homepage, twelve guides and twelve PDFs. The existing reader remains available at `index.html?week=N`; its canonical points to the homepage because these URLs share the same application HTML.

LaTeX sources are in `source/tex`, generated PDFs are in `output/pdf`, and question figures are in `assets/questions`. Edit `seo-config.json` to update the live URL or week descriptions. After changing the numbered questions in a `.tex` source, run:

```sh
python3 scripts/build-seo.py
```

The generator requires only Python's standard library and refreshes question counts from the source files. Commit the generated HTML and sitemap along with content updates: GitHub Pages does not need a Python build step.

If the domain changes, update `site_url` in the config and regenerate. For a one-off preview on a different URL:

```sh
python3 scripts/build-seo.py --site-url https://your-domain.example/
```

Keep only the preferred live domain indexed; use redirects from an old domain when your host supports them. Do not change the deployment URL just to gain rankings.

## Publish and indexing

1. Publish the updated files through the repository's existing GitHub Pages setup.
2. In [Google Search Console](https://search.google.com/search-console/), add a **URL-prefix property** for `https://shiva-yadav-ds.github.io/MLT_weekwise_questions/`. Follow the offered verification method; an HTML verification file can be published at this project's root. No verification token is included in this repository.
3. Submit `https://shiva-yadav-ds.github.io/MLT_weekwise_questions/sitemap.xml` and inspect the homepage plus a week page after deployment. Request indexing if needed.
4. Track impressions, clicks and indexed pages before making further SEO changes. Indexing and ranking depend on the search engine and are not guaranteed.

**GitHub project Pages and robots.txt:** search engines read robots directives at `https://shiva-yadav-ds.github.io/robots.txt`, not at the project's `/MLT_weekwise_questions/robots.txt`. The included file is useful if the site is later hosted at a domain root. For this project URL, submit the sitemap directly in Search Console. If you manage a `shiva-yadav-ds.github.io` user-site repository, its root robots.txt can also reference this project's sitemap.

## Local preview

```sh
python3 -m http.server 8000
```

Open http://localhost:8000/ to check the homepage, week guides and PDF reader. No external fonts or runtime libraries are required.

Curated by Shiva (25f1000035). This resource is not affiliated with IIT Madras.
