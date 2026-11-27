import { router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { TransactionForm } from '../../components/TransactionForm';
import { LoadingState, Screen } from '../../components/ui';
import { useDataChanged, useQuery } from '../../hooks/useData';
import { today } from '../../lib/dates';
import { paiseToInput } from '../../lib/money';
import { TransactionForm as FormState } from '../../lib/validation';
import { showBudgetAlerts } from '../../services/budgetAlerts';
import { createTransaction, getTransaction } from '../../services/transactions';

/**
 * Add a transaction. With `?copyFrom=<id>` the form is pre-filled from that transaction
 * (amount, type, category, payment method, description) with today's date — "Repeat".
 */
export default function NewTransaction() {
  const notify = useDataChanged();
  const { type, copyFrom } = useLocalSearchParams<{ type?: string; copyFrom?: string }>();
  const sourceId = copyFrom ? Number(copyFrom) : null;
  const { data: source, loading } = useQuery(
    () => (sourceId ? getTransaction(sourceId) : Promise.resolve(null)),
    [sourceId],
  );

  if (sourceId && loading && source === undefined) {
    return (
      <Screen edges={[]}>
        <LoadingState />
      </Screen>
    );
  }

  const initial: Partial<FormState> = source
    ? {
        type: source.type,
        amount: paiseToInput(source.amount),
        categoryId: source.categoryId,
        date: today(),
        description: source.description,
        paymentMethod: source.paymentMethod,
      }
    : { type: type === 'income' ? 'income' : 'expense' };

  return (
    <TransactionForm
      key={source ? `copy-${source.id}` : 'new'}
      initial={initial}
      submitLabel="Save transaction"
      onSubmit={async (input) => {
        await createTransaction(input);
        notify();
        router.back();
        await showBudgetAlerts(input);
      }}
    />
  );
}
