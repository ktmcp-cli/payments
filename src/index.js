import { Command } from 'commander';
import chalk from 'chalk';
import ora from 'ora';
import { getConfig, setConfig, isConfigured } from './config.js';
import { makeRequest } from './api.js';

const program = new Command();

// ============================================================
// Helpers
// ============================================================

function printSuccess(message) {
  console.log(chalk.green('✓') + ' ' + message);
}

function printError(message) {
  console.error(chalk.red('✗') + ' ' + message);
}

function printTable(data, columns) {
  if (!data || data.length === 0) {
    console.log(chalk.yellow('No results found.'));
    return;
  }

  const widths = {};
  columns.forEach(col => {
    widths[col.key] = col.label.length;
    data.forEach(row => {
      const val = String(col.format ? col.format(row[col.key], row) : (row[col.key] ?? ''));
      if (val.length > widths[col.key]) widths[col.key] = val.length;
    });
    widths[col.key] = Math.min(widths[col.key], 50);
  });

  const header = columns.map(col => col.label.padEnd(widths[col.key])).join('  ');
  console.log(chalk.bold(chalk.cyan(header)));
  console.log(chalk.dim('─'.repeat(header.length)));

  data.forEach(row => {
    const line = columns.map(col => {
      const val = String(col.format ? col.format(row[col.key], row) : (row[col.key] ?? ''));
      return val.substring(0, widths[col.key]).padEnd(widths[col.key]);
    }).join('  ');
    console.log(line);
  });

  console.log(chalk.dim(`\n${data.length} result(s)`));
}

function printJson(data) {
  console.log(JSON.stringify(data, null, 2));
}

async function withSpinner(message, fn) {
  const spinner = ora(message).start();
  try {
    const result = await fn();
    spinner.stop();
    return result;
  } catch (error) {
    spinner.stop();
    throw error;
  }
}

function requireAuth() {
  if (!isConfigured()) {
    printError('API key not configured.');
    console.log('\nRun the following to configure:');
    console.log(chalk.cyan('  payments config set --api-key YOUR_API_KEY'));
    console.log('\nGet your API key from: https://www.payments.service.gov.uk/');
    process.exit(1);
  }
}

function formatAmount(amount) {
  if (!amount && amount !== 0) return 'N/A';
  return `£${(amount / 100).toFixed(2)}`;
}

function formatDate(dateStr) {
  if (!dateStr) return 'N/A';
  try {
    return new Date(dateStr).toLocaleString();
  } catch {
    return dateStr;
  }
}

// ============================================================
// Program metadata
// ============================================================

program
  .name('payments')
  .description(chalk.bold('GOV.UK Pay CLI') + ' - Manage payments from your terminal')
  .version('1.0.0');

// ============================================================
// CONFIG
// ============================================================

const configCmd = program.command('config').description('Manage CLI configuration');

configCmd
  .command('set')
  .description('Set configuration values')
  .option('--api-key <key>', 'GOV.UK Pay API key')
  .action((options) => {
    if (options.apiKey) {
      setConfig('apiKey', options.apiKey);
      printSuccess('API key set');
    } else {
      printError('No options provided. Use --api-key');
    }
  });

configCmd
  .command('show')
  .description('Show current configuration')
  .action(() => {
    const apiKey = getConfig('apiKey');
    console.log(chalk.bold('\nGOV.UK Pay CLI Configuration\n'));
    console.log('API Key: ', apiKey ? chalk.green(apiKey.substring(0, 6) + '...' + apiKey.slice(-4)) : chalk.red('not set'));
    console.log('');
  });

// ============================================================
// PAYMENTS
// ============================================================

const paymentsCmd = program.command('payments').description('Manage payments');

