-- ============================================================
-- Online Retail Store Database — Views
-- MySQL 8.x
-- ============================================================
USE retail_store;

-- VIEW 1: Customer Order Summary (Denormalized Read Model)
CREATE OR REPLACE VIEW customer_order_summary AS
SELECT
    c.customer_id,
    CONCAT(c.first_name, ' ', c.last_name) AS customer_name,
    c.email,
    o.order_id,
    o.status AS order_status,
    o.total_amount,
    o.shipping_cost,
    o.estimated_delivery,
    o.created_at AS order_date,
    COUNT(oi.item_id) AS total_items,
    SUM(oi.quantity) AS total_quantity,
    GROUP_CONCAT(CONCAT(p.name, ' (x', oi.quantity, ')') ORDER BY p.name SEPARATOR ' | ') AS order_details,
    sz.zone_name AS shipping_zone,
    sz.warehouse_city,
    a.city AS delivery_city,
    a.state AS delivery_state
FROM customers c
JOIN orders o ON c.customer_id = o.customer_id
LEFT JOIN order_items oi ON o.order_id = oi.order_id
LEFT JOIN products p ON oi.product_id = p.product_id
LEFT JOIN shipping_zones sz ON o.shipping_zone_id = sz.zone_id
LEFT JOIN addresses a ON o.address_id = a.address_id
GROUP BY c.customer_id, o.order_id, c.first_name, c.last_name, c.email,
    o.status, o.total_amount, o.shipping_cost, o.estimated_delivery, o.created_at,
    sz.zone_name, sz.warehouse_city, a.city, a.state;

-- VIEW 2: Low Stock Products
CREATE OR REPLACE VIEW low_stock_products AS
SELECT
    p.product_id, p.name AS product_name, p.sku,
    p.low_stock_threshold, i.stock_quantity AS current_stock,
    CASE
        WHEN i.stock_quantity = 0 THEN 'OUT OF STOCK'
        WHEN i.stock_quantity <= p.low_stock_threshold THEN 'LOW STOCK'
        ELSE 'IN STOCK'
    END AS stock_status,
    cat.name AS category_name
FROM products p
JOIN inventory i ON p.product_id = i.product_id
JOIN categories cat ON p.category_id = cat.category_id
WHERE i.stock_quantity <= p.low_stock_threshold
ORDER BY i.stock_quantity ASC;

-- VIEW 3: Product Catalog (with ratings & stock)
CREATE OR REPLACE VIEW product_catalog AS
SELECT
    p.product_id, p.name AS product_name, p.description, p.price,
    p.sku, p.image_url, p.is_active,
    cat.category_id, cat.name AS category_name,
    i.stock_quantity,
    CASE
        WHEN i.stock_quantity = 0 THEN 'OUT OF STOCK'
        WHEN i.stock_quantity <= p.low_stock_threshold THEN 'LOW STOCK'
        ELSE 'IN STOCK'
    END AS stock_status,
    COALESCE(r.avg_rating, 0) AS avg_rating,
    COALESCE(r.review_count, 0) AS review_count
FROM products p
JOIN categories cat ON p.category_id = cat.category_id
LEFT JOIN inventory i ON p.product_id = i.product_id
LEFT JOIN (
    SELECT product_id, ROUND(AVG(rating), 1) AS avg_rating, COUNT(*) AS review_count
    FROM reviews GROUP BY product_id
) r ON p.product_id = r.product_id
WHERE p.is_active = TRUE;
