const API_BASE = "https://gsi.fly.dev";
const PAGE_LIMIT = 100;

const grid         = document.getElementById("grid");
const modal        = document.getElementById("modal");
const modalContent = document.getElementById("modal-content");
const modalClose   = document.getElementById("modal-close");
const filterVision = document.getElementById("filter-vision");
const filterWeapon = document.getElementById("filter-weapon");
const filterRegion = document.getElementById("filter-region");
const filterRarity = document.getElementById("filter-rarity");
const btnReset     = document.getElementById("btn-reset");
const loadingMsg   = document.getElementById("loading-msg");
const errorMsg     = document.getElementById("error-msg");

let allCharacters = [];
let activeFilters = {};

function toApiVision(value) {
  return value ? value.charAt(0).toUpperCase() + value.slice(1) : "";
}

function toApiWeapon(value) {
  return value ? value.charAt(0).toUpperCase() + value.slice(1) : "";
}

function toApiRegion(value) {
  if (!value) return "";
  if (value === "nodkrai") return "Nod krai";
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function toApiRarity(value) {
  return value ? `${value}_star` : "";
}

async function fetchAllCharacters() {
  showLoading(true);
  hideError();

  try {
    const response = await fetch(`${API_BASE}/characters?page=1&limit=${PAGE_LIMIT}`);

    if (!response.ok) {
      throw new Error(`Server error: ${response.status}`);
    }

    const data = await response.json();
    allCharacters = Array.isArray(data) ? data : (data.results ?? []);
    renderCards(allCharacters);
  } catch (err) {
    showError(`Could not load characters. ${err.message}`);
  } finally {
    showLoading(false);
  }
}

async function applyFilters() {
  showLoading(true);
  hideError();
  clearGrid();

  const params = new URLSearchParams();
  if (activeFilters.vision) params.set("vision", toApiVision(activeFilters.vision));
  if (activeFilters.weapon) params.set("weapon", toApiWeapon(activeFilters.weapon));
  if (activeFilters.region) params.set("region", toApiRegion(activeFilters.region));
  if (activeFilters.rarity) params.set("rarity", toApiRarity(activeFilters.rarity));

  const hasFilters = [...params].length > 0;

  try {
    let characters;

    if (hasFilters) {
      const response = await fetch(`${API_BASE}/characters/search?${params.toString()}`);

      if (!response.ok) {
        throw new Error(`Server error: ${response.status}`);
      }

      const data = await response.json();
      characters = Array.isArray(data) ? data : (data.results ?? []);
    } else {
      characters = allCharacters;
    }

    if (characters.length === 0) {
      showError("No characters found with those filters. Try a different combination.");
      return;
    }

    renderCards(characters);
  } catch (err) {
    showError(`Filter error. ${err.message}`);
  } finally {
    showLoading(false);
  }
}

function renderCards(characters) {
  clearGrid();

  characters.forEach((character, index) => {
    const card = buildCard(character);
    grid.appendChild(card);

    setTimeout(() => {
      card.classList.add("show");
    }, index * 60);
  });
}

function buildCard(character) {
  const card = document.createElement("div");
  card.classList.add("card");
  card.setAttribute("data-id", character.id);

  const rarityClass = character.rarity === "5_star" ? "rarity-5" : "rarity-4";
  card.classList.add(rarityClass);

  const visionBadge = document.createElement("span");
  visionBadge.classList.add("vision-badge", `vision-${(character.vision || "").toLowerCase()}`);
  visionBadge.textContent = character.vision || "?";

  const img = document.createElement("img");
  img.classList.add("card-img");
  img.alt = character.name || "Character";
  img.loading = "lazy";

  const imgSrc = `https://ui-avatars.com/api/?name=${encodeURIComponent(character.name || "?")}&background=1d1d4d&color=fde6a3&size=200&bold=true&font-size=0.4`;
  img.src = imgSrc;

  const name = document.createElement("h3");
  name.classList.add("card-name");
  name.textContent = character.name || "Unknown";

  const meta = document.createElement("p");
  meta.classList.add("card-meta");
  meta.textContent = [character.weapon, character.vision].filter(Boolean).join(" · ") || "No information";

  const stars = document.createElement("div");
  stars.classList.add("card-stars");
  const starCount = character.rarity === "5_star" ? 5 : 4;
  stars.textContent = "★".repeat(starCount);

  card.appendChild(visionBadge);
  card.appendChild(img);
  card.appendChild(name);
  card.appendChild(meta);
  card.appendChild(stars);

  card.addEventListener("click", () => openModal(character.id));

  return card;
}

async function openModal(id) {
  modalContent.innerHTML = buildModalSkeleton();
  modal.classList.add("active");
  document.body.classList.add("no-scroll");

  try {
    const response = await fetch(`${API_BASE}/characters/${id}`);

    if (!response.ok) {
      throw new Error(`Character not found (${response.status})`);
    }

    const data = await response.json();
    const character = data.result ?? data;

    modalContent.innerHTML = buildModalBody(character);
  } catch (err) {
    modalContent.innerHTML = `
      <div class="modal-error">
        <p>${err.message}</p>
        <button onclick="closeModal()">Close</button>
      </div>
    `;
  }
}

function closeModal() {
  modal.classList.remove("active");
  document.body.classList.remove("no-scroll");
}

function buildModalSkeleton() {
  return `<div class="modal-skeleton">
    <div class="skeleton-img"></div>
    <div class="skeleton-line wide"></div>
    <div class="skeleton-line medium"></div>
    <div class="skeleton-line short"></div>
  </div>`;
}

function buildModalBody(character) {
  const imgSrc = `https://ui-avatars.com/api/?name=${encodeURIComponent(character.name || "?")}&background=1d1d4d&color=fde6a3&size=300&bold=true`;

  const rarityStars = character.rarity === "5_star" ? "★★★★★" : "★★★★";

  const titleText       = arrToText(character.title);
  const regionText      = arrToText(character.region);
  const affiliationText = arrToText(character.affiliation);
  const obtainText      = arrToText(character.how_to_obtain);

  const epithet = Array.isArray(character.title) ? character.title[0] : character.title;

  const voiceActor = character.voice_actors?.[0]?.English || "";

  return `
    <button class="modal-close-btn" id="modal-close-inner" aria-label="Close modal">✕</button>

    <div class="modal-header">
      <img class="modal-img" src="${imgSrc}" alt="${character.name}" />
      <div class="modal-headline">
        <span class="modal-vision vision-${(character.vision || "").toLowerCase()}">${character.vision || ""}</span>
        <h2 class="modal-name">${character.name || "Unknown"}</h2>
        ${epithet ? `<p class="modal-title">"${epithet}"</p>` : ""}
        <div class="modal-stars">${rarityStars}</div>
      </div>
    </div>

    <div class="modal-stats">
      ${buildStat("Weapon", character.weapon)}
      ${buildStat("Region", regionText)}
      ${buildStat("Birthday", character.birthday)}
      ${buildStat("Constellation", character.constellation)}
      ${buildStat("Affiliation", affiliationText)}
      ${buildStat("How to obtain", obtainText)}
      ${buildStat("Special dish", character.special_dish)}
      ${buildStat("Voice (EN)", voiceActor)}
    </div>

    ${titleText ? `
      <div class="modal-description">
        <p>${titleText}</p>
      </div>
    ` : ""}

    ${character.wiki_url ? `
      <a class="modal-wiki-link" href="${character.wiki_url}" target="_blank" rel="noopener noreferrer">
        View full wiki →
      </a>
    ` : ""}
  `;
}

function arrToText(value) {
  if (Array.isArray(value)) return value.join(", ");
  return value || "";
}

function buildStat(label, value) {
  if (!value) return "";
  return `<div class="stat-item">
    <span class="stat-label">${label}</span>
    <span class="stat-value">${value}</span>
  </div>`;
}

function initFilters() {
  [filterVision, filterWeapon, filterRegion, filterRarity].forEach(select => {
    select.addEventListener("change", () => {
      activeFilters = {
        vision: filterVision.value,
        weapon: filterWeapon.value,
        region: filterRegion.value,
        rarity: filterRarity.value,
      };
      applyFilters();
    });
  });

  btnReset.addEventListener("click", resetFilters);
}

function resetFilters() {
  filterVision.value = "";
  filterWeapon.value = "";
  filterRegion.value = "";
  filterRarity.value = "";
  activeFilters = {};
  renderCards(allCharacters);
}

function initModal() {
  modalClose.addEventListener("click", closeModal);

  modal.addEventListener("click", (e) => {
    if (e.target === modal) closeModal();
  });

  modalContent.addEventListener("click", (e) => {
    if (e.target.id === "modal-close-inner") closeModal();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && modal.classList.contains("active")) {
      closeModal();
    }
  });
}

function showLoading(state) {
  loadingMsg.style.display = state ? "flex" : "none";
}

function showError(message) {
  errorMsg.textContent = message;
  errorMsg.style.display = "block";
}

function hideError() {
  errorMsg.style.display = "none";
  errorMsg.textContent = "";
}

function clearGrid() {
  grid.innerHTML = "";
}

document.addEventListener("DOMContentLoaded", () => {
  initFilters();
  initModal();
  fetchAllCharacters();
});
