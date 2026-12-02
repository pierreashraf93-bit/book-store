/* admin.js
   FR3:  Admin login (the form is in admin.html, the check is in auth.js)
   FR14: Add Book
   FR15: Update Book
   FR16: Delete Book
   FR17: Manage Inventory
   FR18: View All Orders
   FR19: Update Order Status
   FR20: View Statistics */

const Admin = {

  // check the book form, returns the errors
  validateBook: function (book) {
    const errors = {};
    if (book.title.length < 2) {
      errors.title = "Enter the title.";
    }
    if (book.author.length < 2) {
      errors.author = "Enter the author.";
    }
    if (book.category.length < 2) {
      errors.category = "Enter the category.";
    }
    if (isNaN(book.price) || book.price <= 0) {
      errors.price = "Price must be more than 0.";
    }
    if (!Number.isInteger(book.stockQuantity) || book.stockQuantity < 0) {
      errors.stockQuantity = "Stock must be a whole number (0 or more).";
    }
    if (book.description.length < 10) {
      errors.description = "Description must be at least 10 characters.";
    }
    return errors;
  },

  // FR14 (no id = new book) and FR15 (with id = edit the book)
  saveBook: function (data) {
    const book = {
      bookId: data.bookId,
      title: data.title.trim(),
      author: data.author.trim(),
      category: data.category.trim(),
      price: data.price === "" ? NaN : Number(data.price),
      stockQuantity: data.stockQuantity === "" ? NaN : Number(data.stockQuantity),
      description: data.description.trim(),
      color: safeColor(data.color)
    };

    const errors = this.validateBook(book);
    if (Object.keys(errors).length > 0) {
      return { ok: false, errors: errors, message: "Please fix the errors." };
    }

    const books = Books.getAll();

    // the same title and author can not be added twice
    for (let i = 0; i < books.length; i++) {
      const sameTitle = books[i].title.toLowerCase() === book.title.toLowerCase();
      const sameAuthor = books[i].author.toLowerCase() === book.author.toLowerCase();
      if (sameTitle && sameAuthor && books[i].bookId !== book.bookId) {
        return { ok: false, message: "This book already exists." };
      }
    }

    if (book.bookId === "") {
      // new book: id = B + number
      let number = 1;
      for (let i = 0; i < books.length; i++) {
        const n = Number(books[i].bookId.slice(1));
        if (n >= number) {
          number = n + 1;
        }
      }
      book.bookId = "B" + (number < 10 ? "00" : number < 100 ? "0" : "") + number;
      books.push(book);
    } else {
      // old book: replace it
      for (let i = 0; i < books.length; i++) {
        if (books[i].bookId === book.bookId) {
          books[i] = book;
        }
      }
    }
    Books.save(books);
    return { ok: true };
  },

  // FR16
  deleteBook: function (bookId) {
    const books = Books.getAll();
    const newBooks = [];
    for (let i = 0; i < books.length; i++) {
      if (books[i].bookId !== bookId) {
        newBooks.push(books[i]);
      }
    }
    Books.save(newBooks);
    return { ok: true };
  },

  // FR17: set a new stock quantity
  updateInventory: function (bookId, quantity) {
    const q = Number(quantity);
    if (quantity === "" || !Number.isInteger(q) || q < 0) {
      return { ok: false, message: "Enter a whole number (0 or more)." };
    }
    const books = Books.getAll();
    for (let i = 0; i < books.length; i++) {
      if (books[i].bookId === bookId) {
        books[i].stockQuantity = q;
        Books.save(books);
        return { ok: true };
      }
    }
    return { ok: false, message: "Book not found." };
  },

  // FR20
  getStatistics: function () {
    const books = Books.getAll();
    const orders = Orders.getAll();
    const users = Auth.getUsers();

    let totalStock = 0;
    let lowStock = 0;
    let outOfStock = 0;
    for (let i = 0; i < books.length; i++) {
      totalStock += books[i].stockQuantity;
      if (books[i].stockQuantity === 0) {
        outOfStock++;
      } else if (books[i].stockQuantity <= LOW_STOCK_LIMIT) {
        lowStock++;
      }
    }

    let pending = 0;
    let revenue = 0;
    for (let i = 0; i < orders.length; i++) {
      revenue += orders[i].totalAmount;
      if (orders[i].status === "Pending") {
        pending++;
      }
    }

    let customers = 0;
    for (let i = 0; i < users.length; i++) {
      if (users[i].role === "customer") {
        customers++;
      }
    }

    return {
      totalBooks: books.length,
      totalStock: totalStock,
      lowStock: lowStock,
      outOfStock: outOfStock,
      totalCustomers: customers,
      totalOrders: orders.length,
      pendingOrders: pending,
      totalRevenue: revenue
    };
  }
};


