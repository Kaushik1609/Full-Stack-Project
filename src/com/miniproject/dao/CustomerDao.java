package com.miniproject.dao;

import com.miniproject.db.DB;
import com.miniproject.model.Customer;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.util.ArrayList;
import java.util.List;

public final class CustomerDao {
    public List<Customer> listCustomers() {
        String sql = "SELECT customer_id, full_name, email FROM customers ORDER BY full_name";
        try (Connection c = DB.getConnection();
             PreparedStatement ps = c.prepareStatement(sql);
             ResultSet rs = ps.executeQuery()) {
            List<Customer> out = new ArrayList<>();
            while (rs.next()) {
                out.add(new Customer(
                        rs.getLong("customer_id"),
                        rs.getString("full_name"),
                        rs.getString("email")
                ));
            }
            return out;
        } catch (Exception e) {
            throw new RuntimeException("listCustomers failed", e);
        }
    }
}

