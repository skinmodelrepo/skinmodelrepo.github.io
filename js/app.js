// ─── CONFIG ──────────────────────────────────────────────────────────────────
//
// GOOGLE SHEETS SETUP (one-time, 5 minutes):
//   1. Create a Google Form with all 21 fields using the exact column names below.
//   2. Open the linked Google Sheet (Responses tab → green Sheets icon).
//   3. File → Share → Publish to the web → choose the data sheet → CSV → Publish.
//   4. Copy the resulting URL and paste it into SHEET_CSV_URL below.
//   5. Paste your Google Form URL into GOOGLE_FORM_URL.
//
// LOCAL TESTING: Browsers block file:// fetch requests. Use a local server:
//   VS Code Live Server extension, or: python -m http.server 8000
//
const SHEET_CSV_URL  = "https://docs.google.com/spreadsheets/d/e/2PACX-1vQf4DWXv6sU92P9vdsTp2FhDwU4QkpiXNvYpkiOexG7_UPf1YyjDhbPkMSPhF8hMpJAe6VDIegpwXga/pub?gid=0&single=true&output=csv";
const GOOGLE_FORM_URL = ""; // "https://forms.gle/..."
const GITHUB_URL      = "https://github.com/mkutmon/NGID-DataRepository";
const LOCAL_CSV       = "data/models.csv";
// ─────────────────────────────────────────────────────────────────────────────

let table;

// Track which rows are currently expanded so state survives re-renders
const expandedRows = new Set();

document.addEventListener("DOMContentLoaded", () => {
    if (GOOGLE_FORM_URL) {
        // Form is live: turn the gray placeholder button into a working link
        const submitBtn = document.getElementById("submit-btn");
        submitBtn.href = GOOGLE_FORM_URL;
        submitBtn.target = "_blank";
        submitBtn.rel = "noopener";
        submitBtn.classList.remove("btn-disabled");
        submitBtn.removeAttribute("aria-disabled");
        submitBtn.removeAttribute("title");
        document.getElementById("submit-note").hidden = true;
        document.getElementById("footer-form").href = GOOGLE_FORM_URL;
    }
    if (GITHUB_URL) {
        document.getElementById("footer-github").href = GITHUB_URL;
    }
    initTable();
});

// ─── FORMATTERS ──────────────────────────────────────────────────────────────

function titleFormatter(cell) {
    const title = cell.getValue();
    if (!title) return "—";
    const doi = cell.getRow().getData()["DOI"];
    if (doi) {
        const url = doi.startsWith("http") ? doi : `https://doi.org/${doi}`;
        return `<a href="${url}" target="_blank" rel="noopener">${escHtml(title)}</a>`;
    }
    return escHtml(title);
}

function doiFormatter(cell) {
    const doi = cell.getValue();
    if (!doi) return "—";
    const url = doi.startsWith("http") ? doi : `https://doi.org/${doi}`;
    return `<a href="${url}" target="_blank" rel="noopener" title="${escHtml(doi)}">🔗 DOI</a>`;
}

function dimensionFormatter(cell) {
    const val = (cell.getValue() || "").trim();
    if (!val) return "—";
    const cls = val === "2D" ? "badge-2d" : val === "3D" ? "badge-3d" : "badge-2d3d";
    return `<span class="badge ${cls}">${escHtml(val)}</span>`;
}

function yesNoFormatter(cell) {
    const raw = (cell.getValue() || "").trim().toLowerCase();
    if (raw === "yes" || raw === "y" || raw === "true") return `<span class="check-yes">✓</span>`;
    if (raw === "no"  || raw === "n" || raw === "false") return `<span class="check-no">—</span>`;
    return escHtml(cell.getValue() || "—");
}

function truncFormatter(maxLen) {
    return (cell) => {
        const val = cell.getValue() || "";
        return escHtml(val.length > maxLen ? val.slice(0, maxLen) + "…" : val);
    };
}

function expandFormatter() {
    return '<span class="expand-icon" aria-hidden="true">▶</span>';
}

