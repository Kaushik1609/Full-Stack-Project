package com.miniproject.ui;

import javax.swing.*;
import java.awt.*;

public final class MainFrame extends JFrame {
    public MainFrame() {
        super("Online Retail Store");
        setDefaultCloseOperation(WindowConstants.EXIT_ON_CLOSE);
        setSize(900, 600);
        setLocationRelativeTo(null);

        JTabbedPane tabs = new JTabbedPane();
        tabs.addTab("Products", new ProductsPanel());
        tabs.addTab("Place Order", new PlaceOrderPanel());
        tabs.addTab("Order History", new OrderHistoryPanel());

        setLayout(new BorderLayout());
        add(tabs, BorderLayout.CENTER);
    }
}

