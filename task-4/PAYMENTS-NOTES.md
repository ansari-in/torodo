# Task 4: Online Payments with Webhooks and Refunds — Notes

## 1. Payment Flow Diagram

```mermaid
sequenceDiagram
    participant C as Customer
    participant A as Booking App
    participant G as Mock Payment Service

    C->>A: Click "Pay"
    A->>A: Insert payment (status = 'started', UNIQUE payment_number)
    A-->>C: Redirect to /mock-pay?payment=PAY-...
    C->>G: Click "Pay now" or "Cancel"
    G->>A: POST /webhook (signed with HMAC-SHA256)
    A->>A: Verify signature (401 if invalid)
    A->>A: Check event_id uniqueness (ignore duplicate)
    A->>A: Update status to 'paid' or 'cancelled'
    A-->>G: 200 OK
    Note over C,A: Office may call refund (never > paid amount)
```

```text
+----------+    Click Pay    +-------------+   Checkout   +-----------------+
| Customer | --------------> | Booking App | -----------> | Payment Service |
+----------+                 +-------------+              +-----------------+
                                   ^                              |
                                   |   POST /webhook              |
                                   |   (HMAC-SHA256 signature)    |
                                   +------------------------------+
```

## 2. Database Tables (`simple-payments.js`)

- `simple_payments`: `id`, `booking_ref`, `payment_number` (`UNIQUE`), `amount_paise`, `refunded_paise`, `status` (`started` | `paid` | `cancelled` | `refunded`), `created_at`.
- `simple_webhook_events`: `event_id` (`PRIMARY KEY`), `payment_number`, `received_at`.

## 3. Safety Guarantees

- Only a webhook with a valid HMAC-SHA256 signature (`crypto.timingSafeEqual`) can mark a payment as `paid` or `cancelled`; a bad signature returns `401` and changes nothing.
- Duplicate webhooks with the same `event_id` return `200` with `duplicate: true` and make no database changes.
- `refundPayment` checks `refundPaise <= amount_paise - refunded_paise`, so a refund can never exceed the paid amount.

## 4. Test Coverage (`test/certificate-payments.test.js`)

1. `paid`: valid signed webhook marks payment as `paid`.
2. `cancelled`: cancelled webhook marks payment as `cancelled`.
3. `wrong signature`: returns `401` and changes nothing.
4. `message twice`: duplicate webhook delivery changes nothing and keeps one payment.
5. `refund too large`: refused with `400` when refund exceeds paid amount; exact refund succeeds.
