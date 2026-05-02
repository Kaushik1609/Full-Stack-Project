// ============================================================
// Setup script: Creates triggers, procedures, views, and seed data
// Run: node setup-db.js
// ============================================================
const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');

async function setup() {
  const conn = await mysql.createConnection({
    host: 'localhost',
    port: 3306,
    user: 'root',
    password: '',
    database: 'retail_store',
    multipleStatements: true
  });

  console.log('✅ Connected to MySQL retail_store database\n');

  // ─── TRIGGERS ───────────────────────────────────────────
  console.log('📌 Creating triggers...');

  // Drop existing triggers first
  const triggersToDrop = [
    'trg_deduct_inventory', 'trg_order_status_change',
    'trg_update_order_total', 'trg_restore_inventory_on_cancel'
  ];
  for (const t of triggersToDrop) {
    await conn.query(`DROP TRIGGER IF EXISTS ${t}`);
  }

  await conn.query(`
    CREATE TRIGGER trg_deduct_inventory
    AFTER INSERT ON order_items
    FOR EACH ROW
    BEGIN
      DECLARE v_stock_before INT;
      DECLARE v_stock_after INT;

      SELECT stock_quantity INTO v_stock_before
      FROM inventory WHERE product_id = NEW.product_id;

      SET v_stock_after = v_stock_before - NEW.quantity;

      UPDATE inventory SET stock_quantity = v_stock_after
      WHERE product_id = NEW.product_id;

      INSERT INTO inventory_log (product_id, change_type, quantity_change, stock_before, stock_after, reference_id, notes)
      VALUES (NEW.product_id, 'sale', -NEW.quantity, v_stock_before, v_stock_after, NEW.order_id,
              CONCAT('Order #', NEW.order_id, ' - ', NEW.quantity, ' units sold'));
    END
  `);
  console.log('  ✓ trg_deduct_inventory');

  await conn.query(`
    CREATE TRIGGER trg_order_status_change
    BEFORE UPDATE ON orders
    FOR EACH ROW
    BEGIN
      IF OLD.status <> NEW.status THEN
        INSERT INTO order_status_history (order_id, old_status, new_status, changed_by)
        VALUES (NEW.order_id, OLD.status, NEW.status, 'system');
      END IF;
    END
  `);
  console.log('  ✓ trg_order_status_change');

  await conn.query(`
    CREATE TRIGGER trg_update_order_total
    AFTER INSERT ON order_items
    FOR EACH ROW
    BEGIN
      UPDATE orders
      SET total_amount = (
        SELECT COALESCE(SUM(quantity * unit_price), 0)
        FROM order_items WHERE order_id = NEW.order_id
      )
      WHERE order_id = NEW.order_id;
    END
  `);
  console.log('  ✓ trg_update_order_total');

  await conn.query(`
    CREATE TRIGGER trg_restore_inventory_on_cancel
    AFTER UPDATE ON orders
    FOR EACH ROW
    BEGIN
      IF OLD.status <> 'cancelled' AND NEW.status = 'cancelled' THEN
        UPDATE inventory inv
        INNER JOIN order_items oi ON inv.product_id = oi.product_id
        SET inv.stock_quantity = inv.stock_quantity + oi.quantity
        WHERE oi.order_id = NEW.order_id;
      END IF;
    END
  `);
  console.log('  ✓ trg_restore_inventory_on_cancel');

  // ─── FUNCTIONS & PROCEDURES ─────────────────────────────
  console.log('\n📌 Creating functions & procedures...');

  await conn.query('DROP FUNCTION IF EXISTS haversine_distance');
  await conn.query(`
    CREATE FUNCTION haversine_distance(lat1 DECIMAL(10,7), lng1 DECIMAL(10,7), lat2 DECIMAL(10,7), lng2 DECIMAL(10,7))
    RETURNS DECIMAL(10,2) DETERMINISTIC
    BEGIN
      DECLARE R DECIMAL(10,2) DEFAULT 6371.00;
      DECLARE dlat DECIMAL(20,10);
      DECLARE dlng DECIMAL(20,10);
      DECLARE a DECIMAL(20,10);
      DECLARE c DECIMAL(20,10);
      SET dlat = RADIANS(lat2 - lat1);
      SET dlng = RADIANS(lng2 - lng1);
      SET a = SIN(dlat/2)*SIN(dlat/2) + COS(RADIANS(lat1))*COS(RADIANS(lat2))*SIN(dlng/2)*SIN(dlng/2);
      SET c = 2 * ATAN2(SQRT(a), SQRT(1 - a));
      RETURN R * c;
    END
  `);
  console.log('  ✓ haversine_distance()');

  await conn.query('DROP PROCEDURE IF EXISTS detect_shipping_zone');
  await conn.query(`
    CREATE PROCEDURE detect_shipping_zone(IN p_lat DECIMAL(10,7), IN p_lng DECIMAL(10,7))
    BEGIN
      SELECT zone_id, zone_name, warehouse_city, warehouse_lat, warehouse_lng,
        haversine_distance(p_lat, p_lng, warehouse_lat, warehouse_lng) AS distance_km,
        base_delivery_days, shipping_cost,
        base_delivery_days + FLOOR(haversine_distance(p_lat, p_lng, warehouse_lat, warehouse_lng) / 500) AS estimated_days,
        DATE_ADD(CURDATE(), INTERVAL (base_delivery_days + FLOOR(haversine_distance(p_lat, p_lng, warehouse_lat, warehouse_lng) / 500)) DAY) AS estimated_delivery_date
      FROM shipping_zones ORDER BY distance_km ASC LIMIT 1;
    END
  `);
  console.log('  ✓ detect_shipping_zone()');

  await conn.query('DROP PROCEDURE IF EXISTS place_order');
  await conn.query(`
    CREATE PROCEDURE place_order(IN p_customer_id INT, IN p_address_id INT, IN p_cart_json JSON)
    BEGIN
      DECLARE v_order_id INT;
      DECLARE v_zone_id INT;
      DECLARE v_shipping_cost DECIMAL(10,2);
      DECLARE v_est_days INT;
      DECLARE v_item_count INT;
      DECLARE v_i INT DEFAULT 0;
      DECLARE v_product_id INT;
      DECLARE v_quantity INT;
      DECLARE v_price DECIMAL(10,2);
      DECLARE v_stock INT;
      DECLARE v_addr_lat DECIMAL(10,7);
      DECLARE v_addr_lng DECIMAL(10,7);

      DECLARE EXIT HANDLER FOR SQLEXCEPTION BEGIN ROLLBACK; RESIGNAL; END;

      START TRANSACTION;

      SELECT latitude, longitude INTO v_addr_lat, v_addr_lng
      FROM addresses WHERE address_id = p_address_id AND customer_id = p_customer_id;

      IF v_addr_lat IS NOT NULL AND v_addr_lng IS NOT NULL THEN
        SELECT zone_id, shipping_cost,
          base_delivery_days + FLOOR(haversine_distance(v_addr_lat, v_addr_lng, warehouse_lat, warehouse_lng) / 500)
        INTO v_zone_id, v_shipping_cost, v_est_days
        FROM shipping_zones
        ORDER BY haversine_distance(v_addr_lat, v_addr_lng, warehouse_lat, warehouse_lng) ASC LIMIT 1;
      ELSE
        SET v_zone_id = NULL; SET v_shipping_cost = 50.00; SET v_est_days = 7;
      END IF;

      INSERT INTO orders (customer_id, address_id, shipping_zone_id, status, shipping_cost, estimated_delivery)
      VALUES (p_customer_id, p_address_id, v_zone_id, 'pending', v_shipping_cost, DATE_ADD(CURDATE(), INTERVAL v_est_days DAY));

      SET v_order_id = LAST_INSERT_ID();
      SET v_item_count = JSON_LENGTH(p_cart_json);

      WHILE v_i < v_item_count DO
        SET v_product_id = JSON_EXTRACT(p_cart_json, CONCAT('$[', v_i, '].product_id'));
        SET v_quantity = JSON_EXTRACT(p_cart_json, CONCAT('$[', v_i, '].quantity'));

        SELECT stock_quantity INTO v_stock FROM inventory WHERE product_id = v_product_id FOR UPDATE;

        IF v_stock IS NULL THEN
          SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Product not found in inventory';
        END IF;
        IF v_stock < v_quantity THEN
          SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Insufficient stock for product';
        END IF;

        SELECT price INTO v_price FROM products WHERE product_id = v_product_id;

        INSERT INTO order_items (order_id, product_id, quantity, unit_price)
        VALUES (v_order_id, v_product_id, v_quantity, v_price);

        SET v_i = v_i + 1;
      END WHILE;

      INSERT INTO order_status_history (order_id, old_status, new_status, changed_by)
      VALUES (v_order_id, NULL, 'pending', 'system');

      COMMIT;

      SELECT o.order_id, o.status, o.total_amount, o.shipping_cost, o.estimated_delivery, o.created_at,
             sz.zone_name, sz.warehouse_city
      FROM orders o LEFT JOIN shipping_zones sz ON o.shipping_zone_id = sz.zone_id
      WHERE o.order_id = v_order_id;
    END
  `);
  console.log('  ✓ place_order()');

  await conn.query('DROP PROCEDURE IF EXISTS get_customer_order_history');
  await conn.query(`
    CREATE PROCEDURE get_customer_order_history(IN p_customer_id INT, IN p_page INT, IN p_page_size INT)
    BEGIN
      DECLARE v_offset INT;
      SET v_offset = (p_page - 1) * p_page_size;
      SELECT COUNT(*) AS total_orders FROM orders WHERE customer_id = p_customer_id;
      SELECT o.order_id, o.status, o.total_amount, o.shipping_cost, o.estimated_delivery, o.created_at, o.updated_at,
        COUNT(oi.item_id) AS item_count,
        GROUP_CONCAT(CONCAT(p.name, ' x', oi.quantity) ORDER BY oi.item_id SEPARATOR ', ') AS items_summary
      FROM orders o
      LEFT JOIN order_items oi ON o.order_id = oi.order_id
      LEFT JOIN products p ON oi.product_id = p.product_id
      WHERE o.customer_id = p_customer_id
      GROUP BY o.order_id ORDER BY o.created_at DESC LIMIT p_page_size OFFSET v_offset;
    END
  `);
  console.log('  ✓ get_customer_order_history()');

  // ─── VIEWS ──────────────────────────────────────────────
  console.log('\n📌 Creating views...');

  await conn.query(`
    CREATE OR REPLACE VIEW customer_order_summary AS
    SELECT c.customer_id, CONCAT(c.first_name, ' ', c.last_name) AS customer_name, c.email,
      o.order_id, o.status AS order_status, o.total_amount, o.shipping_cost,
      o.estimated_delivery, o.created_at AS order_date,
      COUNT(oi.item_id) AS total_items, SUM(oi.quantity) AS total_quantity,
      GROUP_CONCAT(CONCAT(p.name, ' (x', oi.quantity, ')') ORDER BY p.name SEPARATOR ' | ') AS order_details,
      sz.zone_name AS shipping_zone, sz.warehouse_city, a.city AS delivery_city, a.state AS delivery_state
    FROM customers c
    JOIN orders o ON c.customer_id = o.customer_id
    LEFT JOIN order_items oi ON o.order_id = oi.order_id
    LEFT JOIN products p ON oi.product_id = p.product_id
    LEFT JOIN shipping_zones sz ON o.shipping_zone_id = sz.zone_id
    LEFT JOIN addresses a ON o.address_id = a.address_id
    GROUP BY c.customer_id, o.order_id, c.first_name, c.last_name, c.email,
      o.status, o.total_amount, o.shipping_cost, o.estimated_delivery, o.created_at,
      sz.zone_name, sz.warehouse_city, a.city, a.state
  `);
  console.log('  ✓ customer_order_summary');

  await conn.query(`
    CREATE OR REPLACE VIEW low_stock_products AS
    SELECT p.product_id, p.name AS product_name, p.sku, p.low_stock_threshold,
      i.stock_quantity AS current_stock,
      CASE WHEN i.stock_quantity = 0 THEN 'OUT OF STOCK'
           WHEN i.stock_quantity <= p.low_stock_threshold THEN 'LOW STOCK'
           ELSE 'IN STOCK' END AS stock_status,
      cat.name AS category_name
    FROM products p JOIN inventory i ON p.product_id = i.product_id
    JOIN categories cat ON p.category_id = cat.category_id
    WHERE i.stock_quantity <= p.low_stock_threshold ORDER BY i.stock_quantity ASC
  `);
  console.log('  ✓ low_stock_products');

  await conn.query(`
    CREATE OR REPLACE VIEW product_catalog AS
    SELECT p.product_id, p.name AS product_name, p.description, p.price, p.sku, p.image_url, p.is_active,
      cat.category_id, cat.name AS category_name, i.stock_quantity,
      CASE WHEN i.stock_quantity = 0 THEN 'OUT OF STOCK'
           WHEN i.stock_quantity <= p.low_stock_threshold THEN 'LOW STOCK'
           ELSE 'IN STOCK' END AS stock_status,
      COALESCE(r.avg_rating, 0) AS avg_rating, COALESCE(r.review_count, 0) AS review_count
    FROM products p JOIN categories cat ON p.category_id = cat.category_id
    LEFT JOIN inventory i ON p.product_id = i.product_id
    LEFT JOIN (SELECT product_id, ROUND(AVG(rating),1) AS avg_rating, COUNT(*) AS review_count FROM reviews GROUP BY product_id) r ON p.product_id = r.product_id
    WHERE p.is_active = TRUE
  `);
  console.log('  ✓ product_catalog');

  // ─── SEED DATA ──────────────────────────────────────────
  console.log('\n📌 Seeding data...');

  const [[{ cnt }]] = await conn.query('SELECT COUNT(*) AS cnt FROM products');
  if (cnt > 0) {
    console.log('  ⚠ Data already exists, skipping seed.');
  } else {
    // Read seed file, remove comments and USE statements, split into individual statements
    const seedSql = fs.readFileSync(path.join(__dirname, 'seed.sql'), 'utf8');
    const cleaned = seedSql
      .replace(/USE retail_store;\s*/gi, '')
      .replace(/--[^\n]*/g, '');
    const statements = cleaned.split(';').map(s => s.trim()).filter(s => s.length > 5);
    for (const stmt of statements) {
      try {
        await conn.query(stmt);
      } catch (e) {
        console.error(`  ✗ Failed: ${stmt.substring(0, 60)}...`);
        console.error(`    ${e.message}`);
      }
    }
    console.log('  ✓ Seeded all data');
  }

  // ─── Verify ─────────────────────────────────────────────
  console.log('\n📊 Verification:');
  const tables = ['categories','products','customers','addresses','shipping_zones','orders','order_items','inventory','reviews'];
  for (const t of tables) {
    const [[{ c }]] = await conn.query(`SELECT COUNT(*) AS c FROM ${t}`);
    console.log(`  ${t}: ${c} rows`);
  }

  await conn.end();
  console.log('\n🎉 Database setup complete! Restart the server and refresh the browser.\n');
}

setup().catch(err => {
  console.error('❌ Setup failed:', err.message);
  process.exit(1);
});
