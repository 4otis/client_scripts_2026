import { products } from "./data.js";
import { populateCategories, renderProducts } from "./ui.js";

const searchInput = document.getElementById("search-input");
const categorySelect = document.getElementById("category-select");
const sortSelect = document.getElementById("sort-select");
const resetButton = document.getElementById("reset-btn");
const productList = document.getElementById("product-list");
const emptyMessage = document.getElementById("empty-message");
const resultsCount = document.getElementById("results-count");

function updateCatalog() {
    const query = searchInput.value.trim().toLocaleLowerCase("ru");
    const category = categorySelect.value;
    const sort = sortSelect.value;

    let visibleProducts = products.filter((product) => {
        const matchesQuery = product.name.toLocaleLowerCase("ru").includes(query);
        const matchesCategory = category === "all" || product.category === category;
        return matchesQuery && matchesCategory;
    });

    if (sort === "asc") {
        visibleProducts = visibleProducts.toSorted((a, b) => a.price - b.price);
    } else if (sort === "desc") {
        visibleProducts = visibleProducts.toSorted((a, b) => b.price - a.price);
    }

    renderProducts(visibleProducts, productList, emptyMessage, resultsCount);
}

searchInput.addEventListener("input", updateCatalog);
categorySelect.addEventListener("change", updateCatalog);
sortSelect.addEventListener("change", updateCatalog);

resetButton.addEventListener("click", () => {
    searchInput.value = "";
    categorySelect.value = "all";
    sortSelect.value = "none";
    updateCatalog();
    searchInput.focus();
});

populateCategories(products, categorySelect);
updateCatalog();
