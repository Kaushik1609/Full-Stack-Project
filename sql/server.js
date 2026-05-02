// ============================================================
// Online Retail Store — Node.js/Express API Server
// With WebSocket for real-time order status updates
// ============================================================

require('dotenv').config();
const express = require('express');
const cors = require('cors');
const http = require('http');
const { WebSocketServer } = require('ws');
const mysql = require('mysql2/promise');
const path = require('path');

const app = express();
const server = http.createServer(app);
const wss = new WebSocketServer({ server });

// ─── Middleware ───────────────────────────────────────────────
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ─── MySQL Connection Pool ──────────────────────────────────
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'retail_store',
  waitForConnections: true,
  connectionLimit: 20,
  queueLimit: 0,
  enableKeepAlive: true,
  keepAliveInitialDelay: 0
});

// ─── WebSocket Connections ──────────────────────────────────
const wsClients = new Set();

wss.on('connection', (ws) => {
  wsClients.add(ws);
  console.log(`[WS] Client connected. Total: ${wsClients.size}`);

  ws.on('close', () => {
    wsClients.delete(ws);
    console.log(`[WS] Client disconnected. Total: ${wsClients.size}`);
  });

  ws.on('error', (err) => {
    console.error('[WS] Error:', err.message);
    wsClients.delete(ws);
  });
});

function broadcastOrderUpdate(orderId, status, data = {}) {
  const message = JSON.stringify({
    type: 'ORDER_STATUS_UPDATE',
    orderId,
    status,
    timestamp: new Date().toISOString(),
    ...data
  });
  wsClients.forEach((client) => {
    if (client.readyState === 1) {
      client.send(message);
    }
  });
}

// ─── Helper: async route wrapper ─────────────────────────────
const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

// =============================================================
// API ROUTES
// =============================================================

// ─── AUTH: POST /api/auth/register ───────────────────────────
app.post('/api/auth/register', asyncHandler(async (req, res) => {
  const { first_name, last_name, email, phone, password } = req.body;
  if (!first_name || !last_name || !email || !password) {
    return res.status(400).json({ success: false, error: 'first_name, last_name, email, and password are required' });
  }
  // Check if email already exists
  const [existing] = await pool.query('SELECT customer_id FROM customers WHERE email = ?', [email]);
  if (existing.length) {
    return res.status(409).json({ success: false, error: 'Email already registered' });
  }
  // Simple hash (for demo — use bcrypt in production)
  const crypto = require('crypto');
  const password_hash = crypto.createHash('sha256').update(password).digest('hex');

  const [result] = await pool.query(
    'INSERT INTO customers (first_name, last_name, email, phone, password_hash) VALUES (?, ?, ?, ?, ?)',
    [first_name, last_name, email, phone || null, password_hash]
  );
  const customerId = result.insertId;

  // Auto-create a default address so checkout works immediately
  await pool.query(
    'INSERT INTO addresses (customer_id, label, address_line1, city, state, postal_code) VALUES (?, ?, ?, ?, ?, ?)',
    [customerId, 'Home', '123 Primary Street', 'Mumbai', 'Maharashtra', '400001']
  );

  const [customer] = await pool.query(
    'SELECT customer_id, first_name, last_name, email, phone FROM customers WHERE customer_id = ?',
    [customerId]
  );
  res.status(201).json({ success: true, data: customer[0] });
}));

// ─── AUTH: POST /api/auth/login ──────────────────────────────
app.post('/api/auth/login', asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ success: false, error: 'Email and password are required' });
  }
  const crypto = require('crypto');
  const password_hash = crypto.createHash('sha256').update(password).digest('hex');

  const [rows] = await pool.query(
    'SELECT customer_id, first_name, last_name, email, phone FROM customers WHERE email = ? AND password_hash = ?',
    [email, password_hash]
  );
  if (!rows.length) {
    return res.status(401).json({ success: false, error: 'Invalid email or password' });
  }
  res.json({ success: true, data: rows[0] });
}));

