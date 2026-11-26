const STORAGE_KEY = "hvdlxrd_saved_asins_v1";

const PRIMARY_FILTERS = [
  { id: "all", label: "All finds" },
  { id: "holiday", label: "Holiday picks" },
  { id: "high_ticket", label: "Splurge gifts" },
  { id: "impulse", label: "Everyday favorites" },
  { id: "saved", label: "Saved" },
];

const state = {
  products: [],
  featured: [],
  spotlightIndex: 0,
  filter: "all",
  query: "",
  sort: "featured",
  saved: new Set(),
};

const els = {
  navSavedBtn: document.getElementById("nav-saved-btn"),
  savedCountNav: document.getElementById("saved-count-nav"),
  heroHolidayCta: document.getElementById("hero-holiday-cta"),
  heroAllCta: document.getElementById("hero-all-cta"),
  spotPrev: document.getElementById("spot-prev"),
  spotNext: document.getElementById("spot-next"),
  spotCounter: document.getElementById("spot-counter"),
  spotImg: document.getElementById("spot-img"),
  spotCat: document.getElementById("spot-cat"),
  spotRank: document.getElementById("spot-rank"),
  spotTitle: document.getElementById("spot-title"),
  spotRating: document.getElementById("spot-rating"),
  spotCta: document.getElementById("spot-cta"),
  spotSave: document.getElementById("spot-save"),
  pills: document.getElementById("filter-pills"),
  grid: document.getElementById("product-grid"),
  search: document.getElementById("search-input"),
  sort: document.getElementById("sort-select"),
  resultCount: document.getElementById("result-count"),
  clearBtn: document.getElementById("clear-filters"),
  emptyState: document.getElementById("empty-state"),
  emptyTitle: document.getElementById("empty-title"),
  emptyDesc: document.getElementById("empty-desc"),
  emptyReset: document.getElementById("empty-reset"),
  errorState: document.getElementById("error-state"),
  retryBtn: document.getElementById("retry-load"),
};

function loadSavedAsins() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.map(String)) : new Set();
  } catch {
    return new Set();
  }
}

function persistSavedAsins() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...state.saved]));
  } catch {
    // Ignore storage quota or private mode failures.
  }
}

