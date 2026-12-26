/**
 * IIT Madras BS Degree — MLT Week-wise Question Portal
 * Minimal, Fast, Multi-Device Responsive
 */

const WEEKS_DATA = [
  { id: 1, name: "Week-1", pdf: "output/pdf/Mlt_week_1_QP.pdf", size: "396 KB" },
  { id: 2, name: "Week-2", pdf: "output/pdf/Mlt_week_2_QP.pdf", size: "162 KB" },
  { id: 3, name: "Week-3", pdf: "output/pdf/Mlt_week_3_QP.pdf", size: "2 MB" },
  { id: 4, name: "Week-4", pdf: "output/pdf/Mlt_week_4_QP.pdf", size: "253 KB" },
  { id: 5, name: "Week-5", pdf: "output/pdf/Mlt_week_5_QP.pdf", size: "211 KB" },
  { id: 6, name: "Week-6", pdf: "output/pdf/Mlt_week_6_QP.pdf", size: "274 KB" },
  { id: 7, name: "Week-7", pdf: "output/pdf/Mlt_week_7_QP.pdf", size: "766 KB" },
  { id: 8, name: "Week-8", pdf: "output/pdf/Mlt_week_8_QP.pdf", size: "229 KB" },
  { id: 9, name: "Week-9", pdf: "output/pdf/Mlt_week_9_QP.pdf", size: "421 KB" },
  { id: 10, name: "Week-10", pdf: "output/pdf/Mlt_week_10_QP.pdf", size: "828 KB" },
  { id: 11, name: "Week-11", pdf: "output/pdf/Mlt_week_11_QP.pdf", size: "101 KB" },
  { id: 12, name: "Week-12", pdf: "output/pdf/Mlt_week_12_QP.pdf", size: "251 KB" }
];
const PDF_VERSION = "b6b6eb385a05";
const pdfUrl = week => `${week.pdf}?v=${PDF_VERSION}`;
const ANALYSIS_VERSION = "4";
const ANALYSIS_ICON = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3v18h18"/><path d="M8 17v-5"/><path d="M13 17V8"/><path d="M18 17V5"/></svg>`;
const COURSE = "MLT";
const WEEKS_CLOSED = "mlt-weeks-closed";      // the week list beside the reader, on wide screens
const weeksWereClosed = () => { try { return localStorage.getItem(WEEKS_CLOSED) === "1"; } catch { return false; } };
const weekLabel = week => week.name.replace("-", " ");      // "Week 3"

// App State
let currentWeekId = null;
let isDrawerCollapsed = false;
let readerView = { view: "", topic: "" };   // how the reader shows its week: "" is the exam order, "topics" is topic-wise
const isSmall = () => window.innerWidth <= 768;  // the weeks open over the page there
let readerWeekId = null;                    // the week in the reader, also while the analysis covers it

// DOM Elements
const appViewport = document.getElementById("appViewport");
const centerGallery = document.getElementById("centerGallery");
const splitView = document.getElementById("splitView");
const leftDrawer = document.getElementById("leftDrawer");
const weeksGrid = document.getElementById("weeksGrid");
const drawerWeeksList = document.getElementById("drawerWeeksList");
const collapsedRailItems = document.getElementById("collapsedRailItems");
const rightStage = document.getElementById("rightStage");

const pdfFrame = document.getElementById("pdfFrame");

/**
 * PDF loading: the page downloads the PDF itself so it can show real progress
 * (MB and %), offers Open/Download if the connection is slow, keeps the last few
 * opened weeks in memory so switching back is instant, and shows Open/Download
 * buttons on browsers that cannot display PDFs inside a page (most Android phones).
 * The PDF bytes are passed to the browser's viewer unchanged.
 */
const pdfContainer = document.getElementById("pdfContainer");
const resolvePdf = week => (typeof pdfUrl === "function" ? pdfUrl(week) : week.pdf);
const canShowPdfInline = navigator.pdfViewerEnabled !== false;
const SLOW_PDF_MS = 6000;
const PDF_MEMORY_LIMIT = 3;
const pdfMemory = new Map(); // PDF url -> object URL of the downloaded file
let pdfSlowTimer = null;
let pdfAbort = null;

