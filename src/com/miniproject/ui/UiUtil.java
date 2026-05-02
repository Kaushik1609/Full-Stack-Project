package com.miniproject.ui;

import javax.swing.*;
import java.awt.*;

final class UiUtil {
    private UiUtil() {}

    static JPanel titledPanel(String title, JComponent content) {
        JPanel p = new JPanel(new BorderLayout());
        p.setBorder(BorderFactory.createTitledBorder(title));
        p.add(content, BorderLayout.CENTER);
        return p;
    }

    static void showError(Component parent, String message, Throwable t) {
        String details = t == null ? "" : ("\n\n" + t.getClass().getSimpleName() + ": " + t.getMessage());
        JOptionPane.showMessageDialog(parent, message + details, "Error", JOptionPane.ERROR_MESSAGE);
    }

    static void showInfo(Component parent, String message) {
        JOptionPane.showMessageDialog(parent, message, "Info", JOptionPane.INFORMATION_MESSAGE);
    }
}