// ─── AUTH: GET /api/customers/:id ────────────────────────────
app.get('/api/customers/:id', asyncHandler(async (req, res) => {
  const [rows] = await pool.query(
    'SELECT customer_id, first_name, last_name, email, phone FROM customers WHERE customer_id = ?',
    [req.params.id]
  );
  if (!rows.length) return res.status(404).json({ success: false, error: 'Customer not found' });

  const [addresses] = await pool.query('SELECT * FROM addresses WHERE customer_id = ?', [req.params.id]);
  res.json({ success: true, data: { ...rows[0], addresses } });
}));// ─── GET /api/categories ─────────────────────────────────────
app.get('/api/categories', asyncHandler(async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM categories ORDER BY name');
  res.json({ success: true, data: rows });
}));

// ─── GET /api/products ───────────────────────────────────────
app.get('/api/products', asyncHandler(async (req, res) => {
  const { category, search, page = 1, limit = 20 } = req.query;
  const offset = (page - 1) * limit;
  let where = 'WHERE p.is_active = TRUE';
  const params = [];

  if (category) {
    where += ' AND p.category_id = ?';
    params.push(Number(category));
  }
  if (search) {
    where += ' AND (p.name LIKE ? OR p.description LIKE ?)';
    params.push(`%${search}%`, `%${search}%`);
  }

  const countQuery = `SELECT COUNT(*) as total FROM products p ${where}`;
  const [[{ total }]] = await pool.query(countQuery, params);

  const query = `
    SELECT p.*, c.name AS category_name,
           COALESCE(i.stock_quantity, 0) AS stock_quantity,
           CASE
             WHEN COALESCE(i.stock_quantity, 0) = 0 THEN 'OUT OF STOCK'
             WHEN COALESCE(i.stock_quantity, 0) <= p.low_stock_threshold THEN 'LOW STOCK'
             ELSE 'IN STOCK'
           END AS stock_status,
           COALESCE(r.avg_rating, 0) AS avg_rating,
           COALESCE(r.review_count, 0) AS review_count
    FROM products p
    JOIN categories c ON p.category_id = c.category_id
    LEFT JOIN inventory i ON p.product_id = i.product_id
    LEFT JOIN (
      SELECT product_id, ROUND(AVG(rating), 1) AS avg_rating, COUNT(*) AS review_count
      FROM reviews GROUP BY product_id
    ) r ON p.product_id = r.product_id
    ${where}
    ORDER BY p.created_at DESC
    LIMIT ? OFFSET ?
  `;
  params.push(Number(limit), Number(offset));
  const [rows] = await pool.query(query, params);

  res.json({
    success: true,
    data: rows,
    pagination: {
      page: Number(page),
      limit: Number(limit),
      total,
      totalPages: Math.ceil(total / limit)
    }
  });
}));

// ─── GET /api/products/:id ───────────────────────────────────
app.get('/api/products/:id', asyncHandler(async (req, res) => {
  const [products] = await pool.query(`
    SELECT p.*, c.name AS category_name,
           COALESCE(i.stock_quantity, 0) AS stock_quantity
    FROM products p
    JOIN categories c ON p.category_id = c.category_id
    LEFT JOIN inventory i ON p.product_id = i.product_id
    WHERE p.product_id = ?
  `, [req.params.id]);

  if (!products.length) return res.status(404).json({ success: false, error: 'Product not found' });

  const [reviews] = await pool.query(`
    SELECT r.*, CONCAT(c.first_name, ' ', c.last_name) AS customer_name
    FROM reviews r JOIN customers c ON r.customer_id = c.customer_id
    WHERE r.product_id = ? ORDER BY r.created_at DESC
  `, [req.params.id]);

  res.json({ success: true, data: { ...products[0], reviews } });
}));