// Scratch-to-reveal reader (scratch.html): answers stay covered until scratched.
// Set to false to go back to the browser's own PDF viewer.
const USE_SCRATCH_READER = true;
document.body.classList.toggle("reader-on", USE_SCRATCH_READER); // the reader has its own bar

const pdfStatus = document.createElement("div");
pdfStatus.className = "pdf-status";
pdfStatus.hidden = true;
pdfStatus.setAttribute("role", "status");
pdfStatus.setAttribute("aria-live", "polite");
pdfContainer?.appendChild(pdfStatus);

const mb = bytes => (bytes / 1048576).toFixed(bytes < 10485760 ? 1 : 0);

function renderPdfStatus(week, mode) {
  const url = resolvePdf(week);
  const size = week.size ? ` <span class="pdf-status-size">${week.size}</span>` : "";
  const hint = {
    loading: "Large files can take a little while on slow internet.",
    slow: "Slow connection? Open or download the PDF instead. It keeps loading here too.",
    external: "Your browser can't show PDFs inside the page. Open or download it instead."
  }[mode];
  pdfStatus.className = `pdf-status pdf-status--${mode}`;
  pdfStatus.innerHTML = `
    <p class="pdf-status-title">${mode === "external" ? `Week-${week.id} PDF` : `Loading Week-${week.id}`}${size}</p>
    ${mode === "external" ? "" : `
      <div class="pdf-progress" aria-hidden="true"><span class="pdf-progress-bar"></span></div>
      <p class="pdf-progress-text">Starting download…</p>`}
    <p class="pdf-status-hint">${hint}</p>
    ${mode === "loading" ? "" : `
      <div class="pdf-status-actions">
        <a class="button button-primary" href="${url}" target="_blank" rel="noopener">Open PDF</a>
        <a class="button" href="${url}" download="${week.pdf.split("/").pop()}">Download</a>
      </div>`}`;
  pdfStatus.hidden = false;
}

function updatePdfProgress(received, total) {
  const bar = pdfStatus.querySelector(".pdf-progress-bar");
  const text = pdfStatus.querySelector(".pdf-progress-text");
  if (!bar || !text) return;
  if (total > 0) {
    const pct = Math.min(99, Math.floor((received / total) * 100));
    bar.style.width = `${pct}%`;
    text.textContent = `${mb(received)} / ${mb(total)} MB · ${pct}%`;
  } else {
    pdfStatus.querySelector(".pdf-progress")?.classList.add("is-indeterminate");
    text.textContent = `${mb(received)} MB downloaded`;
  }
}

function hidePdfStatus() {
  clearTimeout(pdfSlowTimer);
  pdfStatus.hidden = true;
}

function rememberPdf(url, objectUrl) {
  pdfMemory.set(url, objectUrl);
  while (pdfMemory.size > PDF_MEMORY_LIMIT) {
    const [oldUrl, oldObject] = pdfMemory.entries().next().value;
    pdfMemory.delete(oldUrl);
    URL.revokeObjectURL(oldObject);
  }
}

function readerUrlFor(weekId) {
  const { view, topic } = readerView;
  return `scratch.html?week=${weekId}&v=${PDF_VERSION}${view ? `&view=${view}` : ""}${topic ? `&topic=${topic}` : ""}`;
}

// The reader reports here when its filter changes, so that the next week opens in the same view
function readerChanged(view, topic) {
  readerView = { view, topic };
  if (!readerWeekId) return;
  pdfFrame.dataset.src = readerUrlFor(readerWeekId);
  setAddress(weekAddress(readerWeekId), true);
}

// The frame moves without adding steps to the browser's history, so Back goes to the last page of this site.
function openFrame(address) {
  if (pdfFrame.contentWindow) pdfFrame.contentWindow.location.replace(address);
  else pdfFrame.src = address;
}