paymentsCmd
  .command('create')
  .description('Create a new payment')
  .requiredOption('--amount <pence>', 'Amount in pence (e.g., 1000 for £10.00)')
  .requiredOption('--description <text>', 'Payment description')
  .requiredOption('--reference <ref>', 'Payment reference')
  .requiredOption('--return-url <url>', 'URL to return user after payment')
  .option('--email <email>', 'User email address')
  .option('--delayed-capture', 'Enable delayed capture')
  .option('--language <lang>', 'Language (en or cy)', 'en')
  .option('--metadata <json>', 'Metadata as JSON string')
  .option('--json', 'Output as JSON')
  .action(async (options) => {
    requireAuth();

    const amount = parseInt(options.amount);
    if (isNaN(amount) || amount <= 0) {
      printError('Invalid amount. Must be a positive number in pence.');
      process.exit(1);
    }

    const payload = {
      amount,
      description: options.description,
      reference: options.reference,
      return_url: options.returnUrl
    };

    if (options.email) payload.email = options.email;
    if (options.delayedCapture) payload.delayed_capture = true;
    if (options.language) payload.language = options.language;
    if (options.metadata) {
      try {
        payload.metadata = JSON.parse(options.metadata);
      } catch (e) {
        printError('Invalid metadata JSON');
        process.exit(1);
      }
    }

    try {
      const data = await withSpinner('Creating payment...', () =>
        makeRequest('POST', '/v1/payments', payload)
      );

      if (options.json) {
        printJson(data);
        return;
      }

      console.log(chalk.bold('\nPayment Created\n'));
      console.log('Payment ID:   ', chalk.cyan(data.payment_id));
      console.log('Amount:       ', chalk.green(formatAmount(data.amount)));
      console.log('Description:  ', data.description);
      console.log('Reference:    ', data.reference);
      console.log('State:        ', chalk.yellow(data.state?.status || 'N/A'));
      console.log('Payment URL:  ', chalk.blue(data._links?.next_url?.href || 'N/A'));
      console.log('');
      printSuccess('Payment created successfully');
    } catch (error) {
      printError(error.message);
      process.exit(1);
    }
  });

paymentsCmd
  .command('get <paymentId>')
  .description('Get payment details')
  .option('--json', 'Output as JSON')
  .action(async (paymentId, options) => {
    requireAuth();

    try {
      const data = await withSpinner(`Fetching payment ${paymentId}...`, () =>
        makeRequest('GET', `/v1/payments/${paymentId}`)
      );

      if (options.json) {
        printJson(data);
        return;
      }

      console.log(chalk.bold('\nPayment Details\n'));
      console.log('Payment ID:        ', chalk.cyan(data.payment_id));
      console.log('Amount:            ', chalk.green(formatAmount(data.amount)));
      console.log('Description:       ', data.description);
      console.log('Reference:         ', data.reference);
      console.log('Email:             ', data.email || 'N/A');
      console.log('State:             ', chalk.yellow(data.state?.status || 'N/A'));
      console.log('Created:           ', formatDate(data.created_date));

      if (data.card_details) {
        console.log('\nCard Details:');
        console.log('  Brand:           ', data.card_details.card_brand || 'N/A');
        console.log('  Last 4 Digits:   ', data.card_details.last_digits_card_number || 'N/A');
        console.log('  Cardholder:      ', data.card_details.cardholder_name || 'N/A');
      }

      if (data.settlement_summary) {
        console.log('\nSettlement:');
        console.log('  Settled:         ', formatDate(data.settlement_summary.settled_date));
      }

      console.log('');
    } catch (error) {
      printError(error.message);
      process.exit(1);
    }
  });

