const SPECIAL_FILTERS = [
  { id: "all", label: "All Finds" },
  { id: "holiday", label: "Holiday Picks" },
  { id: "high_ticket", label: "Under-the-Tree Splurges" },
  { id: "impulse", label: "Everyday Favorites" },
];

const state = {
  products: [],
  filter: "all",
  query: "",
  sort: "featured",
};

const els = {
  pills: document.getElementById("filter-pills"),
  grid: document.getElementById("product-grid"),
  search: document.getElementById("search-input"),
  sort: document.getElementById("sort-select"),
  resultCount: document.getElementById("result-count"),
  clearBtn: document.getElementById("clear-filters"),
  emptyState: document.getElementById("empty-state"),
  emptyReset: document.getElementById("empty-reset"),
};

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

function countForFilter(filterId) {
  if (filterId === "all") return state.products.length;
  if (filterId === "holiday") return state.products.filter((p) => p.is_holiday_pick).length;
  if (filterId === "high_ticket") return state.products.filter((p) => p.is_high_ticket).length;
  if (filterId === "impulse") return state.products.filter((p) => p.is_impulse_pick).length;
  return state.products.filter((p) => p.category === filterId).length;
}

function renderPills() {
  const categoryCounts = new Map();
  for (const p of state.products) {
    categoryCounts.set(p.category, (categoryCounts.get(p.category) || 0) + 1);
  }
  const categories = [...categoryCounts.keys()].sort((a, b) => categoryCounts.get(b) - categoryCounts.get(a));
  const allTabs = [
    ...SPECIAL_FILTERS,
    ...categories.map((cat) => ({ id: cat, label: cat })),
  ];

  els.pills.innerHTML = allTabs
    .map((tab) => {
      const count = countForFilter(tab.id);
      const active = state.filter === tab.id ? " is-active" : "";
      const selected = state.filter === tab.id ? "true" : "false";
      return `<button class="pill${active}" type="button" role="tab" aria-selected="${selected}" data-filter="${escapeHtml(
        tab.id
      )}">${escapeHtml(tab.label)} <span class="pill-count">${count}</span></button>`;
    })
    .join("");
}

function getFilteredProducts() {
  const q = state.query.trim().toLowerCase();
  const filtered = state.products.filter((p) => {
    if (state.filter === "holiday" && !p.is_holiday_pick) return false;
    if (state.filter === "high_ticket" && !p.is_high_ticket) return false;
    if (state.filter === "impulse" && !p.is_impulse_pick) return false;
    if (
      state.filter !== "all" &&
      state.filter !== "holiday" &&
      state.filter !== "high_ticket" &&
      state.filter !== "impulse" &&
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
    els.emptyState.hidden = false;
    return;
  }

  els.emptyState.hidden = true;
  els.grid.innerHTML = items
    .map((item) => {
      const rankBadge = item.source_list === "new_releases" ? `New #${item.rank}` : `#${item.rank} Best Seller`;
      const holidayBadge = item.is_holiday_pick ? '<span class="badge badge-holiday">Holiday Pick</span>' : "";
      return `
        <article class="product-card" data-asin="${escapeHtml(item.asin)}">
          <div class="card-media">
            <div class="badge-row">
              <span class="badge">${escapeHtml(rankBadge)}</span>
              ${holidayBadge}
            </div>
            <img src="${escapeHtml(item.image_url)}" alt="${escapeHtml(item.title)}" loading="lazy" />
          </div>
          <div class="card-body">
            <div class="card-cat">${escapeHtml(item.category)}</div>
            <h2 class="card-title">${escapeHtml(item.title)}</h2>
            <div class="card-meta">
              <span class="star-rating">&#9733; ${item.rating.toFixed(1)}</span>
              <span>(${formatReviews(item.review_count)} reviews)</span>
            </div>
            <a class="cta-btn" href="${escapeHtml(item.affiliate_url)}" target="_blank" rel="noopener noreferrer sponsored">
              Check Price on Amazon &#8599;
            </a>
          </div>
        </article>`;
    })
    .join("");
}

function resetFilters() {
  state.filter = "all";
  state.query = "";
  els.search.value = "";
  renderPills();
  renderProducts();
}

async function init() {
  const res = await fetch("./products.json");
  if (!res.ok) {
    throw new Error(`Failed to load products.json (${res.status})`);
  }
  state.products = await res.json();
  renderPills();
  renderProducts();

  els.pills.addEventListener("click", (ev) => {
    const btn = ev.target.closest("button[data-filter]");
    if (!btn) return;
    state.filter = btn.dataset.filter;
    renderPills();
    renderProducts();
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
}

init().catch((err) => {
  els.resultCount.textContent = `Error loading finds: ${err.message}`;
});