function formatReviews(n) {
  if (n >= 1000) {
    return `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k`;
  }
  return String(n);
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function rankLabel(item) {
  return item.source_list === "new_releases" ? `New #${item.rank}` : `Best seller #${item.rank}`;
}

function countForFilter(filterId) {
  if (filterId === "all") return state.products.length;
  if (filterId === "holiday") return state.products.filter((p) => p.is_holiday_pick).length;
  if (filterId === "high_ticket") return state.products.filter((p) => p.is_high_ticket).length;
  if (filterId === "impulse") return state.products.filter((p) => p.is_impulse_pick).length;
  if (filterId === "saved") return state.products.filter((p) => state.saved.has(p.asin)).length;
  return state.products.filter((p) => p.category === filterId).length;
}

function updateSavedNav() {
  const count = countForFilter("saved");
  els.savedCountNav.textContent = String(count);
  els.navSavedBtn.classList.toggle("is-active", state.filter === "saved");
}

function renderSpotlight() {
  if (!state.featured.length) return;
  const idx = ((state.spotlightIndex % state.featured.length) + state.featured.length) % state.featured.length;
  state.spotlightIndex = idx;
  const item = state.featured[idx];
  const isSaved = state.saved.has(item.asin);

  els.spotCounter.textContent = `${idx + 1} / ${state.featured.length}`;
  els.spotImg.src = item.image_url;
  els.spotImg.alt = item.title;
  els.spotCat.textContent = item.category;
  els.spotRank.textContent = rankLabel(item);
  els.spotTitle.textContent = item.title;
  els.spotRating.textContent = `${item.rating.toFixed(1)} out of 5 stars (${formatReviews(item.review_count)} reviews)`;
  els.spotCta.href = item.affiliate_url;
  els.spotSave.dataset.asin = item.asin;
  els.spotSave.textContent = isSaved ? "Saved" : "Save";
  els.spotSave.classList.toggle("is-saved", isSaved);
  els.spotSave.setAttribute("aria-pressed", String(isSaved));
}

function renderPills() {
  const categoryCounts = new Map();
  for (const p of state.products) {
    categoryCounts.set(p.category, (categoryCounts.get(p.category) || 0) + 1);
  }
  const categories = [...categoryCounts.keys()].sort((a, b) => categoryCounts.get(b) - categoryCounts.get(a));
  const tabs = [...PRIMARY_FILTERS, ...categories.map((cat) => ({ id: cat, label: cat }))];

  els.pills.innerHTML = tabs
    .map((tab) => {
      const count = countForFilter(tab.id);
      const active = state.filter === tab.id ? " is-active" : "";
      const selected = state.filter === tab.id ? "true" : "false";
      return `<button class="pill${active}" type="button" role="tab" aria-selected="${selected}" data-filter="${escapeHtml(
        tab.id
      )}">${escapeHtml(tab.label)} <span class="pill-count num">${count}</span></button>`;
    })
    .join("");
}

function getFilteredProducts() {
  const q = state.query.trim().toLowerCase();
  const filtered = state.products.filter((p) => {
    if (state.filter === "holiday" && !p.is_holiday_pick) return false;
    if (state.filter === "high_ticket" && !p.is_high_ticket) return false;
    if (state.filter === "impulse" && !p.is_impulse_pick) return false;
    if (state.filter === "saved" && !state.saved.has(p.asin)) return false;
    if (
      state.filter !== "all" &&
      state.filter !== "holiday" &&
      state.filter !== "high_ticket" &&
      state.filter !== "impulse" &&
      state.filter !== "saved" &&
      p.category !== state.filter
    ) {
      return false;
    }
    if (!q) return true;
    return p.title.toLowerCase().includes(q) || p.category.toLowerCase().includes(q) || p.asin.toLowerCase() === q;
  });

  filtered.sort((a, b) => {
    if (state.sort === "rating") {
      return b.rating - a.rating || b.review_count - a.review_count;
    }
    if (state.sort === "reviews") {
      return b.review_count - a.review_count || b.rating - a.rating;
    }
    if (state.sort === "rank") {
      return a.rank - b.rank || b.featured_score - a.featured_score;
    }
    return b.featured_score - a.featured_score || a.rank - b.rank;
  });

  return filtered;
}

function renderProducts() {
  const items = getFilteredProducts();
  const hasActiveFilter = state.filter !== "all" || state.query.trim() !== "";
  els.clearBtn.hidden = !hasActiveFilter;
  els.resultCount.textContent = `Showing ${items.length} of ${state.products.length} verified finds`;

  if (items.length === 0) {
    els.grid.innerHTML = "";
    if (state.filter === "saved" && state.saved.size === 0) {
      els.emptyTitle.textContent = "Your shortlist is empty";
      els.emptyDesc.textContent = "Tap Save on any item to keep a personal gift list while browsing.";
    } else {
      els.emptyTitle.textContent = "No finds match that filter";
      els.emptyDesc.textContent = "Try clearing the search query or switching back to all 150 verified picks.";
    }
    els.emptyState.hidden = false;
    return;
  }

  els.emptyState.hidden = true;
  els.grid.innerHTML = items
    .map((item) => {
      const isSaved = state.saved.has(item.asin);
      const holidayClass = item.is_holiday_pick ? " is-holiday" : "";
      const holidayFlag = item.is_holiday_pick ? '<span class="card-flag">Holiday pick</span>' : "";
      return `
        <article class="product-card${holidayClass}" data-asin="${escapeHtml(item.asin)}">
          <div class="card-media">
            ${holidayFlag}
            <img src="${escapeHtml(item.image_url)}" alt="${escapeHtml(item.title)}" loading="lazy" />
          </div>
          <div class="card-body">
            <div class="card-meta-top">
              <span class="small-label">${escapeHtml(item.category)}</span>
              <span class="small-label num">${escapeHtml(rankLabel(item))}</span>
            </div>
            <h3 class="card-title">${escapeHtml(item.title)}</h3>
            <div class="card-rating num">
              ${item.rating.toFixed(1)} out of 5 (${formatReviews(item.review_count)} reviews)
            </div>
            <div class="card-actions">
              <button
                class="btn-save${isSaved ? " is-saved" : ""}"
                type="button"
                data-save-asin="${escapeHtml(item.asin)}"
                aria-pressed="${isSaved}"
              >${isSaved ? "Saved" : "Save"}</button>
              <a
                class="btn"
                href="${escapeHtml(item.affiliate_url)}"
                target="_blank"
                rel="noopener noreferrer sponsored"
              >Check on Amazon</a>
            </div>
          </div>
        </article>`;
    })
    .join("");
}

function toggleSave(asin) {
  if (!asin) return;
  if (state.saved.has(asin)) {
    state.saved.delete(asin);
  } else {
    state.saved.add(asin);
  }
  persistSavedAsins();
  updateSavedNav();
  renderSpotlight();
  renderPills();
  renderProducts();
}

function applyFilter(filterId, scrollToCatalog = false) {
  state.filter = filterId;
  updateSavedNav();
  renderPills();
  renderProducts();
  if (scrollToCatalog) {
    document.getElementById("catalog")?.scrollIntoView({ behavior: "smooth" });
  }
}

function resetFilters() {
  state.query = "";
  els.search.value = "";
  applyFilter("all", false);
}

async function loadCatalog() {
  els.errorState.hidden = true;
  els.resultCount.textContent = "Loading curated finds...";
  try {
    const res = await fetch("./products.json");
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    state.products = await res.json();
    state.featured = state.products.filter((p) => p.is_holiday_pick).slice(0, 5);
    if (state.featured.length < 5) {
      state.featured = state.products.slice(0, 5);
    }
    updateSavedNav();
    renderSpotlight();
    renderPills();
    renderProducts();
  } catch {
    els.grid.innerHTML = "";
    els.resultCount.textContent = "Catalog unavailable";
    els.errorState.hidden = false;
  }
}

function bindEvents() {
  els.spotPrev.addEventListener("click", () => {
    state.spotlightIndex -= 1;
    renderSpotlight();
  });

  els.spotNext.addEventListener("click", () => {
    state.spotlightIndex += 1;
    renderSpotlight();
  });

  els.spotSave.addEventListener("click", () => {
    toggleSave(els.spotSave.dataset.asin);
  });

  els.navSavedBtn.addEventListener("click", () => {
    applyFilter("saved", true);
  });

  els.heroHolidayCta.addEventListener("click", (ev) => {
    ev.preventDefault();
    applyFilter("holiday", true);
  });

  els.heroAllCta.addEventListener("click", (ev) => {
    ev.preventDefault();
    state.query = "";
    els.search.value = "";
    applyFilter("all", true);
  });

  document.querySelectorAll("[data-lane]").forEach((btn) => {
    btn.addEventListener("click", () => {
      applyFilter(btn.dataset.lane, true);
    });
  });

  els.pills.addEventListener("click", (ev) => {
    const btn = ev.target.closest("button[data-filter]");
    if (!btn) return;
    applyFilter(btn.dataset.filter, false);
  });

  els.grid.addEventListener("click", (ev) => {
    const btn = ev.target.closest("button[data-save-asin]");
    if (!btn) return;
    toggleSave(btn.dataset.saveAsin);
  });

  els.search.addEventListener("input", () => {
    state.query = els.search.value;
    renderProducts();
  });

  els.sort.addEventListener("change", () => {
    state.sort = els.sort.value;
    renderProducts();
  });

  els.clearBtn.addEventListener("click", resetFilters);
  els.emptyReset.addEventListener("click", resetFilters);
  els.retryBtn.addEventListener("click", loadCatalog);
}

state.saved = loadSavedAsins();
bindEvents();
loadCatalog();
