/**
 * Question Analysis: counts of the question collection by week and topic.
 * Every number is counted here from data/topics.json, the same index the topic filter of the reader uses.
 * A question is counted once, under its main topic; its other topics ("also") are never added up.
 * A question with parts has one entry for each part in the index and is counted part by part. Its shared
 * text is printed again under every topic it has parts of, but it is no entry, so it is never counted.
 */
const INDEX = "data/topics.json";
const TOP = 10;                     // topics shown before "Show all"

const el = (tag, props = {}, ...children) => {
  const { dataset, ...rest } = props, node = Object.assign(document.createElement(tag), rest);
  Object.assign(node.dataset, dataset);
  node.append(...children.filter(child => child !== null && child !== undefined));
  return node;
};
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
const percent = (n, all) => `${(all ? n / all * 100 : 0).toFixed(1)}%`;

/** Counting: one pass over the questions, nothing stored anywhere else */
const OLDER = 13;                   // only BDM has a week 13: the case studies of the older syllabus
const weekName = week => (week === OLDER ? "Older Syllabus" : `Week ${week}`);
const weekMark = week => (week === OLDER ? "Old" : `W${week}`);

export function countQuestions({ topics, weeks, questions }) {
  const names = new Map(topics.map(t => [t.id, t.name])), order = new Map(topics.map((t, i) => [t.id, i]));
  const seen = new Map();           // question id -> question: an id is never counted twice
  for (const q of questions) if (!seen.has(q.id)) seen.set(q.id, q);
  const all = [...seen.values()];
  const tally = list => {
    const byTopic = new Map();
    for (const q of list) {
      const t = byTopic.get(q.topic) ?? { id: q.topic, name: names.get(q.topic), count: 0, weeks: new Map() };
      t.count++;
      t.weeks.set(q.week, (t.weeks.get(q.week) ?? 0) + 1);
      byTopic.set(q.topic, t);
    }
    return [...byTopic.values()].sort((a, b) => b.count - a.count || order.get(a.id) - order.get(b.id));
  };
  return {
    total: all.length,
    numbered: new Set(all.map(q => `${q.week}.${q.number}`)).size,       // as numbered in the weekly PDFs
    repeats: all.length - new Set(all.map(q => q.fingerprint)).size,
    topics: tally(all),
    weeks: weeks.map(({ week, topics }) => {
      const list = all.filter(q => q.week === week), counts = tally(list);
      const place = new Map(topics.map(t => [t.id, t.learningOrder]));
      // topics: most asked first, for the charts; inOrder: as they are best learned, like the topic menu of the reader
      return { week, total: list.length, topics: counts, inOrder: [...counts].sort((a, b) => place.get(a.id) - place.get(b.id)) };
    })
  };
}

