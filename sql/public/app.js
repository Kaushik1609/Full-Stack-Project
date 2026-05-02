// ============================================================
// Online Retail Store — Client-Side JavaScript
// Geolocation + WebSocket + Cart + API Integration
// ============================================================

const API = '';
let cart = [];
let ws = null;
let currentUser = null;

// ─── Init ───────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  const savedUser = localStorage.getItem('retailUser');
  if (savedUser) {
    currentUser = JSON.parse(savedUser);
    updateAuthUI();
  }
  
  initNavigation();
  initCart();
  initWebSocket();
  loadCategories();
  loadProducts();
  autoDetectLocation();
});

// ─── Navigation ─────────────────────────────────────────────
function initNavigation() {
  document.querySelectorAll('.nav-link').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.nav-link').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      const pageId = 'page-' + btn.dataset.page;
      document.getElementById(pageId).classList.add('active');
      if (btn.dataset.page === 'orders') loadOrders();
      if (btn.dataset.page === 'inventory') loadInventoryDashboard();
      if (btn.dataset.page === 'geolocation' && mapInstance) {
        setTimeout(() => mapInstance.invalidateSize(), 100);
      }
    });
  });
}

// ─── Auth ───────────────────────────────────────────────────
function openAuthModal(tab = 'login') {
  document.getElementById('auth-modal').classList.add('open');
  switchAuthTab(tab);
}

function closeAuthModal() {
  document.getElementById('auth-modal').classList.remove('open');
}

function switchAuthTab(tab) {
  document.getElementById('auth-login-form').style.display = tab === 'login' ? 'block' : 'none';
  document.getElementById('auth-register-form').style.display = tab === 'register' ? 'block' : 'none';
  document.getElementById('login-error').style.display = 'none';
  document.getElementById('register-error').style.display = 'none';
}

function updateAuthUI() {
  const authArea = document.getElementById('auth-area');
  const userArea = document.getElementById('user-area');
  const nameDisplay = document.getElementById('user-name-display');
  const avatar = document.getElementById('user-avatar');

  if (currentUser) {
    authArea.style.display = 'none';
    userArea.style.display = 'block';
    nameDisplay.textContent = currentUser.first_name;
    avatar.textContent = currentUser.first_name.charAt(0).toUpperCase();
  } else {
    authArea.style.display = 'block';
    userArea.style.display = 'none';
  }
}

function getLocationPromise() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('Geolocation not supported'));
    navigator.geolocation.getCurrentPosition(
      pos => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      err => reject(err),
      { timeout: 6000 }
    );
  });
}

async function doLogin() {
  const email = document.getElementById('login-email').value;
  const password = document.getElementById('login-password').value;
  const errEl = document.getElementById('login-error');
  const btn = document.querySelector('#auth-login-form .btn-primary');

  if (!email || !password) {
    errEl.textContent = 'Please fill all fields';
    errEl.style.display = 'block';
    return;
  }

  const origText = btn.textContent;
  btn.textContent = '📍 Detecting Location & Signing In...';
  btn.disabled = true;

  let loc = null;
  try { loc = await getLocationPromise(); } catch (e) { console.log('Location detection skipped or failed'); }

  try {
    const res = await fetch(`${API}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    const result = await res.json();
    if (result.success) {
      currentUser = result.data;
      localStorage.setItem('retailUser', JSON.stringify(currentUser));
      updateAuthUI();
      closeAuthModal();
      showToast('Logged in successfully', 'success');
      
      if (loc) resolveShippingZone(loc.lat, loc.lng, false);
      
      if (document.getElementById('nav-orders').classList.contains('active')) loadOrders();
    } else {
      errEl.textContent = result.error;
      errEl.style.display = 'block';
    }
  } catch (e) {
    errEl.textContent = 'Connection error';
    errEl.style.display = 'block';
  } finally {
    btn.textContent = origText;
    btn.disabled = false;
  }
}

async function doRegister() {
  const first_name = document.getElementById('reg-first-name').value;
  const last_name = document.getElementById('reg-last-name').value;
  const email = document.getElementById('reg-email').value;
  const phone = document.getElementById('reg-phone').value;
  const password = document.getElementById('reg-password').value;
  const errEl = document.getElementById('register-error');
  const btn = document.querySelector('#auth-register-form .btn-primary');

  if (!first_name || !last_name || !email || !password) {
    errEl.textContent = 'Please fill all required fields';
    errEl.style.display = 'block';
    return;
  }

  const origText = btn.textContent;
  btn.textContent = '📍 Detecting Location & Creating Account...';
  btn.disabled = true;

  let loc = null;
  try { loc = await getLocationPromise(); } catch (e) { console.log('Location detection skipped or failed'); }

  try {
    const res = await fetch(`${API}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ first_name, last_name, email, phone, password })
    });
    const result = await res.json();
    if (result.success) {
      currentUser = result.data;
      localStorage.setItem('retailUser', JSON.stringify(currentUser));
      updateAuthUI();
      closeAuthModal();
      showToast('Account created successfully', 'success');
      
      if (loc) resolveShippingZone(loc.lat, loc.lng, false);
    } else {
      errEl.textContent = result.error;
      errEl.style.display = 'block';
    }
  } catch (e) {
    errEl.textContent = 'Connection error';
    errEl.style.display = 'block';
  } finally {
    btn.textContent = origText;
    btn.disabled = false;
  }
}

