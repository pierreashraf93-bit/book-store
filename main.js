/* main.js
   Shared code for all pages. It must be the FIRST script in every page.
   It contains:
   1) settings
   2) saving and reading data from localStorage
   3) small helper functions
   4) messages (toast, alert, field errors)
   5) the login session
   6) the sample data
   7) the navbar and the footer */


// ===== 1) Settings =====
const STORE_NAME = "BookNest";
const CURRENCY = "$";
const LOW_STOCK_LIMIT = 5;     // a book with 1 to 5 copies has "low stock"

// the names we use to save data in localStorage
const KEYS = {
  users: "bk_users",
  books: "bk_books",
  carts: "bk_carts",
  orders: "bk_orders",
  session: "bk_session"
};

// every page has data-root in its <body>:
// index.html has "" and the pages inside the pages folder have "../"
// we use it to build the links correctly
const ROOT = document.body.dataset.root || "";


// ===== 2) localStorage =====
// localStorage can only keep text, so:
//   set -> JSON.stringify turns the data (array/object) into text
//   get -> JSON.parse turns the text back into data
const DB = {
  get: function (key, defaultValue) {
    const text = localStorage.getItem(key);
    if (text === null) {
      return defaultValue;       // nothing saved yet
    }
    return JSON.parse(text);
  },

  set: function (key, value) {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  },

  remove: function (key) {
    localStorage.removeItem(key);
  }
};


// ===== 3) Helper functions =====

// turns a password into a code before saving it (we never save the real password)
// this is a simple version for the project, it is not real security
function simpleHash(text) {
  let hash = 5381;
  for (let i = 0; i < text.length; i++) {
    hash = (hash * 33 + text.charCodeAt(i)) % 4294967296;
  }
  return "h" + hash;
}

