# Start here: Task 4, Online Payments with Webhooks and Refunds

This is all you need for your certificate. `README.md` describes the full version. It is optional, for those who want to do more.

## Steps

1. **Draw the way of the money.** Draw three boxes: customer, your app, payment service. Who tells whom what? Use only a pretend payment service that you write yourself. No real money.
2. **Make the table.** Make a database table for payments: booking, amount in paise, status and payment number.
3. **Start a payment.** A button "Pay" makes a new payment with the status "started" and opens your pretend payment page with "Pay now" and "Cancel".
4. **Receive the message.** When the customer pays, the payment service calls an address of your app, /webhook. Only this message may set the status to "paid".
5. **Check the signature.** Sign the message with HMAC-SHA256 and a secret word. A wrong signature gives error 401 and changes nothing.
6. **Expect it twice.** Real services send the same message more than once. The second one must change nothing. Make the payment number unique in the database.
7. **Give money back.** Add a refund button for the office. A refund can never be more than what was paid.
8. **Test and explain.** Write five tests: paid, cancelled, wrong signature, message twice, refund too large. Add your drawing to the README.

## What you submit

- One public GitHub link with the code, the five tests and a README with your drawing

Write this title at the top of your work: **Task 4: Online Payments with Webhooks and Refunds**

Paste one link that opens without signing in into Task 4 on your Torodo dashboard. More links go into the note for your reviewer.

## What your reviewer looks for

- A message with a wrong signature changes nothing.
- The same message twice gives one payment.
- A refund is never larger than the payment.
- Five tests pass.