async function loadPdf(week) {
  clearTimeout(pdfSlowTimer);
  pdfAbort?.abort();
  const url = resolvePdf(week);

  if (USE_SCRATCH_READER) {
    const readerUrl = readerUrlFor(week.id);
    hidePdfStatus();
    pdfFrame.hidden = false;
    if (pdfFrame.dataset.src === readerUrl) return; // this week is already open
    pdfFrame.dataset.src = readerUrl;
    openFrame(readerUrl);
    return;
  }

  if (!canShowPdfInline) {
    pdfFrame.removeAttribute("src");
    delete pdfFrame.dataset.src;
    pdfFrame.hidden = true;
    renderPdfStatus(week, "external");
    return;
  }

  if (pdfFrame.dataset.src === url) return; // this week is already open
  pdfFrame.dataset.src = url;
  pdfFrame.hidden = false;

  const show = objectUrl => {
    if (pdfFrame.dataset.src !== url) return; // the user moved to another week meanwhile
    pdfFrame.src = `${objectUrl}#view=FitH&toolbar=1`;
    hidePdfStatus();
  };

  if (pdfMemory.has(url)) {
    // move to the most-recent end, then show instantly
    const objectUrl = pdfMemory.get(url);
    pdfMemory.delete(url);
    pdfMemory.set(url, objectUrl);
    show(objectUrl);
    return;
  }

  pdfFrame.removeAttribute("src"); // don't leave the previous week visible under the loader
  renderPdfStatus(week, "loading");
  let received = 0;
  let total = 0;
  pdfSlowTimer = setTimeout(() => {
    renderPdfStatus(week, "slow");
    updatePdfProgress(received, total);
  }, SLOW_PDF_MS);

  const controller = new AbortController();
  pdfAbort = controller;
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok || !response.body) throw new Error(`HTTP ${response.status}`);
    total = Number(response.headers.get("content-length")) || 0;
    const reader = response.body.getReader();
    const chunks = [];
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      received += value.length;
      updatePdfProgress(received, total);
    }
    const objectUrl = URL.createObjectURL(new Blob(chunks, { type: "application/pdf" }));
    rememberPdf(url, objectUrl);
    show(objectUrl);
  } catch (error) {
    if (controller.signal.aborted) return;
    // Fall back to letting the browser load the file directly.
    if (pdfFrame.dataset.src === url) {
      pdfFrame.src = `${url}#view=FitH&toolbar=1`;
      hidePdfStatus();
    }
  }
}

function stopPdfLoading() {
  pdfAbort?.abort();
  hidePdfStatus();
}
const currentWeekTitle = document.getElementById("currentWeekTitle");

const btnCollapseDrawer = document.getElementById("btnCollapseDrawer");
const btnPdfHome = document.getElementById("btnPdfHome");

const btnDownloadPdf = document.getElementById("btnDownloadPdf");
const btnFullscreenPdf = document.getElementById("btnFullscreenPdf");

/**
 * Initialize Portal
 */
