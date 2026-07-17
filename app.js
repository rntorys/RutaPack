const STORAGE_KEY = "maleta-lista-state-v2";

const recommendedCategories = [
  "Poleras",
  "Ropa interior",
  "Calcetines",
  "Pantalones y shorts",
  "Polerones",
  "Aseo",
  "Tecnologia",
  "Extras",
];

const state = loadState();
let activeFilter = "all";
let dragState = null;

const els = {
  resetStatus: document.querySelector("#reset-status"),
  summaryTotal: document.querySelector("#summary-total"),
  summaryClean: document.querySelector("#summary-clean"),
  summaryDirty: document.querySelector("#summary-dirty"),
  summaryCategories: document.querySelector("#summary-categories"),
  showCategoryForm: document.querySelector("#show-category-form"),
  categoryForm: document.querySelector("#category-form"),
  categoryName: document.querySelector("#category-name"),
  cancelCategory: document.querySelector("#cancel-category"),
  recommendations: document.querySelector("#recommendations"),
  filterButtons: document.querySelectorAll(".filter-button"),
  categoryList: document.querySelector("#category-list"),
  categoryTemplate: document.querySelector("#category-template"),
  itemTemplate: document.querySelector("#item-template"),
};

init();

function init() {
  initParticles();
  renderRecommendations();
  bindEvents();
  render();
}

