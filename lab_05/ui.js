const priceFormatter = new Intl.NumberFormat("ru-RU", {
    style: "currency",
    currency: "RUB",
    maximumFractionDigits: 0
});

export function populateCategories(products, selectElement) {
    const categories = [...new Set(products.map((product) => product.category))]
        .sort((a, b) => a.localeCompare(b, "ru"));

    for (const category of categories) {
        const option = document.createElement("option");
        option.value = category;
        option.textContent = category;
        selectElement.appendChild(option);
    }
}

export function renderProducts(products, listElement, emptyElement, countElement) {
    listElement.replaceChildren();
    emptyElement.hidden = products.length !== 0;
    countElement.textContent = `Показано: ${products.length}`;

    const fragment = document.createDocumentFragment();

    for (const product of products) {
        const card = document.createElement("article");
        card.className = "product-card";

        const category = document.createElement("p");
        category.className = "product-category";
        category.textContent = product.category;

        const name = document.createElement("h3");
        name.textContent = product.name;

        const price = document.createElement("p");
        price.className = "product-price";
        price.textContent = priceFormatter.format(product.price);

        card.append(category, name, price);
        fragment.appendChild(card);
    }

    listElement.appendChild(fragment);
}
