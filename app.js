const FIREBASE_URL = 'https://pesan-nasi-nmk-default-rtdb.asia-southeast1.firebasedatabase.app';
const FIREBASE_API_KEY = 'AIzaSyCAulSkoKq7l-7asUAvAslCX4uZUpAukro';
const ADMIN_UID = 'GANTI_DENGAN_UID_ADMIN_FIREBASE';
const AUTH_URL = 'https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword';
const TOKEN_URL = 'https://securetoken.googleapis.com/v1/token';
const ADMIN_SESSION_KEY = 'pesanNasiAdminSession';

const form = document.querySelector('#orderForm');
const dateInput = document.querySelector('#orderDate');
const filterDate = document.querySelector('#filterDate');
const adminSection = document.querySelector('#admin');
const orderLayout = document.querySelector('.order-layout');
const hero = document.querySelector('.hero');
const toast = document.querySelector('#toast');
const loginForm = document.querySelector('#adminLoginForm');
const loginPanel = document.querySelector('#adminLogin');
const adminContent = document.querySelector('#adminContent');
const meals = [{ key: 'pagi', title: 'Nasi Pagi' }, { key: 'siang', title: 'Nasi Siang' }, { key: 'malam', title: 'Nasi Malam' }];
let adminSession = null;

function saveAdminSession() {
  try {
    if (adminSession) sessionStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify(adminSession));
    else sessionStorage.removeItem(ADMIN_SESSION_KEY);
  } catch { /* Browser storage may be unavailable; login still works for this page load. */ }
}
function restoreAdminSession() {
  try {
    const saved = sessionStorage.getItem(ADMIN_SESSION_KEY);
    if (!saved) return;
    const session = JSON.parse(saved);
    if (session.uid !== ADMIN_UID || !session.idToken || !session.refreshToken) {
      sessionStorage.removeItem(ADMIN_SESSION_KEY);
      return;
    }
    adminSession = session;
    setAdmin(true);
  } catch {
    adminSession = null;
    try { sessionStorage.removeItem(ADMIN_SESSION_KEY); } catch { /* Ignore unavailable storage. */ }
  }
}

