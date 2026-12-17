let key = "";

async function load() {
  if (!key) return;
  const orders = await api("/api/orders", "GET", null, key);
  const menu = await api("/api/menu");
  $("statTotal").textContent = orders.length;
  $("statActive").textContent = orders.filter((o) => o.status !== "Delivered").length;
  $("statSales").textContent = "Rs. " + orders
    .filter((o) => o.status === "Delivered")
    .reduce((sum, o) => sum + o.total, 0);
  $("orders").innerHTML = orders.map((o) => {
    const next = { Pending: "Preparing", Preparing: "Delivered" }[o.status];
    return `<article class="card order">
      <div class="line"><strong>#${o.id}</strong><span class="badge ${o.status}">${o.status}</span></div>
      <p><strong>${esc(o.name)}</strong>, ${esc(o.phone)}<br>${esc(o.address)}</p>
      <p>${o.items.map((i) => `${esc(i.name)} x ${i.qty}`).join(", ")}</p>
      <div class="line"><strong>Rs. ${o.total}</strong>
        ${next ? `<button data-order="${o.id}" data-status="${next}">Mark ${next}</button>` : ""}</div>
    </article>`;
  }).join("") || '<p class="muted">No orders yet.</p>';
  $("items").innerHTML = menu.map((m) => `<div class="line">
    <span style="display:flex;align-items:center;gap:10px">
      ${m.image ? `<img src="${m.image}" alt="" style="width:54px;height:54px;object-fit:cover;border-radius:9px">` : ""}
      <span><strong>${esc(m.name)}</strong><br><small class="muted">${esc(m.category)}, Rs. ${m.price}</small></span>
    </span>
    <button data-delete="${m.id}">Delete</button></div>`).join("") || '<p class="muted">No menu items yet.</p>';
}

async function run(action) {
  try {
    await action();
    await load();
  } catch (err) {
    alert(err.message);
  }
}

$("login").addEventListener("click", async () => {
  key = $("key").value;
  try {
    await load();
  } catch (err) {
    key = "";
    alert(err.message);
  }
});

const imageInput = $("itemImage");
const imagePreview = $("imagePreview");
imageInput.addEventListener("change", () => {
  const file = imageInput.files[0];
  if (!file) {
    imagePreview.hidden = true;
    imagePreview.removeAttribute("src");
    return;
  }
  if (!file.type.startsWith("image/") || file.size > 5 * 1024 * 1024) {
    alert("Choose an image file smaller than 5 MB.");
    imageInput.value = "";
    imagePreview.hidden = true;
    return;
  }
  imagePreview.src = URL.createObjectURL(file);
  imagePreview.hidden = false;
});

document.addEventListener("click", (e) => {
  const button = e.target.closest("button");
  if (!button) return;
  const { order, status, delete: itemId } = button.dataset;
  if (order) run(() => api("/api/orders/" + order, "PATCH", { status }, key));
  if (itemId && confirm("Delete this item?"))
    run(() => api("/api/menu/" + itemId, "DELETE", null, key));
});

$("add").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!key) return alert("Log in first");
  const form = e.currentTarget;
  const file = imageInput.files[0];
  if (!file) return alert("Please choose a picture for this item.");
  if (file.size > 5 * 1024 * 1024) return alert("Image must be 5 MB or smaller.");
  try {

const bitmap = await createImageBitmap(file);

const maxSize = 1600;
const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height));

const canvas = document.createElement("canvas");
canvas.width = Math.round(bitmap.width * scale);
canvas.height = Math.round(bitmap.height * scale);

const ctx = canvas.getContext("2d");
ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
bitmap.close();

const image = canvas.toDataURL("image/jpeg", 0.80);

    const data = {
      name: form.elements.name.value,
      category: form.elements.category.value,
      price: form.elements.price.value,
      image
    };
    await api("/api/menu", "POST", data, key);
    form.reset();
    imagePreview.hidden = true;
    imagePreview.removeAttribute("src");
    await load();
    alert("Item added with its picture!");
  } catch (err) {
    alert(err.message);
  }
});

setInterval(() => load().catch(() => {}), 5000);
