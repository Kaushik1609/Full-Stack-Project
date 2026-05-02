package com.miniproject.ui;

import com.miniproject.dao.ProductDao;
import com.miniproject.model.Product;

import javax.swing.*;
import javax.swing.table.DefaultTableModel;
import java.awt.*;
import java.util.List;

public final class ProductsPanel extends JPanel {
    private final ProductDao productDao = new ProductDao();
    private final DefaultTableModel model = new DefaultTableModel(
            new Object[]{"ID", "SKU", "Name", "Price", "Stock"}, 0
    ) {
        @Override public boolean isCellEditable(int row, int column) { return false; }
    };

    public ProductsPanel() {
        setLayout(new BorderLayout(10, 10));

        JTable table = new JTable(model);
        table.setFillsViewportHeight(true);

        JButton refresh = new JButton("Refresh");
        refresh.addActionListener(e -> loadProducts());

        JPanel top = new JPanel(new FlowLayout(FlowLayout.LEFT));
        top.add(refresh);

        add(top, BorderLayout.NORTH);
        add(new JScrollPane(table), BorderLayout.CENTER);

        loadProducts();
    }

    private void loadProducts() {
        model.setRowCount(0);
        try {
            List<Product> products = productDao.listActiveProducts();
            for (Product p : products) {
                model.addRow(new Object[]{
                        p.productId(),
                        p.sku(),
                        p.name(),
                        p.price(),
                        p.stockQty()
                });
            }
        } catch (Exception ex) {
            UiUtil.showError(this, "Failed to load products.", ex);
        }
    }
}

