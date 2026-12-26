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

## Topic filter and question analysis

The reader has a "Questions" menu. *Exam order* shows the weekly PDF as it is. *Topic-wise* shows the same questions grouped by topic, and one topic can be picked. *Question Analysis* (under Week-12 in the sidebar) counts the questions by week and topic. Direct links: `index.html?week=6&view=topics&topic=ridge` and `index.html?view=analysis&week=6`.

`source/topics.json` holds the topic list and, for every question, a stable id, one main topic and optional further topics (`also`). A question is matched by a fingerprint of its text.

A question with parts (i, ii, …) stores a topic for each part under `parts` instead. *Topic-wise* prints it under every topic it has parts of: the complete shared text once, then only the parts of that topic with their original numbers. `needs` names an earlier part of another topic that a part builds on, which is then printed too. Every part is counted once; the repeated text is never counted.

Topics stand in learning order, not by count or name: what a topic builds on comes before it. `learningOrder` of a topic gives its place in each week (`{"1": 3}` is third in Week 1), and the check stops when a week is not numbered 1, 2, 3, …. The topic menu, *All Topics* and the count tables of the analysis follow it; the charts there rank by count.

After changing a `.tex` source or a topic, run:

```sh
python3 scripts/build-topics.py --check   # every question has its topic?
python3 scripts/build-topics.py           # build (needs xelatex, pdftotext and the Python package pypdf)
```

A new or edited question makes the check stop and print its week, exam and fingerprint: add or update its entry in `source/topics.json`. The build writes `output/pdf/topics/` and `data/topics.json`, which both the filter and the analysis read, so no count is stored anywhere else. The weekly PDFs are never touched.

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

## Shared design

`styles.css`, `analysis.css`, `analysis.js`, `site.js`, `theme.js`, `moved.js` and `scripts/portal_page.py` are the same in all nine week-wise portals and follow the design of IITM Scholar Hub. Copy a change in one of them to the other portals. Scholar Hub also serves this portal at `/notes/`; this address keeps working.