function localDate() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}
let toastTimeout;
function showToast(message) {
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => toast.classList.remove('show'), 3000);
}
function hasFirebaseConfig() {
  return !FIREBASE_API_KEY.startsWith('GANTI_') && !ADMIN_UID.startsWith('GANTI_');
}
function authErrorMessage(code) {
  if (code === 'EMAIL_NOT_FOUND' || code === 'INVALID_PASSWORD' || code === 'INVALID_LOGIN_CREDENTIALS') return 'Email atau kata sandi salah.';
  if (code === 'USER_DISABLED') return 'Akun admin ini dinonaktifkan.';
  if (code === 'TOO_MANY_ATTEMPTS_TRY_LATER') return 'Terlalu banyak percobaan. Coba lagi beberapa saat.';
  return 'Login gagal. Periksa konfigurasi Firebase Authentication.';
}
async function signIn(email, password) {
  const response = await fetch(`${AUTH_URL}?key=${encodeURIComponent(FIREBASE_API_KEY)}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, returnSecureToken: true })
  });
  const result = await response.json();
  if (!response.ok) throw new Error(authErrorMessage(result.error?.message));
  if (result.localId !== ADMIN_UID) throw new Error('Akun ini tidak memiliki akses admin.');
  adminSession = { uid: result.localId, idToken: result.idToken, refreshToken: result.refreshToken, expiresAt: Date.now() + Number(result.expiresIn) * 1000 };
  saveAdminSession();
}
async function getAdminToken() {
  if (!adminSession) throw new Error('Silakan login sebagai admin terlebih dahulu.');
  if (adminSession.expiresAt - Date.now() > 60_000) return adminSession.idToken;
  const body = new URLSearchParams({ grant_type: 'refresh_token', refresh_token: adminSession.refreshToken });
  const response = await fetch(`${TOKEN_URL}?key=${encodeURIComponent(FIREBASE_API_KEY)}`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body });
  const result = await response.json();
  if (!response.ok) {
    adminSession = null;
    saveAdminSession();
    updateAdminView();
    throw new Error('Sesi admin berakhir. Silakan login kembali.');
  }
  adminSession.idToken = result.id_token;
  adminSession.refreshToken = result.refresh_token;
  adminSession.expiresAt = Date.now() + Number(result.expires_in) * 1000;
  saveAdminSession();
  return adminSession.idToken;
}
function databaseUrl(path, token) {
  const query = token ? `?auth=${encodeURIComponent(token)}` : '';
  return `${FIREBASE_URL}/${path}.json${query}`;
}
async function firebaseError(response) {
  let detail = '';
  try { detail = (await response.json()).error || ''; } catch { /* use generic error below */ }
  if (response.status === 401 || response.status === 403) return new Error('Akses Firebase ditolak. Pastikan UID admin dan Database Rules sudah sesuai.');
  return new Error(detail || 'Permintaan ke Firebase gagal. Coba lagi.');
}
async function readOrders() {
  const token = await getAdminToken();
  const response = await fetch(databaseUrl('orders', token));
  if (!response.ok) throw await firebaseError(response);
  const data = await response.json();
  if (!data || typeof data !== 'object') return [];
  return Object.entries(data).map(([key, order]) => ({ ...order, _key: key }));
}
function escapeHtml(text) {
  return String(text ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}
function updateAdminView() {
  const loggedIn = Boolean(adminSession);
  loginPanel.hidden = loggedIn;
  adminContent.hidden = !loggedIn;
  if (loggedIn) renderOrders();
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
    name: meal.title, lauk: form.elements[meal.key].value, porsi: Number(form.elements[`${meal.key}Qty`].value)
  }));
  if (!selectedMeals.length) return showToast('Pilih setidaknya satu menu terlebih dahulu.');
  const submitBtn = form.querySelector('.submit-btn');
  const originalBtnHtml = submitBtn.innerHTML;
  submitBtn.disabled = true;
  submitBtn.textContent = 'Mengirim pesanan...';
  const order = { id: crypto.randomUUID?.() || `${Date.now()}-${Math.random()}`, nama: form.elements.name.value.trim(), tanggal: dateInput.value, dibuat: new Date().toISOString(), menu: selectedMeals };
  try {
    // Pesanan baru tetap anonim. Database Rules hanya mengizinkan pembuatan data baru dari pelanggan.
    const response = await fetch(databaseUrl('orders'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(order) });
    if (!response.ok) throw await firebaseError(response);
    form.reset();
    dateInput.value = localDate();
    for (const meal of meals) form.elements[`${meal.key}Qty`].disabled = true;
    showToast(`Terima kasih, ${order.nama}! Pesanan berhasil dikirim.`);
  } catch (error) {
    showToast(error.message || 'Gagal mengirim pesanan. Periksa koneksi internet Anda.');
  } finally {
    submitBtn.disabled = false;
    submitBtn.innerHTML = originalBtnHtml;
  }
});

async function renderOrders() {
  if (!adminSession) return;
  const list = document.querySelector('#ordersList');
  list.innerHTML = '<div class="empty-state"><p>Memuat pesanan...</p></div>';
  try {
    const allOrders = await readOrders();
    const orders = allOrders.filter((order) => order.tanggal === filterDate.value).sort((a, b) => String(a.dibuat || '').localeCompare(String(b.dibuat || '')));
    document.querySelector('#orderCount').textContent = `${orders.length} pesanan`;
    if (!orders.length) {
      list.innerHTML = '<div class="empty-state"><span>🧾</span><strong>Belum ada pesanan</strong><p>Pesanan untuk tanggal ini akan tampil di sini.</p></div>';
      return;
    }
    list.innerHTML = orders.map((order) => {
      const menu = Array.isArray(order.menu) ? order.menu : Object.values(order.menu || {});
      const total = menu.reduce((sum, item) => sum + Number(item.porsi || 0), 0);
      const tags = menu.map((item) => `<span class="menu-tag">${escapeHtml(item.name)} · ${escapeHtml(item.lauk)} · ${Number(item.porsi) || 0} porsi</span>`).join('');
      return `<article class="order-item" data-key="${escapeHtml(order._key)}"><div><h3>${escapeHtml(order.nama)}</h3><div class="order-menu">${tags}</div></div><div class="order-actions"><span class="order-total">${total} porsi total</span><button class="edit-order-btn" type="button" data-action="edit">Edit</button><button class="delete-order-btn" type="button" data-action="delete">Hapus</button></div></article>`;
    }).join('');
  } catch (error) {
    list.innerHTML = `<div class="empty-state"><strong>Pesanan tidak dapat dimuat</strong><p>${escapeHtml(error.message)}</p></div>`;
  }
}

const editDialog = document.querySelector('#editDialog');
const editForm = document.querySelector('#editOrderForm');
let editingOrderKey = null;
function openEditor(key) {
  readOrders().then((orders) => {
    const order = orders.find((item) => item._key === key);
    if (!order) return showToast('Pesanan tidak ditemukan. Muat ulang daftar.');
    editingOrderKey = key;
    editForm.elements.name.value = order.nama || '';
    editForm.elements.date.value = order.tanggal || filterDate.value;
    const menu = Array.isArray(order.menu) ? order.menu : Object.values(order.menu || {});
    for (const meal of meals) {
      const item = menu.find((entry) => entry.name === meal.title);
      editForm.elements[meal.key].value = item?.lauk || '';
      editForm.elements[`${meal.key}Qty`].value = item?.porsi || 1;
      editForm.elements[`${meal.key}Qty`].disabled = !item;
    }
    editDialog.showModal();
  }).catch((error) => showToast(error.message));
}
document.querySelector('#ordersList').addEventListener('click', (event) => {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const key = button.closest('.order-item')?.dataset.key;
  if (!key) return;
  if (button.dataset.action === 'edit') openEditor(key);
  if (button.dataset.action === 'delete') deleteOrder(key, button.closest('.order-item')?.querySelector('h3')?.textContent || 'pesanan ini');
});
async function deleteOrder(key, orderName) {
  if (!window.confirm(`Hapus pesanan ${orderName}? Tindakan ini tidak dapat dibatalkan.`)) return;
  try {
    const token = await getAdminToken();
    const response = await fetch(databaseUrl(`orders/${encodeURIComponent(key)}`, token), { method: 'DELETE' });
    if (!response.ok) throw await firebaseError(response);
    showToast('Pesanan berhasil dihapus.');
    await renderOrders();
  } catch (error) { showToast(error.message); }
}
editForm.querySelectorAll('select[name="pagi"], select[name="siang"], select[name="malam"]').forEach((select) => {
  select.addEventListener('change', () => {
    const qty = editForm.elements[`${select.name}Qty`];
    qty.disabled = !select.value;
    if (!select.value) qty.value = '1';
  });
});
document.querySelectorAll('#cancelEdit, #cancelEditFooter').forEach((button) => button.addEventListener('click', () => editDialog.close()));
editForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!editForm.reportValidity()) return;
  const menu = meals.filter((meal) => editForm.elements[meal.key].value).map((meal) => ({ name: meal.title, lauk: editForm.elements[meal.key].value, porsi: Number(editForm.elements[`${meal.key}Qty`].value) }));
  if (!menu.length) return showToast('Pilih setidaknya satu menu.');
  const saveButton = editForm.querySelector('[type="submit"]');
  saveButton.disabled = true;
  try {
    const token = await getAdminToken();
    const existing = (await readOrders()).find((order) => order._key === editingOrderKey);
    if (!existing) throw new Error('Pesanan sudah tidak tersedia.');
    const updated = { id: existing.id || editingOrderKey, nama: editForm.elements.name.value.trim(), tanggal: editForm.elements.date.value, dibuat: existing.dibuat || new Date().toISOString(), menu };
    const response = await fetch(databaseUrl(`orders/${encodeURIComponent(editingOrderKey)}`, token), { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(updated) });
    if (!response.ok) throw await firebaseError(response);
    editDialog.close();
    showToast('Perubahan pesanan berhasil disimpan.');
    filterDate.value = updated.tanggal;
    await renderOrders();
  } catch (error) { showToast(error.message); }
  finally { saveButton.disabled = false; }
});

function setAdmin(show) {
  adminSection.hidden = !show;
  orderLayout.hidden = show;
  hero.hidden = show;
  if (show) {
    updateAdminView();
    adminSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } else window.scrollTo({ top: 0, behavior: 'smooth' });
}
document.querySelector('#adminLink').addEventListener('click', () => setAdmin(true));
document.querySelector('#backBtn').addEventListener('click', () => setAdmin(false));
filterDate.addEventListener('change', renderOrders);
loginForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const message = document.querySelector('#loginMessage');
  const button = loginForm.querySelector('[type="submit"]');
  if (!hasFirebaseConfig()) {
    message.textContent = 'Lengkapi Web API Key dan UID admin di app.js sebelum login.';
    return;
  }
  button.disabled = true;
  message.textContent = 'Memeriksa akun...';
  try {
    await signIn(loginForm.elements.email.value.trim(), loginForm.elements.password.value);
    loginForm.reset();
    message.textContent = '';
    updateAdminView();
  } catch (error) { adminSession = null; saveAdminSession(); message.textContent = error.message; }
  finally { button.disabled = false; }
});
document.querySelector('#logoutBtn').addEventListener('click', () => {
  adminSession = null;
  saveAdminSession();
  updateAdminView();
  showToast('Anda sudah logout.');
});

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
restoreAdminSession();
