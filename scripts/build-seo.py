#!/usr/bin/env python3
"""Build crawlable study pages and metadata without a runtime/build dependency."""
import argparse
import html
import json
import re
from pathlib import Path
from urllib.parse import urlsplit
from xml.etree import ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
CONFIG = json.loads((ROOT / 'seo-config.json').read_text())
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--site-url', default=CONFIG['site_url'], help='Published HTTPS URL, including the project path')
args = parser.parse_args()
BASE = args.site_url.rstrip('/') + '/'
url = urlsplit(BASE)
if url.scheme != 'https' or not url.netloc or url.query or url.fragment:
    parser.error('--site-url must be an absolute HTTPS URL without a query or fragment')
WEEKS = CONFIG['weeks']
esc = html.escape


def schema_script(graph):
    value = json.dumps({'@context': 'https://schema.org', '@graph': graph}, ensure_ascii=False, indent=2)
    return '<script type="application/ld+json">\n' + value.replace('<', '\\u003c') + '\n</script>'


def head(title, description, path, graph, kind='website'):
    canonical = BASE + path
    image = BASE + 'assets/mlt-social.png'
    return f'''  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>{esc(title)}</title>
  <meta name="description" content="{esc(description, quote=True)}">
  <meta name="robots" content="index, follow, max-image-preview:large">
  <meta name="author" content="Shiva Yadav">
  <meta name="theme-color" content="#2563eb">
  <link rel="canonical" href="{esc(canonical, quote=True)}">
  <link rel="icon" href="assets/favicon.svg" type="image/svg+xml">
  <meta property="og:type" content="{kind}">
  <meta property="og:locale" content="en_IN">
  <meta property="og:site_name" content="IITM MLT Question Portal">
  <meta property="og:title" content="{esc(title, quote=True)}">
  <meta property="og:description" content="{esc(description, quote=True)}">
  <meta property="og:url" content="{esc(canonical, quote=True)}">
  <meta property="og:image" content="{esc(image, quote=True)}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="IITM MLT Week Wise Questions — Machine Learning Techniques, Weeks 1–12">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="{esc(title, quote=True)}">
  <meta name="twitter:description" content="{esc(description, quote=True)}">
  <meta name="twitter:image" content="{esc(image, quote=True)}">
  <meta name="twitter:image:alt" content="IITM MLT Week Wise Questions — Machine Learning Techniques, Weeks 1–12">
  <link rel="stylesheet" href="styles.css">
  {schema_script(graph)}'''


def replace_block(document, name, value):
    pattern = rf'(<!-- SEO:{name}:START -->).*?(<!-- SEO:{name}:END -->)'
    updated, n = re.subn(pattern, lambda m: m[1] + '\n' + value + '\n        ' + m[2], document, flags=re.S)
    if n != 1:
        raise ValueError(f'Expected one {name} block, found {n}')
    return updated


def week_link(w):
    return f'<a href="week-{w["id"]}.html">Week {w["id"]}: {esc(w["topic"])}</a>'


items = []
for w in WEEKS:
    i = w['id']
    source = (ROOT / f'Mlt_week_{i}_QP.tex').read_text()
    w['count'] = len(re.findall(r'\\noindent\s+\d+\.', source))
    if not w['count'] or not (ROOT / f'Mlt_week_{i}_QP.pdf').is_file():
        raise ValueError(f'Missing Week {i} source or PDF')
    items.append({'@type': 'ListItem', 'position': i, 'name': f'IITM MLT Week {i}: {w["topic"]}', 'url': BASE + f'week-{i}.html'})

home_title = 'IITM MLT Week Wise Questions & PYQs | IIT Madras BS'
home_desc = 'Practice IITM Machine Learning Techniques (MLT) with week wise questions and PYQ PDFs for Weeks 1–12. Includes answer keys for IIT Madras BS Data Science revision.'
home_graph = [
    {'@type': 'WebSite', '@id': BASE + '#website', 'url': BASE, 'name': 'IITM MLT Week Wise Questions', 'alternateName': 'Machine Learning Techniques Question Portal', 'inLanguage': 'en'},
    {'@type': 'CollectionPage', '@id': BASE + '#collection', 'url': BASE, 'name': home_title, 'description': home_desc, 'isPartOf': {'@id': BASE + '#website'}, 'mainEntity': {'@type': 'ItemList', 'numberOfItems': len(items), 'itemListElement': items}}
]

