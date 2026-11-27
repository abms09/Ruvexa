import { Alert } from 'react-native';
import { formatMonth } from '../lib/dates';
import { formatINR } from '../lib/money';
import { TransactionInput } from '../lib/validation';
import { getBudgetAlertsForExpense } from './budgets';

/** Shows a single popup if a just-saved expense pushed a budget past 80% or over its limit. */
export async function showBudgetAlerts(input: TransactionInput): Promise<void> {
  try {
    const alerts = await getBudgetAlertsForExpense(input);
    if (!alerts.length) return;
    const month = formatMonth(input.date);
    const lines = alerts.map((a) =>
      a.level === 'exceeded'
        ? `${a.name}: ${formatINR(a.spent)} of ${formatINR(a.limit)} — ${formatINR(-a.remaining)} over.`
        : `${a.name}: ${Math.round(a.ratio * 100)}% used — ${formatINR(a.remaining)} left.`,
    );
    const exceeded = alerts.some((a) => a.level === 'exceeded');
    Alert.alert(exceeded ? 'Budget exceeded' : 'Budget almost used', `${month}\n\n${lines.join('\n')}`);
  } catch {
    // Alerts are a convenience; never block or fail the save because of them.
  }
}
