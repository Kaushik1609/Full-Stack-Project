package com.miniproject.ui;

import com.miniproject.dao.CustomerDao;
import com.miniproject.dao.OrderDao;
import com.miniproject.model.Customer;
import com.miniproject.model.OrderSummary;

import javax.swing.*;
import javax.swing.table.DefaultTableModel;
import java.awt.*;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.List;

public final class OrderHistoryPanel extends JPanel {
    private final CustomerDao customerDao = new CustomerDao();
    private final OrderDao orderDao = new OrderDao();

    private final JComboBox<Customer> customerBox = new JComboBox<>();
    private final DefaultTableModel model = new DefaultTableModel(
            new Object[]{"Order ID", "Status", "Total", "Created"}, 0
    ) {
        @Override public boolean isCellEditable(int row, int column) { return false; }
    };

    private final DateTimeFormatter dtf = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm")
            .withZone(ZoneId.systemDefault());

    public OrderHistoryPanel() {
        setLayout(new BorderLayout(10, 10));

        customerBox.setRenderer(new DefaultListCellRenderer() {
            @Override
            public Component getListCellRendererComponent(JList<?> list, Object value, int index, boolean isSelected, boolean cellHasFocus) {
                super.getListCellRendererComponent(list, value, index, isSelected, cellHasFocus);
                if (value instanceof Customer c) setText(c.fullName() + " (" + c.email() + ")");
                return this;
            }
        });

        JButton load = new JButton("Load History");
        load.addActionListener(e -> loadOrders());

        JPanel top = new JPanel(new FlowLayout(FlowLayout.LEFT));
        top.add(new JLabel("Customer:"));
        top.add(customerBox);
        top.add(load);

        JTable table = new JTable(model);
        table.setFillsViewportHeight(true);

        add(top, BorderLayout.NORTH);
        add(new JScrollPane(table), BorderLayout.CENTER);

        reloadCustomers();
    }

    private void reloadCustomers() {
        try {
            customerBox.removeAllItems();
            List<Customer> customers = customerDao.listCustomers();
            for (Customer c : customers) customerBox.addItem(c);
        } catch (Exception ex) {
            UiUtil.showError(this, "Failed to load customers.", ex);
        }
    }

    private void loadOrders() {
        Customer c = (Customer) customerBox.getSelectedItem();
        if (c == null) return;

        model.setRowCount(0);
        try {
            List<OrderSummary> orders = orderDao.listOrdersForCustomer(c.customerId());
            for (OrderSummary o : orders) {
                model.addRow(new Object[]{
                        o.orderId(),
                        o.status(),
                        o.totalAmount(),
                        o.createdAt() == null ? "" : dtf.format(o.createdAt())
                });
            }
        } catch (Exception ex) {
            UiUtil.showError(this, "Failed to load order history.", ex);
        }
    }
}