function logout() {
  currentUser = null;
  localStorage.removeItem('retailUser');
  updateAuthUI();
  showToast('Logged out', 'info');
  if (document.getElementById('nav-orders').classList.contains('active')) {
    document.getElementById('nav-products').click();
  }
}

// ─── Toast Notifications ────────────────────────────────────
function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  const icons = { success: '✅', error: '❌', info: 'ℹ️' };
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `<span>${icons[type] || ''}</span> ${message}`;
  container.appendChild(toast);
  setTimeout(() => { toast.style.opacity = '0'; setTimeout(() => toast.remove(), 300); }, 4000);
}

// ─── WebSocket ──────────────────────────────────────────────
function initWebSocket() {
  const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
  ws = new WebSocket(`${protocol}//${location.host}`);
  ws.onopen = () => console.log('[WS] Connected');
  ws.onmessage = (event) => {
    const data = JSON.parse(event.data);
    if (data.type === 'ORDER_STATUS_UPDATE') {
      showToast(`Order #${data.orderId} → ${data.status.toUpperCase()}`, 'info');
    }
  };
  ws.onclose = () => setTimeout(initWebSocket, 3000);
}

// ─── Categories ─────────────────────────────────────────────
async function loadCategories() {
  try {
    const res = await fetch(`${API}/api/categories`);
    const { data } = await res.json();
    const container = document.getElementById('category-filters');
    container.innerHTML = data.map(c =>
      `<button class="filter-chip" data-category="${c.category_id}">${c.name}</button>`
    ).join('');
    document.querySelectorAll('.filter-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        document.querySelectorAll('.filter-chip').forEach(c => c.classList.remove('active'));
        chip.classList.add('active');
        loadProducts(chip.dataset.category === 'all' ? null : chip.dataset.category);
      });
    });
  } catch (e) { console.error('Failed to load categories:', e); }
}

// ─── Products ───────────────────────────────────────────────
let currentCategory = null;
let currentSearch = '';
let productPage = 1;

document.getElementById('product-search')?.addEventListener('input', debounce((e) => {
  currentSearch = e.target.value;
  productPage = 1;
  loadProducts(currentCategory);
}, 300));

