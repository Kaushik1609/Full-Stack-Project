-- ============================================================
-- Online Retail Store Database — Schema
-- MySQL 8.x
-- ============================================================

CREATE DATABASE IF NOT EXISTS retail_store;
USE retail_store;

-- ============================================================
-- 1. CATEGORIES
-- ============================================================
CREATE TABLE categories (
    category_id   INT AUTO_INCREMENT PRIMARY KEY,
    name          VARCHAR(100)  NOT NULL UNIQUE,
    description   TEXT,
    image_url     VARCHAR(500),
    created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ============================================================
-- 2. PRODUCTS
-- ============================================================
CREATE TABLE products (
    product_id    INT AUTO_INCREMENT PRIMARY KEY,
    category_id   INT           NOT NULL,
    name          VARCHAR(255)  NOT NULL,
    description   TEXT,
    price         DECIMAL(10,2) NOT NULL CHECK (price >= 0),
    sku           VARCHAR(50)   NOT NULL UNIQUE,
    image_url     VARCHAR(500),
    weight_kg     DECIMAL(6,2)  DEFAULT 0.00,
    is_active     BOOLEAN       DEFAULT TRUE,
    low_stock_threshold INT     DEFAULT 10,
    created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    INDEX idx_products_category (category_id),
    INDEX idx_products_name     (name),
    INDEX idx_products_sku      (sku),
    INDEX idx_products_active   (is_active),

    CONSTRAINT fk_products_category
        FOREIGN KEY (category_id) REFERENCES categories(category_id)
        ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

-- ============================================================
-- 3. CUSTOMERS
-- ============================================================
CREATE TABLE customers (
    customer_id   INT AUTO_INCREMENT PRIMARY KEY,
    first_name    VARCHAR(100) NOT NULL,
    last_name     VARCHAR(100) NOT NULL,
    email         VARCHAR(255) NOT NULL UNIQUE,
    phone         VARCHAR(20),
    password_hash VARCHAR(255) NOT NULL,
    created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    INDEX idx_customers_email (email)
) ENGINE=InnoDB;

-- ============================================================
-- 4. SHIPPING ZONES
-- ============================================================
CREATE TABLE shipping_zones (
    zone_id          INT AUTO_INCREMENT PRIMARY KEY,
    zone_name        VARCHAR(100) NOT NULL,
    warehouse_city   VARCHAR(100) NOT NULL,
    warehouse_lat    DECIMAL(10,7) NOT NULL,
    warehouse_lng    DECIMAL(10,7) NOT NULL,
    base_delivery_days INT        DEFAULT 3,
    shipping_cost    DECIMAL(10,2) DEFAULT 0.00,
    created_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ============================================================
-- 5. ADDRESSES
-- ============================================================
CREATE TABLE addresses (
    address_id    INT AUTO_INCREMENT PRIMARY KEY,
    customer_id   INT          NOT NULL,
    label         VARCHAR(50)  DEFAULT 'Home',
    address_line1 VARCHAR(255) NOT NULL,
    address_line2 VARCHAR(255),
    city          VARCHAR(100) NOT NULL,
    state         VARCHAR(100) NOT NULL,
    postal_code   VARCHAR(20)  NOT NULL,
    country       VARCHAR(100) DEFAULT 'India',
    latitude      DECIMAL(10,7),
    longitude     DECIMAL(10,7),
    is_default    BOOLEAN      DEFAULT FALSE,
    created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    INDEX idx_addresses_customer (customer_id),

    CONSTRAINT fk_addresses_customer
        FOREIGN KEY (customer_id) REFERENCES customers(customer_id)
        ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

-- ============================================================
-- 6. ORDERS
-- ============================================================
CREATE TABLE orders (
    order_id       INT AUTO_INCREMENT PRIMARY KEY,
    customer_id    INT            NOT NULL,
    address_id     INT,
    shipping_zone_id INT,
    status         ENUM('pending','confirmed','processing','shipped','delivered','cancelled')
                       DEFAULT 'pending',
    total_amount   DECIMAL(12,2)  DEFAULT 0.00,
    shipping_cost  DECIMAL(10,2)  DEFAULT 0.00,
    estimated_delivery DATE,
    notes          TEXT,
    created_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    INDEX idx_orders_customer   (customer_id),
    INDEX idx_orders_status     (status),
    INDEX idx_orders_created    (created_at),

    CONSTRAINT fk_orders_customer
        FOREIGN KEY (customer_id) REFERENCES customers(customer_id)
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_orders_address
        FOREIGN KEY (address_id) REFERENCES addresses(address_id)
        ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT fk_orders_zone
        FOREIGN KEY (shipping_zone_id) REFERENCES shipping_zones(zone_id)
        ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB;

-- ============================================================
-- 7. ORDER ITEMS
-- ============================================================
CREATE TABLE order_items (
    item_id      INT AUTO_INCREMENT PRIMARY KEY,
    order_id     INT           NOT NULL,
    product_id   INT           NOT NULL,
    quantity     INT           NOT NULL CHECK (quantity > 0),
    unit_price   DECIMAL(10,2) NOT NULL,
    subtotal     DECIMAL(12,2) GENERATED ALWAYS AS (quantity * unit_price) STORED,

    INDEX idx_order_items_order   (order_id),
    INDEX idx_order_items_product (product_id),

    CONSTRAINT fk_items_order
        FOREIGN KEY (order_id) REFERENCES orders(order_id)
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_items_product
        FOREIGN KEY (product_id) REFERENCES products(product_id)
        ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

-- ============================================================
-- 8. INVENTORY
-- ============================================================
CREATE TABLE inventory (
    inventory_id    INT AUTO_INCREMENT PRIMARY KEY,
    product_id      INT NOT NULL UNIQUE,
    stock_quantity  INT NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
    reserved_quantity INT DEFAULT 0,
    last_restocked  TIMESTAMP,
    updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    INDEX idx_inventory_product (product_id),

    CONSTRAINT fk_inventory_product
        FOREIGN KEY (product_id) REFERENCES products(product_id)
        ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

-- ============================================================
-- 9. REVIEWS
-- ============================================================
CREATE TABLE reviews (
    review_id    INT AUTO_INCREMENT PRIMARY KEY,
    product_id   INT          NOT NULL,
    customer_id  INT          NOT NULL,
    rating       TINYINT      NOT NULL CHECK (rating BETWEEN 1 AND 5),
    title        VARCHAR(255),
    comment      TEXT,
    created_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    INDEX idx_reviews_product  (product_id),
    INDEX idx_reviews_customer (customer_id),

    CONSTRAINT fk_reviews_product
        FOREIGN KEY (product_id) REFERENCES products(product_id)
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_reviews_customer
        FOREIGN KEY (customer_id) REFERENCES customers(customer_id)
        ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

-- ============================================================
-- 10. INVENTORY LOG (Audit Trail)
-- ============================================================
CREATE TABLE inventory_log (
    log_id         INT AUTO_INCREMENT PRIMARY KEY,
    product_id     INT          NOT NULL,
    change_type    ENUM('sale','restock','adjustment','reservation') NOT NULL,
    quantity_change INT         NOT NULL,
    stock_before   INT          NOT NULL,
    stock_after    INT          NOT NULL,
    reference_id   INT,
    notes          VARCHAR(255),
    created_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    INDEX idx_invlog_product (product_id),

    CONSTRAINT fk_invlog_product
        FOREIGN KEY (product_id) REFERENCES products(product_id)
        ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

-- ============================================================
-- 11. ORDER STATUS HISTORY
-- ============================================================
CREATE TABLE order_status_history (
    history_id   INT AUTO_INCREMENT PRIMARY KEY,
    order_id     INT          NOT NULL,
    old_status   VARCHAR(20),
    new_status   VARCHAR(20)  NOT NULL,
    changed_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    changed_by   VARCHAR(100) DEFAULT 'system',

    INDEX idx_statushist_order (order_id),

    CONSTRAINT fk_statushist_order
        FOREIGN KEY (order_id) REFERENCES orders(order_id)
        ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;