export async function createAnalysis(root, { course, openQuestions, goHome, openWeeks }) {
  const answer = await fetch(INDEX, { cache: "no-cache" });
  if (!answer.ok) throw new Error(`HTTP ${answer.status}`);
  const data = countQuestions(await answer.json());
  let scope = 0, everyTopic = false;          // scope: 0 is all weeks

  /* ---------- pieces ---------- */

  const tip = el("div", { className: "qa-tip", hidden: true });
  function explain(node, value, text) {       // the same details on hover and on keyboard focus
    const show = () => {
      tip.replaceChildren(el("strong", { textContent: value }), el("span", { textContent: text }));
      tip.hidden = false;
      const box = node.getBoundingClientRect(), stage = root.getBoundingClientRect(), size = tip.getBoundingClientRect();
      const left = Math.min(stage.right - size.width - 8, Math.max(stage.left + 8, box.left + box.width / 2 - size.width / 2));
      const above = box.top - size.height - 6;
      tip.style.left = `${left}px`;
      tip.style.top = `${above > stage.top + 44 ? above : box.bottom + 6}px`;
    };
    const hide = () => { tip.hidden = true; };
    node.addEventListener("pointerenter", show);
    node.addEventListener("pointerleave", hide);
    node.addEventListener("focusin", show);
    node.addEventListener("focusout", hide);
    return node;
  }

  // a link to the questions of one topic in one week; it also works in a new tab
  function questionsLink(week, topic, text, label, className = "") {
    const link = el("a", { href: `?week=${week}&view=topics${topic ? `&topic=${topic}` : ""}`, textContent: text, className });
    if (label) link.setAttribute("aria-label", label);
    link.addEventListener("click", e => {
      if (e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      openQuestions(week, topic);
    });
    return link;
  }

  function card(title, note, ...children) {
    return el("section", { className: "qa-card" }, el("h2", { textContent: title }), note ? el("p", { className: "qa-note", textContent: note }) : null, ...children);
  }

  const tile = (label, value, note) => el("div", { className: "qa-tile" },
    el("dt", { textContent: label }), el("dd", {}, String(value)), note ? el("dd", { className: "qa-tile-note", textContent: note }) : null);
  const tiles = (...list) => el("dl", { className: "qa-tiles" }, ...list);

  // topic, bar, count and share; `whole` is what the shares are taken of
  function topicBars(topics, whole, scopeName, chips) {
    const most = Math.max(...topics.map(t => t.count));
    return el("ul", { className: "qa-bars" }, ...topics.map(t => {
      const weeks = [...t.weeks];
      const only = weeks.length === 1 ? weeks[0][0] : null;
      const label = `${t.name}: ${plural(t.count, "question")}${only ? ` in ${weekName(only)}` : ""}, open them`;
      const row = el("li", {},
        el("span", { className: "qa-name" },
          only ? questionsLink(only, t.id, t.name, label) : el("span", { textContent: t.name }),
          ...(chips ? weeks.map(([w, n]) => questionsLink(w, t.id, only ? weekMark(w) : `${weekMark(w)}: ${n}`, `${t.name}, ${weekName(w)}: ${plural(n, "question")}, open them`, "qa-chip")) : [])),
        el("span", { className: "qa-track", ariaHidden: "true" }, el("i", { style: `width:${t.count / most * 100}%` })),
        only ? questionsLink(only, t.id, String(t.count), label, "qa-count") : el("span", { className: "qa-count", textContent: t.count }),
        el("span", { className: "qa-share", textContent: percent(t.count, whole) }));
      return explain(row, plural(t.count, "question"), `${t.name} · ${percent(t.count, whole)} of ${scopeName}`);
    }));
  }

  const barsHead = () => el("div", { className: "qa-bars-head", ariaHidden: "true" }, el("span", { textContent: "Topic" }), el("span"), el("span", { textContent: "Questions" }), el("span", { textContent: "Share" }));

  function weekColumns() {
    const most = Math.max(...data.weeks.map(w => w.total));
    const columns = el("div", { className: "qa-columns", style: `--weeks:${data.weeks.length}` }, ...data.weeks.map(w => {
      const button = el("button", { type: "button" },
        el("span", { className: "qa-cap", textContent: w.total }),
        el("i", { style: `height:${Math.max(2, w.total / most * 180)}px` }),
        el("span", { className: "qa-tick", textContent: w.week === OLDER ? "Old" : String(w.week) }));
      button.setAttribute("aria-label", `${weekName(w.week)}: ${plural(w.total, "question")}, ${percent(w.total, data.total)}. Show this week`);
      button.addEventListener("click", () => { show(w.week); select.focus({ preventScroll: true }); });
      return explain(button, plural(w.total, "question"), `${weekName(w.week)} · ${percent(w.total, data.total)} of all questions`);
    }));
    return el("div", { className: "qa-chart" }, el("p", { className: "qa-axis", ariaHidden: "true", textContent: "Number of questions" }), columns, el("p", { className: "qa-axis qa-axis-x", ariaHidden: "true", textContent: "Week" }));
  }

  function countTable(weeks) {
    const one = weeks.length === 1, total = weeks.reduce((sum, w) => sum + w.total, 0);
    const cell = (text, props = {}) => el("td", props, text);
    const head = ["Week", "Topic", "Questions", "Share of week", "Share of all"];
    return el("div", { className: "qa-scroll", tabIndex: 0, role: "region", ariaLabel: "Questions by week and topic" }, el("table", {},
      el("thead", {}, el("tr", {}, ...head.map((text, i) => el("th", { scope: "col", textContent: text, className: i > 1 ? "num" : "" })))),
      ...weeks.map(w => el("tbody", {},
        ...w.inOrder.map((t, i) => el("tr", {},
          i ? null : el("th", { scope: "rowgroup", rowSpan: w.topics.length + (one ? 0 : 1) }, questionsLink(w.week, "", weekName(w.week), `Open ${weekName(w.week)} topic-wise`)),
          cell(questionsLink(w.week, t.id, t.name)),
          cell(questionsLink(w.week, t.id, String(t.count), `${plural(t.count, "question")} on ${t.name} in ${weekName(w.week)}, open them`), { className: "num" }),
          cell(percent(t.count, w.total), { className: "num" }),
          cell(percent(t.count, data.total), { className: "num" }))),
        one ? null : el("tr", { className: "qa-sum" }, cell(`${plural(w.topics.length, "topic")}`), cell(String(w.total), { className: "num" }), cell("100%", { className: "num" }), cell(percent(w.total, data.total), { className: "num" })))),
      el("tfoot", {}, el("tr", {}, el("th", { scope: "row", colSpan: 2, textContent: one ? "Total" : "All weeks" }), cell(String(total), { className: "num" }), cell(one ? "100%" : "", { className: "num" }), cell(percent(total, data.total), { className: "num" })))));
  }

  /* ---------- the page ---------- */

  const select = el("select", { id: "qaWeek", ariaLabel: "Show week" }, new Option("All weeks", "0"), ...data.weeks.map(w => new Option(weekName(w.week), String(w.week))));
  select.addEventListener("change", () => show(Number(select.value)));
  const icon = paths => `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
  const weeksButton = el("button", { type: "button", className: "qa-weeks", title: "Weeks", innerHTML: icon('<path d="M4 6h16"/><path d="M4 12h16"/><path d="M4 18h16"/>') });
  weeksButton.setAttribute("aria-label", "Weeks");
  weeksButton.addEventListener("click", openWeeks);
  const home = el("button", { type: "button", className: "qa-home", title: `All ${course} weeks`, innerHTML: icon('<path d="m15 18-6-6 6-6"/>') }, course);
  home.setAttribute("aria-label", `All ${course} weeks`);
  home.addEventListener("click", goHome);
  const body = el("div", { className: "qa-body" });
  root.replaceChildren(
    el("header", { className: "qa-bar" }, weeksButton, home, el("h1", { textContent: "Question analysis" }), el("label", { htmlFor: "qaWeek", textContent: "Show" }), select),
    body, tip);
  root.addEventListener("scroll", () => { tip.hidden = true; }, { passive: true });

  const warning = () => el("p", { className: "qa-warning", textContent: "These are counts of past questions in this collection. They are not a prediction of what a future exam will ask, and not the official marks weightage." });

  function allWeeks() {
    const shown = everyTopic ? data.topics : data.topics.slice(0, TOP);
    const more = el("button", { type: "button", className: "button", textContent: everyTopic ? `Show the top ${TOP} only` : `Show all ${data.topics.length} topics` });
    more.setAttribute("aria-expanded", String(everyTopic));
    more.addEventListener("click", () => { everyTopic = !everyTopic; const top = root.scrollTop; draw(); root.scrollTop = top; body.querySelector(".qa-more button").focus({ preventScroll: true }); });
    return [
      el("div", { className: "qa-top" }, tiles(
        tile("Weeks", data.weeks.filter(w => w.week !== OLDER).length, data.weeks.some(w => w.week === OLDER) ? "and the Older Syllabus" : ""),
        tile("Unique questions", data.total, data.numbered < data.total ? `${data.numbered} numbered questions, counting each part of a question on its own` : ""),
        tile("Unique topics", data.topics.length)), warning()),
      card("Questions in each week", "Choose a week to see its topics.", weekColumns()),
      card("Most asked topics", `Share of all ${data.total} questions. Choose a topic or a week to open its questions.`, barsHead(), topicBars(shown, data.total, "all questions", true), el("p", { className: "qa-more" }, more)),
      card("Topics in each week", "", el("div", { className: "qa-weeklist" }, ...data.weeks.map(w =>
        el("details", {}, el("summary", {}, weekName(w.week), el("span", { textContent: plural(w.topics.length, "topic") }), el("span", { textContent: plural(w.total, "question") })),
          el("div", { className: "qa-inside" }, topicBars(w.topics, w.total, weekName(w.week), false), questionsLink(w.week, "", `Open ${weekName(w.week)} topic-wise`)))))),
      card("All counts", "Topics are in learning order, as in the topic menu.", el("details", { className: "qa-table" }, el("summary", { textContent: "Show the table by week and topic" }), countTable(data.weeks)))
    ];
  }

  function oneWeek(w) {
    const top = w.topics.filter(t => t.count === w.topics[0].count);
    return [
      el("div", { className: "qa-top" }, tiles(
        tile(`Questions in ${weekName(w.week)}`, w.total, `${percent(w.total, data.total)} of all ${data.total} questions`),
        tile(`Topics in ${weekName(w.week)}`, w.topics.length),
        tile("Most asked topic", String(top[0].count), top.map(t => t.name).join(", "))), warning()),
      card(`Topics in ${weekName(w.week)}`, `Share of the ${w.total} questions in this week. Choose a topic to open its questions.`, barsHead(), topicBars(w.topics, w.total, weekName(w.week), false)),
      card("Counts by topic", "Topics are in learning order, as in the topic menu.", countTable([w]))
    ];
  }

  function draw() {
    tip.hidden = true;
    const week = data.weeks.find(w => w.week === scope);
    select.value = String(scope);
    body.replaceChildren(...(week ? oneWeek(week) : allWeeks()),
      el("p", { className: "qa-caution", textContent: `Every question is counted once, under its main topic. ${data.numbered < data.total ? "In a question with several parts, each part is counted once and the shared text is not counted. " : ""}${!week && data.repeats ? `${plural(data.repeats, "question")} came word for word in two papers; each paper's question is counted. ` : ""}` }));
  }

  function show(week) {             // without a week the page stays as it was left
    if (week === undefined && body.firstChild) return;
    scope = data.weeks.some(w => w.week === week) ? week : 0;
    draw();
    root.scrollTop = 0;
  }
  return { show };
}
