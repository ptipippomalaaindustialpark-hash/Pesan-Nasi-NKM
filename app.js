const FIREBASE_URL = 'https://console.firebase.google.com/project/pesan-nasi-nmk/database/pesan-nasi-nmk-default-rtdb/data/~2F'; // Contoh: https://firebasedatabase.app

const form = document.querySelector('#orderForm');
const dateInput = document.querySelector('#orderDate');
const filterDate = document.querySelector('#filterDate');
const adminSection = document.querySelector('#admin');
const orderLayout = document.querySelector('.order-layout');
const hero = document.querySelector('.hero');
const toast = document.querySelector('#toast');
const meals = [{ key: 'pagi', title: 'Nasi Pagi' }, { key: 'siang', title: 'Nasi Siang' }, { key: 'malam', title: 'Nasi Malam' }];

function localDate() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}
async function readOrders() {
  try {
    const res = await fetch(`${FIREBASE_URL}/orders.json`);
    const data = await res.json();
    if (!data) return [];
    return Object.values(data);
  } catch {
    showToast('Gagal memuat data pesanan. Periksa koneksi internet.');
    return [];
  }
}
function formatDate(value) {
  return new Date(`${value}T12:00:00`).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}
let toastTimeout;
function showToast(message) {
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => toast.classList.remove('show'), 2600);
}

document.querySelector('#year').textContent = new Date().getFullYear();
dateInput.value = localDate();
filterDate.value = localDate();

for (const meal of meals) {
  const select = form.elements[meal.key];
  const qty = form.elements[`${meal.key}Qty`];
  select.addEventListener('change', () => {
    qty.disabled = !select.value;
    if (!select.value) qty.value = '1';
  });
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!form.reportValidity()) return;
  const selectedMeals = meals.filter((meal) => form.elements[meal.key].value).map((meal) => ({
    name: meal.title,
    lauk: form.elements[meal.key].value,
    porsi: Number(form.elements[`${meal.key}Qty`].value)
  }));
  if (!selectedMeals.length) {
    showToast('Pilih setidaknya satu menu terlebih dahulu.');
    return;
  }

  const submitBtn = form.querySelector('.submit-btn');
  const originalBtnHtml = submitBtn.innerHTML;
  submitBtn.disabled = true;
  submitBtn.textContent = 'Mengirim pesanan...';

  const order = {
    id: crypto.randomUUID?.() || `${Date.now()}-${Math.random()}`,
    nama: form.elements.name.value.trim(),
    tanggal: dateInput.value,
    dibuat: new Date().toISOString(),
    menu: selectedMeals
  };

  try {
    const response = await fetch(`${FIREBASE_URL}/orders.json`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(order)
    });
    if (!response.ok) throw new Error('Gagal');
    
    form.reset();
    dateInput.value = localDate();
    for (const meal of meals) form.elements[`${meal.key}Qty`].disabled = true;
    showToast(`Terima kasih, ${order.nama}! Pesanan berhasil dikirim.`);
  } catch {
    showToast('Gagal mengirim pesanan. Periksa koneksi internet Anda.');
  } finally {
    submitBtn.disabled = false;
    submitBtn.innerHTML = originalBtnHtml;
  }
});

async function renderOrders() {
  const list = document.querySelector('#ordersList');
  list.innerHTML = '<div class="empty-state"><p>Memuat pesanan...</p></div>';
  
  const allOrders = await readOrders();
  const orders = allOrders.filter((order) => order.tanggal === filterDate.value).sort((a, b) => a.dibuat.localeCompare(b.dibuat));
  document.querySelector('#orderCount').textContent = `${orders.length} pesanan`;
  
  if (!orders.length) {
    list.innerHTML = '<div class="empty-state"><span>🧾</span><strong>Belum ada pesanan</strong><p>Pesanan untuk tanggal ini akan tampil di sini.</p></div>';
    return;
  }
  list.innerHTML = orders.map((order) => {
    const total = order.menu.reduce((sum, item) => sum + item.porsi, 0);
    const tags = order.menu.map((item) => `<span class="menu-tag">${escapeHtml(item.name)} · ${escapeHtml(item.lauk)} · ${item.porsi} porsi</span>`).join('');
    return `<article class="order-item"><div><h3>${escapeHtml(order.nama)}</h3><div class="order-menu">${tags}</div></div><div class="order-total">${total} porsi total</div></article>`;
  }).join('');
}

function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}
function setAdmin(show) {
  adminSection.hidden = !show;
  orderLayout.hidden = show;
  hero.hidden = show;
  if (show) { renderOrders(); adminSection.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  else window.scrollTo({ top: 0, behavior: 'smooth' });
}
document.querySelector('#adminLink').addEventListener('click', () => setAdmin(true));
document.querySelector('#backBtn').addEventListener('click', () => setAdmin(false));
filterDate.addEventListener('change', renderOrders);

let deferredInstall;
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  deferredInstall = event;
  document.querySelector('#installBtn').hidden = false;
});
document.querySelector('#installBtn').addEventListener('click', async () => {
  if (!deferredInstall) return;
  deferredInstall.prompt();
  await deferredInstall.userChoice;
  deferredInstall = null;
  document.querySelector('#installBtn').hidden = true;
});
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
