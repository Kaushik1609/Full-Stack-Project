package com.miniproject.model;

import java.math.BigDecimal;

public record Product(long productId, String sku, String name, BigDecimal price, int stockQty, boolean isActive) {}

