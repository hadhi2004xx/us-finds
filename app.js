const STORAGE_KEY = "hvdlxrd_saved_asins_v1";

const VIBE_DEFS = [
  { id: "dont_need_anything", label: 'For people who "don\'t need anything"', short: "Hard to shop for" },
  { id: "wfh_desk", label: "WFH & desk", short: "Tech & WFH" },
  { id: "cozy_winter", label: "Cozy winter", short: "Cozy winter" },
  { id: "travel_edc", label: "Travel & carry-on", short: "Travel & EDC" },
  { id: "kitchen_coffee", label: "Kitchen & coffee", short: "Home & kitchen" },
  { id: "outdoors_fitness", label: "Outdoors & fitness", short: "Outdoors" },
  { id: "family_kids", label: "Family & kids", short: "Family & kids" },
  { id: "pet_parent", label: "Pet parents", short: "Pet parent" },
];

const FINDER_VIBES = [
  { id: "all", label: "Surprise mix" },
  ...VIBE_DEFS.map((v) => ({ id: v.id, label: v.short })),
];

const FINDER_TIERS = [
  { id: "all", label: "Any level" },
  { id: "everyday", label: "Everyday treat" },
  { id: "mid", label: "Crowd pleaser" },
  { id: "splurge", label: "Big splurge" },
];

const PRIMARY_FILTERS = [
  { id: "all", label: "All finds", isVibe: false },
  { id: "holiday", label: "Holiday picks", isVibe: false },
  { id: "high_ticket", label: "Splurge gifts", isVibe: false },
  { id: "impulse", label: "Everyday favorites", isVibe: false },
  { id: "saved", label: "Saved", isVibe: false },
  ...VIBE_DEFS.map((v) => ({ id: `vibe:${v.id}`, label: v.label, isVibe: true })),
];

const state = {
  products: [],
  featured: [],
  spotlightIndex: 0,
  finderVibe: "dont_need_anything",
  finderTier: "all",
  finderSeed: 0,
  filter: "all",
  query: "",
  sort: "featured",
  saved: new Set(),
  sharedAsins: [],
  sharedMode: false,
  initialFilter: null,
  initialVibe: null,
  initialItem: null,
  modalAsin: null,
  lastFocused: null,
};

