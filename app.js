(function () {
  const courses = window.COURSES || [];
  const app = document.getElementById("app");
  const viewer = document.getElementById("viewer");
  const frame = document.getElementById("viewer-frame");

  /* tiny element helper (text is always set as text, never as HTML) */
  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (k === "class") el.className = v;
      else if (k === "style") el.setAttribute("style", v);
      else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v);
    }
    kids.flat().forEach(k => el.append(k instanceof Node ? k : document.createTextNode(k)));
    return el;
  }

  const fileName = f => typeof f === "string" ? f : f.name;
  const fileTitle = f => typeof f === "string" ? prettyName(f) : (f.title || prettyName(f.name));
  const fileThumb = f => typeof f === "string" ? "" : (f.thumbnail || "");
  const prettyName = f => f.replace(/\.pdf$/i, "").replace(/[_]+/g, " ");
  const filePath = (c, f) => "courses/" + c.folder + "/" + encodeURIComponent(fileName(f));
  const plural = n => n + (n === 1 ? " PDF" : " PDFs");
  const scheduleText = c => c.schedule
    ? c.schedule.day + " • " + c.schedule.date + " • " + c.schedule.time
    : "";
  const copyStatus = h("div", { class: "copy-status", role: "status", "aria-live": "polite" });
  document.body.append(copyStatus);

  async function sendPdf(c, f) {
    const name = fileName(f);
    const pdfUrl = new URL(filePath(c, f), location.href).href;
    copyStatus.textContent = "Preparing PDF...";
    copyStatus.classList.add("visible");

    try {
      if (location.protocol === "file:") {
        throw new Error("Open the website through Live Server or HTTPS.");
      }

      if (navigator.share) {
        let canShareUrl = true;
        if (navigator.canShare) {
          try {
            canShareUrl = navigator.canShare({ title: fileTitle(f), url: pdfUrl });
          } catch (_) {
            canShareUrl = false;
          }
        }

        if (canShareUrl) {
          copyStatus.textContent = "Choose an app or save location.";
          await navigator.share({ title: fileTitle(f), url: pdfUrl });
          copyStatus.textContent = "PDF link shared.";
          return;
        }
      }

      if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        try {
          await navigator.clipboard.writeText(pdfUrl);
          copyStatus.textContent = "PDF link copied.";
          return;
        } catch (_) {
          // Continue with download if clipboard access is unavailable.
        }
      }

      const response = await fetch(pdfUrl);
      if (!response.ok) throw new Error("Could not read the PDF file.");
      const blob = await response.blob();
      const pdf = blob.type === "application/pdf"
        ? blob
        : new Blob([blob], { type: "application/pdf" });

      const downloadUrl = URL.createObjectURL(pdf);
      const link = document.createElement("a");
      link.href = downloadUrl;
      link.download = name;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
      copyStatus.textContent = "PDF downloaded.";
    } catch (error) {
      copyStatus.textContent =
        error.name === "AbortError"
          ? "Cancelled."
          : (error.message || "Could not prepare the PDF.");
    } finally {
      window.setTimeout(() => copyStatus.classList.remove("visible"), 3500);
    }
  }

  /* ---------- home ---------- */
  function renderHome() {
    document.title = "My Courses";
    const grid = h("div", { class: "grid" }, courses.map(c =>
      h("a", { class: "card glass", href: "#" + c.folder, style: "--h:" + c.hue },
        h("span", { class: "tint" }),
        h("span", { class: "count" }, plural(c.files.length)),
        h("h2", {}, c.title),
        c.schedule ? h("span", { class: "schedule" }, scheduleText(c)) : ""
      )
    ));
    app.replaceChildren(
      h("h1", {}, "My courses"),
      h("p", { class: "lede" }, "Pick a course to open its PDFs."),
      grid
    );
  }

  /* ---------- course ---------- */
  function renderCourse(c) {
    document.title = c.title + " – My Courses";
    const list = h("ul", { class: "files" });
    const search = h("input", {
      class: "search", type: "search", placeholder: "Search in " + c.title,
      "aria-label": "Search PDFs", oninput: draw
    });

    function draw() {
      const q = search.value.trim().toLowerCase();
      const shown = c.files.filter(f =>
        (fileTitle(f) + " " + fileName(f)).toLowerCase().includes(q));
      list.replaceChildren(...shown.map(f =>
        h("li", { class: "pdf-card" },
          h("div", { class: "file" },
            h("button", { class: "pdf-open", type: "button", onclick: () => openPdf(c, f) },
            fileThumb(f)
              ? h("img", { class: "pdf-thumb", src: fileThumb(f), alt: "", loading: "lazy" })
              : h("span", { class: "pdf-thumb pdf-placeholder" }, "PDF"),
            h("span", { class: "pdf-info" },
              h("span", { class: "pdf-title" }, fileTitle(f)),
              h("span", { class: "pdf-name" }, fileName(f)),
              h("span", { class: "go" }, "Open PDF")
            )
            ),
            h("button", {
              class: "send-download-pdf",
              type: "button",
              onclick: () => sendPdf(c, f)
            }, "Copy"),
            f.summaryUrl
              ? h("a", {
                  class: "lecture-summary",
                  href: f.summaryUrl,
                  target: "_blank",
                  rel: "noopener noreferrer"
                }, "ملخص المحاضرة")
              : ""
          )
        )
      ));
      if (!shown.length) {
        list.replaceChildren(h("li", { class: "empty" },
          c.files.length
            ? h("strong", {}, "No match")
            : [
                h("strong", {}, "No PDFs yet"),
                "Put your files in ", h("code", {}, "courses/" + c.folder + "/"),
                " then run ", h("code", {}, "update.py"), "."
              ],
          c.files.length ? "Try a different word." : ""
        ));
      }
    }

    const panel = h("section", { class: "panel glass" },
      c.files.length ? search : "", list);
    app.replaceChildren(
      h("a", { class: "pill glass", href: "#" }, "‹ All courses"),
      h("div", { class: "course-head", style: "--h:" + c.hue },
        h("span", { class: "dot" }),
        h("h1", {}, c.title),
        h("p", { class: "lede" }, plural(c.files.length)),
        c.schedule ? h("p", { class: "exam-schedule" }, scheduleText(c)) : ""
      ),
      panel
    );
    panel.style.setProperty("--h", c.hue);
    draw();
  }

  /* ---------- viewer ---------- */
  function openPdf(c, f) {
    const url = filePath(c, f);
    document.getElementById("viewer-title").textContent = fileTitle(f);
    document.getElementById("viewer-open").href = url;
    document.getElementById("viewer-download").href = url;
    frame.src = url;
    document.documentElement.classList.add("viewer-open");
    document.body.classList.add("viewer-open");
    viewer.showModal();
  }
  viewer.addEventListener("close", () => {
    document.documentElement.classList.remove("viewer-open");
    document.body.classList.remove("viewer-open");
    frame.src = "about:blank";
  });
  document.getElementById("viewer-close").addEventListener("click", () => viewer.close());
  viewer.addEventListener("click", e => { if (e.target === viewer) viewer.close(); });

  /* ---------- cursor-following highlight on glass ---------- */
  document.addEventListener("pointermove", e => {
    const g = e.target.closest && e.target.closest(".glass");
    if (!g) return;
    const r = g.getBoundingClientRect();
    g.style.setProperty("--mx", (e.clientX - r.left) + "px");
    g.style.setProperty("--my", (e.clientY - r.top) + "px");
  });

  /* ---------- routing by #folder ---------- */
  function route() {
    const slug = decodeURIComponent(location.hash.slice(1));
    const c = courses.find(x => x.folder === slug);
    c ? renderCourse(c) : renderHome();
    window.scrollTo(0, 0);
  }
  window.addEventListener("hashchange", route);
  route();

  if ("serviceWorker" in navigator && (location.protocol === "http:" || location.protocol === "https:")) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    });
  }
})();