async function loadProducts(category = null, page = 1) {
  currentCategory = category;
  productPage = page;
  const params = new URLSearchParams({ page, limit: 12 });
  if (category) params.set('category', category);
  if (currentSearch) params.set('search', currentSearch);

  try {
    const res = await fetch(`${API}/api/products?${params}`);
    const { data, pagination } = await res.json();
    const grid = document.getElementById('product-grid');

    if (!data.length) {
      grid.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:3rem;color:var(--text-muted)"><p style="font-size:3rem">🔍</p><p>No products found</p></div>';
      document.getElementById('product-pagination').innerHTML = '';
      return;
    }

    grid.innerHTML = data.map(p => `
      <div class="product-card" data-id="${p.product_id}">
        <img class="product-image" src="${p.image_url}" alt="${p.name}" loading="lazy"
             onerror="this.src='https://via.placeholder.com/400x200/1a1a2e/6366f1?text=${encodeURIComponent(p.name)}'">
        <div class="product-info">
          <div class="product-category">${p.category_name}</div>
          <div class="product-name">${p.name}</div>
          <div class="product-price">₹${Number(p.price).toLocaleString('en-IN')}</div>
          <div class="product-meta">
            <div class="product-rating">${'★'.repeat(Math.round(p.avg_rating || 0))}${'☆'.repeat(5 - Math.round(p.avg_rating || 0))} <span style="color:var(--text-muted)">(${p.review_count})</span></div>
            <span class="stock-badge ${p.stock_status === 'IN STOCK' ? 'in-stock' : p.stock_status === 'LOW STOCK' ? 'low-stock' : 'out-of-stock'}">${p.stock_status}</span>
          </div>
        </div>
        <div class="product-actions">
          <button class="btn btn-primary" onclick="addToCart(${p.product_id}, '${escapeHtml(p.name)}', ${p.price}, '${p.image_url}')"
                  ${p.stock_status === 'OUT OF STOCK' ? 'disabled style="opacity:0.5;cursor:not-allowed"' : ''}>
            ${p.stock_status === 'OUT OF STOCK' ? '❌ Out of Stock' : '🛒 Add to Cart'}
          </button>
        </div>
      </div>
    `).join('');

    renderPagination('product-pagination', pagination, (pg) => loadProducts(currentCategory, pg));
  } catch (e) {
    console.error('Failed to load products:', e);
    document.getElementById('product-grid').innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:3rem;color:var(--danger)">Failed to load products. Is the server running?</div>';
  }
}

// ─── Cart ───────────────────────────────────────────────────
function initCart() {
  const saved = localStorage.getItem('cart');
  if (saved) cart = JSON.parse(saved);
  renderCart();

  document.getElementById('cart-toggle').addEventListener('click', toggleCart);
  document.getElementById('cart-close').addEventListener('click', toggleCart);
  document.getElementById('cart-overlay').addEventListener('click', toggleCart);
}

function toggleCart() {
  document.getElementById('cart-sidebar').classList.toggle('open');
  document.getElementById('cart-overlay').classList.toggle('open');
}

function addToCart(productId, name, price, image) {
  const existing = cart.find(i => i.product_id === productId);
  if (existing) { existing.quantity++; }
  else { cart.push({ product_id: productId, name, price, image, quantity: 1 }); }
  saveCart();
  renderCart();
  showToast(`${name} added to cart`, 'success');
}

function updateCartQty(productId, delta) {
  const item = cart.find(i => i.product_id === productId);
  if (!item) return;
  item.quantity += delta;
  if (item.quantity <= 0) cart = cart.filter(i => i.product_id !== productId);
  saveCart();
  renderCart();
}

function removeFromCart(productId) {
  cart = cart.filter(i => i.product_id !== productId);
  saveCart();
  renderCart();
}

function saveCart() { localStorage.setItem('cart', JSON.stringify(cart)); }

function renderCart() {
  const countEl = document.getElementById('cart-count');
  const itemsEl = document.getElementById('cart-items');
  const totalEl = document.getElementById('cart-total-amount');
  const total = cart.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const count = cart.reduce((sum, i) => sum + i.quantity, 0);

  countEl.textContent = count;
  totalEl.textContent = `₹${total.toLocaleString('en-IN')}`;

  if (!cart.length) {
    itemsEl.innerHTML = '<div class="cart-empty"><div class="empty-icon">🛒</div><p>Your cart is empty</p></div>';
    return;
  }
  itemsEl.innerHTML = cart.map(i => `
    <div class="cart-item">
      <img class="cart-item-img" src="${i.image}" alt="${i.name}" onerror="this.src='https://via.placeholder.com/64/1a1a2e/6366f1?text=P'">
      <div class="cart-item-details">
        <div class="cart-item-name">${i.name}</div>
        <div class="cart-item-price">₹${(i.price * i.quantity).toLocaleString('en-IN')}</div>
        <div class="cart-item-qty">
          <button class="qty-btn" onclick="updateCartQty(${i.product_id}, -1)">−</button>
          <span>${i.quantity}</span>
          <button class="qty-btn" onclick="updateCartQty(${i.product_id}, 1)">+</button>
        </div>
      </div>
      <button class="cart-item-remove" onclick="removeFromCart(${i.product_id})">✕</button>
    </div>
  `).join('');
}

