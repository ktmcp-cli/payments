# AGENT.md — GOV.UK Pay CLI for AI Agents

This document explains how to use the GOV.UK Pay CLI as an AI agent.

## Overview

The `payments` CLI provides access to the GOV.UK Pay API for managing online payments and refunds. Use it for creating payment links, checking payment status, processing refunds, and managing government service transactions.

## Prerequisites

```bash
payments config set --api-key <key>
```

## All Commands

### Config

```bash
payments config set --api-key <key>
payments config show
```

### Payments

```bash
# Create payment (amount in pence)
payments payments create \
  --amount 1000 \
  --description "Service fee" \
  --reference "REF-001" \
  --return-url "https://example.com/return" \
  --email "user@example.com" \
  --delayed-capture

# Get payment details
payments payments get <payment-id>
payments payments get <payment-id> --json

# List payments
payments payments list
payments payments list --state success
payments payments list --reference REF-001
payments payments list --email user@example.com
payments payments list --from-date 2026-01-01 --to-date 2026-01-31
payments payments list --page 2 --size 50

# Cancel payment
payments payments cancel <payment-id>

# Capture payment (for delayed capture)
payments payments capture <payment-id>

# Get payment events
payments payments events <payment-id>
```

### Refunds

```bash
# Create full refund
payments refunds create <payment-id>

# Create partial refund (amount in pence)
payments refunds create <payment-id> --amount 500

# Get refund details
payments refunds get <refund-id> --payment-id <payment-id>

# List refunds
payments refunds list
payments refunds list --payment-id <payment-id>
payments refunds list --from-date 2026-01-01 --to-date 2026-01-31
```

## Tips for Agents

1. Always use `--json` when parsing results programmatically
2. Amounts are in pence (100 pence = £1.00)
3. Payment IDs are returned in the `payment_id` field when creating payments
4. The `_links.next_url.href` field contains the URL to send users to for payment
5. Check payment state with `payments payments get <id> --json | jq '.state.status'`
6. For delayed capture, create with `--delayed-capture`, then capture later
7. Reference fields are your own identifiers for tracking payments
8. Use state filters to find specific payment types: `--state success`, `--state failed`, etc.

## Example Workflows

### Create and Track Payment

```bash
# Create payment
PAYMENT=$(payments payments create \
  --amount 1000 \
  --description "Service fee" \
  --reference "ORDER-123" \
  --return-url "https://example.com/return" \
  --json)

# Extract payment ID
PAYMENT_ID=$(echo $PAYMENT | jq -r '.payment_id')

# Get payment URL for user
PAYMENT_URL=$(echo $PAYMENT | jq -r '._links.next_url.href')

# Check payment status later
payments payments get $PAYMENT_ID --json | jq '.state.status'
```

### Process Refund

```bash
# Find successful payment
PAYMENT_ID=$(payments payments list --reference ORDER-123 --json | jq -r '.results[0].payment_id')

# Create full refund
payments refunds create $PAYMENT_ID --json

# Or partial refund (£5.00)
payments refunds create $PAYMENT_ID --amount 500 --json
```

### List Today's Successful Payments

```bash
TODAY=$(date -I)
payments payments list --state success --from-date $TODAY --json | jq '.results'
```

## Payment States

- `created` — Payment created, user hasn't visited link
- `started` — User has visited payment link
- `submitted` — User submitted payment details
- `success` — Payment completed successfully
- `failed` — Payment failed
- `cancelled` — Payment was cancelled
- `error` — Payment error occurred
