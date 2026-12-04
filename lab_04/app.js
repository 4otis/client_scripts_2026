const ITEMS_KEY = "readingList_items";
const FILTER_KEY = "readingList_filter";
const DRAFT_KEY = "readingList_draft";

const FILTERS = ["all", "to-read", "read"];

let items = [];
let nextId = 1;
let currentFilter = "all";

const listEl = document.getElementById("reading-list");
const emptyEl = document.getElementById("empty-message");
const warningEl = document.getElementById("storage-warning");
const errorEl = document.getElementById("error-message");
const titleInput = document.getElementById("title-input");
const filterButtons = document.querySelectorAll(".filter-btn");

function showWarning(message) {
    warningEl.textContent = message;
    warningEl.classList.remove("hidden");
}

function showErrorMessage(message) {
    errorEl.textContent = message;
    errorEl.classList.remove("hidden");
}

function hideErrorMessage() {
    errorEl.textContent = "";
    errorEl.classList.add("hidden");
}

function isCorrectRecord(record) {
    return (
        record !== null &&
        typeof record === "object" &&
        !Array.isArray(record) &&
        typeof record.id === "number" &&
        Number.isFinite(record.id) &&
        typeof record.title === "string" &&
        record.title.trim() !== "" &&
        (record.status === "to-read" || record.status === "read")
    );
}

function loadItems() {
    let raw = null;
    try {
        raw = localStorage.getItem(ITEMS_KEY);
    } catch (e) {
        showWarning("Не удалось прочитать сохранённый список (localStorage недоступен). Открыт пустой список.");
        return;
    }
    if (raw === null) return;

    let parsed = null;
    try {
        parsed = JSON.parse(raw);
    } catch (e) {
        showWarning("Сохранённый список повреждён. Открыт пустой список.");
        return;
    }
    if (!Array.isArray(parsed)) {
        showWarning("Сохранённый список повреждён. Открыт пустой список.");
        return;
    }
    if (!parsed.every(isCorrectRecord)) {
        showWarning("Сохранённый список повреждён. Открыт пустой список.");
        return;
    }
    items = parsed;
    nextId = items.reduce((max, item) => Math.max(max, item.id), 0) + 1;
}

function loadFilter() {
    let raw = null;
    try {
        raw = localStorage.getItem(FILTER_KEY);
    } catch (e) {
        return;
    }
    if (raw !== null && FILTERS.includes(raw)) {
        currentFilter = raw;
    }
}

function saveItems() {
    try {
        localStorage.setItem(ITEMS_KEY, JSON.stringify(items));
    } catch (e) {
        showWarning("Не удалось сохранить список. Изменения доступны только до перезагрузки страницы.");
    }
}

function saveFilter() {
    try {
        localStorage.setItem(FILTER_KEY, currentFilter);
    } catch (e) {
        showWarning("Не удалось сохранить выбранный фильтр.");
    }
}

function saveDraft() {
    try {
        sessionStorage.setItem(DRAFT_KEY, titleInput.value);
    } catch (e) {
        showWarning("Не удалось сохранить черновик.");
    }
}

function removeDraft() {
    try {
        sessionStorage.removeItem(DRAFT_KEY);
    } catch (e) {
        showWarning("Не удалось удалить черновик.");
    }
}

function restoreDraft() {
    let draft = null;
    try {
        draft = sessionStorage.getItem(DRAFT_KEY);
    } catch (e) {
        return;
    }
    if (draft !== null) {
        titleInput.value = draft;
    }
}

function getVisibleItems() {
    if (currentFilter === "to-read") {
        return items.filter((item) => item.status === "to-read");
    }
    if (currentFilter === "read") {
        return items.filter((item) => item.status === "read");
    }
    return items;
}

function renderFilters() {
    for (const button of filterButtons) {
        button.classList.toggle("active", button.dataset.filter === currentFilter);
    }
}

function renderList() {
    listEl.textContent = "";

    const visible = getVisibleItems();

    if (visible.length === 0) {
        emptyEl.classList.remove("hidden");
        return;
    }
    emptyEl.classList.add("hidden");

    for (const item of visible) {
        const li = document.createElement("li");
        li.classList.add(item.status);

        const titleSpan = document.createElement("span");
        titleSpan.className = "title";
        titleSpan.textContent = item.title;
        li.appendChild(titleSpan);

        const statusBadge = document.createElement("span");
        statusBadge.className = "status-badge";
        statusBadge.textContent = item.status === "read" ? "Прочитано" : "К прочтению";
        li.appendChild(statusBadge);

        const toggleBtn = document.createElement("button");
        toggleBtn.type = "button";
        toggleBtn.dataset.action = "toggle";
        toggleBtn.dataset.id = String(item.id);
        toggleBtn.textContent = item.status === "read" ? "Вернуть к прочтению" : "Отметить прочитанным";
        li.appendChild(toggleBtn);

        const deleteBtn = document.createElement("button");
        deleteBtn.type = "button";
        deleteBtn.dataset.action = "delete";
        deleteBtn.dataset.id = String(item.id);
        deleteBtn.textContent = "Удалить";
        li.appendChild(deleteBtn);

        listEl.appendChild(li);
    }
}

function renderAll() {
    renderFilters();
    renderList();
}

function setFilter(filter) {
    currentFilter = filter;
    saveFilter();
    renderAll();
}

document.getElementById("add-form").addEventListener("submit", function (event) {
    event.preventDefault();

    const title = titleInput.value.trim();
    if (title === "") {
        showErrorMessage("Название записи не может быть пустым.");
        return;
    }
    hideErrorMessage();

    items.push({ id: nextId, title: title, status: "to-read" });
    nextId++;

    titleInput.value = "";
    removeDraft();
    saveItems();
    renderAll();
});

titleInput.addEventListener("input", saveDraft);

filterButtons.forEach(function (button) {
    button.addEventListener("click", function () {
        setFilter(button.dataset.filter);
    });
});

listEl.addEventListener("click", function (event) {
    const button = event.target.closest("button");
    if (!button) return;

    const id = Number(button.dataset.id);

    if (button.dataset.action === "toggle") {
        const item = items.find((i) => i.id === id);
        if (item) {
            item.status = item.status === "read" ? "to-read" : "read";
            saveItems();
            renderAll();
        }
        return;
    }

    if (button.dataset.action === "delete") {
        items = items.filter((i) => i.id !== id);
        saveItems();
        renderAll();
    }
});

loadItems();
loadFilter();
restoreDraft();
renderAll();
