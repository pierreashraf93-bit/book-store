const Cart = {
  // ----- reading / saving -----
  getItems() {
    const session = getSession();
    if (!session) return [];
    return (DB.get(KEYS.carts, {})[session.userId] || []);
  },
  saveItems(items) {
    const session = getSession();
    if (!session) return false;
    const carts = DB.get(KEYS.carts, {});
    carts[session.userId] = items;
    const saved = DB.set(KEYS.carts, carts);
    refreshCartBadge();
    return saved;
  },
  getDetailedItems() {
    const books = Books.getAll();
    return this.getItems().map((item) => {
      const book = books.find((b) => b.bookId === item.bookId) || null;
      return { bookId: item.bookId, quantity: item.quantity, book: book };
    });
  },

  calculateTotals(detailedItems) {
    const valid = detailedItems.filter((i) => i.book);
    const total = valid.reduce((sum, i) => sum + i.book.price * i.quantity, 0);
    return {
      itemCount: valid.reduce((sum, i) => sum + i.quantity, 0),
      total: Math.round(total * 100) / 100
    };
  },
  getCartBooks: function () {
    const all = this.getDetailedItems();
    const result = [];
    for (let i = 0; i < all.length; i++) {
      if (all[i].book !== null) {
        result.push(all[i]);
      }
    }
    return result;
  },

  getTotal: function () {
    return this.calculateTotals(this.getCartBooks()).total;



  },

  addItem(bookId, quantity) {
    if (!Auth.isCustomer()) return { ok: false, needLogin: true, message: "Please log in as a customer to use the cart." };
    const book = Books.getById(bookId);
    if (!book) return { ok: false, message: "This book no longer exists." };

    quantity = Number(quantity);
    if (!Number.isInteger(quantity) || quantity < 1) return { ok: false, message: "Quantity must be a whole number of at least 1." };
    if (book.stockQuantity <= 0) return { ok: false, message: "Sorry, this book is out of stock." };

    const items = this.getItems();
    const existing = items.find((i) => i.bookId === bookId);
    const newQuantity = (existing ? existing.quantity : 0) + quantity;
    if (newQuantity > book.stockQuantity) {
      return {
        ok: false, message: "Only " + book.stockQuantity + " copies available" +
          (existing ? " (you already have " + existing.quantity + " in your cart)." : ".")
      };
    }
    if (existing) existing.quantity = newQuantity;
    else items.push({ bookId: bookId, quantity: quantity });

    if (!this.saveItems(items)) return { ok: false, message: "Could not save the cart." };
    return { ok: true, message: '"' + book.title + '" added to your cart.' };
  },

  updateQuantity(bookId, quantity) {
    const book = Books.getById(bookId);
    const items = this.getItems();
    const item = items.find((i) => i.bookId === bookId);
    if (!item || !book) return { ok: false, message: "Item not found in your cart." };

    quantity = Number(quantity);
    if (!Number.isInteger(quantity) || quantity < 1) return { ok: false, message: "Quantity must be a whole number of at least 1." };
    if (quantity > book.stockQuantity) return { ok: false, message: "Only " + book.stockQuantity + " copies of this book are in stock." };

    item.quantity = quantity;
    if (!this.saveItems(items)) return { ok: false, message: "Could not save the cart." };
    return { ok: true };
  },


  removeItem(bookId) {
    const items = this.getItems();
    const left = items.filter((i) => i.bookId !== bookId);
    if (left.length === items.length) return { ok: false, message: "Item not found in your cart." };
    if (!this.saveItems(left)) return { ok: false, message: "Could not save the cart." };
    return { ok: true };
  },
  clear() { this.saveItems([]); },
  syncWithStock() {
    const notes = [];
    const books = Books.getAll();
    const fixed = [];
    this.getItems().forEach((item) => {
      const book = books.find((b) => b.bookId === item.bookId);
      if (!book) { notes.push("A book in your cart is no longer sold and was removed."); return; }
      if (book.stockQuantity <= 0) { notes.push('"' + book.title + '" is out of stock and was removed from your cart.'); return; }
      if (item.quantity > book.stockQuantity) {
        notes.push('Quantity of "' + book.title + '" was reduced to ' + book.stockQuantity + " (stock changed).");
        item.quantity = book.stockQuantity;
      }
      fixed.push(item);
    });
    if (notes.length > 0) this.saveItems(fixed);
    return notes;
  }
};

