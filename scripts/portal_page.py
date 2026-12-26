"""The page parts that all nine week-wise portals share: header, course menu, week list, week pages and footer.

scripts/build-seo.py calls these. The same file is used in every portal, so copy a change to the others too.
"""
import html
import re
from urllib.parse import quote

esc = html.escape
HUB = 'https://iitm-scholar-hub.pages.dev/'
HOST = 'https://shiva-yadav-ds.github.io/'
STYLE_VERSION = 'hub-4'
SUPPORT = 'scholarhubdssupport@gmail.com'
# the page with the syllabus, notes and videos of each course on Scholar Hub
COURSE_PAGE = {'MLT': 'mlt', 'MLP': 'mlp', 'BDM': 'bdm', 'BA': 'ba', 'GenAI': 'gen-ai', 'Java': 'java',
               'MAD-1': 'mad-1', 'MAD-2': 'mad-2', 'SC': 'system-commands'}

# (short name, course, address, who runs it when it is not one of these portals)
COURSES = [
    ('MLT', 'Machine Learning Techniques', HOST + 'MLT_weekwise_questions/', ''),
    ('MLP', 'Machine Learning Practice', HOST + 'MLP-WeekWise-Pyqs/', ''),
    ('BDM', 'Business Data Management', HOST + 'BDM-WeekWise-Pyqs/', ''),
    ('BA', 'Business Analytics', HOST + 'WeekWise-BusinessAnalytics-Questions/', ''),
    ('GenAI', 'Intro to DL & GenAI', HOST + 'intro-dl-and-genai-WeekWise-Pyq/', ''),
    ('Java', 'Programming Concepts Using Java', HOST + 'Java-WeekWise-Pyqs/', ''),
    ('MAD-1', 'Application Development-1', HOST + 'Mad-1-WeekWise-Pyqs/', ''),
    ('MAD-2', 'Application Development-2', HOST + 'MAD-2-WeekWise-Pyq/', ''),
    ('SC', 'System Commands', HOST + 'System-Commands-WeekWise-Pyqs/', ''),
    ('MLF', 'Machine Learning Foundations', 'https://23f3004032.github.io/MLF/', 'by 23f3004032'),
    ('DBMS', 'Database Management Systems', 'https://drive.google.com/drive/folders/16rXtil7VPZmqKIHI9Njrr5WKjwjy8Cyd', 'by Preethy, on Google Drive'),
]


def together(text):
    """Keeps words like K-means on one line."""
    return re.sub(r'\b\w-\w+', lambda m: f'<span class="nowrap">{m[0]}</span>', esc(text))


def icon(paths, size=16):
    return (f'<svg width="{size}" height="{size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" '
            f'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{paths}</svg>')


CHEVRON = icon('<path d="m6 9 6 6 6-6"/>')
RIGHT = icon('<path d="m9 18 6-6-6-6"/>')
CHART = icon('<path d="M3 3v18h18"/><path d="M8 17v-5"/><path d="M13 17V8"/><path d="M18 17V5"/>')
CAP = icon('<path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z"/>'
           '<path d="M22 10v6"/><path d="M6 12.5V16a6 3 0 0 0 12 0v-3.500"/>', 24)
MOON = icon('<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9"/>', 18)
SUN = icon('<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.930 4.930 1.410 1.410"/><path d="m17.660 17.660 1.410 1.410"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.340 17.660-1.410 1.410"/><path d="m19.070 4.930-1.410 1.410"/>', 18)
FIND = icon('<circle cx="11" cy="11" r="8"/><path d="m21 21-4.300-4.300"/>', 18)


def style_links():
    """Inter is served from this site; the stylesheet names it."""
    return (f'<script src="theme.js?v={STYLE_VERSION}"></script>\n'
            '  <link rel="preload" href="assets/fonts/inter-latin-variable.woff2" as="font" type="font/woff2" crossorigin>\n'
            f'  <link rel="stylesheet" href="styles.css?v={STYLE_VERSION}">\n'
            f'  <script src="site.js?v={STYLE_VERSION}" defer></script>\n'
            f'  <script src="moved.js?v={STYLE_VERSION}" async></script>')


