-- ============================================================
-- Online Retail Store Database — Stored Procedures & Functions
-- MySQL 8.x
-- ============================================================

USE retail_store;

-- ============================================================
-- FUNCTION: Haversine Distance (km)
-- Calculates great-circle distance between two lat/lng points
-- ============================================================
DELIMITER //

CREATE FUNCTION haversine_distance(
    lat1 DECIMAL(10,7),
    lng1 DECIMAL(10,7),
    lat2 DECIMAL(10,7),
    lng2 DECIMAL(10,7)
)
RETURNS DECIMAL(10,2)
DETERMINISTIC
BEGIN
    DECLARE R DECIMAL(10,2) DEFAULT 6371.00;  -- Earth radius in km
    DECLARE dlat DECIMAL(20,10);
    DECLARE dlng DECIMAL(20,10);
    DECLARE a DECIMAL(20,10);
    DECLARE c DECIMAL(20,10);

    SET dlat = RADIANS(lat2 - lat1);
    SET dlng = RADIANS(lng2 - lng1);

    SET a = SIN(dlat / 2) * SIN(dlat / 2) +
            COS(RADIANS(lat1)) * COS(RADIANS(lat2)) *
            SIN(dlng / 2) * SIN(dlng / 2);

    SET c = 2 * ATAN2(SQRT(a), SQRT(1 - a));

    RETURN R * c;
END //

DELIMITER ;

-- ============================================================
-- PROCEDURE: Detect Shipping Zone
-- Finds the nearest warehouse/shipping zone for given coords
-- Returns zone info + estimated delivery days
-- ============================================================
DELIMITER //

CREATE PROCEDURE detect_shipping_zone(
    IN p_lat DECIMAL(10,7),
    IN p_lng DECIMAL(10,7)
)
BEGIN
    SELECT
        zone_id,
        zone_name,
        warehouse_city,
        warehouse_lat,
        warehouse_lng,
        haversine_distance(p_lat, p_lng, warehouse_lat, warehouse_lng) AS distance_km,
        base_delivery_days,
        shipping_cost,
        -- Estimate extra days based on distance (1 extra day per 500km)
        base_delivery_days + FLOOR(haversine_distance(p_lat, p_lng, warehouse_lat, warehouse_lng) / 500) AS estimated_days,
        DATE_ADD(CURDATE(), INTERVAL (base_delivery_days + FLOOR(haversine_distance(p_lat, p_lng, warehouse_lat, warehouse_lng) / 500)) DAY) AS estimated_delivery_date
    FROM shipping_zones
    ORDER BY distance_km ASC
    LIMIT 1;
END //

DELIMITER ;

-- ============================================================
-- PROCEDURE: Place Order (Atomic Transaction)
-- Uses SELECT ... FOR UPDATE for row-level locking
-- cart_json format: [{"product_id": 1, "quantity": 2}, ...]
-- ============================================================
DELIMITER //