// ─── Checkout ───────────────────────────────────────────────
async function openCheckout() {
  if (!cart.length) return showToast('Cart is empty', 'error');
  if (!currentUser) return openAuthModal('login');

  toggleCart();
  const modal = document.getElementById('checkout-modal');
  const summary = document.getElementById('checkout-summary');
  const addressSelect = document.getElementById('checkout-address');
  const total = cart.reduce((sum, i) => sum + i.price * i.quantity, 0);

  try {
    const res = await fetch(`${API}/api/customers/${currentUser.customer_id}`);
    const { data } = await res.json();
    if (data && data.addresses && data.addresses.length > 0) {
      addressSelect.innerHTML = data.addresses.map(a => 
        `<option value="${a.address_id}">${a.label} — ${a.city}, ${a.state}</option>`
      ).join('');
    } else {
      // Fallback for new users without an address
      addressSelect.innerHTML = `<option value="1">Home — Primary Address</option>`;
    }
  } catch (e) {
    console.error('Failed to load addresses', e);
    addressSelect.innerHTML = `<option value="1">Home — Primary Address</option>`;
  }

  summary.innerHTML = `
    <div style="margin-top:1rem;padding:1rem;background:var(--bg-glass);border-radius:8px">
      <h3 style="font-size:0.95rem;margin-bottom:0.75rem">Order Summary</h3>
      ${cart.map(i => `<div style="display:flex;justify-content:space-between;padding:4px 0;font-size:0.85rem">
        <span>${i.name} × ${i.quantity}</span><span>₹${(i.price * i.quantity).toLocaleString('en-IN')}</span>
      </div>`).join('')}
      <div style="display:flex;justify-content:space-between;padding-top:8px;margin-top:8px;border-top:1px solid var(--border);font-weight:700">
        <span>Total</span><span style="color:var(--success)">₹${total.toLocaleString('en-IN')}</span>
      </div>
    </div>`;
  modal.classList.add('open');
}

function closeCheckout() { document.getElementById('checkout-modal').classList.remove('open'); }

async function placeOrder() {
  if (!currentUser) return;
  const customerId = currentUser.customer_id;
  const addressId = document.getElementById('checkout-address').value;
  const items = cart.map(i => ({ product_id: i.product_id, quantity: i.quantity }));

  try {
    const res = await fetch(`${API}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ customer_id: Number(customerId), address_id: Number(addressId), items })
    });
    const result = await res.json();

    if (result.success) {
      showToast(`Order #${result.data.order_id} placed successfully!`, 'success');
      cart = [];
      saveCart();
      renderCart();
      closeCheckout();
      loadProducts(currentCategory, productPage);
    } else {
      showToast(result.error || 'Failed to place order', 'error');
    }
  } catch (e) { showToast('Failed to place order: ' + e.message, 'error'); }
}

// ─── Orders ─────────────────────────────────────────────────
let orderPage = 1;

async function loadOrders() {
  if (!currentUser) {
    document.getElementById('orders-tbody').innerHTML = '<tr><td colspan="6" style="text-align:center;padding:2rem;color:var(--text-muted)">Please log in to view your orders</td></tr>';
    document.getElementById('order-stats').innerHTML = '';
    document.getElementById('orders-pagination').innerHTML = '';
    return;
  }
  
  const customerId = currentUser.customer_id;
  try {
    const res = await fetch(`${API}/api/customers/${customerId}/orders?page=${orderPage}&limit=10`);
    const { data, pagination } = await res.json();

    const stats = document.getElementById('order-stats');
    const totalOrders = pagination.total;
    const totalSpent = data.reduce((s, o) => s + Number(o.total_amount), 0);
    stats.innerHTML = `
      <div class="stat-card"><div class="stat-label">Total Orders</div><div class="stat-value accent">${totalOrders}</div></div>
      <div class="stat-card"><div class="stat-label">Total Spent</div><div class="stat-value success">₹${totalSpent.toLocaleString('en-IN')}</div></div>
      <div class="stat-card"><div class="stat-label">Active Orders</div><div class="stat-value warning">${data.filter(o => !['delivered', 'cancelled'].includes(o.status)).length}</div></div>
    `;

    const tbody = document.getElementById('orders-tbody');
    tbody.innerHTML = data.map(o => `<tr>
      <td><strong>#${o.order_id}</strong></td>
      <td style="max-width:250px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${o.items_summary || '-'}</td>
      <td style="font-weight:600">₹${Number(o.total_amount).toLocaleString('en-IN')}</td>
      <td><span class="status-pill ${o.status}">${o.status}</span></td>
      <td style="color:var(--text-muted)">${new Date(o.created_at).toLocaleDateString('en-IN')}</td>
      <td><button class="btn btn-secondary btn-sm" onclick="viewOrderTracking(${o.order_id})">Track</button></td>
    </tr>`).join('');

    if (!data.length) tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:2rem;color:var(--text-muted)">No orders found</td></tr>';
    renderPagination('orders-pagination', pagination, (pg) => { orderPage = pg; loadOrders(); });
  } catch (e) { console.error('Failed to load orders:', e); }
}