function initParticles() {
  const canvas = document.querySelector("#particle-canvas");
  if (!canvas || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const ctx = canvas.getContext("2d");
  const particles = [];
  const particleCount = Math.min(72, Math.max(34, Math.floor(window.innerWidth / 9)));
  let width = 0;
  let height = 0;
  let animationFrame = 0;

  function resize() {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * ratio);
    canvas.height = Math.floor(height * ratio);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  function createParticle() {
    return {
      x: Math.random() * width,
      y: Math.random() * height,
      size: Math.random() * 2.4 + 0.9,
      speedX: (Math.random() - 0.5) * 0.22,
      speedY: Math.random() * -0.22 - 0.08,
      alpha: Math.random() * 0.34 + 0.16,
      hueShift: Math.random(),
    };
  }

  function seedParticles() {
    particles.length = 0;
    for (let i = 0; i < particleCount; i += 1) {
      particles.push(createParticle());
    }
  }

  function draw() {
    ctx.clearRect(0, 0, width, height);

    particles.forEach((particle) => {
      particle.x += particle.speedX;
      particle.y += particle.speedY;

      if (particle.y < -10) particle.y = height + 10;
      if (particle.x < -10) particle.x = width + 10;
      if (particle.x > width + 10) particle.x = -10;

      const gradient = ctx.createRadialGradient(
        particle.x,
        particle.y,
        0,
        particle.x,
        particle.y,
        particle.size * 7,
      );
      const color = particle.hueShift > 0.5 ? "255, 190, 188" : "176, 210, 255";
      gradient.addColorStop(0, `rgba(${color}, ${particle.alpha})`);
      gradient.addColorStop(1, `rgba(${color}, 0)`);

      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size * 7, 0, Math.PI * 2);
      ctx.fill();
    });

    for (let i = 0; i < particles.length; i += 1) {
      for (let j = i + 1; j < particles.length; j += 1) {
        const a = particles[i];
        const b = particles[j];
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        const distance = Math.hypot(dx, dy);

        if (distance < 118) {
          ctx.strokeStyle = `rgba(255, 255, 255, ${0.11 * (1 - distance / 118)})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }
    }

    animationFrame = requestAnimationFrame(draw);
  }

  resize();
  seedParticles();
  draw();

  window.addEventListener("resize", () => {
    cancelAnimationFrame(animationFrame);
    resize();
    seedParticles();
    draw();
  });
}

function bindEvents() {
  els.showCategoryForm.addEventListener("click", () => {
    els.categoryForm.classList.remove("is-hidden");
    els.categoryName.focus();
  });

  els.cancelCategory.addEventListener("click", () => {
    hideCategoryForm();
  });

  els.categoryForm.addEventListener("submit", (event) => {
    event.preventDefault();
    createCategory(els.categoryName.value);
  });

  els.recommendations.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    els.categoryName.value = button.dataset.name;
    els.categoryName.focus();
  });

  els.resetStatus.addEventListener("click", () => {
    state.categories.forEach((category) => {
      category.items.forEach((item) => {
        item.dirty = false;
      });
    });
    persistAndRender();
  });

  els.filterButtons.forEach((button) => {
    button.addEventListener("click", () => {
      activeFilter = button.dataset.filter;
      els.filterButtons.forEach((entry) => {
        entry.classList.toggle("is-active", entry === button);
      });
      renderCategories();
    });
  });

  els.categoryList.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;

    const categoryNode = button.closest(".category-block");
    const category = categoryNode ? findCategory(categoryNode.dataset.id) : null;
    if (!category) return;

    if (button.classList.contains("add-item")) {
      const form = categoryNode.querySelector(".item-form");
      form.classList.remove("is-hidden");
      form.querySelector("input").focus();
      return;
    }

    if (button.classList.contains("cancel-item")) {
      const form = button.closest(".item-form");
      form.reset();
      form.classList.add("is-hidden");
      return;
    }

    if (button.classList.contains("remove-category")) {
      const shouldRemove = window.confirm(`Eliminar la categoria "${category.name}" y todos sus elementos?`);
      if (!shouldRemove) return;
      state.categories = state.categories.filter((entry) => entry.id !== category.id);
      persistAndRender();
      return;
    }

    const itemNode = button.closest(".item-card");
    const item = itemNode ? findItem(category, itemNode.dataset.id) : null;
    if (!item) return;

    if (button.classList.contains("dirty-toggle")) {
      item.dirty = !item.dirty;
      persistAndRender();
    }

    if (button.classList.contains("duplicate-item")) {
      category.items.splice(category.items.indexOf(item) + 1, 0, createItem(item.description));
      persistAndRender();
    }

    if (button.classList.contains("remove-item")) {
      category.items = category.items.filter((entry) => entry.id !== item.id);
      persistAndRender();
    }
  });

  els.categoryList.addEventListener("pointerdown", (event) => {
    const handle = event.target.closest(".drag-handle");
    if (!handle) return;
    startItemDrag(event, handle);
  });

  els.categoryList.addEventListener("submit", (event) => {
    event.preventDefault();
    const form = event.target.closest(".item-form");
    if (!form) return;

    const categoryNode = form.closest(".category-block");
    const category = findCategory(categoryNode.dataset.id);
    const input = form.querySelector("input");
    const description = input.value.trim();

    if (!category || !description) return;

    category.items.push(createItem(description));
    form.reset();
    form.classList.add("is-hidden");
    persistAndRender();
  });

  els.categoryList.addEventListener("input", (event) => {
    const categoryNode = event.target.closest(".category-block");
    const category = categoryNode ? findCategory(categoryNode.dataset.id) : null;
    if (!category) return;

    if (event.target.classList.contains("category-name-input")) {
      category.name = cleanName(event.target.value);
      persist();
    }

    if (event.target.classList.contains("inline-item-input")) {
      const itemNode = event.target.closest(".item-card");
      const item = findItem(category, itemNode.dataset.id);
      if (item) {
        item.description = event.target.value;
        persist();
      }
    }
  });

}

function renderRecommendations() {
  els.recommendations.innerHTML = "";
  recommendedCategories.forEach((name) => {
    const button = document.createElement("button");
    button.className = "recommendation-chip";
    button.type = "button";
    button.dataset.name = name;
    button.textContent = name;
    els.recommendations.append(button);
  });
}

function render() {
  renderSummary();
  renderCategories();
}

function renderSummary() {
  const totals = getTotals();
  els.summaryTotal.textContent = totals.total;
  els.summaryClean.textContent = totals.clean;
  els.summaryDirty.textContent = totals.dirty;
  els.summaryCategories.textContent = state.categories.length;
}

function renderCategories() {
  els.categoryList.innerHTML = "";

  if (!state.categories.length) {
    const empty = document.createElement("section");
    empty.className = "empty-state";
    empty.textContent = "Crea una categoria para empezar a armar tu maleta.";
    els.categoryList.append(empty);
    return;
  }

  state.categories.forEach((category) => {
    const node = els.categoryTemplate.content.firstElementChild.cloneNode(true);
    const totals = getCategoryTotals(category);

    node.dataset.id = category.id;
    node.querySelector(".category-name-input").value = category.name;
    node.querySelector(".category-count").textContent = `${totals.clean}/${totals.total}`;

    const itemsNode = node.querySelector(".items");
    const visibleItems = category.items.filter(passesFilter);

    if (!category.items.length) {
      const empty = document.createElement("p");
      empty.className = "category-empty";
      empty.textContent = "Sin elementos todavia.";
      itemsNode.append(empty);
    } else if (!visibleItems.length) {
      const empty = document.createElement("p");
      empty.className = "category-empty";
      empty.textContent = "No hay elementos para este filtro.";
      itemsNode.append(empty);
    } else {
      visibleItems.forEach((item) => itemsNode.append(renderItem(item)));
    }

    els.categoryList.append(node);
  });
}

function renderItem(item) {
  const node = els.itemTemplate.content.firstElementChild.cloneNode(true);
  node.dataset.id = item.id;
  node.classList.toggle("is-dirty", item.dirty);
  node.querySelector(".inline-item-input").value = item.description;
  node.querySelector(".dirty-toggle").textContent = item.dirty ? "Reponer" : "Sucio";
  return node;
}

function passesFilter(item) {
  if (activeFilter === "clean") return !item.dirty;
  if (activeFilter === "dirty") return item.dirty;
  return true;
}

function createCategory(name) {
  const clean = cleanName(name);
  if (!clean) return;

  state.categories.push({
    id: createId(),
    name: clean,
    items: [],
  });

  hideCategoryForm();
  persistAndRender();
}

function hideCategoryForm() {
  els.categoryForm.reset();
  els.categoryForm.classList.add("is-hidden");
}

function createItem(description) {
  return {
    id: createId(),
    description,
    dirty: false,
  };
}

function findCategory(id) {
  return state.categories.find((category) => category.id === id);
}

function findItem(category, id) {
  return category.items.find((item) => item.id === id);
}

function startItemDrag(event, handle) {
  const itemNode = handle.closest(".item-card");
  const categoryNode = handle.closest(".category-block");
  const category = categoryNode ? findCategory(categoryNode.dataset.id) : null;
  if (!itemNode || !categoryNode || !category) return;

  event.preventDefault();
  handle.setPointerCapture?.(event.pointerId);
  const rect = itemNode.getBoundingClientRect();
  const placeholder = document.createElement("div");
  placeholder.className = "drag-placeholder";
  placeholder.style.height = `${rect.height}px`;
  itemNode.before(placeholder);

  dragState = {
    category,
    categoryNode,
    itemNode,
    handle,
    placeholder,
    pointerId: event.pointerId,
    offsetX: event.clientX - rect.left,
    offsetY: event.clientY - rect.top,
  };

  itemNode.classList.add("is-dragging");
  itemNode.style.width = `${rect.width}px`;
  itemNode.style.height = `${rect.height}px`;
  itemNode.style.transform = `translate3d(${rect.left}px, ${rect.top}px, 0)`;
  categoryNode.classList.add("is-sorting");
  window.addEventListener("pointermove", handleItemDrag);
  window.addEventListener("pointerup", finishItemDrag, { once: true });
  window.addEventListener("pointercancel", finishItemDrag, { once: true });
}

function handleItemDrag(event) {
  if (!dragState) return;
  event.preventDefault();

  const x = event.clientX - dragState.offsetX;
  const y = event.clientY - dragState.offsetY;
  dragState.itemNode.style.transform = `translate3d(${x}px, ${y}px, 0)`;

  const itemsNode = dragState.categoryNode.querySelector(".items");
  const afterElement = getDragAfterElement(itemsNode, event.clientY);

  if (!afterElement) {
    itemsNode.append(dragState.placeholder);
  } else if (afterElement !== dragState.placeholder) {
    itemsNode.insertBefore(dragState.placeholder, afterElement);
  }
}

function finishItemDrag() {
  if (!dragState) return;

  dragState.placeholder.before(dragState.itemNode);
  dragState.itemNode.classList.remove("is-dragging");
  dragState.itemNode.removeAttribute("style");
  dragState.placeholder.remove();

  const orderedIds = [...dragState.categoryNode.querySelectorAll(".item-card")].map((node) => node.dataset.id);
  const orderedVisibleItems = orderedIds
    .map((id) => findItem(dragState.category, id))
    .filter(Boolean);
  let visibleIndex = 0;

  dragState.category.items = dragState.category.items.map((item) => {
    if (!passesFilter(item)) return item;
    const nextItem = orderedVisibleItems[visibleIndex];
    visibleIndex += 1;
    return nextItem || item;
  });

  dragState.categoryNode.classList.remove("is-sorting");
  if (dragState.handle.hasPointerCapture?.(dragState.pointerId)) {
    dragState.handle.releasePointerCapture(dragState.pointerId);
  }
  window.removeEventListener("pointermove", handleItemDrag);
  window.removeEventListener("pointerup", finishItemDrag);
  window.removeEventListener("pointercancel", finishItemDrag);
  persist();
  dragState = null;
}

function getDragAfterElement(container, y) {
  const items = [...container.querySelectorAll(".item-card:not(.is-dragging)")];

  return items.reduce(
    (closest, child) => {
      const box = child.getBoundingClientRect();
      const offset = y - box.top - box.height / 2;

      if (offset < 0 && offset > closest.offset) {
        return { offset, element: child };
      }

      return closest;
    },
    { offset: Number.NEGATIVE_INFINITY, element: null },
  ).element;
}

function getTotals() {
  return state.categories.reduce(
    (acc, category) => {
      category.items.forEach((item) => {
        acc.total += 1;
        if (item.dirty) acc.dirty += 1;
        else acc.clean += 1;
      });
      return acc;
    },
    { total: 0, clean: 0, dirty: 0 },
  );
}

function getCategoryTotals(category) {
  return category.items.reduce(
    (acc, item) => {
      acc.total += 1;
      if (item.dirty) acc.dirty += 1;
      else acc.clean += 1;
      return acc;
    },
    { total: 0, clean: 0, dirty: 0 },
  );
}

function persistAndRender() {
  persist();
  render();
}

function persist() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && Array.isArray(saved.categories)) {
      return {
        categories: saved.categories.map(normalizeCategory),
      };
    }
  } catch (error) {
    console.warn("No se pudo cargar la maleta guardada", error);
  }

  return { categories: [] };
}

function normalizeCategory(category) {
  return {
    id: category.id || createId(),
    name: cleanName(category.name) || "Categoria",
    items: Array.isArray(category.items) ? category.items.flatMap(normalizeItem) : [],
  };
}

function normalizeItem(item) {
  const quantity = clampNumber(Number(item.quantity || 1), 1, 99);
  return Array.from({ length: quantity }, () => ({
    id: createId(),
    description: String(item.description || ""),
    dirty: Boolean(item.dirty),
  }));
}

function cleanName(value) {
  return String(value || "").trim();
}

function clampNumber(value, min, max) {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.round(value)));
}

function createId() {
  if (window.crypto && typeof window.crypto.randomUUID === "function") {
    return window.crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}
