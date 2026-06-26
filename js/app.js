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

document.addEventListener("DOMContentLoaded", () => {
    if (GOOGLE_FORM_URL) {
        document.getElementById("submit-btn").href = GOOGLE_FORM_URL;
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

function escHtml(str) {
    return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

// ─── COLUMN DEFINITIONS ──────────────────────────────────────────────────────

const COLUMNS = [
    {
        title: "Paper Title",
        field: "Paper title",
        frozen: true,
        minWidth: 240,
        maxWidth: 380,
        headerFilter: "input",
        formatter: titleFormatter,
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
        title: "Journal",
        field: "Journal",
        width: 180,
        headerFilter: "input",
        tooltip: (e, cell) => cell.getValue() || "",
        formatter: truncFormatter(32),
    },
    {
        title: "DOI",
        field: "DOI",
        width: 80,
        hozAlign: "center",
        formatter: doiFormatter,
        headerFilter: false,
    },
    {
        title: "2D/3D",
        field: "2D/3D",
        width: 85,
        hozAlign: "center",
        headerFilter: "list",
        headerFilterParams: { valuesLookup: true, clearable: true },
        formatter: dimensionFormatter,
    },
    {
        title: "Model Type",
        field: "Type of Model",
        width: 175,
        headerFilter: "list",
        headerFilterParams: { valuesLookup: true, clearable: true },
        tooltip: (e, cell) => cell.getValue() || "",
        formatter: truncFormatter(28),
    },
    {
        title: "Disease",
        field: "Disease model",
        width: 165,
        headerFilter: "list",
        headerFilterParams: { valuesLookup: true, clearable: true },
        tooltip: (e, cell) => cell.getValue() || "",
    },
    {
        title: "Cell Types",
        field: "Cell types included",
        width: 210,
        headerFilter: "input",
        tooltip: (e, cell) => cell.getValue() || "",
        formatter: truncFormatter(36),
    },
    {
        title: "Laboratory",
        field: "Laboratory",
        width: 155,
        headerFilter: "input",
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
    {
        title: "Immune Cells",
        field: "Immune cell inclusion",
        width: 125,
        hozAlign: "center",
        formatter: yesNoFormatter,
        headerFilter: "list",
        headerFilterParams: { valuesLookup: true, clearable: true },
    },
    {
        title: "Hallmarks",
        field: "Recapitulated hallmarks",
        width: 200,
        headerFilter: "input",
        tooltip: (e, cell) => cell.getValue() || "",
        formatter: truncFormatter(34),
    },
    {
        title: "Methods",
        field: "Methods model generation",
        width: 200,
        headerFilter: "input",
        tooltip: (e, cell) => cell.getValue() || "",
        formatter: truncFormatter(34),
    },
    {
        title: "Culture Duration",
        field: "Culture duration",
        width: 132,
        headerFilter: "input",
    },
    {
        title: "Treatment",
        field: "Treatment/Cytokines",
        width: 175,
        headerFilter: "input",
        tooltip: (e, cell) => cell.getValue() || "",
        formatter: truncFormatter(30),
    },
    {
        title: "Gene/Protein Expr.",
        field: "Gene/Protein expression",
        width: 175,
        headerFilter: "input",
        tooltip: (e, cell) => cell.getValue() || "",
        formatter: truncFormatter(30),
    },
    {
        title: "Key Findings",
        field: "Noteworthy findings",
        width: 240,
        headerFilter: "input",
        tooltip: (e, cell) => cell.getValue() || "",
        formatter: truncFormatter(42),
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
];

// Fields shown in the column-visibility toggle panel
const TOGGLEABLE = [
    { field: "Laboratory",                title: "Laboratory" },
    { field: "Histology",                 title: "Histology" },
    { field: "IF",                        title: "IF" },
    { field: "Immune cell inclusion",     title: "Immune Cells" },
    { field: "Recapitulated hallmarks",   title: "Hallmarks" },
    { field: "Methods model generation",  title: "Methods" },
    { field: "Culture duration",          title: "Culture Duration" },
    { field: "Treatment/Cytokines",       title: "Treatment" },
    { field: "Gene/Protein expression",   title: "Gene/Protein" },
    { field: "Noteworthy findings",       title: "Key Findings" },
    { field: "Notes",                     title: "Notes" },
    { field: "Added by",                  title: "Added by" },
];

// ─── TABLE INIT ───────────────────────────────────────────────────────────────

async function initTable() {
    const data = await loadData();

    table = new Tabulator("#table", {
        data,
        columns: COLUMNS,
        layout: "fitData",
        height: "calc(100vh - 290px)",
        minHeight: 300,
        placeholder: "No records match the current filters.",
        resizableColumns: true,
        headerFilterLiveFilterDelay: 250,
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
            "Cell types included", "Type of Model", "Laboratory",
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
    const total     = data.length;
    const count2D   = data.filter(r => (r["2D/3D"] || "").trim().toUpperCase() === "2D").length;
    const count3D   = data.filter(r => (r["2D/3D"] || "").trim().toUpperCase() === "3D").length;
    const diseases  = new Set(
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
