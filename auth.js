/* auth.js
   FR1: Register
   FR2: Login / Logout (Customer)
   FR3: Login / Logout (Admin) */

const Auth = {

  getUsers: function () {
    return DB.get(KEYS.users, []);
  },

  // FR1: create a new customer account
  register: function (fullName, email, phone, password, confirm) {
    fullName = fullName.trim();
    email = email.trim().toLowerCase();
    phone = phone.trim();

    // check every field and collect the errors
    const errors = {};
    if (fullName.length < 3) {
      errors.fullName = "Name must be at least 3 characters.";
    }
    if (email.indexOf("@") === -1 || email.indexOf(".") === -1) {
      errors.email = "Enter a valid email.";
    }
    if (!/^[0-9]{10,15}$/.test(phone)) {
      errors.phone = "Phone must be 10 to 15 digits.";
    }
    if (password.length < 6) {
      errors.password = "Password must be at least 6 characters.";
    }
    if (confirm !== password) {
      errors.confirm = "Passwords do not match.";
    }
    if (Object.keys(errors).length > 0) {
      return { ok: false, errors: errors, message: "Please fix the errors." };
    }

    // the email must not be used before
    const users = this.getUsers();
    for (let i = 0; i < users.length; i++) {
      if (users[i].email === email) {
        return { ok: false, errors: { email: "This email is already registered." }, message: "Email already registered." };
      }
    }

    const newUser = {
      userId: "U" + (users.length + 1),
      fullName: fullName,
      email: email,
      phone: phone,
      passwordHash: simpleHash(password),
      role: "customer"
    };
    users.push(newUser);
    DB.set(KEYS.users, users);
    return { ok: true };
  },

  // FR2 and FR3: role is "customer" or "admin"
  login: function (email, password, role) {
    email = email.trim().toLowerCase();
    if (email === "" || password === "") {
      return { ok: false, message: "Please enter email and password." };
    }

    const users = this.getUsers();
    let user = null;
    for (let i = 0; i < users.length; i++) {
      if (users[i].email === email) {
        user = users[i];
      }
    }

    if (user === null || user.passwordHash !== simpleHash(password)) {
      return { ok: false, message: "Invalid email or password." };
    }
    if (user.role !== role) {
      return { ok: false, message: "Wrong login page for this account." };
    }

    // save the session so the site knows who is logged in
    DB.set(KEYS.session, { userId: user.userId, role: user.role, name: user.fullName });
    return { ok: true };
  },

  logout: function () {
    DB.remove(KEYS.session);
    goTo(homeUrl());
  },

  isCustomer: function () {
    const session = getSession();
    return session !== null && session.role === "customer";
  },

  isAdmin: function () {
    const session = getSession();
    return session !== null && session.role === "admin";
  },

  // if nobody is logged in, send the user to the login page
  requireCustomer: function () {
    if (this.isCustomer()) {
      return true;
    }
    const back = currentFile();
    if (back !== "") {
      goTo(pageUrl("login.html") + "?redirect=" + encodeURIComponent(back));
    } else {
      goTo(pageUrl("login.html"));
    }
    return false;
  }
};


// ---------- register.html ----------
function setupRegisterPage() {
  const form = document.getElementById("register-form");
  if (!form) {
    return;
  }
  const messageBox = document.getElementById("form-message");

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    const result = Auth.register(
      form.elements.fullName.value,
      form.elements.email.value,
      form.elements.phone.value,
      form.elements.password.value,
      form.elements.confirm.value
    );

    if (result.ok === false) {
      showFieldErrors(form, result.errors);
      showAlert(messageBox, result.message, "error");
    } else {
      clearFieldErrors(form);
      showAlert(messageBox, "Account created. Going to the login page...", "success");
      setTimeout(function () {
        goTo("login.html?registered=1");
      }, 1000);
    }
  });
}

// ---------- login.html ----------
function setupLoginPage() {
  const form = document.getElementById("login-form");
  if (!form) {
    return;
  }
  const messageBox = document.getElementById("form-message");

  if (getQueryParam("registered")) {
    showAlert(messageBox, "Account created. You can log in now.", "success");
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    const result = Auth.login(form.elements.email.value, form.elements.password.value, "customer");

    if (result.ok === false) {
      showAlert(messageBox, result.message, "error");
      return;
    }
    // go back to the page the user came from (like cart.html), or to home
    const redirect = getQueryParam("redirect");
    if (redirect && /^[a-z-]+\.html(\?[a-zA-Z0-9=&-]*)?$/.test(redirect)) {
      goTo(redirect);
    } else {
      goTo(homeUrl());
    }
  });
}

document.addEventListener("DOMContentLoaded", function () {
  setupRegisterPage();
  setupLoginPage();
});
