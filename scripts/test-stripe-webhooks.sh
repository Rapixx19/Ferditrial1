#!/usr/bin/env bash
#
# Start Stripe CLI webhook forwarding for local/staging testing.
#
# Prerequisites:
#   - Stripe CLI installed: brew install stripe/stripe-cli/stripe
#   - Logged in: stripe login
#
# Usage:
#   ./scripts/test-stripe-webhooks.sh [forward-url]
#
# Examples:
#   ./scripts/test-stripe-webhooks.sh http://localhost:3000/webhooks/stripe
#   ./scripts/test-stripe-webhooks.sh https://api-staging.vecterai.com/webhooks/stripe

set -euo pipefail

FORWARD_URL="${1:-http://localhost:3000/webhooks/stripe}"

echo "=== VECTERAI Stripe Webhook Testing ==="
echo ""
echo "Forwarding Stripe events to: $FORWARD_URL"
echo ""
echo "Listening for events:"
echo "  - checkout.session.completed"
echo "  - checkout.session.expired"
echo "  - customer.subscription.created"
echo "  - customer.subscription.updated"
echo "  - customer.subscription.deleted"
echo "  - invoice.paid"
echo "  - invoice.payment_failed"
echo "  - payment_intent.succeeded"
echo "  - payment_intent.payment_failed"
echo ""
echo "The webhook signing secret will be displayed below."
echo "Set it as STRIPE_WEBHOOK_SECRET in your environment."
echo ""
echo "Press Ctrl+C to stop."
echo ""

stripe listen \
  --forward-to "$FORWARD_URL" \
  --events checkout.session.completed,checkout.session.expired,customer.subscription.created,customer.subscription.updated,customer.subscription.deleted,invoice.paid,invoice.payment_failed,payment_intent.succeeded,payment_intent.payment_failed
