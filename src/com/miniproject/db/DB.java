package com.miniproject.db;

import java.io.FileInputStream;
import java.io.InputStream;
import java.sql.Connection;
import java.sql.DriverManager;
import java.util.Properties;

public final class DB {
    private DB() {}

    private static Properties props;

    private static Properties loadProps() {
        if (props != null) return props;
        Properties p = new Properties();

        // On classpath via scripts/run.ps1: config/
        try (InputStream in = DB.class.getClassLoader().getResourceAsStream("db.properties")) {
            if (in != null) {
                p.load(in);
                props = p;
                return props;
            }
        } catch (Exception ignored) {}

        // Fallback: run from IDE
        try (InputStream in = new FileInputStream("config/db.properties")) {
            p.load(in);
            props = p;
            return props;
        } catch (Exception e) {
            throw new RuntimeException("Cannot load config/db.properties", e);
        }
    }

    public static Connection getConnection() {
        Properties p = loadProps();
        String url = p.getProperty("db.url");
        String user = p.getProperty("db.user");
        String pass = p.getProperty("db.password");
        try {
            return DriverManager.getConnection(url, user, pass);
        } catch (Exception e) {
            throw new RuntimeException("DB connection failed: " + url, e);
        }
    }
}