CREATE PROCEDURE place_order(
    IN p_customer_id INT,
    IN p_address_id  INT,
    IN p_cart_json   JSON
)
BEGIN
    DECLARE v_order_id       INT;
    DECLARE v_zone_id        INT;
    DECLARE v_shipping_cost  DECIMAL(10,2);
    DECLARE v_est_days       INT;
    DECLARE v_item_count     INT;
    DECLARE v_i              INT DEFAULT 0;
    DECLARE v_product_id     INT;
    DECLARE v_quantity       INT;
    DECLARE v_price          DECIMAL(10,2);
    DECLARE v_stock          INT;
    DECLARE v_addr_lat       DECIMAL(10,7);
    DECLARE v_addr_lng       DECIMAL(10,7);

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        RESIGNAL;
    END;

    START TRANSACTION;

    -- Get address coordinates for shipping zone detection
    SELECT latitude, longitude INTO v_addr_lat, v_addr_lng
    FROM addresses
    WHERE address_id = p_address_id AND customer_id = p_customer_id;

    -- Detect nearest shipping zone
    IF v_addr_lat IS NOT NULL AND v_addr_lng IS NOT NULL THEN
        SELECT
            zone_id,
            shipping_cost,
            base_delivery_days + FLOOR(haversine_distance(v_addr_lat, v_addr_lng, warehouse_lat, warehouse_lng) / 500)
        INTO v_zone_id, v_shipping_cost, v_est_days
        FROM shipping_zones
        ORDER BY haversine_distance(v_addr_lat, v_addr_lng, warehouse_lat, warehouse_lng) ASC
        LIMIT 1;
    ELSE
        SET v_zone_id = NULL;
        SET v_shipping_cost = 50.00;
        SET v_est_days = 7;
    END IF;

    -- Create the order
    INSERT INTO orders (customer_id, address_id, shipping_zone_id, status, shipping_cost, estimated_delivery)
    VALUES (p_customer_id, p_address_id, v_zone_id, 'pending', v_shipping_cost,
            DATE_ADD(CURDATE(), INTERVAL v_est_days DAY));

    SET v_order_id = LAST_INSERT_ID();

    -- Process each cart item
    SET v_item_count = JSON_LENGTH(p_cart_json);

    WHILE v_i < v_item_count DO
        SET v_product_id = JSON_EXTRACT(p_cart_json, CONCAT('$[', v_i, '].product_id'));
        SET v_quantity   = JSON_EXTRACT(p_cart_json, CONCAT('$[', v_i, '].quantity'));

        -- Lock the inventory row for this product (row-level lock)
        SELECT stock_quantity INTO v_stock
        FROM inventory
        WHERE product_id = v_product_id
        FOR UPDATE;

        -- Check stock availability
        IF v_stock IS NULL THEN
            SIGNAL SQLSTATE '45000'
                SET MESSAGE_TEXT = 'Product not found in inventory';
        END IF;

        IF v_stock < v_quantity THEN
            SIGNAL SQLSTATE '45000'
                SET MESSAGE_TEXT = 'Insufficient stock for product';
        END IF;

        -- Get product price
        SELECT price INTO v_price
        FROM products
        WHERE product_id = v_product_id;

        -- Insert order item (triggers will handle inventory deduction & total update)
        INSERT INTO order_items (order_id, product_id, quantity, unit_price)
        VALUES (v_order_id, v_product_id, v_quantity, v_price);

        SET v_i = v_i + 1;
    END WHILE;

    -- Record initial status
    INSERT INTO order_status_history (order_id, old_status, new_status, changed_by)
    VALUES (v_order_id, NULL, 'pending', 'system');

    COMMIT;

    -- Return the created order
    SELECT
        o.order_id,
        o.status,
        o.total_amount,
        o.shipping_cost,
        o.estimated_delivery,
        o.created_at,
        sz.zone_name,
        sz.warehouse_city
    FROM orders o
    LEFT JOIN shipping_zones sz ON o.shipping_zone_id = sz.zone_id
    WHERE o.order_id = v_order_id;

END //

DELIMITER ;

-- ============================================================
-- PROCEDURE: Get Customer Order History (Paginated)
-- ============================================================
DELIMITER //

CREATE PROCEDURE get_customer_order_history(
    IN p_customer_id INT,
    IN p_page        INT,
    IN p_page_size   INT
)
BEGIN
    DECLARE v_offset INT;
    SET v_offset = (p_page - 1) * p_page_size;

    -- Return total count for pagination
    SELECT COUNT(*) AS total_orders
    FROM orders
    WHERE customer_id = p_customer_id;

    -- Return paginated orders with item details
    SELECT
        o.order_id,
        o.status,
        o.total_amount,
        o.shipping_cost,
        o.estimated_delivery,
        o.created_at,
        o.updated_at,
        COUNT(oi.item_id) AS item_count,
        GROUP_CONCAT(
            CONCAT(p.name, ' x', oi.quantity)
            ORDER BY oi.item_id
            SEPARATOR ', '
        ) AS items_summary
    FROM orders o
    LEFT JOIN order_items oi ON o.order_id = oi.order_id
    LEFT JOIN products p ON oi.product_id = p.product_id
    WHERE o.customer_id = p_customer_id
    GROUP BY o.order_id
    ORDER BY o.created_at DESC
    LIMIT p_page_size OFFSET v_offset;
END //

DELIMITER ;