def site_header(short):
    def item(code, name, address, by):
        if code == short:
            return f'<li><a class="menu-link" href="index.html" aria-current="true">{esc(name)}</a></li>'
        outside = f'<span class="menu-by">{esc(by)}</span>' if by else ''
        tab = ' target="_blank" rel="noopener"' if by else ''
        return f'<li><a class="subject-link" href="{address}"{tab}>{esc(name)}{outside}</a></li>'
    courses = '\n          '.join(item(*c) for c in COURSES)
    shown = next(code for code, *_ in COURSES if code == short)
    return f'''<header class="site-header">
    <div class="shell site-header-row">
      <a class="site-brand" href="{HUB}" aria-label="Scholar Hub, home">{CAP}<span>Scholar Hub</span></a>
      <nav class="site-nav" aria-label="Main">
        <a href="{HUB}#weekwise-pyqs" class="is-current">PYQs</a>
        <a href="{HUB}course-resources">Courses</a>
        <details class="menu" data-menu><summary>Calculators {CHEVRON}</summary>
          <ul>
            <li><a href="{HUB}grade-calculator">Grade Calculator</a></li>
            <li><a href="{HUB}cgpa-calculator">CGPA Calculator</a></li>
            <li><a href="{HUB}endterm-marks-predictor">End-Term Marks Predictor</a></li>
          </ul>
        </details>
        <details class="menu" data-menu><summary>Career {CHEVRON}</summary>
          <ul>
            <li><a href="{HUB}resume-generator">Resume Generator</a></li>
            <li><a href="{HUB}roadmaps">Career Roadmaps</a></li>
          </ul>
        </details>
      </nav>
      <a class="site-search" href="{HUB}#search" aria-label="Search Scholar Hub">{FIND}</a>
      <button class="site-search theme-toggle" type="button" data-theme-toggle aria-label="Dark mode">{MOON}{SUN}</button>
      <details class="menu course-menu" data-menu><summary><span class="sr-only">Change course, now </span>{shown} {CHEVRON}</summary>
        <ul aria-label="Week-wise courses">
          {courses}
        </ul>
      </details>
    </div>
  </header>'''


def breadcrumbs(short, week=''):
    here = (f'<li><a href="index.html">{short}</a></li>\n        <li aria-current="page">{esc(week)}</li>' if week
            else f'<li aria-current="page">{short}</li>')
    return f'''<nav class="crumbs" aria-label="Breadcrumb">
      <ol>
        <li><a href="{HUB}">Home</a></li>
        <li><a href="{HUB}#weekwise-pyqs">Week-wise PYQs</a></li>
        {here}
      </ol>
    </nav>'''


def site_footer():
    return f'''<footer class="site-footer">
    <div class="shell">
      <nav aria-label="Scholar Hub">
        <a href="{HUB}#weekwise-pyqs">Week-wise PYQs</a>
        <a href="{HUB}course-resources">Courses</a>
        <a href="{HUB}grade-calculator">Grade Calculator</a>
        <a href="{HUB}cgpa-calculator">CGPA Calculator</a>
        <a href="{HUB}endterm-marks-predictor">End-Term Marks Predictor</a>
        <a href="{HUB}resume-generator">Resume Generator</a>
        <a href="{HUB}roadmaps">Career Roadmaps</a>
      </nav>
      <p>Curated by Shiva (25f1000035): <a href="https://shiva-yadav-ds.vercel.app/" target="_blank" rel="noopener">Portfolio</a>, <a href="https://github.com/shiva-yadav-ds" target="_blank" rel="noopener">GitHub</a>, <a href="https://www.linkedin.com/in/shiva-yadav-4043912b9/" target="_blank" rel="noopener">LinkedIn</a></p>
      <p>Unofficial student-created resource for study and revision. Not affiliated with IIT Madras.</p>
    </div>
  </footer>'''


