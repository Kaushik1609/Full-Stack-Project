package com.miniproject.dao;

import com.miniproject.db.DB;
import com.miniproject.model.Product;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.util.ArrayList;
import java.util.List;

public final class ProductDao {
    public List<Product> listActiveProducts() {
        String sql = """
                SELECT product_id, sku, name, price, stock_qty, is_active
                FROM products
                WHERE is_active = 1
                ORDER BY name
                """;
        try (Connection c = DB.getConnection();
             PreparedStatement ps = c.prepareStatement(sql);
             ResultSet rs = ps.executeQuery()) {
            List<Product> out = new ArrayList<>();
            while (rs.next()) {
                out.add(new Product(
                        rs.getLong("product_id"),
                        rs.getString("sku"),
                        rs.getString("name"),
                        rs.getBigDecimal("price"),
                        rs.getInt("stock_qty"),
                        rs.getBoolean("is_active")
                ));
            }
            return out;
        } catch (Exception e) {
            throw new RuntimeException("listActiveProducts failed", e);
        }
    }
}