// ─── GET /api/inventory/:productId ───────────────────────────
app.get('/api/inventory/:productId', asyncHandler(async (req, res) => {
  const [rows] = await pool.query(`
    SELECT i.*, p.name AS product_name, p.low_stock_threshold,
           CASE
             WHEN i.stock_quantity = 0 THEN 'OUT OF STOCK'
             WHEN i.stock_quantity <= p.low_stock_threshold THEN 'LOW STOCK'
             ELSE 'IN STOCK'
           END AS stock_status
    FROM inventory i
    JOIN products p ON i.product_id = p.product_id
    WHERE i.product_id = ?
  `, [req.params.productId]);

  if (!rows.length) return res.status(404).json({ success: false, error: 'Product inventory not found' });
  res.json({ success: true, data: rows[0] });
}));

// ─── POST /api/orders ────────────────────────────────────────
app.post('/api/orders', asyncHandler(async (req, res) => {
  const { customer_id, address_id, items } = req.body;

  if (!customer_id || !address_id || !items || !items.length) {
    return res.status(400).json({ success: false, error: 'customer_id, address_id, and items[] are required' });
  }

  const cartJson = JSON.stringify(items);

  try {
    const [result] = await pool.query('CALL place_order(?, ?, ?)', [customer_id, address_id, cartJson]);
    const orderData = result[0][0];

    broadcastOrderUpdate(orderData.order_id, 'pending', {
      customer_id,
      total_amount: orderData.total_amount
    });

    res.status(201).json({ success: true, data: orderData });
  } catch (err) {
    if (err.sqlState === '45000') {
      return res.status(400).json({ success: false, error: err.message });
    }
    throw err;
  }
}));

// ─── GET /api/orders/:id ─────────────────────────────────────
app.get('/api/orders/:id', asyncHandler(async (req, res) => {
  const [orders] = await pool.query(`
    SELECT o.*, CONCAT(c.first_name, ' ', c.last_name) AS customer_name,
           sz.zone_name, sz.warehouse_city
    FROM orders o
    JOIN customers c ON o.customer_id = c.customer_id
    LEFT JOIN shipping_zones sz ON o.shipping_zone_id = sz.zone_id
    WHERE o.order_id = ?
  `, [req.params.id]);

  if (!orders.length) return res.status(404).json({ success: false, error: 'Order not found' });

  const [items] = await pool.query(`
    SELECT oi.*, p.name AS product_name, p.image_url
    FROM order_items oi
    JOIN products p ON oi.product_id = p.product_id
    WHERE oi.order_id = ?
  `, [req.params.id]);

  const [timeline] = await pool.query(`
    SELECT * FROM order_status_history
    WHERE order_id = ? ORDER BY changed_at ASC
  `, [req.params.id]);

  res.json({ success: true, data: { ...orders[0], items, timeline } });
}));

// ─── PATCH /api/orders/:id/status ────────────────────────────
app.patch('/api/orders/:id/status', asyncHandler(async (req, res) => {
  const { status } = req.body;
  const validStatuses = ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'];

  if (!validStatuses.includes(status)) {
    return res.status(400).json({ success: false, error: `Invalid status. Must be one of: ${validStatuses.join(', ')}` });
  }

  const [result] = await pool.query(
    'UPDATE orders SET status = ? WHERE order_id = ?',
    [status, req.params.id]
  );

  if (result.affectedRows === 0) {
    return res.status(404).json({ success: false, error: 'Order not found' });
  }

  broadcastOrderUpdate(req.params.id, status);

  const [orders] = await pool.query('SELECT * FROM orders WHERE order_id = ?', [req.params.id]);
  res.json({ success: true, data: orders[0] });
}));

// ─── GET /api/customers/:id/orders ───────────────────────────
app.get('/api/customers/:id/orders', asyncHandler(async (req, res) => {
  const page = Number(req.query.page) || 1;
  const pageSize = Number(req.query.limit) || 10;

  const [countResult] = await pool.query(
    'SELECT COUNT(*) AS total FROM orders WHERE customer_id = ?',
    [req.params.id]
  );
  const total = countResult[0].total;

  const offset = (page - 1) * pageSize;
  const [orders] = await pool.query(`
    SELECT o.*, COUNT(oi.item_id) AS item_count,
           GROUP_CONCAT(CONCAT(p.name, ' x', oi.quantity) ORDER BY oi.item_id SEPARATOR ', ') AS items_summary
    FROM orders o
    LEFT JOIN order_items oi ON o.order_id = oi.order_id
    LEFT JOIN products p ON oi.product_id = p.product_id
    WHERE o.customer_id = ?
    GROUP BY o.order_id
    ORDER BY o.created_at DESC
    LIMIT ? OFFSET ?
  `, [req.params.id, pageSize, offset]);

  res.json({
    success: true,
    data: orders,
    pagination: { page, limit: pageSize, total, totalPages: Math.ceil(total / pageSize) }
  });
}));

