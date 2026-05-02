-- ============================================================
-- Online Retail Store Database — Triggers
-- MySQL 8.x
-- ============================================================

USE retail_store;

-- ============================================================
-- TRIGGER 1: Deduct inventory on order item insert
-- Logs every stock change to inventory_log
-- ============================================================
DELIMITER //

CREATE TRIGGER trg_deduct_inventory
AFTER INSERT ON order_items
FOR EACH ROW
BEGIN
    DECLARE v_stock_before INT;
    DECLARE v_stock_after  INT;
    DECLARE v_threshold    INT;
    DECLARE v_product_name VARCHAR(255);

    -- Get current stock
    SELECT stock_quantity INTO v_stock_before
    FROM inventory
    WHERE product_id = NEW.product_id;

    -- Calculate new stock
    SET v_stock_after = v_stock_before - NEW.quantity;

    -- Update inventory
    UPDATE inventory
    SET stock_quantity = v_stock_after
    WHERE product_id = NEW.product_id;

    -- Log the change
    INSERT INTO inventory_log (
        product_id, change_type, quantity_change,
        stock_before, stock_after, reference_id, notes
    ) VALUES (
        NEW.product_id, 'sale', -NEW.quantity,
        v_stock_before, v_stock_after, NEW.order_id,
        CONCAT('Order #', NEW.order_id, ' - ', NEW.quantity, ' units sold')
    );

    -- Check low stock threshold
    SELECT low_stock_threshold, name INTO v_threshold, v_product_name
    FROM products
    WHERE product_id = NEW.product_id;

    -- If stock falls below threshold, the low_stock_products view will flag it
    -- (Handled at the view/application layer)

END //

DELIMITER ;

-- ============================================================
-- TRIGGER 2: Track order status changes
-- Records every status transition with timestamp
-- ============================================================
DELIMITER //

CREATE TRIGGER trg_order_status_change
BEFORE UPDATE ON orders
FOR EACH ROW
BEGIN
    IF OLD.status <> NEW.status THEN
        INSERT INTO order_status_history (
            order_id, old_status, new_status, changed_by
        ) VALUES (
            NEW.order_id, OLD.status, NEW.status, 'system'
        );
    END IF;
END //

DELIMITER ;

-- ============================================================
-- TRIGGER 3: Recalculate order total on item insert
-- ============================================================
DELIMITER //

CREATE TRIGGER trg_update_order_total
AFTER INSERT ON order_items
FOR EACH ROW
BEGIN
    UPDATE orders
    SET total_amount = (
        SELECT COALESCE(SUM(quantity * unit_price), 0)
        FROM order_items
        WHERE order_id = NEW.order_id
    )
    WHERE order_id = NEW.order_id;
END //

DELIMITER ;

-- ============================================================
-- TRIGGER 4: Restore inventory on order cancellation
-- ============================================================
DELIMITER //

CREATE TRIGGER trg_restore_inventory_on_cancel
AFTER UPDATE ON orders
FOR EACH ROW
BEGIN
    IF OLD.status <> 'cancelled' AND NEW.status = 'cancelled' THEN
        -- Restore stock for all items in this order
        UPDATE inventory inv
        INNER JOIN order_items oi ON inv.product_id = oi.product_id
        SET inv.stock_quantity = inv.stock_quantity + oi.quantity
        WHERE oi.order_id = NEW.order_id;

        -- Log the restoration
        INSERT INTO inventory_log (product_id, change_type, quantity_change, stock_before, stock_after, reference_id, notes)
        SELECT
            oi.product_id,
            'adjustment',
            oi.quantity,
            inv.stock_quantity - oi.quantity,
            inv.stock_quantity,
            NEW.order_id,
            CONCAT('Order #', NEW.order_id, ' cancelled — stock restored')
        FROM order_items oi
        JOIN inventory inv ON inv.product_id = oi.product_id
        WHERE oi.order_id = NEW.order_id;
    END IF;
END //

DELIMITER ;