paymentsCmd
  .command('list')
  .description('List payments')
  .option('--reference <ref>', 'Filter by reference')
  .option('--email <email>', 'Filter by email')
  .option('--state <state>', 'Filter by state (created, started, submitted, success, failed, cancelled, error)')
  .option('--from-date <date>', 'From date (ISO format)')
  .option('--to-date <date>', 'To date (ISO format)')
  .option('--page <number>', 'Page number', '1')
  .option('--size <number>', 'Results per page', '20')
  .option('--json', 'Output as JSON')
  .action(async (options) => {
    requireAuth();

    const params = {
      page: parseInt(options.page) || 1,
      display_size: parseInt(options.size) || 20
    };

    if (options.reference) params.reference = options.reference;
    if (options.email) params.email = options.email;
    if (options.state) params.state = options.state;
    if (options.fromDate) params.from_date = options.fromDate;
    if (options.toDate) params.to_date = options.toDate;

    try {
      const data = await withSpinner('Fetching payments...', () =>
        makeRequest('GET', '/v1/payments', null, params)
      );

      if (options.json) {
        printJson(data);
        return;
      }

      const payments = data.results || [];

      if (payments.length === 0) {
        console.log(chalk.yellow('\nNo payments found.'));
        return;
      }

      console.log(chalk.bold('\nPayments\n'));
      printTable(payments, [
        { key: 'payment_id', label: 'Payment ID', format: (v) => v.substring(0, 20) + '...' },
        { key: 'reference', label: 'Reference' },
        { key: 'amount', label: 'Amount', format: formatAmount },
        { key: 'state', label: 'State', format: (v) => v?.status || 'N/A' },
        { key: 'created_date', label: 'Created', format: (v) => v ? new Date(v).toLocaleDateString() : 'N/A' }
      ]);

      console.log(chalk.dim(`\nPage ${params.page} | Total: ${data.total || payments.length}`));
    } catch (error) {
      printError(error.message);
      process.exit(1);
    }
  });

paymentsCmd
  .command('cancel <paymentId>')
  .description('Cancel a payment')
  .option('--json', 'Output as JSON')
  .action(async (paymentId, options) => {
    requireAuth();

    try {
      const data = await withSpinner(`Cancelling payment ${paymentId}...`, () =>
        makeRequest('POST', `/v1/payments/${paymentId}/cancel`)
      );

      if (options.json) {
        printJson(data);
        return;
      }

      console.log(chalk.bold('\nPayment Cancelled\n'));
      console.log('Payment ID:   ', chalk.cyan(paymentId));
      console.log('State:        ', chalk.yellow(data.state?.status || 'cancelled'));
      console.log('');
      printSuccess('Payment cancelled successfully');
    } catch (error) {
      printError(error.message);
      process.exit(1);
    }
  });

paymentsCmd
  .command('capture <paymentId>')
  .description('Capture a payment')
  .option('--json', 'Output as JSON')
  .action(async (paymentId, options) => {
    requireAuth();

    try {
      const data = await withSpinner(`Capturing payment ${paymentId}...`, () =>
        makeRequest('POST', `/v1/payments/${paymentId}/capture`)
      );

      if (options.json) {
        printJson(data);
        return;
      }

      console.log(chalk.bold('\nPayment Captured\n'));
      console.log('Payment ID:   ', chalk.cyan(paymentId));
      console.log('State:        ', chalk.yellow(data.state?.status || 'captured'));
      console.log('');
      printSuccess('Payment captured successfully');
    } catch (error) {
      printError(error.message);
      process.exit(1);
    }
  });

paymentsCmd
  .command('events <paymentId>')
  .description('Get payment events')
  .option('--json', 'Output as JSON')
  .action(async (paymentId, options) => {
    requireAuth();

    try {
      const data = await withSpinner(`Fetching events for payment ${paymentId}...`, () =>
        makeRequest('GET', `/v1/payments/${paymentId}/events`)
      );

      if (options.json) {
        printJson(data);
        return;
      }

      const events = data.events || [];

      if (events.length === 0) {
        console.log(chalk.yellow('\nNo events found.'));
        return;
      }

      console.log(chalk.bold('\nPayment Events\n'));
      printTable(events, [
        { key: 'state', label: 'State', format: (v) => v?.status || 'N/A' },
        { key: 'updated', label: 'Updated', format: formatDate }
      ]);
    } catch (error) {
      printError(error.message);
      process.exit(1);
    }
  });

// ============================================================
// REFUNDS
// ============================================================

const refundsCmd = program.command('refunds').description('Manage refunds');