function init() {
  // The links in the HTML say index.html?week=3, and one may be clicked before this file is here: the address stays ./?week=3
  const address = window.location.href, clean = address.replace(/^(https?:[^?#]*\/)index\.html(?=[?#]|$)/, "$1");
  if (clean !== address) window.history.replaceState(null, "", clean);

  renderCenterGallery();
  renderDrawerWeeksList();
  renderCollapsedRail();
  attachEventListeners();

  showContinue();
  followAddress();
  window.addEventListener("popstate", followAddress);
}

/**
 * The way back to the page that was read last. The reader keeps it in this browser.
 */
function showContinue() {
  const line = document.getElementById("continueReading");
  let place = null;
  try { place = JSON.parse(localStorage.getItem("mlt-reading")); } catch { /* storage is off, or the value is broken */ }
  const week = WEEKS_DATA.find(w => w.id === place?.week);
  line.hidden = !week;
  if (!week) return;
  const link = document.createElement("a");
  const topic = place.view === "topics" && /^[a-z0-9-]+$/.test(place.topic ?? "") ? place.topic : "";
  link.href = `?week=${week.id}${place.view === "topics" ? "&view=topics" : ""}${topic ? `&topic=${topic}` : ""}`;
  link.className = "text-link";
  link.textContent = `Continue ${weekLabel(week)}${place.view === "topics" ? ", topic-wise" : ""}${place.page > 1 ? `, page ${Number(place.page)}` : ""}`;
  line.replaceChildren("You were reading here. ", link);
}

/**
 * The address says what is open (?week=3, ?week=3&view=topics&topic=ID, ?view=analysis), so
 * reload, bookmarks and the Back button work.
 */
let following = false;                      // the address was changed by the browser: do not change it again
function setAddress(query, replace = false) {
  if (following || !window.history?.pushState || query === window.location.search) return;
  window.history[replace ? "replaceState" : "pushState"](null, "", window.location.pathname + query);
}

function weekAddress(weekId) {
  const { view, topic } = readerView;
  return `?week=${weekId}${view ? `&view=${view}` : ""}${topic ? `&topic=${topic}` : ""}`;
}

function followAddress() {
  const params = new URLSearchParams(window.location.search);
  const weekParam = params.get("week"), weekId = parseInt(weekParam, 10);
  following = true;
  if (params.get("view") === "analysis") {
    openAnalysis(weekParam);
  } else if (WEEKS_DATA.some(w => w.id === weekId)) {
    const topic = params.get("topic") ?? "";
    selectWeek(weekId, params.get("view") === "topics" ? { view: "topics", topic: /^[a-z0-9-]+$/.test(topic) ? topic : "" } : { view: "", topic: "" });
  } else if (currentWeekId || !analysisView.hidden) {
    returnToCenter();
  }
  following = false;
}

/**
 * The week rows are links in the HTML, so they work without JavaScript. Here they open the reader directly.
 */
function renderCenterGallery() {
  const plain = event => !(event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey);
  document.querySelectorAll("[data-open-analysis]").forEach(link => link.addEventListener("click", event => {
    if (!plain(event)) return;
    event.preventDefault();
    openAnalysis(0);
  }));
  weeksGrid.querySelectorAll("a[data-week-id]").forEach(card => {
    card.addEventListener("click", event => {
      // Preserve normal new-tab behavior and the dedicated week overview URL.
      if (!plain(event)) return;
      event.preventDefault();
      selectWeek(Number(card.dataset.weekId));
    });
  });
}

/**
 * The week list beside the reader
 */
function renderDrawerWeeksList() {
  const topics = new Map([...weeksGrid.querySelectorAll("a[data-week-id]")].map(row => [Number(row.dataset.weekId), row.querySelector(".week-row-topic").textContent]));
  drawerWeeksList.innerHTML = "";

  const analysisBtn = document.createElement("button");
  analysisBtn.className = "week-nav-btn";
  analysisBtn.setAttribute("type", "button");
  analysisBtn.setAttribute("data-nav-analysis", "");
  analysisBtn.innerHTML = `${ANALYSIS_ICON}Question Analysis`;
  analysisBtn.addEventListener("click", () => { openAnalysis(); if (isSmall()) toggleDrawer(true); });
  drawerWeeksList.appendChild(analysisBtn);

  WEEKS_DATA.forEach(week => {
    const item = document.createElement("div");
    const btn = document.createElement("button");
    btn.className = "week-nav-btn";
    btn.setAttribute("type", "button");
    btn.setAttribute("data-nav-week-id", week.id);
    btn.innerHTML = `<b>${weekLabel(week)}</b><span></span>`;
    if (topics.has(week.id)) btn.querySelector("span").textContent = topics.get(week.id);
    btn.addEventListener("click", () => {
      selectWeek(week.id);
      if (isSmall()) toggleDrawer(true);
    });
    item.appendChild(btn);
    const about = document.createElement("a");
    about.className = "text-link week-about";
    about.href = `week-${week.id}.html`;
    about.textContent = "Topics and tips";
    item.appendChild(about);
    drawerWeeksList.appendChild(item);
  });
}

/**
 * The slim rail that stays when the week list is closed on a wide screen
 */
function renderCollapsedRail() {
  collapsedRailItems.innerHTML = "";

  const expandBtn = document.createElement("button");
  expandBtn.className = "rail-btn";
  expandBtn.id = "btnExpandDrawer";
  expandBtn.title = "Open the week list";
  expandBtn.setAttribute("type", "button");
  expandBtn.setAttribute("aria-label", "Open the week list");
  expandBtn.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/><path d="m13 9 3 3-3 3"/></svg>`;
  expandBtn.addEventListener("click", () => { toggleDrawer(false); btnCollapseDrawer.focus(); });
  collapsedRailItems.appendChild(expandBtn);

  const divider = document.createElement("div");
  divider.className = "rail-divider";
  collapsedRailItems.appendChild(divider);

  WEEKS_DATA.forEach(week => {
    const btn = document.createElement("button");
    btn.className = "rail-btn";
    btn.setAttribute("type", "button");
    btn.setAttribute("data-rail-week-id", week.id);
    btn.setAttribute("aria-label", weekLabel(week));
    btn.title = weekLabel(week);
    btn.textContent = weekLabel(week).startsWith("Week ") ? `W${week.id}` : "Old";
    btn.addEventListener("click", () => selectWeek(week.id));
    collapsedRailItems.appendChild(btn);
  });

  const analysisBtn = document.createElement("button");
  analysisBtn.className = "rail-btn";
  analysisBtn.setAttribute("type", "button");
  analysisBtn.setAttribute("data-nav-analysis", "");
  analysisBtn.title = "Question Analysis";
  analysisBtn.setAttribute("aria-label", "Question Analysis");
  analysisBtn.innerHTML = ANALYSIS_ICON;
  analysisBtn.addEventListener("click", () => openAnalysis());
  collapsedRailItems.appendChild(analysisBtn);
}

// Marks the open week, or the analysis, in the list and the rail
function markOpen(weekId) {
  document.querySelectorAll("[data-nav-week-id], [data-rail-week-id]").forEach(btn => {
    const on = weekId !== null && Number(btn.getAttribute("data-nav-week-id") ?? btn.getAttribute("data-rail-week-id")) === weekId;
    btn.classList.toggle("active", on);
    on ? btn.setAttribute("aria-current", "true") : btn.removeAttribute("aria-current");
  });
}

// Show the weeks sidebar with the stage next to it
function openSplitView() {
  // Reclaim vertical screen space: hide main top-header in PDF mode
  document.body.classList.add("pdf-active");
  appViewport.classList.add("state-split");

  // On a small screen the questions come first; the weeks open over them
  if (isSmall()) toggleDrawer(true);
  else toggleDrawer(weeksWereClosed());
}

/**
 * Select and Open a Week (Maximizes vertical height upwards)
 * `reading` ({ view, topic }) opens it topic-wise; without it the reader keeps its view and shows all topics of a new week.
 */
function selectWeek(weekId, reading) {
  const week = WEEKS_DATA.find(w => w.id === weekId);
  if (!week) return;

  currentWeekId = weekId;
  if (reading) readerView = { ...reading };
  else if (weekId !== readerWeekId) readerView.topic = "";
  readerWeekId = weekId;
  if (!appViewport.classList.contains("state-split")) openSplitView();
  showAnalysis(false);
  setAddress(weekAddress(weekId));
  document.title = `${weekLabel(week)} questions | ${COURSE} | IITM Scholar Hub`;

  // Update PDF viewer
  loadPdf(week);
  currentWeekTitle.textContent = `Week-${week.id}`;
  pdfFrame.title = `IITM MLT Week ${week.id} questions and answer key`;
  markOpen(weekId);
}

/**
 * Question Analysis (analysis.js and analysis.css, fetched when it is opened first)
 */
const HOME_TITLE = document.title;
const analysisView = document.getElementById("analysisView");
let analysisReady = null;

function showAnalysis(on) {
  analysisView.hidden = !on;
  pdfContainer.classList.toggle("is-covered", on);
  document.querySelectorAll("[data-nav-analysis]").forEach(btn => { btn.classList.toggle("active", on); btn.setAttribute("aria-pressed", String(on)); });
}

function openAnalysis(week) {
  currentWeekId = null;
  markOpen(null);
  if (!appViewport.classList.contains("state-split")) openSplitView();
  showAnalysis(true);
  setAddress(`?view=analysis${Number(week) ? `&week=${Number(week)}` : ""}`);
  document.title = `Question Analysis | ${COURSE} | IITM Scholar Hub`;
  if (!analysisReady) analysisView.innerHTML = `<p class="analysis-failed" role="status">Counting the questions…</p>`;
  analysisReady ??= Promise.all([
    new Promise((done, fail) => document.head.append(Object.assign(document.createElement("link"), { rel: "stylesheet", href: `analysis.css?v=${ANALYSIS_VERSION}`, onload: done, onerror: fail }))),
    import(`./analysis.js?v=${ANALYSIS_VERSION}`)
  ]).then(([, page]) => page.createAnalysis(analysisView, { course: COURSE, openWeeks: () => toggleDrawer(false), openQuestions: (weekId, topic) => selectWeek(weekId, { view: "topics", topic }), goHome: returnToCenter }));
  analysisReady.then(page => page.show(week === undefined ? undefined : Number(week) || 0)).catch(() => {
    analysisReady = null;
    analysisView.innerHTML = `<div class="analysis-failed" role="alert"><p>The analysis could not be loaded. Please check the connection.</p><button type="button" class="button">Try again</button></div>`;
    analysisView.querySelector("button").addEventListener("click", () => openAnalysis(week));
  });
}

/**
 * Collapse or Expand Drawer (5-space slim rail)
 */
function toggleDrawer(forceCollapse) {
  if (typeof forceCollapse === "boolean") {
    isDrawerCollapsed = forceCollapse;
  } else {
    isDrawerCollapsed = !isDrawerCollapsed;
  }

  const wasOpen = !leftDrawer.classList.contains("collapsed");
  leftDrawer.classList.toggle("collapsed", isDrawerCollapsed);
  rightStage.inert = isSmall() && !isDrawerCollapsed;     // behind the open list on a small screen
  if (!isSmall()) try { localStorage.setItem(WEEKS_CLOSED, isDrawerCollapsed ? "1" : ""); } catch { /* storage is off */ }
  if (!isSmall() || wasOpen === !isDrawerCollapsed) return;
  if (!isDrawerCollapsed) (drawerWeeksList.querySelector(".active") ?? btnCollapseDrawer).focus();
  else (analysisView.hidden ? pdfFrame : analysisView.querySelector("button"))?.focus?.();
}

/**
 * Return to Central View (All Weeks)
 */
function returnToCenter() {
  document.body.classList.remove("pdf-active");
  appViewport.classList.remove("state-split");
  currentWeekId = null;
  readerWeekId = null;
  readerView = { view: "", topic: "" };
  showAnalysis(false);
  rightStage.inert = false;
  if (pdfFrame.dataset.src) openFrame("about:blank");      // stops the reader and its downloads
  pdfFrame.removeAttribute("src");
  delete pdfFrame.dataset.src;
  stopPdfLoading();
  markOpen(null);
  setAddress("");
  showContinue();
  document.title = HOME_TITLE;
}

/**
 * Attach UI Event Listeners
 */
function attachEventListeners() {
  if (btnCollapseDrawer) {
    btnCollapseDrawer.addEventListener("click", () => toggleDrawer(true));
  }

  document.getElementById("drawerBackdrop")?.addEventListener("click", () => toggleDrawer(true));
  document.getElementById("btnDrawerHome")?.addEventListener("click", event => {
    if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    returnToCenter();
  });

  // PDF toolbar buttons
  if (btnPdfHome) {
    btnPdfHome.addEventListener("click", returnToCenter);
  }

  // PDF Action Controls
  if (btnDownloadPdf) {
    btnDownloadPdf.addEventListener("click", () => {
      const week = WEEKS_DATA.find(w => w.id === currentWeekId);
      if (!week) return;
      const a = document.createElement("a");
      a.href = pdfUrl(week);
      a.download = week.pdf.split("/").pop();
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    });
  }

  if (btnFullscreenPdf) {
    btnFullscreenPdf.addEventListener("click", () => {
      const container = document.getElementById("pdfContainer");
      if (!document.fullscreenElement) {
        container.requestFullscreen().catch(err => {
          alert(`Error attempting to enable full-screen mode: ${err.message}`);
        });
      } else {
        document.exitFullscreen();
      }
    });
  }

  // Keyboard navigation shortcuts
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (appViewport.classList.contains("state-split")) {
        if (isSmall() && !isDrawerCollapsed) toggleDrawer(true);
        else returnToCenter();
      }
    }
    if (e.key === "[") {
      if (appViewport.classList.contains("state-split")) {
        toggleDrawer();
      }
    }
  });
}

// Boot up
document.addEventListener("DOMContentLoaded", init);

// The PDF reader's library is fetched quietly while a week is being chosen, so the week opens sooner.
// Not when the browser asks to save data or the connection is very slow.
function warmReader() {
  if (!USE_SCRATCH_READER || navigator.connection?.saveData || /2g/.test(navigator.connection?.effectiveType ?? "") || pdfFrame.dataset.src) return;
  for (const file of ["pdf.min.mjs", "pdf.worker.min.mjs"]) {
    fetch(`https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/legacy/build/${file}`, { priority: "low" }).then(answer => answer.blob()).catch(() => {});
  }
}
window.addEventListener("load", () => setTimeout(warmReader, 300));
