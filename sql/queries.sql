-- ============================================================
-- Online Retail Store — Sample Queries
-- ============================================================
USE retail_store;

-- ============================================================
-- 1. ORDER PLACEMENT (using stored procedure)
-- ============================================================
-- Place an order for customer 1 with 2 items
CALL place_order(1, 1, '[{"product_id": 5, "quantity": 2}, {"product_id": 11, "quantity": 1}]');

-- ============================================================
-- 2. ORDER STATUS UPDATE
-- ============================================================
UPDATE orders SET status = 'confirmed' WHERE order_id = 5;
UPDATE orders SET status = 'processing' WHERE order_id = 5;

-- ============================================================
-- 3. GET ORDER DETAILS WITH ITEMS
-- ============================================================
SELECT
    o.order_id, o.status, o.total_amount, o.shipping_cost,
    o.estimated_delivery, o.created_at,
    oi.product_id, p.name AS product_name,
    oi.quantity, oi.unit_price, oi.subtotal
FROM orders o
JOIN order_items oi ON o.order_id = oi.order_id
JOIN products p ON oi.product_id = p.product_id
WHERE o.order_id = 1;

-- ============================================================
-- 4. CUSTOMER ORDER HISTORY (paginated)
-- ============================================================
CALL get_customer_order_history(1, 1, 10);

-- ============================================================
-- 5. REAL-TIME INVENTORY CHECK
-- ============================================================
SELECT
    p.product_id, p.name, p.price, i.stock_quantity,
    CASE
        WHEN i.stock_quantity = 0 THEN 'OUT OF STOCK'
        WHEN i.stock_quantity <= p.low_stock_threshold THEN 'LOW STOCK'
        ELSE 'IN STOCK'
    END AS availability
FROM products p
JOIN inventory i ON p.product_id = i.product_id
WHERE p.product_id = 1;

-- ============================================================
-- 6. PRODUCT SEARCH WITH CATEGORY FILTER
-- ============================================================
SELECT * FROM product_catalog
WHERE category_name = 'Electronics'
ORDER BY avg_rating DESC;

-- ============================================================
-- 7. SHIPPING ZONE DETECTION (Haversine)
-- ============================================================
-- Detect nearest zone for a location in Pune (18.5204, 73.8567)
CALL detect_shipping_zone(18.5204303, 73.8567437);

-- ============================================================
-- 8. LOW STOCK ALERT
-- ============================================================
SELECT * FROM low_stock_products;

-- ============================================================
-- 9. CUSTOMER ORDER SUMMARY VIEW
-- ============================================================
SELECT * FROM customer_order_summary WHERE customer_id = 1;

-- ============================================================
-- 10. REVENUE ANALYTICS
-- ============================================================
-- Total revenue by status
SELECT status, COUNT(*) AS order_count, SUM(total_amount) AS total_revenue
FROM orders GROUP BY status;

-- Top 5 best-selling products
SELECT p.name, SUM(oi.quantity) AS total_sold, SUM(oi.subtotal) AS total_revenue
FROM order_items oi
JOIN products p ON oi.product_id = p.product_id
GROUP BY p.product_id, p.name
ORDER BY total_sold DESC
LIMIT 5;

-- ============================================================
-- 11. ORDER STATUS TIMELINE
-- ============================================================
SELECT order_id, old_status, new_status, changed_at, changed_by
FROM order_status_history
WHERE order_id = 1
ORDER BY changed_at ASC;

-- ============================================================
-- 12. INVENTORY AUDIT LOG
-- ============================================================
SELECT il.*, p.name AS product_name
FROM inventory_log il
JOIN products p ON il.product_id = p.product_id
ORDER BY il.created_at DESC
LIMIT 20;