def week_rows(weeks):
    """weeks: dicts with id, label ("Week 1"), topic and count ("55 questions")."""
    return '\n'.join(f'''            <li class="week-item"><a class="week-row" data-week-id="{w['id']}" href="index.html?week={w['id']}">
              <span class="week-row-name">{esc(w['label'])}</span><span class="week-row-topic">{esc(w['topic'])}</span><span class="week-row-count">{esc(w['count'])}</span>{RIGHT}
            </a><a class="week-tips" href="week-{w['id']}.html">Topics and tips<span class="sr-only"> for {esc(w['label'])}</span></a></li>''' for w in weeks)


def course_page_link(short, text):
    return f'<a class="text-link" href="{HUB}course-resources/{COURSE_PAGE[short]}">{esc(text)}</a>'


def report_link(short, label):
    """Opens an email that already names the course and the week."""
    subject = quote(f'Mistake in {short} {label} questions')
    body = quote('Question number or exam date:\n\nWhat is wrong:\n')
    return f'<a class="text-link" href="mailto:{SUPPORT}?subject={subject}&amp;body={body}">Report a mistake</a>'


def week_page(short, course, week, weeks, meta, summary, pdf, note, topics, guide, approach):
    """The body of week-N.html. week is one of weeks, dicts with id, label and topic."""
    at = [w['id'] for w in weeks].index(week['id'])
    label, topic = week['label'], week['topic']

    def step(w, kind, word):
        return (f'<a class="step step-{kind}" rel="{kind}" href="week-{w["id"]}.html"><span>{word}</span>'
                f'<strong>{esc(w["label"])}: {esc(w["topic"])}</strong></a>')
    steps = ''.join([step(weeks[at - 1], 'prev', 'Previous') if at else '',
                     step(weeks[at + 1], 'next', 'Next') if at + 1 < len(weeks) else ''])
    current = ' aria-current="page"'
    others = '\n          '.join(
        f'<li><a href="week-{w["id"]}.html"{current if w is week else ""}>{esc(w["label"])}: {esc(w["topic"])}</a></li>' for w in weeks)
    covered = '' if topics == [topic] else f'''
      <section aria-labelledby="topics-heading">
        <h2 id="topics-heading">Topics covered</h2>
        <ul class="plain-list">{''.join(f'<li>{esc(t)}</li>' for t in topics)}</ul>
      </section>'''
    return f'''<body>
  <a class="skip-link" href="#week-content">Skip to week questions</a>
  {site_header(short)}
  <main id="week-content" class="shell week-page">
    {breadcrumbs(short, label)}
    <article>
      <p class="course-line">{esc(course)}</p>
      <h1>{esc(label)}: {together(topic)}</h1>
      <p class="resource-meta">{meta}</p>
      <div class="actions">
        <a class="button button-primary" href="index.html?week={week['id']}">Read questions</a>
        <a class="button" href="{pdf}" download>Download PDF</a>
        <a class="text-link" href="{pdf}" target="_blank" rel="noopener">Open PDF in new tab</a>
      </div>
      <p>{esc(summary)}</p>{covered}
      <section aria-labelledby="revision-heading">
        <h2 id="revision-heading">How to approach these questions</h2>
        <ul class="plain-list">{''.join(f'<li>{esc(t)}</li>' for t in guide)}</ul>
        <p>{esc(approach)}</p>
      </section>
      <section aria-labelledby="pdf-heading">
        <h2 id="pdf-heading">What is in the PDF</h2>
        <p>{esc(note)}</p>
      </section>
      <nav class="steps" aria-label="Previous and next week">{steps}</nav>
    </article>
    <nav class="other-weeks" aria-labelledby="weeks-heading">
      <h2 id="weeks-heading">{short} weeks</h2>
      <ol>
          {others}
      </ol>
      <a class="text-link" href="index.html?view=analysis&amp;week={week['id']}">{esc(label)} question analysis</a>
      {course_page_link(short, f'{short} syllabus and notes')}
      {report_link(short, label)}
    </nav>
  </main>
  {site_footer()}
</body>
</html>
'''
