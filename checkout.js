var currentUser = getSession();
if (currentUser == null || currentUser.role != "customer") {
  alert("Please login first");
  window.location.href = "login.html?redirect=checkout.html";
}

// 2) Get the cart: a list of { bookId, quantity, book }
var cart = Cart.getCartBooks();

// 3) Show the cart items in the table
function showCart() {
  var tableBody = document.getElementById("cartBody");
  tableBody.innerHTML = "";

  if (cart.length == 0) {
    document.getElementById("message").innerHTML = "Your cart is empty.";
    document.getElementById("total").innerHTML = formatPrice(0);
    return;
  }

  for (var i = 0; i < cart.length; i++) {
    var item = cart[i];
    var subtotal = item.book.price * item.quantity;

    tableBody.innerHTML = tableBody.innerHTML +
      "<tr>" +
      "<td>" + escapeHtml(item.book.title) + "</td>" +
      "<td>" + formatPrice(item.book.price) + "</td>" +
      "<td>" + item.quantity + "</td>" +
      "<td>" + formatPrice(subtotal) + "</td>" +
      "</tr>";
  }

  document.getElementById("total").innerHTML = formatPrice(Cart.getTotal());
}

// 4) FR11: check that every book is available in stock
// returns "" if everything is ok, or an error message
function checkStock() {
  for (var i = 0; i < cart.length; i++) {
    // read the book again to have the latest stock
    var book = Books.getById(cart[i].bookId);
    if (book == null) {
      return "Sorry, a book in your cart is no longer available.";
    }
    if (cart[i].quantity > book.stockQuantity) {
      return "Sorry, only " + book.stockQuantity + " copies of '" + book.title + "' are available.";
    }
  }
  return "";
}

// 5) FR10: check the form fields
// returns "" if everything is ok, or an error message
function checkForm(name, phone, address, city) {
  if (name == "") {
    return "Please enter your full name.";
  }
  if (phone == "") {
    return "Please enter your phone number.";
  }
  // Egyptian number: 11 digits and starts with 01
  if (phone.length != 11 || phone.substring(0, 2) != "01" || isNaN(phone)) {
    return "Phone number must be 11 digits and start with 01.";
  }
  if (address == "") {
    return "Please enter your address.";
  }
  if (city == "") {
    return "Please enter your city.";
  }
  return "";
}

// 6) Reduce the stock after the order is placed
function reduceStock() {
  var books = Books.getAll();
  for (var i = 0; i < cart.length; i++) {
    for (var j = 0; j < books.length; j++) {
      if (cart[i].bookId == books[j].bookId) {
        books[j].stockQuantity = books[j].stockQuantity - cart[i].quantity;
      }
    }
  }
  Books.save(books);
}

// 7) FR12: place the order when the form is submitted
function placeOrder(event) {
  event.preventDefault(); // stop the page from reloading

  var message = document.getElementById("message");
  message.innerHTML = "";

  if (currentUser == null || currentUser.role != "customer") {
    message.innerHTML = "Please login first.";
    return;
  }

  // read the cart again (it may have changed)
  cart = Cart.getCartBooks();
  if (cart.length == 0) {
    message.innerHTML = "Your cart is empty.";
    return;
  }

  // read the form values
  var name = document.getElementById("fullName").value.trim();
  var phone = document.getElementById("phone").value.trim();
  var address = document.getElementById("address").value.trim();
  var city = document.getElementById("city").value.trim();

  // check the form
  var formError = checkForm(name, phone, address, city);
  if (formError != "") {
    message.innerHTML = formError;
    return;
  }

  // check the stock
  var stockError = checkStock();
  if (stockError != "") {
    message.innerHTML = stockError;
    return;
  }

  // the items of the order (we save the title and the price, so the order does not change later)
  var orderItems = [];
  for (var i = 0; i < cart.length; i++) {
    orderItems.push({
      bookId: cart[i].bookId,
      bookTitle: cart[i].book.title,
      quantity: cart[i].quantity,
      unitPrice: cart[i].book.price
    });
  }

  // create the order object (same format used by My Orders and the Admin page)
  var orders = Orders.getAll();
  var newOrder = {
    orderId: "ORD-" + (1001 + orders.length),
    customerId: currentUser.userId,
    customerName: currentUser.name,
    items: orderItems,
    shipping: {
      fullName: name,
      phone: phone,
      email: "",
      address: address,
      city: city,
      postalCode: ""
    },
    totalAmount: Cart.getTotal(),
    status: "Pending",
    orderDate: new Date().toISOString()
  };

  // save the order, update the stock and empty the cart
  orders.push(newOrder);
  Orders.saveAll(orders);
  reduceStock();
  Cart.clear();

  // show the confirmation instead of the form
  document.getElementById("summarySection").hidden = true;
  document.getElementById("formSection").hidden = true;
  document.getElementById("confirmation").hidden = false;
  document.getElementById("orderNumber").innerHTML = newOrder.orderId;
}

// 8) Run the code
showCart();
document.getElementById("checkoutForm").addEventListener("submit", placeOrder);