-- ============================================================
-- Online Retail Store Database — Seed Data
-- ============================================================
USE retail_store;

-- Categories
INSERT INTO categories (name, description, image_url) VALUES
('Electronics', 'Gadgets, devices, and electronic accessories', 'https://images.unsplash.com/photo-1498049794561-7780e7231661?w=400'),
('Clothing', 'Fashion apparel for men and women', 'https://images.unsplash.com/photo-1445205170230-053b83016050?w=400'),
('Books', 'Fiction, non-fiction, and educational books', 'https://images.unsplash.com/photo-1512820790803-83ca734da794?w=400'),
('Home & Kitchen', 'Home decor, kitchen appliances, and essentials', 'https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?w=400'),
('Sports & Fitness', 'Sports equipment and fitness gear', 'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=400'),
('Beauty & Health', 'Skincare, wellness, and beauty products', 'https://images.unsplash.com/photo-1596462502278-27bfdc403348?w=400');

-- Products
INSERT INTO products (category_id, name, description, price, sku, image_url, weight_kg, low_stock_threshold) VALUES
(1, 'Wireless Bluetooth Headphones', 'Premium noise-cancelling over-ear headphones with 30hr battery', 2499.00, 'ELEC-WBH-001', 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=400', 0.35, 15),
(1, 'USB-C Fast Charger 65W', 'GaN charger with 3 ports for laptops and phones', 1299.00, 'ELEC-CHG-002', 'https://images.unsplash.com/photo-1583863788434-e58a36330cf0?w=400', 0.15, 20),
(1, 'Smartwatch Pro X', 'AMOLED display, heart rate, GPS, 7-day battery', 4999.00, 'ELEC-SWP-003', 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=400', 0.08, 10),
(1, 'Portable Bluetooth Speaker', 'Waterproof 20W speaker with deep bass', 1799.00, 'ELEC-PBS-004', 'https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?w=400', 0.55, 12),
(2, 'Classic Cotton T-Shirt', '100% organic cotton, available in multiple colors', 599.00, 'CLTH-TSH-001', 'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=400', 0.20, 25),
(2, 'Slim Fit Denim Jeans', 'Stretch denim with modern slim fit cut', 1499.00, 'CLTH-JNS-002', 'https://images.unsplash.com/photo-1542272604-787c3835535d?w=400', 0.65, 15),
(2, 'Lightweight Running Jacket', 'Wind-resistant, breathable sports jacket', 1999.00, 'CLTH-RJK-003', 'https://images.unsplash.com/photo-1591047139829-d91aecb6caea?w=400', 0.30, 10),
(3, 'The Art of Programming', 'Comprehensive guide to modern software development', 449.00, 'BOOK-TAP-001', 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=400', 0.50, 20),
(3, 'Data Structures & Algorithms', 'In-depth coverage with Java & Python examples', 599.00, 'BOOK-DSA-002', 'https://images.unsplash.com/photo-1532012197267-da84d127e765?w=400', 0.60, 18),
(3, 'Mindful Living: A Guide', 'Practical mindfulness and meditation techniques', 299.00, 'BOOK-MLG-003', 'https://images.unsplash.com/photo-1544947950-fa07a98d237f?w=400', 0.35, 15),
(4, 'Stainless Steel Water Bottle', 'Double-wall insulated, keeps drinks cold 24hrs', 699.00, 'HOME-SWB-001', 'https://images.unsplash.com/photo-1602143407151-7111542de6e8?w=400', 0.40, 20),
(4, 'Ceramic Coffee Mug Set', 'Set of 4 handcrafted ceramic mugs, 350ml each', 899.00, 'HOME-CCM-002', 'https://images.unsplash.com/photo-1514228742587-6b1558fcca3d?w=400', 1.20, 12),
(4, 'Non-Stick Cookware Set', '5-piece premium non-stick cooking set', 2999.00, 'HOME-NCS-003', 'https://images.unsplash.com/photo-1556909114-44e3e70034e2?w=400', 4.50, 8),
(5, 'Yoga Mat Premium', '6mm thick, non-slip, eco-friendly TPE material', 999.00, 'SPRT-YMP-001', 'https://images.unsplash.com/photo-1601925260368-ae2f83cf8b7f?w=400', 1.20, 15),
(5, 'Resistance Bands Set', '5 bands with different resistance levels + carry bag', 499.00, 'SPRT-RBS-002', 'https://images.unsplash.com/photo-1598289431512-b97b0917affc?w=400', 0.30, 20),
(5, 'Adjustable Dumbbells 20kg', 'Space-saving adjustable dumbbell pair', 3499.00, 'SPRT-ADB-003', 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=400', 20.00, 5),
(6, 'Natural Face Moisturizer', 'Organic aloe vera & vitamin E face cream, 100ml', 399.00, 'BEAU-NFM-001', 'https://images.unsplash.com/photo-1556228578-0d85b1a4d571?w=400', 0.15, 25),
(6, 'Essential Oil Diffuser', 'Ultrasonic aromatherapy diffuser with LED mood light', 1299.00, 'BEAU-EOD-002', 'https://images.unsplash.com/photo-1608571423902-eed4a5ad8108?w=400', 0.45, 10),
(6, 'Bamboo Charcoal Face Wash', 'Deep pore cleansing with activated charcoal, 150ml', 349.00, 'BEAU-BCF-003', 'https://images.unsplash.com/photo-1556228720-195a672e8a03?w=400', 0.18, 20);

-- Customers
INSERT INTO customers (first_name, last_name, email, phone, password_hash) VALUES
('Aarav', 'Sharma', 'aarav.sharma@email.com', '+91-9876543210', '$2b$10$xJ8kF2QhR0vZm3nP5wYqKeN7uD4gH1iL9bA3cE6mO0pR2sT4vU8w'),
('Priya', 'Patel', 'priya.patel@email.com', '+91-9876543211', '$2b$10$yK9lG3RiS1wAn4oQ6xZrLfO8vE5hI2jM0cB4dF7nP1qS3tU5wX9y'),
('Rohan', 'Gupta', 'rohan.gupta@email.com', '+91-9876543212', '$2b$10$zL0mH4SjT2xBo5pR7yAsNgP9wF6iJ3kN1dC5eG8oQ2rT4uV6xY0z'),
('Sneha', 'Verma', 'sneha.verma@email.com', '+91-9876543213', '$2b$10$aM1nI5TkU3yCp6qS8zBtOhQ0xG7jK4lO2eD6fH9pR3sU5vW7yZ1a'),
('Vikram', 'Singh', 'vikram.singh@email.com', '+91-9876543214', '$2b$10$bN2oJ6UlV4zDq7rT9aCuPiR1yH8kL5mP3fE7gI0qS4tV6wX8zA2b');

-- Shipping Zones
INSERT INTO shipping_zones (zone_name, warehouse_city, warehouse_lat, warehouse_lng, base_delivery_days, shipping_cost) VALUES
('North India', 'Delhi', 28.6139391, 77.2090212, 2, 49.00),
('West India', 'Mumbai', 19.0759837, 72.8776559, 2, 49.00),
('South India', 'Bangalore', 12.9715987, 77.5945627, 3, 59.00),
('East India', 'Kolkata', 22.5726459, 88.3638953, 3, 59.00);

-- Addresses
INSERT INTO addresses (customer_id, label, address_line1, city, state, postal_code, latitude, longitude, is_default) VALUES
(1, 'Home', '42 MG Road, Sector 14', 'Gurugram', 'Haryana', '122001', 28.4595000, 77.0266000, TRUE),
(2, 'Home', '15 Andheri West, Link Road', 'Mumbai', 'Maharashtra', '400053', 19.1364000, 72.8296000, TRUE),
(3, 'Office', '88 Koramangala, 5th Block', 'Bangalore', 'Karnataka', '560095', 12.9352000, 77.6245000, TRUE),
(4, 'Home', '23 Civil Lines, Mall Road', 'Lucknow', 'Uttar Pradesh', '226001', 26.8467000, 80.9462000, TRUE),
(5, 'Home', '7 Salt Lake, Sector V', 'Kolkata', 'West Bengal', '700091', 22.5726000, 88.4353000, TRUE);

-- Inventory (MUST come before orders since order_items trigger deducts stock)
INSERT INTO inventory (product_id, stock_quantity, reserved_quantity, last_restocked) VALUES
(1, 150, 0, NOW()), (2, 200, 0, NOW()), (3, 75, 0, NOW()), (4, 120, 0, NOW()),
(5, 300, 0, NOW()), (6, 180, 0, NOW()), (7, 90, 0, NOW()),
(8, 250, 0, NOW()), (9, 220, 0, NOW()), (10, 160, 0, NOW()),
(11, 175, 0, NOW()), (12, 130, 0, NOW()), (13, 60, 0, NOW()),
(14, 140, 0, NOW()), (15, 200, 0, NOW()), (16, 35, 0, NOW()),
(17, 280, 0, NOW()), (18, 95, 0, NOW()), (19, 190, 0, NOW()),
(20, 8, 0, NOW());

-- Orders (created WITHOUT items first)
INSERT INTO orders (customer_id, address_id, shipping_zone_id, status, total_amount, shipping_cost, estimated_delivery) VALUES
(1, 1, 1, 'delivered', 3798.00, 49.00, '2026-04-20'),
(2, 2, 2, 'shipped', 2098.00, 49.00, '2026-05-05'),
(3, 3, 3, 'processing', 5498.00, 59.00, '2026-05-08'),
(4, 4, 1, 'confirmed', 1298.00, 49.00, '2026-05-10'),
(1, 1, 1, 'pending', 4498.00, 49.00, '2026-05-12');

-- Order Items (triggers will deduct inventory automatically)
INSERT INTO order_items (order_id, product_id, quantity, unit_price) VALUES
(1, 1, 1, 2499.00), (1, 2, 1, 1299.00),
(2, 5, 2, 599.00), (2, 11, 1, 699.00),
(3, 3, 1, 4999.00), (3, 15, 1, 499.00),
(4, 2, 1, 1299.00),
(5, 3, 1, 4999.00);

-- Order Status History
INSERT INTO order_status_history (order_id, old_status, new_status, changed_by) VALUES
(1, NULL, 'pending', 'system'), (1, 'pending', 'confirmed', 'system'),
(1, 'confirmed', 'processing', 'system'), (1, 'processing', 'shipped', 'system'),
(1, 'shipped', 'delivered', 'system'),
(2, NULL, 'pending', 'system'), (2, 'pending', 'confirmed', 'system'),
(2, 'confirmed', 'processing', 'system'), (2, 'processing', 'shipped', 'system'),
(3, NULL, 'pending', 'system'), (3, 'pending', 'confirmed', 'system'),
(3, 'confirmed', 'processing', 'system'),
(4, NULL, 'pending', 'system'), (4, 'pending', 'confirmed', 'system'),
(5, NULL, 'pending', 'system');

-- Reviews
INSERT INTO reviews (product_id, customer_id, rating, title, comment) VALUES
(1, 1, 5, 'Amazing sound quality!', 'Best headphones I have owned. Noise cancellation is superb.'),
(1, 2, 4, 'Great but slightly heavy', 'Sound is excellent. A bit heavy for long sessions.'),
(3, 3, 5, 'Feature-packed smartwatch', 'GPS accuracy is great, battery lasts a full week.'),
(5, 4, 4, 'Comfortable cotton', 'Very soft fabric, fits perfectly.'),
(8, 1, 5, 'Must-read for devs', 'Covers everything from basics to advanced patterns.'),
(14, 2, 5, 'Best yoga mat', 'Non-slip even during intense sessions. Love it!'),
(11, 3, 4, 'Keeps water cold', 'Excellent insulation. Keeps cold for 20+ hours.');