// makes text safe before we put it inside HTML
// example: if someone types <b> it is shown as text, not as real HTML
function escapeHtml(text) {
  text = String(text);
  text = text.replace(/&/g, "&amp;");
  text = text.replace(/</g, "&lt;");
  text = text.replace(/>/g, "&gt;");
  text = text.replace(/"/g, "&quot;");
  text = text.replace(/'/g, "&#39;");
  return text;
}

// 9.5 -> $9.50
function formatPrice(amount) {
  return CURRENCY + Number(amount).toFixed(2);
}

// turns the saved date into a readable date
function formatDate(dateText) {
  return new Date(dateText).toLocaleString("en-GB");
}

// reads a value from the address, example: book-details.html?id=B001 -> getQueryParam("id") gives "B001"
function getQueryParam(name) {
  const params = new URLSearchParams(window.location.search);
  return params.get(name);
}

// links
function pageUrl(fileName) {
  return ROOT + "pages/" + fileName;
}

function homeUrl() {
  return ROOT + "index.html";
}

// the name of the current page (we use it to come back to this page after login)
function currentFile() {
  if (ROOT === "") {
    return "";
  }
  const parts = window.location.pathname.split("/");
  const fileName = parts[parts.length - 1];
  return fileName + window.location.search;
}

// go to another page
function goTo(url) {
  window.location.href = url;
}

// the book color must look like #aabbcc, if not we use a default color
function safeColor(color) {
  if (/^#[0-9a-fA-F]{6}$/.test(color)) {
    return color;
  }
  return "#2c4a7c";
}

// the big book cover (a colored box with the title and the author, no images)
function coverHtml(book) {
  return '<div class="cover" style="background:' + safeColor(book.color) + ';">' +
    '<span class="cover-title">' + escapeHtml(book.title) + '</span>' +
    '<span class="cover-author">' + escapeHtml(book.author) + '</span>' +
    '</div>';
}

// the small cover (used in the cart)
function smallCoverHtml(book) {
  return '<div class="cover-small" style="background:' + safeColor(book.color) + ';"></div>';
}


// ===== 4) Messages =====

// a small message that appears for 3 seconds (type: "success", "error" or "info")
function showToast(message, type) {
  let box = document.getElementById("toast-container");
  if (box === null) {
    box = document.createElement("div");
    box.id = "toast-container";
    document.body.appendChild(box);
  }
  const toast = document.createElement("div");
  toast.className = "toast " + type;
  toast.textContent = message;
  box.appendChild(toast);

  setTimeout(function () {
    toast.remove();
  }, 3000);
}

// a message inside the page (type: "success", "error" or "warning")
function showAlert(container, message, type) {
  if (container === null) {
    return;
  }
  container.innerHTML = '<div class="alert alert-' + type + '">' + escapeHtml(message) + '</div>';
}

// shows a red message under each wrong field of a form
// errors looks like { email: "Enter a valid email", phone: "..." }
function showFieldErrors(form, errors) {
  clearFieldErrors(form);
  for (const fieldName in errors) {
    const input = form.elements[fieldName];
    if (input) {
      input.classList.add("input-invalid");
      const small = document.createElement("small");
      small.className = "field-error";
      small.textContent = errors[fieldName];
      input.insertAdjacentElement("afterend", small);
    }
  }
}

// removes the red messages
function clearFieldErrors(form) {
  const messages = form.querySelectorAll(".field-error");
  for (let i = 0; i < messages.length; i++) {
    messages[i].remove();
  }
  const inputs = form.querySelectorAll(".input-invalid");
  for (let i = 0; i < inputs.length; i++) {
    inputs[i].classList.remove("input-invalid");
  }
}


// ===== 5) Login session =====
// when a user logs in we save { userId, role, name } under the "session" key
// when the user logs out we delete it

// returns the session, or null if nobody is logged in
function getSession() {
  return DB.get(KEYS.session, null);
}

// returns the full data of the logged in user, or null
function getCurrentUser() {
  const session = getSession();
  if (session === null) {
    return null;
  }
  const users = DB.get(KEYS.users, []);
  for (let i = 0; i < users.length; i++) {
    if (users[i].userId === session.userId) {
      return users[i];
    }
  }
  return null;
}

// how many books are in the cart of the logged in customer
function getCartCount() {
  const session = getSession();
  if (session === null || session.role !== "customer") {
    return 0;
  }
  const carts = DB.get(KEYS.carts, {});
  const items = carts[session.userId] || [];
  let count = 0;
  for (let i = 0; i < items.length; i++) {
    count = count + items[i].quantity;
  }
  return count;
}

// updates the small number next to "Cart" in the navbar
function refreshCartBadge() {
  const badge = document.getElementById("cart-badge");
  if (badge === null) {
    return;
  }
  const count = getCartCount();
  badge.textContent = count;
  if (count === 0) {
    badge.classList.add("hidden");
  } else {
    badge.classList.remove("hidden");
  }
}


// ===== 6) Sample data =====
// the first time the site opens, localStorage is empty,
// so we add the books and the two accounts (only once)

// makes one book object
function makeBook(id, title, author, category, price, stock, description, color) {
  return {
    bookId: id,
    title: title,
    author: author,
    category: category,
    price: price,
    stockQuantity: stock,
    description: description,
    color: color
  };
}

function seedData() {
  if (localStorage.getItem(KEYS.books) === null) {
    const books = [
      makeBook("B001", "Pride and Prejudice", "Jane Austen", "Fiction", 9.99, 25, "A classic story of love, family and social class in 19th century England, told with wit and charm.", "#8e4a6b"),
      makeBook("B002", "Frankenstein", "Mary Shelley", "Fiction", 8.5, 18, "A young scientist creates a living being and must face the terrible results of his experiment.", "#3f5b4a"),
      makeBook("B003", "The Time Machine", "H. G. Wells", "Science Fiction", 7.25, 30, "An inventor travels far into the future and discovers what has become of humanity.", "#2c4a7c"),
      makeBook("B004", "Dracula", "Bram Stoker", "Fiction", 9.25, 12, "A gothic horror novel told through letters and diary entries about the famous Count.", "#5a1f2b"),
      makeBook("B005", "Alice's Adventures in Wonderland", "Lewis Carroll", "Children", 6.99, 40, "Alice follows a white rabbit and falls into a strange world full of puzzles and curious characters.", "#c0762f"),
      makeBook("B006", "Learning JavaScript Step by Step", "Omar Hassan", "Computer Science", 29.99, 15, "A beginner-friendly guide to JavaScript: variables, functions, the DOM and small practice projects.", "#b8860b"),
      makeBook("B007", "Python for Beginners", "Sara Mitchell", "Computer Science", 27.5, 20, "Learn programming basics with Python using simple examples and exercises at the end of each chapter.", "#2f6f8f"),
      makeBook("B008", "Database Design Made Simple", "Laila Farouk", "Computer Science", 34, 8, "Understand tables, keys, ER diagrams and normalization with clear examples and diagrams.", "#34495e"),
      makeBook("B009", "Introduction to Algorithms Made Easy", "Daniel Brooks", "Computer Science", 39.99, 0, "Sorting, searching and recursion explained step by step for first and second year students.", "#6a4c93"),
      makeBook("B010", "Systems Analysis and Design Basics", "Karim Nabil", "Computer Science", 31.5, 10, "Requirements, DFDs and UML diagrams explained with a complete small case study.", "#1f7a6d"),
      makeBook("B011", "A Short History of Ancient Egypt", "Hana Mostafa", "History", 18.75, 14, "From the first pharaohs to the Roman period: a clear overview of one of the oldest civilizations.", "#a0522d"),
      makeBook("B012", "The World at War: A Brief History", "Peter Collins", "History", 21, 3, "A short and readable account of the main events and turning points of the twentieth century wars.", "#556b2f"),
      makeBook("B013", "The Universe in Simple Words", "Dr. Adam Reed", "Science", 16.5, 22, "Stars, planets, galaxies and black holes explained for readers without a science background.", "#283593"),
      makeBook("B014", "How Plants Grow", "Nadia Samir", "Science", 14, 9, "An illustrated introduction to seeds, roots, photosynthesis and the life cycle of plants.", "#2e7d32"),
      makeBook("B015", "Starting Your First Business", "Ahmed Tarek", "Business", 19.99, 17, "Practical steps to test an idea, make a simple plan and find your first customers.", "#c05621"),
      makeBook("B016", "Smart Money Habits", "Rachel Green", "Business", 15.5, 11, "Easy habits for budgeting, saving and spending wisely, even on a small income.", "#00796b"),
      makeBook("B017", "Better Study Habits", "Mona Adel", "Self-Development", 12.99, 26, "Time management, note taking and revision techniques that help students learn more in less time.", "#7b5ea7"),
      makeBook("B018", "Daily Focus", "Olivia Stone", "Self-Development", 11.5, 5, "Short exercises to reduce distractions and build a calm and productive daily routine.", "#546e7a")
    ];
    DB.set(KEYS.books, books);
  }

  // two accounts: one admin and one demo customer
  if (localStorage.getItem(KEYS.users) === null) {
    const users = [
      { userId: "U001", fullName: "Store Administrator", email: "admin@bookstore.com", phone: "0000000000", passwordHash: simpleHash("admin123"), role: "admin" },
      { userId: "U002", fullName: "Demo Customer", email: "demo@bookstore.com", phone: "01012345678", passwordHash: simpleHash("demo1234"), role: "customer" }
    ];
    DB.set(KEYS.users, users);
  }

  if (localStorage.getItem(KEYS.carts) === null) {
    DB.set(KEYS.carts, {});
  }
  if (localStorage.getItem(KEYS.orders) === null) {
    DB.set(KEYS.orders, []);
  }
}


// ===== 7) Navbar and footer =====

// one link of the navbar (the link of the current page gets the class "active")
function navLink(href, label, pageName) {
  let activeClass = "";
  if (document.body.dataset.page === pageName) {
    activeClass = "active";
  }
  return '<a href="' + href + '" class="' + activeClass + '">' + label + '</a>';
}

function renderNavbar() {
  const header = document.getElementById("site-header");
  if (header === null) {
    return;
  }
  const session = getSession();

  // the links on the right side depend on who is logged in
  let accountLinks = "";
  if (session !== null && session.role === "customer") {
    const firstName = session.name.split(" ")[0];
    accountLinks = navLink(pageUrl("orders.html"), "My Orders", "orders") +
      '<span class="nav-user">Hi, ' + escapeHtml(firstName) + '</span>' +
      '<button class="btn btn-small btn-outline-light" id="logout-btn">Logout</button>';
  } else if (session !== null && session.role === "admin") {
    accountLinks = '<span class="nav-user">Admin</span>' +
      '<button class="btn btn-small btn-outline-light" id="logout-btn">Logout</button>';
  } else {
    accountLinks = navLink(pageUrl("login.html"), "Login", "login") +
      navLink(pageUrl("register.html"), "Register", "register");
  }

  header.className = "navbar";
  header.innerHTML =
    '<div class="nav-inner">' +
    '<a class="brand" href="' + homeUrl() + '">Book<span>Nest</span></a>' +
    '<button class="nav-toggle" id="nav-toggle">&#9776;</button>' +
    '<nav class="nav-links" id="nav-links">' +
    navLink(homeUrl(), "Home", "home") +
    navLink(pageUrl("catalog.html"), "Catalog", "catalog") +
    '<a href="' + pageUrl("cart.html") + '">Cart<span class="cart-badge hidden" id="cart-badge">0</span></a>' +
    accountLinks +
    navLink(pageUrl("admin.html"), "Admin", "admin") +
    '</nav>' +
    '</div>';

  // the menu button (appears on small screens) opens and closes the links
  document.getElementById("nav-toggle").addEventListener("click", function () {
    document.getElementById("nav-links").classList.toggle("open");
  });

  // the logout button
  const logoutButton = document.getElementById("logout-btn");
  if (logoutButton !== null) {
    logoutButton.addEventListener("click", function () {
      Auth.logout();
    });
  }

  refreshCartBadge();
}

function renderFooter() {
  const footer = document.getElementById("site-footer");
  if (footer === null) {
    return;
  }
  footer.className = "footer";
  footer.innerHTML =
    '<div class="footer-links">' +
    '<a href="' + homeUrl() + '">Home</a>' +
    '<a href="' + pageUrl("catalog.html") + '">Catalog</a>' +
    '<a href="' + pageUrl("cart.html") + '">Cart</a>' +
    '<a href="' + pageUrl("orders.html") + '">My Orders</a>' +
    '</div>' +
    '<div>&copy; 2026 ' + STORE_NAME + ' </div>';
}


// ===== Start =====
// when the page finishes loading: add the sample data, then draw the navbar and the footer
document.addEventListener("DOMContentLoaded", function () {
  seedData();
  renderNavbar();
  renderFooter();
});