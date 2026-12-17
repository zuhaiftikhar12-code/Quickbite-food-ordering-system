
const express = require("express");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const app = express();
const DB = path.join(__dirname, "data.json");
const ADMIN_KEY = "admin123";

// JSON limit increased for image uploads
app.use(express.json({ limit: "15mb" }));

app.use(express.static(path.join(__dirname, "public")));

const read = () => JSON.parse(fs.readFileSync(DB, "utf8"));

const save = (db) =>
  fs.writeFileSync(DB, JSON.stringify(db, null, 2));

const fail = (res, code, error) =>
  res.status(code).json({ error });

const admin = (req, res, next) =>
  req.get("x-admin-key") === ADMIN_KEY
    ? next()
    : fail(res, 401, "Wrong admin password");

// Get menu
app.get("/api/menu", (req, res) => {
  res.json(read().menu);
});

// Add new menu item with image
app.post("/api/menu", admin, (req, res) => {
  const name = String(req.body.name || "").trim();
  const category = String(req.body.category || "").trim();
  const price = Number(req.body.price);
  const image = String(req.body.image || "");

  if (!name || !category || !(price > 0)) {
    return fail(res, 400, "Enter name, category and price");
  }

  if (!image) {
    return fail(res, 400, "Please upload a food image");
  }

  const imageMatch = image.match(
    /^data:image\/(jpeg|jpg|png|webp|gif);base64,([A-Za-z0-9+/=]+)$/
  );

  if (!imageMatch) {
    return fail(res, 400, "Invalid image format");
  }

  const imageSize = Buffer.from(imageMatch[2], "base64").length;

  if (imageSize > 5 * 1024 * 1024) {
    return fail(res, 400, "Image must be under 5MB");
  }

  const db = read();

  const item = {
    id: Date.now(),
    name,
    category,
    price,
    image,
  };

  db.menu.push(item);
  save(db);

  res.json(item);
});

// Delete menu item
app.delete("/api/menu/:id", admin, (req, res) => {
  const db = read();

  db.menu = db.menu.filter(
    (m) => m.id !== Number(req.params.id)
  );

  save(db);
  res.json({ ok: true });
});

// Place order
app.post("/api/orders", (req, res) => {
  const name = String(req.body.name || "").trim();
  const address = String(req.body.address || "").trim();
  const phone = String(req.body.phone || "").trim();

  if (
    !name ||
    !address ||
    !/^[0-9+\- ]{7,15}$/.test(phone)
  ) {
    return fail(res, 400, "Enter a valid name, address and phone");
  }

  const db = read();
  const items = [];

  for (
    const line of Array.isArray(req.body.items)
      ? req.body.items
      : []
  ) {
    const food = db.menu.find(
      (m) => m.id === Number(line?.id)
    );

    const qty = Number(line?.qty);

    if (
      !food ||
      !Number.isInteger(qty) ||
      qty < 1 ||
      qty > 50
    ) {
      return fail(
        res,
        400,
        "Invalid item or quantity (maximum 50)"
      );
    }

    items.push({
      name: food.name,
      price: food.price,
      qty,
    });
  }

  if (!items.length) {
    return fail(res, 400, "Your cart is empty");
  }

  const order = {
    id: crypto.randomBytes(4).toString("hex"),
    name,
    address,
    phone,
    items,
    total: items.reduce(
      (sum, i) => sum + i.price * i.qty,
      0
    ),
    status: "Pending",
    createdAt: new Date().toISOString(),
  };

  db.orders.push(order);
  save(db);

  res.json(order);
});

// Get all orders (admin)
app.get("/api/orders", admin, (req, res) => {
  res.json(read().orders.reverse());
});

// Track order
app.get("/api/orders/:id", (req, res) => {
  const o = read().orders.find(
    (x) => x.id === req.params.id
  );

  if (!o) {
    return fail(res, 404, "Order not found");
  }

  res.json({
    id: o.id,
    status: o.status,
    total: o.total,
  });
});

// Update order status
app.patch("/api/orders/:id", admin, (req, res) => {
  const db = read();

  const o = db.orders.find(
    (x) => x.id === req.params.id
  );

  if (!o) {
    return fail(res, 404, "Order not found");
  }

  const next = {
    Pending: "Preparing",
    Preparing: "Delivered",
  }[o.status];

  if (!next || req.body.status !== next) {
    return fail(res, 400, "Invalid status change");
  }

  o.status = next;
  save(db);

  res.json(o);
});

// Start server
app.listen(3000, () => {
  console.log("Open http://localhost:3000");
});