// Custom filter for comma/semicolon-separated cell values:
// selecting "HSE" matches a cell containing "HEE, HSE"
function multiValueFilterFn(headerValue, rowValue) {
    if (!headerValue) return true;
    const parts = (rowValue || "").split(/[,;]/).map(s => s.trim()).filter(Boolean);
    return parts.some(v => v.toLowerCase() === headerValue.toLowerCase());
}

// Extract sorted unique individual values from a multi-value field across all rows
function extractMultiValues(data, field, delimiter) {
    const seen = new Set();
    data.forEach(row => {
        (row[field] || "").split(delimiter).forEach(v => {
            const t = v.trim();
            if (t) seen.add(t);
        });
    });
    return [...seen].sort((a, b) => a.localeCompare(b));
}

function escHtml(str) {
    return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

// Like escHtml but preserves newlines from the spreadsheet as <br> tags
function escHtmlNl(str) {
    return escHtml(str).replace(/\r\n|\r|\n/g, "<br>");
}

// ─── COLUMN DEFINITIONS ──────────────────────────────────────────────────────
//
// Visible by default (in order):
//   expand toggle · Type of Model · 2D/3D · Disease · Author · Year ·
//   Paper Title · Histology · IF
//
// Hidden (toggleable via Columns button, and shown in the row detail panel):
//   DOI · Journal · Laboratory · Hallmarks · Methods · Culture Duration ·
//   Treatment · Gene/Protein · Key Findings · Notes · Added by
//
// Detail panel only (no table column, not searchable):
//   Cell Types · Immune Cells

const COLUMNS = [
    // ── Expand toggle (non-data column) ──
    {
        title: "",
        field: "_expand",
        width: 34,
        minWidth: 34,
        hozAlign: "center",
        headerSort: false,
        resizable: false,
        headerFilter: false,
        formatter: expandFormatter,
        cssClass: "expand-col",
    },

    // ── Visible by default ────────────────
    {
        title: "Model Type",
        field: "Type of Model",
        width: 175,
        headerFilter: "list",
        headerFilterParams: { values: [], clearable: true },
        headerFilterFunc: multiValueFilterFn,
        tooltip: (e, cell) => cell.getValue() || "",
        formatter: truncFormatter(28),
    },
    {
        title: "2D/3D",
        field: "2D/3D",
        width: 85,
        hozAlign: "center",
        headerFilter: "list",
        headerFilterParams: { values: [], clearable: true },
        headerFilterFunc: multiValueFilterFn,
        formatter: dimensionFormatter,
    },
    {
        title: "Disease",
        field: "Disease model",
        width: 165,
        headerFilter: "list",
        headerFilterParams: { values: [], clearable: true },
        headerFilterFunc: multiValueFilterFn,
        tooltip: (e, cell) => cell.getValue() || "",
    },
    {
        title: "Author",
        field: "First Author",
        width: 140,
        headerFilter: "input",
    },
    {
        title: "Year",
        field: "Year",
        width: 72,
        hozAlign: "center",
        headerFilter: "input",
    },
    {
        title: "Paper Title",
        field: "Paper title",
        minWidth: 240,
        maxWidth: 400,
        headerFilter: "input",
        formatter: titleFormatter,
        tooltip: (e, cell) => cell.getValue() || "",
    },
    {
        title: "Histology",
        field: "Histology",
        width: 95,
        hozAlign: "center",
        formatter: yesNoFormatter,
        headerFilter: "list",
        headerFilterParams: { valuesLookup: true, clearable: true },
    },
    {
        title: "IF",
        field: "IF",
        width: 65,
        hozAlign: "center",
        formatter: yesNoFormatter,
        headerFilter: "list",
        headerFilterParams: { valuesLookup: true, clearable: true },
    },

    // ── Hidden by default (toggleable + in row detail) ────────────────
    {
        title: "DOI",
        field: "DOI",
        width: 80,
        hozAlign: "center",
        formatter: doiFormatter,
        headerFilter: false,
        visible: false,
    },
    {
        title: "Journal",
        field: "Journal",
        width: 180,
        headerFilter: "input",
        tooltip: (e, cell) => cell.getValue() || "",
        formatter: truncFormatter(32),
        visible: false,
    },
    {
        title: "Laboratory",
        field: "Laboratory",
        width: 155,
        headerFilter: "input",
        tooltip: (e, cell) => cell.getValue() || "",
        visible: false,
    },
    {
        title: "Hallmarks",
        field: "Recapitulated hallmarks",
        width: 220,
        headerFilter: "input",
        tooltip: (e, cell) => cell.getValue() || "",
        formatter: truncFormatter(38),
        visible: false,
    },
    {
        title: "Methods",
        field: "Methods model generation",
        width: 220,
        headerFilter: "input",
        tooltip: (e, cell) => cell.getValue() || "",
        formatter: truncFormatter(38),
        visible: false,
    },
    {
        title: "Culture Duration",
        field: "Culture duration",
        width: 132,
        headerFilter: "input",
        visible: false,
    },
    {
        title: "Treatment",
        field: "Treatment/Cytokines",
        width: 185,
        headerFilter: "input",
        tooltip: (e, cell) => cell.getValue() || "",
        formatter: truncFormatter(32),
        visible: false,
    },
    {
        title: "Gene/Protein Expr.",
        field: "Gene/Protein expression",
        width: 185,
        headerFilter: "input",
        tooltip: (e, cell) => cell.getValue() || "",
        formatter: truncFormatter(32),
        visible: false,
    },
    {
        title: "Key Findings",
        field: "Noteworthy findings",
        width: 250,
        headerFilter: "input",
        tooltip: (e, cell) => cell.getValue() || "",
        formatter: truncFormatter(44),
        visible: false,
    },
    {
        title: "Notes",
        field: "Notes",
        width: 180,
        tooltip: (e, cell) => cell.getValue() || "",
        formatter: truncFormatter(34),
        visible: false,
    },
    {
        title: "Added by",
        field: "Added by",
        width: 110,
        headerFilter: "input",
        visible: false,
    },
    {
        title: "Date Added",
        field: "Date added",
        width: 115,
        hozAlign: "center",
        headerFilter: "input",
        visible: false,
    },
];

// Fields available in the Columns toggle panel (all hidden-by-default columns)
const TOGGLEABLE = [
    { field: "DOI",                       title: "DOI" },
    { field: "Journal",                   title: "Journal" },
    { field: "Laboratory",                title: "Laboratory" },
    { field: "Recapitulated hallmarks",   title: "Hallmarks" },
    { field: "Methods model generation",  title: "Methods" },
    { field: "Culture duration",          title: "Culture Duration" },
    { field: "Treatment/Cytokines",       title: "Treatment" },
    { field: "Gene/Protein expression",   title: "Gene/Protein" },
    { field: "Noteworthy findings",       title: "Key Findings" },
    { field: "Notes",                     title: "Notes" },
    { field: "Added by",                  title: "Added by" },
    { field: "Date added",                title: "Date Added" },
];

// ─── TABLE INIT ───────────────────────────────────────────────────────────────

async function initTable() {
    const data = await loadData();

    // Populate multi-value list filters with individually split unique values
    [
        { field: "2D/3D",          delimiter: /,/ },
        { field: "Type of Model",  delimiter: /,/ },
        { field: "Disease model",  delimiter: /,/ },
    ].forEach(({ field, delimiter }) => {
        const col = COLUMNS.find(c => c.field === field);
        if (col) col.headerFilterParams.values = extractMultiValues(data, field, delimiter);
    });

    table = new Tabulator("#table", {
        data,
        columns: COLUMNS,
        layout: "fitData",
        height: "calc(100vh - 290px)",
        minHeight: 300,
        placeholder: "No records match the current filters.",
        resizableColumns: true,
        headerFilterLiveFilterDelay: 250,
        rowFormatter: addDetailPanel,
    });

    table.on("tableBuilt", () => {
        updateStats(table.getData());
        buildColumnToggle();
    });

    table.on("dataFiltered", (filters, rows) => {
        updateStats(rows.map(r => r.getData()));
        const total = table.getData().length;
        const shown = rows.length;
        document.getElementById("active-count").textContent =
            shown < total ? `Showing ${shown} of ${total}` : `${total} records`;
    });

    table.on("rowClick", (e, row) => {
        // Don't expand when clicking links, inputs, selects, or buttons
        if (e.target.closest("a, input, select, button")) return;
        toggleRowDetail(row);
    });

    // Global search (OR across key text fields)
    const searchEl = document.getElementById("global-search");
    searchEl.addEventListener("input", () => {
        const term = searchEl.value.trim();
        if (!term) {
            table.clearFilter();
            return;
        }
        const searchFields = [
            "Paper title", "First Author", "Journal", "Disease model",
            "Type of Model", "Laboratory",
            "Noteworthy findings", "Recapitulated hallmarks",
        ];
        table.setFilter([searchFields.map(f => ({ field: f, type: "like", value: term }))]);
    });

    // Clear all filters button
    document.getElementById("clear-filters").addEventListener("click", () => {
        table.clearFilter();
        table.clearHeaderFilter();
        searchEl.value = "";
        document.getElementById("active-count").textContent =
            `${table.getData().length} records`;
    });
}

// ─── ROW DETAIL PANEL ─────────────────────────────────────────────────────────

// Called by Tabulator's rowFormatter on every (re-)render of a row
function addDetailPanel(row) {
    const el = row.getElement();
    // Avoid duplicate panels on re-render
    if (el.querySelector(".row-detail")) return;

    const detail = document.createElement("div");
    detail.className = "row-detail";
    detail.innerHTML = buildDetailHTML(row.getData());
    el.appendChild(detail);

    // Restore open state if this row was expanded before re-render
    const id = rowId(row.getData());
    if (expandedRows.has(id)) {
        el.classList.add("row-expanded");
        detail.style.display = "block";
        const icon = el.querySelector(".expand-icon");
        if (icon) icon.textContent = "▼";
        row.normalizeHeight();
    }
}

function toggleRowDetail(row) {
    const el     = row.getElement();
    const detail = el.querySelector(".row-detail");
    if (!detail) return;

    const icon   = el.querySelector(".expand-icon");
    const isOpen = el.classList.contains("row-expanded");
    const id     = rowId(row.getData());

    if (isOpen) {
        el.classList.remove("row-expanded");
        detail.style.display = "none";
        if (icon) icon.textContent = "▶";
        expandedRows.delete(id);
    } else {
        el.classList.add("row-expanded");
        detail.style.display = "block";
        if (icon) icon.textContent = "▼";
        expandedRows.add(id);
    }

    row.normalizeHeight();
}

// Stable identifier for a row (used to restore expand state after re-render)
function rowId(data) {
    return data["DOI"] || data["Paper title"] || JSON.stringify(data);
}

function buildDetailHTML(data) {
    function v(key) { return (data[key] || "").trim(); }

    const doi    = v("DOI");
    const doiUrl = doi ? (doi.startsWith("http") ? doi : `https://doi.org/${doi}`) : "";

    // Fields shown in the detail card — short ones (2-col), long ones (full-width)
    const shortFields = [
        { label: "Journal",          value: v("Journal") },
        { label: "Laboratory",       value: v("Laboratory") },
    ];

    const longFields = [
        { label: "Cell Types Included",       value: v("Cell types included") },
        { label: "Immune Cells",              value: v("Immune cell inclusion") },
        { label: "Culture Duration",          value: v("Culture duration") },
        { label: "Treatment / Cytokines",     value: v("Treatment/Cytokines") },
        { label: "Gene / Protein Expression", value: v("Gene/Protein expression") },
        { label: "Methods of Generation",     value: v("Methods model generation") },
        { label: "Recapitulated Hallmarks",   value: v("Recapitulated hallmarks") },
        { label: "Noteworthy Findings",       value: v("Noteworthy findings") },
    ];

    const submissionFields = [
        { label: "Submitted by", value: v("Added by") },
        { label: "Date Added",   value: v("Date added") },
        { label: "Notes",        value: v("Notes") },
    ];

    const shortHtml = shortFields
        .filter(f => f.value)
        .map(f => `
            <div class="detail-field">
                <span class="detail-label">${f.label}</span>
                <span class="detail-value">${escHtml(f.value)}</span>
            </div>`)
        .join("");

    const doiHtml = doiUrl
        ? `<div class="detail-field">
               <span class="detail-label">DOI</span>
               <span class="detail-value"><a href="${doiUrl}" target="_blank" rel="noopener">${escHtml(doi)}</a></span>
           </div>`
        : "";

    const longHtml = longFields
        .filter(f => f.value)
        .map(f => `
            <div class="detail-field detail-field--wide">
                <span class="detail-label">${f.label}</span>
                <span class="detail-value">${escHtmlNl(f.value)}</span>
            </div>`)
        .join("");

    const allHtml = shortHtml + doiHtml + longHtml;

    const submissionHtml = submissionFields
        .filter(f => f.value)
        .map(f => `
            <div class="detail-sub-field">
                <span class="detail-sub-label">${f.label}:</span>
                <span class="detail-sub-value">${escHtmlNl(f.value)}</span>
            </div>`)
        .join("");

    const mainSection  = allHtml.trim()
        ? `<div class="detail-grid">${allHtml}</div>`
        : "";
    const subSection = submissionHtml
        ? `<div class="detail-submission">
               <span class="detail-submission-heading">Submission Info</span>
               <div class="detail-submission-grid">${submissionHtml}</div>
           </div>`
        : "";

    if (!mainSection && !subSection) {
        return '<div class="detail-card"><p class="detail-empty">No additional information recorded for this entry.</p></div>';
    }

    return `<div class="detail-card">${mainSection}${subSection}</div>`;
}

// ─── DATA LOADING ─────────────────────────────────────────────────────────────

function loadData() {
    return new Promise((resolve) => {
        Papa.parse(SHEET_CSV_URL || LOCAL_CSV, {
            download: true,
            header: true,
            skipEmptyLines: true,
            transformHeader: h => h.trim(),
            transform:       v => v.trim(),
            complete: results => resolve(results.data),
            error:    err => {
                console.error("CSV load failed:", err);
                document.getElementById("table").innerHTML =
                    `<p style="padding:24px;color:#c0392b">
                       Failed to load data. If running locally, open this folder with
                       a local web server (e.g. VS Code Live Server).
                     </p>`;
                resolve([]);
            },
        });
    });
}

// ─── STATS ────────────────────────────────────────────────────────────────────

function updateStats(data) {
    const total    = data.length;
    const count2D  = data.filter(r => (r["2D/3D"] || "").trim().toUpperCase() === "2D").length;
    const count3D  = data.filter(r => (r["2D/3D"] || "").trim().toUpperCase() === "3D").length;
    const diseases = new Set(
        data
            .map(r => (r["Disease model"] || "").trim())
            .filter(d => d && d.toLowerCase() !== "normal skin" && d !== "—")
    );

    document.getElementById("stat-total").textContent    = total;
    document.getElementById("stat-2d").textContent       = count2D;
    document.getElementById("stat-3d").textContent       = count3D;
    document.getElementById("stat-diseases").textContent = diseases.size;
}

// ─── COLUMN TOGGLE ────────────────────────────────────────────────────────────

function buildColumnToggle() {
    const panel = document.getElementById("col-toggle-panel");
    const btn   = document.getElementById("col-toggle-btn");

    TOGGLEABLE.forEach(({ field, title }) => {
        const col = table.getColumn(field);
        if (!col) return;

        const label = document.createElement("label");
        const cb    = document.createElement("input");
        cb.type    = "checkbox";
        cb.checked = col.isVisible();

        cb.addEventListener("change", () => {
            cb.checked ? col.show() : col.hide();
        });

        label.appendChild(cb);
        label.appendChild(document.createTextNode(` ${title}`));
        panel.appendChild(label);
    });

    btn.addEventListener("click", e => {
        e.stopPropagation();
        const opening = panel.hidden;
        panel.hidden = !opening;
        btn.setAttribute("aria-expanded", opening);
    });

    document.addEventListener("click", e => {
        if (!panel.contains(e.target) && e.target !== btn) {
            panel.hidden = true;
            btn.setAttribute("aria-expanded", "false");
        }
    });
}