// ---------- admin.html ----------
function setupAdminPage() {
  const loginBox = document.getElementById("admin-login");
  if (!loginBox) {
    return;
  }
  const dashboard = document.getElementById("admin-dashboard");

  // FR3: admin login
  const loginForm = document.getElementById("admin-login-form");
  loginForm.addEventListener("submit", function (event) {
    event.preventDefault();
    const result = Auth.login(loginForm.elements.email.value, loginForm.elements.password.value, "admin");
    if (result.ok === false) {
      showAlert(document.getElementById("admin-login-message"), result.message, "error");
    } else {
      window.location.reload();
    }
  });

  // only the admin can see the dashboard
  if (!Auth.isAdmin()) {
    loginBox.classList.remove("hidden");
    dashboard.classList.add("hidden");
    return;
  }
  loginBox.classList.add("hidden");
  dashboard.classList.remove("hidden");

  // ----- tabs -----
  const tabButtons = document.querySelectorAll(".tab-btn");
  const panels = document.querySelectorAll(".tab-panel");

  function showTab(name) {
    for (let i = 0; i < tabButtons.length; i++) {
      tabButtons[i].classList.toggle("active", tabButtons[i].dataset.tab === name);
    }
    for (let i = 0; i < panels.length; i++) {
      panels[i].classList.toggle("hidden", panels[i].id !== "tab-" + name);
    }
    if (name === "stats") { showStats(); }
    if (name === "books") { showBooksTable(); }
    if (name === "inventory") { showInventory(); }
    if (name === "orders") { showOrders(); }
  }
  for (let i = 0; i < tabButtons.length; i++) {
    tabButtons[i].addEventListener("click", function (event) {
      showTab(event.target.dataset.tab);
    });
  }

  // ----- FR20: statistics -----
  function showStats() {
    const s = Admin.getStatistics();
    function card(value, label) {
      return '<div class="stat-card"><div class="value">' + value + '</div><div class="label">' + label + '</div></div>';
    }
    document.getElementById("stats-grid").innerHTML =
      card(s.totalBooks, "Books") +
      card(s.totalStock, "Copies in stock") +
      card(s.lowStock, "Low stock (5 or less)") +
      card(s.outOfStock, "Out of stock") +
      card(s.totalCustomers, "Customers") +
      card(s.totalOrders, "Orders") +
      card(s.pendingOrders, "Pending orders") +
      card(formatPrice(s.totalRevenue), "Total sales");
  }

  // ----- FR14, FR15, FR16: books -----
  const bookForm = document.getElementById("book-form");

  function resetBookForm() {
    bookForm.reset();
    bookForm.elements.bookId.value = "";
    bookForm.elements.color.value = "#2c4a7c";
    document.getElementById("book-form-title").textContent = "Add New Book";
    document.getElementById("cancel-edit").classList.add("hidden");
    clearFieldErrors(bookForm);
  }

  function showBooksTable() {
    const books = Books.getAll();
    let html = "";
    for (let i = 0; i < books.length; i++) {
      const b = books[i];
      html += '<tr><td>' + b.bookId + '</td><td>' + escapeHtml(b.title) + '</td><td>' + escapeHtml(b.author) + '</td><td>' +
        escapeHtml(b.category) + '</td><td>' + formatPrice(b.price) + '</td><td>' + b.stockQuantity + '</td>' +
        '<td><div class="row-actions">' +
        '<button class="btn btn-small btn-light" data-edit="' + b.bookId + '">Edit</button>' +
        '<button class="btn btn-small btn-danger" data-delete="' + b.bookId + '">Delete</button>' +
        '</div></td></tr>';
    }
    document.getElementById("books-table").innerHTML = html;
  }

  bookForm.addEventListener("submit", function (event) {
    event.preventDefault();
    const f = bookForm.elements;
    const isEdit = f.bookId.value !== "";
    const result = Admin.saveBook({
      bookId: f.bookId.value,
      title: f.title.value,
      author: f.author.value,
      category: f.category.value,
      price: f.price.value,
      stockQuantity: f.stockQuantity.value,
      description: f.description.value,
      color: f.color.value
    });

    if (result.ok === false) {
      showFieldErrors(bookForm, result.errors || {});
      showToast(result.message, "error");
      return;
    }
    showToast(isEdit ? "Book updated." : "Book added.");
    resetBookForm();
    showBooksTable();
  });

  document.getElementById("cancel-edit").addEventListener("click", resetBookForm);

  // edit and delete buttons of the table
  document.getElementById("books-table").addEventListener("click", function (event) {
    const editId = event.target.dataset.edit;
    const deleteId = event.target.dataset.delete;

    if (editId) {
      // put the book data in the form
      const book = Books.getById(editId);
      const f = bookForm.elements;
      clearFieldErrors(bookForm);
      f.bookId.value = book.bookId;
      f.title.value = book.title;
      f.author.value = book.author;
      f.category.value = book.category;
      f.price.value = book.price;
      f.stockQuantity.value = book.stockQuantity;
      f.description.value = book.description;
      f.color.value = safeColor(book.color);
      document.getElementById("book-form-title").textContent = "Edit Book (" + book.bookId + ")";
      document.getElementById("cancel-edit").classList.remove("hidden");
    }

    if (deleteId) {
      const book = Books.getById(deleteId);
      if (confirm('Delete "' + book.title + '"?')) {
        Admin.deleteBook(deleteId);
        showToast("Book deleted.");
        resetBookForm();
        showBooksTable();
      }
    }
  });

  // ----- FR17: inventory -----
  function showInventory() {
    const books = Books.getAll();
    let html = "";
    for (let i = 0; i < books.length; i++) {
      const b = books[i];
      html += '<tr><td>' + b.bookId + '</td><td>' + escapeHtml(b.title) + '</td><td>' + b.stockQuantity + '</td><td>' +
        Books.availabilityHtml(b) + '</td>' +
        '<td><div class="inline-stock">' +
        '<input type="number" min="0" value="' + b.stockQuantity + '" data-stock-input="' + b.bookId + '">' +
        '<button class="btn btn-small" data-stock-update="' + b.bookId + '">Update</button>' +
        '</div></td></tr>';
    }
    document.getElementById("inventory-table").innerHTML = html;
  }

  document.getElementById("inventory-table").addEventListener("click", function (event) {
    const id = event.target.dataset.stockUpdate;
    if (!id) {
      return;
    }
    const input = document.querySelector('[data-stock-input="' + id + '"]');
    const result = Admin.updateInventory(id, input.value);
    if (result.ok) {
      showToast("Inventory updated.");
      showInventory();
    } else {
      showToast(result.message, "error");
    }
  });

  // ----- FR18 and FR19: orders -----
  function showOrders() {
    const orders = Orders.getAllOrders();
    const box = document.getElementById("admin-orders");
    if (orders.length === 0) {
      box.innerHTML = '<div class="empty-state">No orders yet.</div>';
      return;
    }
    let html = "";
    for (let i = 0; i < orders.length; i++) {
      const o = orders[i];
      let options = "";
      for (let j = 0; j < Orders.STATUSES.length; j++) {
        const selected = Orders.STATUSES[j] === o.status ? " selected" : "";
        options += '<option value="' + Orders.STATUSES[j] + '"' + selected + '>' + Orders.STATUSES[j] + '</option>';
      }
      html += '<details class="card order-card">' +
        '<summary class="order-head">' +
        '<div><strong>' + o.orderId + '</strong><div class="order-meta">' + escapeHtml(o.customerName) + ' - ' + formatDate(o.orderDate) + '</div></div>' +
        '<div><strong>' + formatPrice(o.totalAmount) + '</strong></div>' +
        Orders.statusHtml(o.status) +
        '</summary>' +
        '<div class="order-body">' + Orders.detailsHtml(o) +
        '<div class="admin-order-footer">' +
        '<strong>Status:</strong> ' +
        '<select data-status-select="' + o.orderId + '">' + options + '</select>' +
        '<button class="btn btn-small" data-status-update="' + o.orderId + '">Update Status</button>' +
        '</div>' +
        '</div></details>';
    }
    box.innerHTML = html;
  }

  document.getElementById("admin-orders").addEventListener("click", function (event) {
    const id = event.target.dataset.statusUpdate;
    if (!id) {
      return;
    }
    const select = document.querySelector('[data-status-select="' + id + '"]');
    const result = Orders.updateStatus(id, select.value);
    if (result.ok) {
      showToast("Order status updated.");
      showOrders();
    } else {
      showToast(result.message, "error");
    }
  });

  showTab("stats");
}

document.addEventListener("DOMContentLoaded", setupAdminPage);