const els = {
  navSavedBtn: document.getElementById("nav-saved-btn"),
  savedCountNav: document.getElementById("saved-count-nav"),
  heroHolidayCta: document.getElementById("hero-holiday-cta"),
  heroSurpriseBtn: document.getElementById("hero-surprise-btn"),
  heroAllCta: document.getElementById("hero-all-cta"),
  spotPrev: document.getElementById("spot-prev"),
  spotNext: document.getElementById("spot-next"),
  spotCounter: document.getElementById("spot-counter"),
  spotOpenBtn: document.getElementById("spot-open-btn"),
  spotImg: document.getElementById("spot-img"),
  spotCat: document.getElementById("spot-cat"),
  spotRank: document.getElementById("spot-rank"),
  spotTitle: document.getElementById("spot-title"),
  spotWhy: document.getElementById("spot-why"),
  spotRating: document.getElementById("spot-rating"),
  spotCta: document.getElementById("spot-cta"),
  spotSave: document.getElementById("spot-save"),
  finderVibePills: document.getElementById("finder-vibe-pills"),
  finderTierPills: document.getElementById("finder-tier-pills"),
  finderGrid: document.getElementById("finder-grid"),
  finderShuffle: document.getElementById("finder-shuffle"),
  finderSeeAll: document.getElementById("finder-see-all"),
  catalogSurpriseBtn: document.getElementById("catalog-surprise-btn"),
  shareBar: document.getElementById("share-bar"),
  shareBarText: document.getElementById("share-bar-text"),
  copyShareBtn: document.getElementById("copy-share-btn"),
  exitSharedBtn: document.getElementById("exit-shared-btn"),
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
  modal: document.getElementById("quick-view-modal"),
  modalClose: document.getElementById("modal-close"),
  modalImg: document.getElementById("modal-img"),
  modalTitle: document.getElementById("modal-title"),
  modalCat: document.getElementById("modal-cat"),
  modalRank: document.getElementById("modal-rank"),
  modalRating: document.getElementById("modal-rating"),
  modalWhy: document.getElementById("modal-why"),
  modalCta: document.getElementById("modal-cta"),
  modalSave: document.getElementById("modal-save"),
  modalAnother: document.getElementById("modal-another"),
  modalCopyLink: document.getElementById("modal-copy-link"),
  modalSimilar: document.getElementById("modal-similar"),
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

function readUrlParams() {
  const params = new URLSearchParams(window.location.search);
  const rawSaved = params.get("saved") || "";
  const sharedAsins = [...new Set(rawSaved.split(",").map((s) => s.trim().toUpperCase()).filter(Boolean))];
  const rawVibe = (params.get("vibe") || "").trim();
  const initialVibe = VIBE_DEFS.some((v) => v.id === rawVibe) ? rawVibe : null;
  const rawFilter = (params.get("filter") || "").trim();
  const allowedFilters = new Set(["holiday", "high_ticket", "impulse", "all", "saved"]);
  let initialFilter = null;
  if (initialVibe) {
    initialFilter = `vibe:${initialVibe}`;
  } else if (allowedFilters.has(rawFilter)) {
    initialFilter = rawFilter;
  }
  const rawItem = (params.get("item") || "").trim().toUpperCase();
  return {
    sharedAsins,
    initialVibe,
    initialFilter,
    initialItem: rawItem || null,
  };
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

function matchesFilter(p, filterId) {
  if (filterId === "all") return true;
  if (filterId === "holiday") return p.is_holiday_pick;
  if (filterId === "high_ticket") return p.is_high_ticket;
  if (filterId === "impulse") return p.is_impulse_pick;
  if (filterId === "saved") return state.saved.has(p.asin);
  if (filterId === "shared") return state.sharedAsins.includes(p.asin);
  if (filterId.startsWith("vibe:")) {
    const vibeId = filterId.slice(5);
    return Array.isArray(p.vibes) && p.vibes.includes(vibeId);
  }
  return p.category === filterId;
}

function countForFilter(filterId) {
  return state.products.filter((p) => matchesFilter(p, filterId)).length;
}

function updateSavedNav() {
  const count = countForFilter("saved");
  els.savedCountNav.textContent = String(count);
  els.navSavedBtn.classList.toggle("is-active", state.filter === "saved");
}

function updateShareBar() {
  const showShared = state.sharedMode && state.filter === "shared";
  const showSaved = state.saved.size > 0 && (state.filter === "saved" || state.saved.size >= 1);
  els.shareBar.hidden = !(showShared || showSaved);
  if (els.shareBar.hidden) return;

  if (showShared) {
    const validCount = countForFilter("shared");
    els.shareBarText.textContent = `Viewing shared gift list (${validCount} picks)`;
    els.exitSharedBtn.hidden = false;
    els.copyShareBtn.hidden = state.saved.size === 0;
  } else {
    els.shareBarText.textContent = `${state.saved.size} item${state.saved.size === 1 ? "" : "s"} in your shortlist. Share this link with family or friends.`;
    els.exitSharedBtn.hidden = true;
    els.copyShareBtn.hidden = false;
  }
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
  els.spotWhy.textContent = item.why_recommended;
  els.spotRating.textContent = `${item.rating.toFixed(1)} out of 5 stars (${formatReviews(item.review_count)} reviews)`;
  els.spotCta.href = item.affiliate_url;
  els.spotOpenBtn.dataset.asin = item.asin;
  els.spotSave.dataset.asin = item.asin;
  els.spotSave.textContent = isSaved ? "Saved" : "Save";
  els.spotSave.classList.toggle("is-saved", isSaved);
  els.spotSave.setAttribute("aria-pressed", String(isSaved));
}

function getFinderMatches() {
  return state.products.filter((p) => {
    const vibeOk = state.finderVibe === "all" || (Array.isArray(p.vibes) && p.vibes.includes(state.finderVibe));
    const tierOk = state.finderTier === "all" || p.price_tier === state.finderTier;
    return vibeOk && tierOk;
  });
}

function renderFinder() {
  els.finderVibePills.innerHTML = FINDER_VIBES.map((v) => {
    const active = state.finderVibe === v.id ? " is-active" : "";
    return `<button class="finder-pill${active}" type="button" data-finder-vibe="${escapeHtml(v.id)}" aria-pressed="${state.finderVibe === v.id}">${escapeHtml(v.label)}</button>`;
  }).join("");

  els.finderTierPills.innerHTML = FINDER_TIERS.map((t) => {
    const active = state.finderTier === t.id ? " is-active" : "";
    return `<button class="finder-pill${active}" type="button" data-finder-tier="${escapeHtml(t.id)}" aria-pressed="${state.finderTier === t.id}">${escapeHtml(t.label)}</button>`;
  }).join("");

  const matches = getFinderMatches();
  els.finderSeeAll.textContent = `See all ${matches.length} matches`;
  els.finderSeeAll.disabled = matches.length === 0;

  if (matches.length === 0) {
    els.finderGrid.innerHTML =
      '<div class="finder-empty">No items match that exact combination. Pick "Any level" or switch category.</div>';
    return;
  }

  const start = (state.finderSeed * 4) % matches.length;
  const picks = [];
  for (let i = 0; i < Math.min(4, matches.length); i++) {
    picks.push(matches[(start + i) % matches.length]);
  }

  els.finderGrid.innerHTML = picks
    .map((item) => {
      const isSaved = state.saved.has(item.asin);
      return `
        <article class="finder-card" data-asin="${escapeHtml(item.asin)}">
          <button class="finder-card-img-btn" type="button" data-open-asin="${escapeHtml(item.asin)}" aria-label="View details for ${escapeHtml(item.title)}">
            <img src="${escapeHtml(item.image_url)}" alt="${escapeHtml(item.title)}" loading="lazy" />
          </button>
          <h3 class="finder-card-title">${escapeHtml(item.title)}</h3>
          <p class="finder-card-why">${escapeHtml(item.why_recommended)}</p>
          <div class="card-actions">
            <button class="btn-save${isSaved ? " is-saved" : ""}" type="button" data-save-asin="${escapeHtml(item.asin)}" aria-pressed="${isSaved}">${isSaved ? "Saved" : "Save"}</button>
            <a class="btn btn--small" href="${escapeHtml(item.affiliate_url)}" target="_blank" rel="noopener noreferrer sponsored">Check on Amazon</a>
          </div>
        </article>`;
    })
    .join("");
}

function renderPills() {
  const categoryCounts = new Map();
  for (const p of state.products) {
    categoryCounts.set(p.category, (categoryCounts.get(p.category) || 0) + 1);
  }
  const categories = [...categoryCounts.keys()].sort((a, b) => categoryCounts.get(b) - categoryCounts.get(a));
  const tabs = [
    ...PRIMARY_FILTERS,
    ...categories.map((cat) => ({ id: cat, label: cat, isVibe: false })),
  ];
  if (state.sharedMode) {
    tabs.unshift({ id: "shared", label: "Shared list", isVibe: true });
  }

  els.pills.innerHTML = tabs
    .map((tab) => {
      const count = countForFilter(tab.id);
      const active = state.filter === tab.id ? " is-active" : "";
      const vibeCls = tab.isVibe ? " is-vibe" : "";
      const selected = state.filter === tab.id ? "true" : "false";
      return `<button class="pill${vibeCls}${active}" type="button" role="tab" aria-selected="${selected}" data-filter="${escapeHtml(
        tab.id
      )}">${escapeHtml(tab.label)} <span class="pill-count num">${count}</span></button>`;
    })
    .join("");
}

function getFilteredProducts() {
  const q = state.query.trim().toLowerCase();
  const filtered = state.products.filter((p) => {
    if (!matchesFilter(p, state.filter)) return false;
    if (!q) return true;
    return (
      p.title.toLowerCase().includes(q) ||
      p.category.toLowerCase().includes(q) ||
      p.why_recommended.toLowerCase().includes(q) ||
      p.asin.toLowerCase() === q
    );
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
  updateShareBar();

  if (items.length === 0) {
    els.grid.innerHTML = "";
    if (state.filter === "saved" && state.saved.size === 0) {
      els.emptyTitle.textContent = "Your shortlist is empty";
      els.emptyDesc.textContent = "Tap Save on any item to build a personal gift list you can share.";
    } else {
      els.emptyTitle.textContent = "No finds match that filter";
      els.emptyDesc.textContent = `Try clearing the search query or switching back to all ${state.products.length} verified picks.`;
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
            <button class="card-media-btn" type="button" data-open-asin="${escapeHtml(item.asin)}" aria-label="View details for ${escapeHtml(item.title)}">
              <img src="${escapeHtml(item.image_url)}" alt="${escapeHtml(item.title)}" loading="lazy" />
            </button>
          </div>
          <div class="card-body">
            <h3 class="card-title">${escapeHtml(item.title)}</h3>
            <div class="card-meta-top">
              <span class="small-label">${escapeHtml(item.category)}</span>
              <span class="small-label num">${escapeHtml(rankLabel(item))}</span>
            </div>
            <p class="card-why">${escapeHtml(item.why_recommended)}</p>
            <div class="card-rating-row">
              <span class="card-rating num">${item.rating.toFixed(1)} stars (${formatReviews(item.review_count)})</span>
              <button class="card-detail-trigger" type="button" data-open-asin="${escapeHtml(item.asin)}">Details</button>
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

function renderModal(item) {
  if (!item) return;
  state.modalAsin = item.asin;
  const isSaved = state.saved.has(item.asin);

  els.modalImg.src = item.image_url;
  els.modalImg.alt = item.title;
  els.modalTitle.textContent = item.title;
  els.modalCat.textContent = item.category;
  els.modalRank.textContent = rankLabel(item);
  els.modalRating.textContent = `${item.rating.toFixed(1)} out of 5 stars (${formatReviews(item.review_count)} reviews)`;
  els.modalWhy.textContent = item.why_recommended;
  els.modalCta.href = item.affiliate_url;
  els.modalSave.dataset.asin = item.asin;
  els.modalSave.textContent = isSaved ? "Saved" : "Save";
  els.modalSave.classList.toggle("is-saved", isSaved);
  els.modalSave.setAttribute("aria-pressed", String(isSaved));
  if (els.modalCopyLink) {
    clearTimeout(Number(els.modalCopyLink.dataset.copyTimer || 0));
    els.modalCopyLink.textContent = "Copy link";
  }

  const similar = state.products
    .filter((p) => p.asin !== item.asin && (p.category === item.category || p.vibes.some((v) => item.vibes.includes(v))))
    .slice(0, 3);

  els.modalSimilar.innerHTML = similar
    .map(
      (sim) => `
      <button class="similar-btn" type="button" data-open-asin="${escapeHtml(sim.asin)}">
        <img src="${escapeHtml(sim.image_url)}" alt="${escapeHtml(sim.title)}" />
        <span class="similar-btn-title">${escapeHtml(sim.title)}</span>
      </button>`
    )
    .join("");
}

function openModal(asin) {
  const item = state.products.find((p) => p.asin === asin);
  if (!item) return;
  if (els.modal.hidden) {
    state.lastFocused = document.activeElement;
  }
  renderModal(item);
  els.modal.hidden = false;
  els.modalClose.focus();
}

function closeModal() {
  if (els.modal.hidden) return;
  els.modal.hidden = true;
  state.modalAsin = null;
  if (state.lastFocused && typeof state.lastFocused.focus === "function") {
    state.lastFocused.focus();
  }
}

function openSurprisePick() {
  const pool = state.products.filter((p) => p.rating >= 4.6 && p.review_count >= 500);
  const candidates = (pool.length ? pool : state.products).filter((p) => p.asin !== state.modalAsin);
  const pickList = candidates.length ? candidates : state.products;
  if (!pickList.length) return;
  const pick = pickList[Math.floor(Math.random() * pickList.length)];
  openModal(pick.asin);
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
  renderFinder();
  renderPills();
  renderProducts();
  if (state.modalAsin === asin) {
    const current = state.products.find((p) => p.asin === asin);
    if (current) renderModal(current);
  }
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
  if (state.sharedMode && state.filter === "shared") {
    state.sharedMode = false;
    window.history.replaceState({}, "", window.location.pathname);
  }
  applyFilter("all", false);
}

async function copyUrlWithFeedback(btn, url, copiedLabel, promptMessage) {
  if (!btn) return;
  const defaultLabel = btn.dataset.defaultLabel || btn.textContent;
  btn.dataset.defaultLabel = defaultLabel;
  try {
    await navigator.clipboard.writeText(url);
    btn.textContent = copiedLabel;
  } catch {
    window.prompt(promptMessage, url);
    btn.textContent = "Link ready";
  }
  clearTimeout(Number(btn.dataset.copyTimer || 0));
  const timer = setTimeout(() => {
    btn.textContent = defaultLabel;
  }, 2000);
  btn.dataset.copyTimer = String(timer);
}

function copyShareLink() {
  const asins = [...state.saved];
  if (!asins.length) return;
  const url = `${window.location.origin}${window.location.pathname}?saved=${encodeURIComponent(asins.join(","))}`;
  copyUrlWithFeedback(els.copyShareBtn, url, "Link copied", "Copy your shareable gift list link:");
}

function copyModalItemLink() {
  if (!state.modalAsin) return;
  const url = `${window.location.origin}${window.location.pathname}?item=${encodeURIComponent(state.modalAsin)}`;
  copyUrlWithFeedback(els.modalCopyLink, url, "Copied", "Copy this product link:");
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

    if (state.sharedAsins.length > 0) {
      state.sharedMode = true;
      state.filter = "shared";
    } else if (state.initialFilter) {
      state.filter = state.initialFilter;
      if (state.initialVibe) {
        state.finderVibe = state.initialVibe;
      }
    }

    updateSavedNav();
    renderSpotlight();
    renderFinder();
    renderPills();
    renderProducts();

    const matchedItem = state.initialItem ? state.products.find((p) => p.asin === state.initialItem) : null;
    if (matchedItem) {
      openModal(matchedItem.asin);
    } else if (!state.sharedMode && state.initialFilter) {
      document.getElementById("catalog")?.scrollIntoView({ behavior: "auto" });
    }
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

  els.spotOpenBtn.addEventListener("click", () => {
    openModal(els.spotOpenBtn.dataset.asin);
  });

  els.spotSave.addEventListener("click", () => {
    toggleSave(els.spotSave.dataset.asin);
  });

  els.heroSurpriseBtn.addEventListener("click", openSurprisePick);
  els.catalogSurpriseBtn.addEventListener("click", openSurprisePick);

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

  els.finderVibePills.addEventListener("click", (ev) => {
    const btn = ev.target.closest("button[data-finder-vibe]");
    if (!btn) return;
    state.finderVibe = btn.dataset.finderVibe;
    state.finderSeed = 0;
    renderFinder();
  });

  els.finderTierPills.addEventListener("click", (ev) => {
    const btn = ev.target.closest("button[data-finder-tier]");
    if (!btn) return;
    state.finderTier = btn.dataset.finderTier;
    state.finderSeed = 0;
    renderFinder();
  });

  els.finderShuffle.addEventListener("click", () => {
    state.finderSeed += 1;
    renderFinder();
  });

  els.finderSeeAll.addEventListener("click", () => {
    if (state.finderVibe !== "all") {
      applyFilter(`vibe:${state.finderVibe}`, true);
    } else if (state.finderTier === "splurge") {
      applyFilter("high_ticket", true);
    } else if (state.finderTier === "everyday") {
      applyFilter("impulse", true);
    } else {
      applyFilter("all", true);
    }
  });

  els.finderGrid.addEventListener("click", (ev) => {
    const saveBtn = ev.target.closest("button[data-save-asin]");
    if (saveBtn) {
      toggleSave(saveBtn.dataset.saveAsin);
      return;
    }
    const openBtn = ev.target.closest("button[data-open-asin]");
    if (openBtn) {
      openModal(openBtn.dataset.openAsin);
    }
  });

  els.pills.addEventListener("click", (ev) => {
    const btn = ev.target.closest("button[data-filter]");
    if (!btn) return;
    applyFilter(btn.dataset.filter, false);
  });

  els.grid.addEventListener("click", (ev) => {
    const saveBtn = ev.target.closest("button[data-save-asin]");
    if (saveBtn) {
      toggleSave(saveBtn.dataset.saveAsin);
      return;
    }
    const openBtn = ev.target.closest("button[data-open-asin]");
    if (openBtn) {
      openModal(openBtn.dataset.openAsin);
    }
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
  els.copyShareBtn.addEventListener("click", copyShareLink);
  els.exitSharedBtn.addEventListener("click", () => {
    state.sharedMode = false;
    window.history.replaceState({}, "", window.location.pathname);
    applyFilter("all", false);
  });

  els.modalClose.addEventListener("click", closeModal);
  els.modalSave.addEventListener("click", () => toggleSave(els.modalSave.dataset.asin));
  els.modalAnother.addEventListener("click", openSurprisePick);
  els.modalCopyLink?.addEventListener("click", copyModalItemLink);
  els.modalSimilar.addEventListener("click", (ev) => {
    const btn = ev.target.closest("button[data-open-asin]");
    if (btn) openModal(btn.dataset.openAsin);
  });
  els.modal.addEventListener("click", (ev) => {
    if (ev.target === els.modal) closeModal();
  });
  document.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape" && !els.modal.hidden) closeModal();
  });
}

state.saved = loadSavedAsins();
const urlParams = readUrlParams();
state.sharedAsins = urlParams.sharedAsins;
state.initialVibe = urlParams.initialVibe;
state.initialFilter = urlParams.initialFilter;
state.initialItem = urlParams.initialItem;
bindEvents();
loadCatalog();