cards = []
for w in WEEKS:
    i = w['id']
    cards.append(f'''            <a class="week-card" data-week-id="{i}" href="week-{i}.html" aria-label="IITM MLT Week {i} questions: {esc(w['topic'], quote=True)}">
              <span class="week-card-left"><span class="week-index">{i:02}</span><span class="week-label">Week-{i}</span></span>
              <span class="week-card-right"><span class="card-format-tag">PDF</span><span class="week-open-arrow" aria-hidden="true">→</span></span>
            </a>''')

topic_cards = '\n'.join(f'<article class="topic-guide"><h3>{week_link(w)}</h3><p>{w["count"]} numbered questions · {esc(", ".join(w["topics"][:2]))}</p></article>' for w in WEEKS)
content = f'''<section class="study-section" aria-labelledby="study-heading">
          <h2 id="study-heading">Machine Learning Techniques: week wise practice</h2>
          <p>This MLT question bank brings together practice and previous year exam questions for students revising Machine Learning Techniques in the IIT Madras BS in Data Science and Applications. Choose a week above to open its PDF in the reader, or use the topic guides below to review what each collection covers.</p>
          <p>The PDFs include question statements, mathematical notation, datasets, graphs where required and answer keys. Try each question before checking the supplied answer. Comprehension questions may contain multiple subquestions, so the counts below refer to the numbered question groups.</p>
          <div class="topic-grid">{topic_cards}</div>
        </section>
        <section class="study-section" aria-labelledby="faq-heading">
          <h2 id="faq-heading">About the IITM MLT question PDFs</h2>
          <details><summary>What does MLT stand for?</summary><p>MLT stands for Machine Learning Techniques. This portal provides week wise study questions for students in the IIT Madras BS in Data Science and Applications program.</p></details>
          <details><summary>Which weeks are available?</summary><p>All twelve weeks are available, from PCA and kernel methods to regression, classification, support vector machines and neural networks. Each week has a topic guide and a PDF that you can read or download.</p></details>
          <details><summary>Do the PDFs include answers and graphs?</summary><p>The collections include answer keys and preserve the diagrams, graphs and tables needed for the questions. Answer keys are supplied for revision; they are not full worked solutions.</p></details>
          <details><summary>Is this an official IIT Madras website?</summary><p>No. Shiva curates this unofficial student-created resource for study and revision. It is not affiliated with IIT Madras. Use your course materials for the current syllabus and assessment instructions.</p></details>
        </section>'''

home = (ROOT / 'index.html').read_text()
for name, value in [('HEAD', head(home_title, home_desc, '', home_graph)), ('CARDS', '\n'.join(cards)), ('CONTENT', content)]:
    home = replace_block(home, name, value)
(ROOT / 'index.html').write_text(home)