// ─── Order Tracking ─────────────────────────────────────────
function viewOrderTracking(orderId) {
  document.querySelectorAll('.nav-link').forEach(b => b.classList.remove('active'));
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.getElementById('nav-tracking').classList.add('active');
  document.getElementById('page-tracking').classList.add('active');
  document.getElementById('track-order-id').value = orderId;
  trackOrder();
}

async function trackOrder() {
  const orderId = document.getElementById('track-order-id').value;
  if (!orderId) return showToast('Enter an order ID', 'error');

  try {
    const res = await fetch(`${API}/api/orders/${orderId}`);
    const { data, success } = await res.json();
    if (!success) return showToast('Order not found', 'error');

    const statuses = ['pending', 'confirmed', 'processing', 'shipped', 'delivered'];
    const currentIdx = statuses.indexOf(data.status);
    const icons = ['📝', '✅', '⚙️', '🚚', '📬'];

    document.getElementById('tracking-result').innerHTML = `
      <div class="card" style="margin-bottom:1.5rem">
        <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:1rem">
          <div><h2 style="font-size:1.3rem">Order #${data.order_id}</h2>
            <p style="color:var(--text-muted);margin-top:4px">Placed on ${new Date(data.created_at).toLocaleDateString('en-IN', { dateStyle: 'long' })}</p></div>
          <div style="text-align:right"><div class="status-pill ${data.status}" style="font-size:0.85rem;padding:6px 16px">${data.status}</div>
            ${data.estimated_delivery ? `<p style="color:var(--text-muted);margin-top:6px;font-size:0.85rem">ETA: ${new Date(data.estimated_delivery).toLocaleDateString('en-IN')}</p>` : ''}</div>
        </div>
        <div class="status-pipeline">
          ${statuses.map((s, i) => `
            <div class="status-step ${i < currentIdx ? 'completed' : i === currentIdx ? 'active' : ''}">
              <div class="status-dot">${icons[i]}</div>
              <div class="status-label">${s}</div>
            </div>`).join('')}
        </div>
      </div>
      <div class="card" style="margin-bottom:1.5rem">
        <h3 style="font-size:1.1rem;margin-bottom:1rem">📦 Items</h3>
        ${(data.items || []).map(i => `
          <div style="display:flex;align-items:center;gap:12px;padding:10px 0;border-bottom:1px solid var(--border)">
            <img src="${i.image_url}" alt="${i.product_name}" style="width:50px;height:50px;border-radius:8px;object-fit:cover"
                 onerror="this.src='https://via.placeholder.com/50/1a1a2e/6366f1?text=P'">
            <div style="flex:1"><div style="font-weight:600">${i.product_name}</div><div style="color:var(--text-muted);font-size:0.85rem">Qty: ${i.quantity}</div></div>
            <div style="font-weight:600;color:var(--success)">₹${Number(i.subtotal).toLocaleString('en-IN')}</div>
          </div>`).join('')}
        <div style="display:flex;justify-content:space-between;padding-top:12px;margin-top:4px;font-weight:700;font-size:1.1rem">
          <span>Total</span><span style="color:var(--success)">₹${Number(data.total_amount).toLocaleString('en-IN')}</span></div>
      </div>
      ${data.status !== 'delivered' && data.status !== 'cancelled' ? `
      <div class="card">
        <h3 style="font-size:1.1rem;margin-bottom:1rem">🔄 Update Status</h3>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          ${statuses.filter((_, i) => i > currentIdx).map(s =>
            `<button class="btn btn-secondary btn-sm" style="width:auto" onclick="updateOrderStatus(${data.order_id}, '${s}')">${s}</button>`
          ).join('')}
          <button class="btn btn-sm" style="width:auto;background:rgba(239,68,68,0.15);color:var(--danger);border:1px solid var(--danger)" onclick="updateOrderStatus(${data.order_id}, 'cancelled')">Cancel</button>
        </div>
      </div>` : ''}
      <div class="card" style="margin-top:1.5rem">
        <h3 style="font-size:1.1rem;margin-bottom:1rem">📅 Status Timeline</h3>
        ${(data.timeline || []).map(t => `
          <div style="display:flex;align-items:center;gap:12px;padding:8px 0;border-bottom:1px solid var(--border)">
            <div style="width:10px;height:10px;border-radius:50%;background:var(--accent);flex-shrink:0"></div>
            <div style="flex:1"><span class="status-pill ${t.new_status}">${t.new_status}</span></div>
            <div style="color:var(--text-muted);font-size:0.8rem">${new Date(t.changed_at).toLocaleString('en-IN')}</div>
          </div>`).join('')}
      </div>`;
  } catch (e) { showToast('Failed to fetch order', 'error'); }
}

