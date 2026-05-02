package com.miniproject.ui;

import com.miniproject.dao.CustomerDao;
import com.miniproject.dao.OrderDao;
import com.miniproject.dao.ProductDao;
import com.miniproject.model.Customer;
import com.miniproject.model.Product;

import javax.swing.*;
import java.awt.*;
import java.util.List;

public final class PlaceOrderPanel extends JPanel {
    private final CustomerDao customerDao = new CustomerDao();
    private final ProductDao productDao = new ProductDao();
    private final OrderDao orderDao = new OrderDao();

    private final JComboBox<Customer> customerBox = new JComboBox<>();
    private final JComboBox<Product> productBox = new JComboBox<>();
    private final JSpinner qtySpinner = new JSpinner(new SpinnerNumberModel(1, 1, 1_000_000, 1));

    public PlaceOrderPanel() {
        setLayout(new BorderLayout(10, 10));

        JPanel form = new JPanel(new GridBagLayout());
        GridBagConstraints gc = new GridBagConstraints();
        gc.insets = new Insets(6, 6, 6, 6);
        gc.fill = GridBagConstraints.HORIZONTAL;
        gc.weightx = 1;

        int r = 0;
        gc.gridy = r++;
        gc.gridx = 0;
        form.add(new JLabel("Customer:"), gc);
        gc.gridx = 1;
        form.add(customerBox, gc);

        gc.gridy = r++;
        gc.gridx = 0;
        form.add(new JLabel("Product:"), gc);
        gc.gridx = 1;
        form.add(productBox, gc);

        gc.gridy = r++;
        gc.gridx = 0;
        form.add(new JLabel("Quantity:"), gc);
        gc.gridx = 1;
        form.add(qtySpinner, gc);

        JButton refresh = new JButton("Reload Customers/Products");
        refresh.addActionListener(e -> reloadDropdowns());

        JButton place = new JButton("Place Order");
        place.addActionListener(e -> placeOrder());

        JPanel buttons = new JPanel(new FlowLayout(FlowLayout.LEFT));
        buttons.add(refresh);
        buttons.add(place);

        add(UiUtil.titledPanel("Order Details", form), BorderLayout.CENTER);
        add(buttons, BorderLayout.SOUTH);

        customerBox.setRenderer(new DefaultListCellRenderer() {
            @Override
            public Component getListCellRendererComponent(JList<?> list, Object value, int index, boolean isSelected, boolean cellHasFocus) {
                super.getListCellRendererComponent(list, value, index, isSelected, cellHasFocus);
                if (value instanceof Customer c) setText(c.fullName() + " (" + c.email() + ")");
                return this;
            }
        });
        productBox.setRenderer(new DefaultListCellRenderer() {
            @Override
            public Component getListCellRendererComponent(JList<?> list, Object value, int index, boolean isSelected, boolean cellHasFocus) {
                super.getListCellRendererComponent(list, value, index, isSelected, cellHasFocus);
                if (value instanceof Product p) setText(p.name() + " | ₹" + p.price() + " | stock " + p.stockQty());
                return this;
            }
        });

        reloadDropdowns();
    }

    private void reloadDropdowns() {
        try {
            customerBox.removeAllItems();
            List<Customer> customers = customerDao.listCustomers();
            for (Customer c : customers) customerBox.addItem(c);

            productBox.removeAllItems();
            List<Product> products = productDao.listActiveProducts();
            for (Product p : products) productBox.addItem(p);
        } catch (Exception ex) {
            UiUtil.showError(this, "Failed to load customers/products.", ex);
        }
    }

    private void placeOrder() {
        Customer c = (Customer) customerBox.getSelectedItem();
        Product p = (Product) productBox.getSelectedItem();
        int qty = (Integer) qtySpinner.getValue();

        if (c == null || p == null) {
            UiUtil.showError(this, "Select a customer and product.", null);
            return;
        }

        try {
            long orderId = orderDao.placeSingleItemOrder(c.customerId(), p.productId(), qty);
            UiUtil.showInfo(this, "Order placed successfully. Order ID: " + orderId);
            reloadDropdowns(); // refresh stock display
        } catch (Exception ex) {
            UiUtil.showError(this, "Order failed.", ex);
        }
    }
}

