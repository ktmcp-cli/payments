![Banner](https://raw.githubusercontent.com/ktmcp-cli/payments/main/banner.svg)

> "Six months ago, everyone was talking about MCPs. And I was like, screw MCPs. Every MCP would be better as a CLI."
>
> — [Peter Steinberger](https://twitter.com/steipete), Founder of OpenClaw
> [Watch on YouTube (~2:39:00)](https://www.youtube.com/@lexfridman) | [Lex Fridman Podcast #491](https://lexfridman.com/peter-steinberger/)

# GOV.UK Pay CLI

> **⚠️ Unofficial CLI** - Not officially sponsored or affiliated with GOV.UK Pay.

A production-ready command-line interface for [GOV.UK Pay API](https://www.payments.service.gov.uk/) — manage online payments, refunds, and transaction data directly from your terminal. Built for government services and developers integrating with GOV.UK Pay.

## Features

- **Create Payments** — Generate payment links with custom amounts and descriptions
- **Payment Management** — Get, list, cancel, and capture payments
- **Refund Processing** — Create and manage refunds for successful payments
- **Transaction Events** — View payment event history
- **Delayed Capture** — Support for auth-then-capture payment flows
- **JSON output** — All commands support `--json` for scripting
- **Colorized output** — Clean terminal output with chalk

## Installation

```bash
npm install -g @ktmcp-cli/payments
```

## Quick Start

```bash
# Get your API key from https://www.payments.service.gov.uk/
payments config set --api-key YOUR_API_KEY

# Create a payment for £10.00
payments payments create \
  --amount 1000 \
  --description "Service fee" \
  --reference "REF-001" \
  --return-url "https://example.com/return"

# List recent payments
payments payments list

# Get payment details
payments payments get <payment-id>
```

## Commands

### Config

```bash
payments config set --api-key <key>
payments config show
```

### Payments

```bash
# Create payment
payments payments create \
  --amount 1000 \
  --description "Service fee" \
  --reference "REF-001" \
  --return-url "https://example.com/return" \
  --email "user@example.com" \
  --delayed-capture

# Get payment
payments payments get <payment-id>
payments payments get <payment-id> --json

# List payments
payments payments list
payments payments list --state success
payments payments list --reference REF-001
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
# Create refund (full amount)
payments refunds create <payment-id>

# Create partial refund
payments refunds create <payment-id> --amount 500

# Get refund details
payments refunds get <refund-id> --payment-id <payment-id>

# List all refunds
payments refunds list
payments refunds list --from-date 2026-01-01
payments refunds list --payment-id <payment-id>
```

## JSON Output

All commands support `--json` for structured output:

```bash
payments payments list --json | jq '.results[] | select(.state.status == "success")'
payments payments get <id> --json | jq '.amount'
payments refunds list --json | jq '._embedded.refunds[] | .refund_id'
```

## Authentication

The CLI uses Bearer token authentication. Get your API key from your GOV.UK Pay account dashboard and configure it using:

```bash
payments config set --api-key YOUR_API_KEY
```

The API key is stored locally in `~/.payments-cli/config.json`.

## Payment States

Payments can be in the following states:

- `created` — Payment created but user hasn't visited payment link
- `started` — User has visited payment link
- `submitted` — User has submitted payment details
- `success` — Payment completed successfully
- `failed` — Payment failed
- `cancelled` — Payment was cancelled
- `error` — Payment error occurred

## Delayed Capture

For delayed capture payments, use the `--delayed-capture` flag when creating a payment. The payment will be authorized but not captured until you explicitly capture it:

```bash
# Create payment with delayed capture
payments payments create \
  --amount 1000 \
  --description "Service" \
  --reference "REF-001" \
  --return-url "https://example.com/return" \
  --delayed-capture

# Capture the payment later
payments payments capture <payment-id>
```

## Why CLI > MCP?

No server to run. No protocol overhead. Just install and go.

- **Simpler** — Just a binary you call directly
- **Composable** — Pipe to `jq`, `grep`, `awk`
- **Scriptable** — Works in cron jobs, CI/CD, shell scripts

## License

MIT — Part of the [Kill The MCP](https://killthemcp.com) project.


---

## Support KTMCP

If you find this CLI useful, we'd greatly appreciate your support! Share your experience on:
- Reddit
- Twitter/X
- Hacker News

**Incentive:** Users who can demonstrate that their support/advocacy helped advance KTMCP will have their feature requests and issues prioritized.

Just be mindful - these are real accounts and real communities. Authentic mentions and genuine recommendations go a long way!

## Support This Project

If you find this CLI useful, we'd appreciate support across Reddit, Twitter, Hacker News, or Moltbook. Please be mindful - these are real community accounts. Contributors who can demonstrate their support helped advance KTMCP will have their PRs and feature requests prioritized.