async function updateOrderStatus(orderId, status) {
  try {
    const res = await fetch(`${API}/api/orders/${orderId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status })
    });
    const result = await res.json();
    if (result.success) {
      showToast(`Order #${orderId} updated to ${status}`, 'success');
      trackOrder();
    } else { showToast(result.error, 'error'); }
  } catch (e) { showToast('Failed to update status', 'error'); }
}

// ─── Inventory Dashboard ────────────────────────────────────
async function loadInventoryDashboard() {
  try {
    const res = await fetch(`${API}/api/inventory/alerts/low-stock`);
    const { data } = await res.json();

    document.getElementById('inventory-stats').innerHTML = `
      <div class="stat-card"><div class="stat-label">Low Stock Items</div><div class="stat-value warning">${data.filter(d => d.stock_status === 'LOW STOCK').length}</div></div>
      <div class="stat-card"><div class="stat-label">Out of Stock</div><div class="stat-value danger">${data.filter(d => d.stock_status === 'OUT OF STOCK').length}</div></div>
    `;

    document.getElementById('lowstock-tbody').innerHTML = data.length ? data.map(p => `<tr>
      <td><strong>${p.product_name}</strong></td><td style="color:var(--text-muted)">${p.sku}</td>
      <td>${p.category_name}</td>
      <td style="font-weight:700;color:${p.current_stock === 0 ? 'var(--danger)' : 'var(--warning)'}">${p.current_stock}</td>
      <td>${p.low_stock_threshold}</td>
      <td><span class="stock-badge ${p.stock_status === 'OUT OF STOCK' ? 'out-of-stock' : 'low-stock'}">${p.stock_status}</span></td>
    </tr>`).join('') : '<tr><td colspan="6" style="text-align:center;padding:2rem;color:var(--success)">✅ All products are well-stocked!</td></tr>';
  } catch (e) { console.error('Failed to load inventory:', e); }
}

// ─── Geolocation ────────────────────────────────────────────
function autoDetectLocation() {
  if (navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(
      (pos) => resolveShippingZone(pos.coords.latitude, pos.coords.longitude, true),
      (err) => { console.log('Geolocation denied, using fallback'); fallbackToIPGeolocation(err); }
    );
  }
}

function detectLocation() {
  const btn = document.getElementById('detect-location-btn');
  btn.textContent = '⏳ Detecting...';
  btn.disabled = true;

  if (navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolveShippingZone(pos.coords.latitude, pos.coords.longitude);
        btn.textContent = '📍 Detect My Location';
        btn.disabled = false;
      },
      (err) => {
        fallbackToIPGeolocation(err);
        btn.textContent = '📍 Detect My Location';
        btn.disabled = false;
      }
    );
  } else {
    showToast('Geolocation not supported by your browser', 'error');
    btn.textContent = '📍 Detect My Location';
    btn.disabled = false;
  }
}

