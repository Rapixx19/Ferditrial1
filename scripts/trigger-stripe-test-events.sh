#!/usr/bin/env bash
#
# Trigger Stripe test webhook events.
#
# Prerequisites:
#   - Stripe CLI installed and logged in
#   - test-stripe-webhooks.sh running in another terminal
#
# Usage:
#   ./scripts/trigger-stripe-test-events.sh [event-type]
#   ./scripts/trigger-stripe-test-events.sh          # triggers all test events
#   ./scripts/trigger-stripe-test-events.sh invoice.paid  # trigger specific event

set -euo pipefail

EVENTS=(
  "checkout.session.completed"
  "customer.subscription.created"
  "customer.subscription.updated"
  "invoice.paid"
  "invoice.payment_failed"
  "payment_intent.succeeded"
)

trigger_event() {
  local event="$1"
  echo "Triggering: $event"
  stripe trigger "$event" 2>&1 | sed 's/^/  /'
  echo ""
}

if [ $# -gt 0 ]; then
  # Trigger specific event
  trigger_event "$1"
else
  # Trigger all test events
  echo "=== VECTERAI Stripe Test Event Trigger ==="
  echo ""
  echo "Triggering ${#EVENTS[@]} test events..."
  echo ""

  for event in "${EVENTS[@]}"; do
    trigger_event "$event"
    sleep 2  # Brief pause between events
  done

  echo "=== All test events triggered ==="
  echo ""
  echo "Check your webhook listener output for received events."
fi
