package com.miniproject.model;

import java.math.BigDecimal;
import java.time.Instant;

public record OrderSummary(long orderId, String status, BigDecimal totalAmount, Instant createdAt) {}

