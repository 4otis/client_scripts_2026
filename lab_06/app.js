const form = document.getElementById("comment-form");
const nameInput = document.getElementById("name-input");
const commentInput = document.getElementById("comment-input");
const nameError = document.getElementById("name-error");
const commentError = document.getElementById("comment-error");
const statusMessage = document.getElementById("form-status");
const commentsList = document.getElementById("comments-list");
const commentsCount = document.getElementById("comments-count");
const emptyMessage = document.getElementById("empty-message");

const comments = [];
let nextId = 1;

function validate(name, text) {
    const errors = { name: "", comment: "" };

    if (name.length < 2 || name.length > 30) {
        errors.name = "Имя должно содержать от 2 до 30 символов после удаления пробелов по краям.";
    }

    if (text.length < 1 || text.length > 200) {
        errors.comment = "Комментарий должен содержать от 1 до 200 символов после удаления пробелов по краям.";
    }

    return errors;
}

function showErrors(errors) {
    nameError.textContent = errors.name;
    commentError.textContent = errors.comment;
    nameInput.setAttribute("aria-invalid", String(Boolean(errors.name)));
    commentInput.setAttribute("aria-invalid", String(Boolean(errors.comment)));
}

function updateCounter() {
    commentsCount.textContent = `Всего комментариев: ${comments.length}`;
    emptyMessage.hidden = comments.length !== 0;
}

function createCommentElement(comment) {
    const article = document.createElement("article");
    article.className = "comment-card";
    article.dataset.id = String(comment.id);

    const header = document.createElement("div");
    header.className = "comment-header";

    const author = document.createElement("strong");
    author.className = "comment-author";
    author.textContent = comment.name;

    const time = document.createElement("time");
    time.dateTime = comment.createdAt.toISOString();
    time.textContent = comment.createdAt.toLocaleString("ru-RU");

    header.append(author, time);

    const text = document.createElement("p");
    text.className = "comment-text";
    text.textContent = comment.text;

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.className = "delete-btn";
    deleteButton.dataset.action = "delete";
    deleteButton.textContent = "Удалить";
    deleteButton.setAttribute("aria-label", `Удалить комментарий от ${comment.name}`);

    article.append(header, text, deleteButton);
    return article;
}

form.addEventListener("submit", (event) => {
    event.preventDefault();

    const name = nameInput.value.trim();
    const text = commentInput.value.trim();
    const errors = validate(name, text);

    showErrors(errors);
    statusMessage.textContent = "";

    if (errors.name || errors.comment) {
        (errors.name ? nameInput : commentInput).focus();
        return;
    }

    const comment = {
        id: nextId++,
        name,
        text,
        createdAt: new Date()
    };

    comments.push(comment);
    commentsList.appendChild(createCommentElement(comment));
    updateCounter();

    form.reset();
    showErrors({ name: "", comment: "" });
    statusMessage.textContent = "Комментарий добавлен.";
    nameInput.focus();
});

nameInput.addEventListener("input", () => {
    nameError.textContent = "";
    nameInput.setAttribute("aria-invalid", "false");
    statusMessage.textContent = "";
});

commentInput.addEventListener("input", () => {
    commentError.textContent = "";
    commentInput.setAttribute("aria-invalid", "false");
    statusMessage.textContent = "";
});

commentsList.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-action='delete']");
    if (!button) return;

    const card = button.closest(".comment-card");
    const id = Number(card.dataset.id);
    const index = comments.findIndex((comment) => comment.id === id);
    if (index === -1) return;

    comments.splice(index, 1);
    card.remove();
    updateCounter();
    statusMessage.textContent = "Комментарий удалён.";
});

updateCounter();
