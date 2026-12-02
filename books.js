/* books.js
   FR4:Browse Books
   FR5:Search Books "title , author"
   FR6:View Book Details
   the sort are  here, they are part of Browse Books */

const Books = {

  getAll: function () {
    return DB.get(KEYS.books, []);
  },

  save: function (list) {
    return DB.set(KEYS.books, list);
  },

  getById: function (id) {
    const books = this.getAll();
    for (let i = 0; i < books.length; i++) {
      if (books[i].bookId === id) {
        return books[i];
      }
    }
    return null;
  },

  // FR5: keep the books that have the word in the title or in the author name
  search: function (list, word) {
    word = word.trim().toLowerCase();
    if (word === "") {
      return list;
    }
    const result = [];
    for (let i = 0; i < list.length; i++) {
      const title = list[i].title.toLowerCase();
      const author = list[i].author.toLowerCase();
      if (title.indexOf(word) !== -1 || author.indexOf(word) !== -1) {
        result.push(list[i]);
      }
    }
    return result;
  },

  // text that shows if the book is available **
  availabilityHtml: function (book) {
    if (book.stockQuantity === 0) {
      return '<span class="badge badge-out">Out of Stock</span>';
    }
    if (book.stockQuantity <= LOW_STOCK_LIMIT) {
      return '<span class="badge badge-low">Only ' + book.stockQuantity + ' left</span>';
    }
    return '<span class="badge badge-ok">In Stock</span>';
  }
};
// html of one book card***
function bookCardHtml(book) {
  const detailsLink = pageUrl("book-details.html") + "?id=" + book.bookId;
  let disabled = "";
  if (book.stockQuantity === 0) {
    disabled = " disabled";
  }
  return '<div class="book-card">' +
    '<a href="' + detailsLink + '">' + coverHtml(book) + '</a>' +
    '<div class="info">' +
    '<h3>' + escapeHtml(book.title) + '</h3>' +
    '<div class="author">by ' + escapeHtml(book.author) + '</div>' +
    '<div class="price">' + formatPrice(book.price) + '</div>' +
    Books.availabilityHtml(book) +
    '<div class="actions">' +
    '<a class="btn btn-light" href="' + detailsLink + '">Details</a>' +
    '<button class="btn btn-accent" data-add-to-cart="' + book.bookId + '"' + disabled + '>Add to Cart</button>' +
    '</div>' +
    '</div>' +
    '</div>';
}


// ********* index.html ****
function setupHomePage() {
  const featuredBox = document.getElementById("featured-books");
  if (!featuredBox) {
    return;
  }
  const books = Books.getAll();

  // featured books = the first 4 books
  let html = "";
  for (let i = 0; i < books.length && i < 4; i++) {
    html += bookCardHtml(books[i]);
  }
  featuredBox.innerHTML = html;

  // category cards
  const categories = Books.getCategories();
  let categoryHtml = "";
  for (let i = 0; i < categories.length; i++) {
    categoryHtml += '<a class="category-card" href="' + pageUrl("catalog.html") + '?category=' + encodeURIComponent(categories[i]) + '">' +
      escapeHtml(categories[i]) + '</a>';
  }
  document.getElementById("category-list").innerHTML = categoryHtml;

  // search bar in the hero section
  document.getElementById("hero-search").addEventListener("submit", function (event) {
    event.preventDefault();
    const word = document.getElementById("hero-search-input").value.trim();
    goTo(pageUrl("catalog.html") + "?q=" + encodeURIComponent(word));
  });
}

// **** catalog.html *******
function setupCatalogPage() {
  const grid = document.getElementById("catalog-grid");
  if (!grid) {
    return;
  }
  const searchInput = document.getElementById("search-input");
  const categorySelect = document.getElementById("category-select");
  const sortSelect = document.getElementById("sort-select");
  // show the books that match the search, the category and the sort
  function showBooks() {
    let list = Books.getAll();
    list = Books.search(list, searchInput.value);

    document.getElementById("result-count").textContent = list.length + " book(s) found";
    if (list.length === 0) {
      grid.innerHTML = '<div class="empty-state" style="grid-column: 1 / -1;">No books found.</div>';
      return;
    }
    let html = "";
    for (let i = 0; i < list.length; i++) {
      html += bookCardHtml(list[i]);
    }
    grid.innerHTML = html;
  }

  searchInput.addEventListener("input", showBooks);
  document.getElementById("reset-filters").addEventListener("click", function () {
    searchInput.value = "";
    categorySelect.value = "all";
    sortSelect.value = "title";
    showBooks();
  });
  showBooks();
}

// **** book-details.html *********
function setupDetailsPage() {
  const box = document.getElementById("book-details");
  if (!box) {
    return;
  }
  const book = Books.getById(getQueryParam("id"));
  if (book === null) {
    box.innerHTML = '<div class="empty-state">Book not found.<br><a class="btn" href="catalog.html">Back to Catalog</a></div>';
    return;
  }
  let disabled = "";
  let buttonText = "Add to Cart";
  if (book.stockQuantity === 0) {
    disabled = " disabled";
    buttonText = "Out of Stock";
  }
  box.innerHTML =
    '<div class="details">' +
    '<div>' + coverHtml(book) + '</div>' +
    '<div>' +
    '<span class="tag">' + escapeHtml(book.category) + '</span>' +
    '<h1>' + escapeHtml(book.title) + '</h1>' +
    '<div class="muted">by ' + escapeHtml(book.author) + '</div>' +
    '<div class="price">' + formatPrice(book.price) + '</div>' +
    Books.availabilityHtml(book) +
    '<p class="description">' + escapeHtml(book.description) + '</p>' +
    '<div class="buy-row">' +
    '<input type="number" id="detail-qty" min="1" value="1"' + disabled + '>' +
    '<button class="btn btn-accent" id="detail-add" data-add-to-cart="' + book.bookId + '"' + disabled + '>' + buttonText + '</button>' +
    '<a class="btn btn-light" href="catalog.html">Back to Catalog</a>' +
    '</div>' +
    '</div>' +
    '</div>';
}

document.addEventListener("DOMContentLoaded", function () {
  setupHomePage();
  setupCatalogPage();
  setupDetailsPage();
});