
let menu = [];
let category = "All";
let cart = JSON.parse(localStorage.getItem("cart") || "{}");

const photo = (id) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=800&q=80`;

const FOODS = [
  ["zinger", "photo-1568901346375-23c9450c58cd", "Crispy spicy fillet with sauce in a soft bun."],
  ["sandwich", "photo-1528735602780-2552fd46c7af", "Stacked sandwich with a fresh filling."],
  ["fries", "photo-1573080496219-bb080dd4f877", "Golden, crisp and lightly salted."],
  ["burger", "photo-1606755962773-d324e0a13086", "Juicy chicken burger with fresh toppings."],
  ["pizza", "photo-1565299624946-b28f40a0ae38", "Cheesy pizza baked until golden."],
  ["biryani", "photo-1563379091339-03b21ab4a4f8", "Fragrant spiced rice with tender chicken."],
  ["drink", "photo-1622483767028-3f66f32aef97", "Chilled and refreshing."],
];

const findFood = (m) =>
  FOODS.find(([word]) =>
    `${m.name} ${m.category}`.toLowerCase().includes(word)
  );

const FALLBACK =
  "data:image/svg+xml," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="#29211d"/><text x="200" y="155" font-size="22" text-anchor="middle" fill="white">No photo</text></svg>'
  );

// Image error handler
document.addEventListener(
  "error",
  (e) => {
    const img = e.target;

    if (img.tagName === "IMG" && !img.dataset.fallback) {
      img.dataset.fallback = "true";
      img.src = FALLBACK;
    }
  },
  true
);

$("heroImg").src = photo("photo-1568901346375-23c9450c58cd");

function showMenu() {
  const categories = ["All", ...new Set(menu.map((m) => m.category))];

  if (!categories.includes(category)) category = "All";

  $("filters").innerHTML = categories
    .map(
      (c) =>
        `<button class="${c === category ? "active" : ""}" data-cat="${esc(c)}">${esc(c)}</button>`
    )
    .join("");

  $("menu").innerHTML = menu
    .filter((m) => category === "All" || m.category === category)
    .map((m) => {
      const food = findFood(m);

      // Admin uploaded image gets first priority
      const imageSrc =
        typeof m.image === "string" && m.image.trim()
          ? m.image.trim()
          : food
            ? photo(food[1])
            : FALLBACK;

      return `
        <article class="card food">
          <img
            src="${esc(imageSrc)}"
            alt="${esc(m.name)}"
            loading="lazy"
            onerror="this.onerror=null;this.src='${FALLBACK}'"
          >

          <div>
            <h3>${esc(m.name)}</h3>
            <small>${esc(m.category)}</small>

            <p>${food ? food[2] : "Freshly prepared to order."}</p>

            <div class="price" style="padding:0">
              <strong>Rs. ${m.price}</strong>
              <button data-id="${m.id}" data-change="1">
                Add to Cart
              </button>
            </div>
          </div>
        </article>
      `;
    })
    .join("");
}

function showCart() {
  localStorage.setItem("cart", JSON.stringify(cart));

  let total = 0;
  let count = 0;

  const rows = Object.entries(cart).map(([id, qty]) => {
    const m = menu.find((x) => x.id === Number(id));

    if (!m) return "";

    total += m.price * qty;
    count += qty;

    return `
      <div class="line">
        <span>
          <strong>${esc(m.name)}</strong>
          <br>
          <small class="muted">Rs. ${m.price} each</small>
        </span>

        <span>
          <button data-id="${id}" data-change="-1">−</button>
          ${qty}
          <button data-id="${id}" data-change="1">+</button>
        </span>

        <strong>Rs. ${m.price * qty}</strong>
      </div>
    `;
  });

  const validRows = rows.filter(Boolean);

  $("cartCount").textContent = count;

  $("cart").innerHTML = validRows.length
    ? validRows.join("") +
      `<div class="total"><span>Total</span><strong>Rs. ${total}</strong></div>`
    : '<p class="muted">Your cart is empty. Add something from the menu.</p>';
}

document.addEventListener("click", (e) => {
  const button = e.target.closest("button");
  if (!button) return;

  const { cat, id, change } = button.dataset;

  if (cat) {
    category = cat;
    showMenu();
  }

  if (id) {
    cart[id] = Math.min((cart[id] || 0) + Number(change), 50);

    if (cart[id] <= 0) delete cart[id];

    showCart();
  }
});

async function track() {
  const id = $("trackId").value.trim();
  if (!id) return;

  try {
    const o = await api("/api/orders/" + encodeURIComponent(id));

    $("status").textContent =
      `Order ${o.id}: ${o.status} (Rs. ${o.total})`;
  } catch (err) {
    $("status").textContent = err.message;
  }
}

$("checkout").addEventListener("submit", async (e) => {
  e.preventDefault();

  const details = Object.fromEntries(new FormData(e.target));
  const items = Object.entries(cart).map(([id, qty]) => ({
    id,
    qty,
  }));

  try {
    const order = await api("/api/orders", "POST", {
      ...details,
      items,
    });

    cart = {};
    showCart();
    e.target.reset();

    $("trackId").value = order.id;
    localStorage.setItem("lastOrder", order.id);

    await track();

    alert("Order confirmed! Your order ID is " + order.id);
  } catch (err) {
    alert(err.message);
  }
});

$("trackBtn").addEventListener("click", track);

setInterval(track, 5000);

// Automatically refresh menu
let lastMenu = "";

async function refreshMenu() {
  const latest = await api("/api/menu");

  if (JSON.stringify(latest) === lastMenu) return;

  lastMenu = JSON.stringify(latest);
  menu = latest;

  for (const id in cart) {
    if (!menu.some((m) => m.id === Number(id))) {
      delete cart[id];
    }
  }

  showMenu();
  showCart();
}

$("heroPizza").src = photo("photo-1565299624946-b28f40a0ae38");
$("heroFries").src = photo("photo-1573080496219-bb080dd4f877");

$("trackId").value = localStorage.getItem("lastOrder") || "";

refreshMenu()
  .then(track)
  .catch(() => {
    $("menu").textContent =
      "Could not load the menu. Check that npm start is running.";
  });

setInterval(() => refreshMenu().catch(() => {}), 5000);