refundsCmd
  .command('create <paymentId>')
  .description('Create a refund for a payment')
  .option('--amount <pence>', 'Refund amount in pence (defaults to full amount)')
  .option('--json', 'Output as JSON')
  .action(async (paymentId, options) => {
    requireAuth();

    const payload = {};

    if (options.amount) {
      const amount = parseInt(options.amount);
      if (isNaN(amount) || amount <= 0) {
        printError('Invalid amount. Must be a positive number in pence.');
        process.exit(1);
      }
      payload.amount = amount;
    }

    try {
      const data = await withSpinner(`Creating refund for payment ${paymentId}...`, () =>
        makeRequest('POST', `/v1/payments/${paymentId}/refunds`, payload)
      );

      if (options.json) {
        printJson(data);
        return;
      }

      console.log(chalk.bold('\nRefund Created\n'));
      console.log('Refund ID:    ', chalk.cyan(data.refund_id));
      console.log('Payment ID:   ', paymentId);
      console.log('Amount:       ', chalk.green(formatAmount(data.amount)));
      console.log('Status:       ', chalk.yellow(data.status || 'N/A'));
      console.log('Created:      ', formatDate(data.created_date));
      console.log('');
      printSuccess('Refund created successfully');
    } catch (error) {
      printError(error.message);
      process.exit(1);
    }
  });

refundsCmd
  .command('get <refundId>')
  .description('Get refund details')
  .requiredOption('--payment-id <id>', 'Payment ID')
  .option('--json', 'Output as JSON')
  .action(async (refundId, options) => {
    requireAuth();

    try {
      const data = await withSpinner(`Fetching refund ${refundId}...`, () =>
        makeRequest('GET', `/v1/payments/${options.paymentId}/refunds/${refundId}`)
      );

      if (options.json) {
        printJson(data);
        return;
      }

      console.log(chalk.bold('\nRefund Details\n'));
      console.log('Refund ID:        ', chalk.cyan(data.refund_id));
      console.log('Payment ID:       ', data.payment_id);
      console.log('Amount:           ', chalk.green(formatAmount(data.amount)));
      console.log('Status:           ', chalk.yellow(data.status || 'N/A'));
      console.log('Created:          ', formatDate(data.created_date));

      if (data.settlement_summary) {
        console.log('\nSettlement:');
        console.log('  Settled:        ', formatDate(data.settlement_summary.settled_date));
      }

      console.log('');
    } catch (error) {
      printError(error.message);
      process.exit(1);
    }
  });

refundsCmd
  .command('list')
  .description('List all refunds')
  .option('--payment-id <id>', 'Filter by payment ID')
  .option('--from-date <date>', 'From date (ISO format)')
  .option('--to-date <date>', 'To date (ISO format)')
  .option('--page <number>', 'Page number', '1')
  .option('--size <number>', 'Results per page', '20')
  .option('--json', 'Output as JSON')
  .action(async (options) => {
    requireAuth();

    try {
      let data;

      if (options.paymentId) {
        // List refunds for a specific payment
        data = await withSpinner(`Fetching refunds for payment ${options.paymentId}...`, () =>
          makeRequest('GET', `/v1/payments/${options.paymentId}/refunds`)
        );
      } else {
        // Search all refunds
        const params = {
          page: parseInt(options.page) || 1,
          display_size: parseInt(options.size) || 20
        };

        if (options.fromDate) params.from_date = options.fromDate;
        if (options.toDate) params.to_date = options.toDate;

        data = await withSpinner('Fetching refunds...', () =>
          makeRequest('GET', '/v1/refunds', null, params)
        );
      }

      if (options.json) {
        printJson(data);
        return;
      }

      const refunds = data._embedded?.refunds || data.results || [];

      if (refunds.length === 0) {
        console.log(chalk.yellow('\nNo refunds found.'));
        return;
      }

      console.log(chalk.bold('\nRefunds\n'));
      printTable(refunds, [
        { key: 'refund_id', label: 'Refund ID', format: (v) => v.substring(0, 20) + '...' },
        { key: 'payment_id', label: 'Payment ID', format: (v) => v ? v.substring(0, 15) + '...' : 'N/A' },
        { key: 'amount', label: 'Amount', format: formatAmount },
        { key: 'status', label: 'Status' },
        { key: 'created_date', label: 'Created', format: (v) => v ? new Date(v).toLocaleDateString() : 'N/A' }
      ]);

      if (data.total) {
        console.log(chalk.dim(`\nTotal: ${data.total}`));
      }
    } catch (error) {
      printError(error.message);
      process.exit(1);
    }
  });

// ============================================================
// Parse
// ============================================================

program.parse(process.argv);

if (process.argv.length <= 2) {
  program.help();
}