for w in WEEKS:
    i = w['id']
    path = f'week-{i}.html'
    title = f'IITM MLT Week {i} Questions | {w["topic"]}'
    desc = f'Practice IITM MLT Week {i}: {w["topic"]}. Browse {w["count"]} numbered questions with answer keys, topic guidance and a downloadable Machine Learning Techniques PDF.'
    graph = [
        {'@type': 'LearningResource', '@id': BASE + path + '#resource', 'url': BASE + path, 'name': title, 'description': desc, 'inLanguage': 'en', 'learningResourceType': 'Question bank', 'educationalUse': 'Practice and revision', 'isAccessibleForFree': True, 'about': [{'@type': 'Thing', 'name': t} for t in w['topics']], 'author': {'@type': 'Person', 'name': 'Shiva Yadav'}, 'audience': {'@type': 'EducationalAudience', 'educationalRole': 'student'}, 'encoding': {'@type': 'MediaObject', 'contentUrl': BASE + f'Mlt_week_{i}_QP.pdf', 'encodingFormat': 'application/pdf'}},
        {'@type': 'BreadcrumbList', 'itemListElement': [{'@type': 'ListItem', 'position': 1, 'name': 'IITM MLT Week Wise Questions', 'item': BASE}, {'@type': 'ListItem', 'position': 2, 'name': f'Week {i}: {w["topic"]}', 'item': BASE + path}]}
    ]
    topics = ''.join(f'<li>{esc(t)}</li>' for t in w['topics'])
    guide = ''.join(f'<li>{esc(t)}</li>' for t in w['guide'])
    navigation = ' · '.join(week_link(v) for v in WEEKS)
    prev = f'<a href="week-{i-1}.html">← Week {i-1}</a>' if i > 1 else '<a href="index.html">← All weeks</a>'
    next_ = f'<a href="week-{i+1}.html">Week {i+1} →</a>' if i < 12 else '<a href="index.html">All weeks →</a>'
    document = f'''<!DOCTYPE html>
<html lang="en">
<head>
{head(title, desc, path, graph, 'article')}
</head>
<body>
  <a class="skip-link" href="#week-content">Skip to week questions</a>
  <header class="top-header">
    <div class="brand-section"><span class="brand-badge">IIT Madras</span><div class="brand-title">MLT <span>Question Portal</span></div></div>
    <a class="btn-minimal" href="index.html">All Weeks</a>
  </header>
  <main id="week-content" class="week-page">
    <nav class="breadcrumbs" aria-label="Breadcrumb"><a href="index.html">IITM MLT questions</a> / Week {i}</nav>
    <div class="gallery-header">
      <div class="gallery-eyebrow">Machine Learning Techniques · IIT Madras BS</div>
      <h1 class="gallery-title">IITM MLT Week {i} Questions</h1>
      <p class="gallery-subtitle">{esc(w['topic'])}</p>
      <p class="resource-meta">{w['count']} numbered question groups · PDF with answer keys · Free to read and download</p>
    </div>
    <section class="study-section" aria-labelledby="question-heading">
      <h2 id="question-heading">Week {i} question PDF</h2>
      <p>{esc(w['summary'])}</p>
      <div class="resource-actions">
        <a class="btn-primary" href="index.html?week={i}">Read Week {i} questions</a>
        <a class="btn-minimal" href="Mlt_week_{i}_QP.pdf" download>Download Week {i} PDF</a>
        <a class="btn-minimal" href="Mlt_week_{i}_QP.pdf" target="_blank" rel="noopener">Open PDF in new tab</a>
      </div>
      <p>The complete question statements, options, numerical data and any supporting graphs or tables are in the PDF. Numbered comprehension questions can include several subquestions. Answer keys are included for checking your attempt; these are not full worked solutions.</p>
    </section>
    <section class="study-section" aria-labelledby="topics-heading">
      <h2 id="topics-heading">Topics covered in this collection</h2>
      <ul class="revision-list">{topics}</ul>
    </section>
    <section class="study-section" aria-labelledby="revision-heading">
      <h2 id="revision-heading">How to approach these questions</h2>
      <ul class="revision-list">{guide}</ul>
      <p>Attempt the questions using the assumptions and notation stated in each problem. For short-answer questions, round only at the final step to the requested precision. Check the provided key after solving and revisit the relevant concept when an answer differs.</p>
    </section>
    <nav class="week-pagination" aria-label="Adjacent weeks">{prev}<a href="index.html">All 12 weeks</a>{next_}</nav>
    <nav class="study-section" aria-label="All week topic guides"><h2>More MLT week wise questions</h2><p>{navigation}</p></nav>
    <footer class="gallery-footer">
      <p class="footer-disclaimer-text">Curated by <a href="https://shiva-yadav-ds.vercel.app/" rel="noopener">Shiva (25f1000035)</a>. Unofficial student-created resource for study and revision. Not affiliated with IIT Madras.</p>
    </footer>
  </main>
</body>
</html>
'''
    (ROOT / path).write_text(document)

ns = 'http://www.sitemaps.org/schemas/sitemap/0.9'
ET.register_namespace('', ns)
sitemap = ET.Element(f'{{{ns}}}urlset')
paths = [''] + [f'week-{w["id"]}.html' for w in WEEKS] + [f'Mlt_week_{w["id"]}_QP.pdf' for w in WEEKS]
for path in paths:
    entry = ET.SubElement(sitemap, f'{{{ns}}}url')
    ET.SubElement(entry, f'{{{ns}}}loc').text = BASE + path
ET.indent(sitemap)
ET.ElementTree(sitemap).write(ROOT / 'sitemap.xml', encoding='utf-8', xml_declaration=True)
(ROOT / 'robots.txt').write_text(f'# Crawlers read robots.txt at the HOST ROOT, not a project subdirectory.\n# For GitHub project Pages, submit this sitemap directly in Search Console.\nUser-agent: *\nAllow: /\n\nSitemap: {BASE}sitemap.xml\n')
print(f'Generated homepage metadata, 12 week pages and 25 sitemap entries for {BASE}')