async function resolveShippingZone(lat, lng, silent = false) {
  try {
    let userLocationName = 'Unknown Location';
    try {
      const geoRes = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`);
      const geoData = await geoRes.json();
      userLocationName = geoData.address.city || geoData.address.town || geoData.address.village || geoData.address.state || 'Detected Location';
    } catch(e) { console.error('Reverse geocode failed', e); }

    const res = await fetch(`${API}/api/location/detect`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ latitude: lat, longitude: lng })
    });
    const { data } = await res.json();

    const badge = document.getElementById('location-badge');
    const text = document.getElementById('location-text');
    badge.style.display = 'flex';
    text.textContent = userLocationName;

    if (!silent) {
      const resultEl = document.getElementById('geo-result');
      resultEl.style.display = 'block';
      resultEl.innerHTML = `<div class="geo-result">
        <div class="geo-result-row"><span class="label">📍 Your Coordinates</span><span class="value">${lat.toFixed(4)}, ${lng.toFixed(4)}</span></div>
        <div class="geo-result-row"><span class="label">🏭 Nearest Warehouse</span><span class="value">${data.warehouse_city}</span></div>
        <div class="geo-result-row"><span class="label">🗺️ Shipping Zone</span><span class="value">${data.zone_name}</span></div>
        <div class="geo-result-row"><span class="label">📏 Distance</span><span class="value">${data.distance_km} km</span></div>
        <div class="geo-result-row"><span class="label">🚚 Shipping Cost</span><span class="value" style="color:var(--success)">₹${data.shipping_cost}</span></div>
        <div class="geo-result-row"><span class="label">📅 Est. Delivery</span><span class="value">${data.estimated_days} days (by ${new Date(data.estimated_delivery).toLocaleDateString('en-IN')})</span></div>
      </div>`;
      showToast(`Detected: ${data.zone_name} — ETA ${data.estimated_days} days`, 'success');
      
      // Update Map
      showLocationOnMap(lat, lng);
    }
  } catch (e) { if (!silent) showToast('Failed to detect shipping zone', 'error'); }
}

let mapInstance = null;
let userMarker = null;

function showLocationOnMap(lat, lng) {
  const mapEl = document.getElementById('map');
  mapEl.style.display = 'block';

  if (!mapInstance) {
    // Initialize map
    mapInstance = L.map('map').setView([lat, lng], 13);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© OpenStreetMap contributors'
    }).addTo(mapInstance);
  } else {
    mapInstance.setView([lat, lng], 13);
  }

  if (userMarker) {
    userMarker.setLatLng([lat, lng]);
  } else {
    userMarker = L.marker([lat, lng]).addTo(mapInstance)
      .bindPopup("<b>You are here</b><br>Detected Location").openPopup();
  }
  
  // Fix map tile rendering after display block
  setTimeout(() => mapInstance.invalidateSize(), 100);
}

function fallbackToIPGeolocation(err) {
  console.log('Geolocation error:', err?.message);
  // Fallback: use a default Indian location (Mumbai)
  resolveShippingZone(19.0760, 72.8777, true);
}

// ─── Pagination Helper ──────────────────────────────────────
function renderPagination(containerId, pagination, callback) {
  const container = document.getElementById(containerId);
  if (pagination.totalPages <= 1) { container.innerHTML = ''; return; }

  let html = `<button class="page-btn" ${pagination.page <= 1 ? 'disabled' : ''} onclick="void(0)">← Prev</button>`;
  for (let i = 1; i <= pagination.totalPages; i++) {
    html += `<button class="page-btn ${i === pagination.page ? 'active' : ''}">${i}</button>`;
  }
  html += `<button class="page-btn" ${pagination.page >= pagination.totalPages ? 'disabled' : ''}>Next →</button>`;
  container.innerHTML = html;

  container.querySelectorAll('.page-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const text = btn.textContent.trim();
      if (text === '← Prev') callback(pagination.page - 1);
      else if (text === 'Next →') callback(pagination.page + 1);
      else callback(Number(text));
    });
  });
}

// ─── Utility ────────────────────────────────────────────────
function debounce(fn, ms) {
  let timer;
  return (...args) => { clearTimeout(timer); timer = setTimeout(() => fn(...args), ms); };
}

function escapeHtml(str) {
  return str.replace(/'/g, "\\'").replace(/"/g, '&quot;');
}
