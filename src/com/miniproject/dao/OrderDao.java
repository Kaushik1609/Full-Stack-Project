package com.miniproject.dao;

import com.miniproject.db.DB;
import com.miniproject.model.OrderSummary;

import java.sql.*;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

public final class OrderDao {

    public long placeSingleItemOrder(long customerId, long productId, int qty) {
        // Uses stored procedure which applies SELECT ... FOR UPDATE and updates stock atomically.
        String call = "{ CALL place_order_single_item(?, ?, ?) }";
        try (Connection c = DB.getConnection();
             CallableStatement cs = c.prepareCall(call)) {
            cs.setLong(1, customerId);
            cs.setLong(2, productId);
            cs.setInt(3, qty);

            boolean hasResult = cs.execute();
            if (!hasResult) throw new RuntimeException("No result from procedure");

            try (ResultSet rs = cs.getResultSet()) {
                if (!rs.next()) throw new RuntimeException("No order_id returned");
                return rs.getLong("order_id");
            }
        } catch (SQLException e) {
            // Bubble the useful MySQL message (e.g. "Insufficient stock")
            throw new RuntimeException(e.getMessage(), e);
        } catch (Exception e) {
            throw new RuntimeException("placeSingleItemOrder failed", e);
        }
    }

    public List<OrderSummary> listOrdersForCustomer(long customerId) {
        String sql = """
                SELECT order_id, status, total_amount, created_at
                FROM orders
                WHERE customer_id = ?
                ORDER BY created_at DESC
                """;
        try (Connection c = DB.getConnection();
             PreparedStatement ps = c.prepareStatement(sql)) {
            ps.setLong(1, customerId);
            try (ResultSet rs = ps.executeQuery()) {
                List<OrderSummary> out = new ArrayList<>();
                while (rs.next()) {
                    Timestamp ts = rs.getTimestamp("created_at");
                    Instant created = ts == null ? null : ts.toInstant();
                    out.add(new OrderSummary(
                            rs.getLong("order_id"),
                            rs.getString("status"),
                            rs.getBigDecimal("total_amount"),
                            created
                    ));
                }
                return out;
            }
        } catch (Exception e) {
            throw new RuntimeException("listOrdersForCustomer failed", e);
        }
    }

    public void updateOrderStatus(long orderId, String status) {
        String sql = "UPDATE orders SET status = ? WHERE order_id = ?";
        try (Connection c = DB.getConnection();
             PreparedStatement ps = c.prepareStatement(sql)) {
            ps.setString(1, status);
            ps.setLong(2, orderId);
            int n = ps.executeUpdate();
            if (n != 1) throw new RuntimeException("Order not found: " + orderId);
        } catch (Exception e) {
            throw new RuntimeException("updateOrderStatus failed", e);
        }
    }
}