/* ---------- "Add to Cart" buttons (work on every page) ---------- */
document.addEventListener("click", (event) => {
  const button = event.target.closest("[data-add-to-cart]");
  if (!button || button.disabled) return;

  const quantityInput = button.id === "detail-add" ? document.getElementById("detail-qty") : null;
  const result = Cart.addItem(button.dataset.addToCart, quantityInput ? quantityInput.value : 1);

  if (result.needLogin) {
    showToast(result.message, "info");
    const back = currentFile();
    setTimeout(() => goTo(pageUrl("login.html") + (back ? "?redirect=" + encodeURIComponent(back) : "")), 700);
  } else {
    showToast(result.message, result.ok ? "success" : "error");
  }
});

/* ---------- Page code: cart.html ---------- */
function initCartPage() {
  const listBox = document.getElementById("cart-items");
  if (!listBox) return;
  if (!Auth.requireCustomer()) return;

  const summaryBox = document.getElementById("cart-summary");
  const noticeBox = document.getElementById("cart-notice");

  function render() {
    const items = Cart.getDetailedItems();
    if (items.length === 0) {
      document.getElementById("cart-layout").classList.add("hidden");
      document.getElementById("cart-empty").classList.remove("hidden");
      return;
    }
    document.getElementById("cart-layout").classList.remove("hidden");
    document.getElementById("cart-empty").classList.add("hidden");

    listBox.innerHTML = items.map((item) => {
      const book = item.book;
      const id = escapeHtml(item.bookId);
      return '<div class="cart-item" data-id="' + id + '">' +
        smallCoverHtml(book) +
        "<div><div class=\"name\">" + escapeHtml(book.title) + '</div><div class="sub">' + escapeHtml(book.author) + " &middot; " + formatPrice(book.price) + " each</div>" +
        '<div class="sub">In stock: ' + book.stockQuantity + "</div></div>" +
        '<div class="qty-control">' +
        '<button data-action="minus" aria-label="Decrease">&minus;</button>' +
        '<input type="number" min="1" max="' + book.stockQuantity + '" value="' + item.quantity + '" data-action="qty" aria-label="Quantity">' +
        '<button data-action="plus" aria-label="Increase">+</button></div>' +
        '<div class="line-total">' + formatPrice(book.price * item.quantity) + "</div>" +
        '<div class="remove-cell"><button class="btn btn-small btn-danger" data-action="remove">Remove</button></div>' +
        "</div>";
    }).join("");

    const totals = Cart.calculateTotals(items);
    summaryBox.innerHTML =
      "<h2>Order Summary</h2>" +
      '<div class="summary-row"><span>Items</span><span>' + totals.itemCount + "</span></div>" +
      '<div class="summary-row total"><span>Total</span><span>' + formatPrice(totals.total) + "</span></div>" +
      '<a class="btn btn-accent btn-block" href="checkout.html">Proceed to Checkout</a>';
  }

  function applyResult(result) {
    if (!result.ok) showToast(result.message, "error");
    render();
  }
  listBox.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;
    const id = button.closest(".cart-item").dataset.id;
    const action = button.dataset.action;

    if (action === "remove") {
      const result = Cart.removeItem(id);
      if (result.ok) showToast("Item removed from cart.", "info");
      applyResult(result);
      return;
    }

    const current = Cart.getItems().find((i) => i.bookId === id);
    if (!current) { render(); return; }
    const step = action === "plus" ? 1 : -1;
    applyResult(Cart.updateQuantity(id, current.quantity + step));
  });
  listBox.addEventListener("change", (event) => {
    if (event.target.dataset.action !== "qty") return;
    applyResult(Cart.updateQuantity(event.target.closest(".cart-item").dataset.id, event.target.value));
  });

  const notes = Cart.syncWithStock();
  if (notes.length > 0) noticeBox.innerHTML = notes.map((n) => '<div class="alert alert-warning">' + escapeHtml(n) + "</div>").join("");
  render();
}

document.addEventListener("DOMContentLoaded", initCartPage);