// ─── POST /api/location/detect ───────────────────────────────
app.post('/api/location/detect', asyncHandler(async (req, res) => {
  const { latitude, longitude } = req.body;

  if (latitude == null || longitude == null) {
    return res.status(400).json({ success: false, error: 'latitude and longitude are required' });
  }

  const [zones] = await pool.query(`
    SELECT zone_id, zone_name, warehouse_city, warehouse_lat, warehouse_lng,
           base_delivery_days, shipping_cost,
           (6371 * ACOS(
             COS(RADIANS(?)) * COS(RADIANS(warehouse_lat)) *
             COS(RADIANS(warehouse_lng) - RADIANS(?)) +
             SIN(RADIANS(?)) * SIN(RADIANS(warehouse_lat))
           )) AS distance_km
    FROM shipping_zones
    ORDER BY distance_km ASC
    LIMIT 1
  `, [latitude, longitude, latitude]);

  if (!zones.length) {
    return res.status(404).json({ success: false, error: 'No shipping zones configured' });
  }

  const zone = zones[0];
  const extraDays = Math.floor(zone.distance_km / 500);
  const estimatedDays = zone.base_delivery_days + extraDays;
  const estimatedDate = new Date();
  estimatedDate.setDate(estimatedDate.getDate() + estimatedDays);

  res.json({
    success: true,
    data: {
      zone_id: zone.zone_id,
      zone_name: zone.zone_name,
      warehouse_city: zone.warehouse_city,
      distance_km: Math.round(zone.distance_km * 100) / 100,
      shipping_cost: zone.shipping_cost,
      estimated_days: estimatedDays,
      estimated_delivery: estimatedDate.toISOString().split('T')[0]
    }
  });
}));

// ─── POST /api/reviews ───────────────────────────────────────
app.post('/api/reviews', asyncHandler(async (req, res) => {
  const { product_id, customer_id, rating, title, comment } = req.body;

  if (!product_id || !customer_id || !rating) {
    return res.status(400).json({ success: false, error: 'product_id, customer_id, and rating are required' });
  }

  const [result] = await pool.query(
    'INSERT INTO reviews (product_id, customer_id, rating, title, comment) VALUES (?, ?, ?, ?, ?)',
    [product_id, customer_id, rating, title || null, comment || null]
  );

  res.status(201).json({ success: true, data: { review_id: result.insertId } });
}));

// ─── GET /api/inventory/alerts/low-stock ─────────────────────
app.get('/api/inventory/alerts/low-stock', asyncHandler(async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM low_stock_products');
  res.json({ success: true, data: rows });
}));

// ─── GET /api/orders/:id/timeline ────────────────────────────
app.get('/api/orders/:id/timeline', asyncHandler(async (req, res) => {
  const [rows] = await pool.query(
    'SELECT * FROM order_status_history WHERE order_id = ? ORDER BY changed_at ASC',
    [req.params.id]
  );
  res.json({ success: true, data: rows });
}));

// ─── Serve Frontend ──────────────────────────────────────────
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// ─── Error Handler ───────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error('[ERROR]', err.message);
  res.status(500).json({ success: false, error: 'Internal server error', details: err.message });
});

// ─── Start Server ────────────────────────────────────────────
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`\n🛒  Retail Store API running at http://localhost:${PORT}`);
  console.log(`📡  WebSocket server ready on ws://localhost:${PORT}`);
  console.log(`📦  API docs: http://localhost:${PORT}\n`);
});
