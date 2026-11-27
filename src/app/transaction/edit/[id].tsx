import { router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { TransactionForm } from '../../../components/TransactionForm';
import { EmptyState, ErrorState, LoadingState, Screen } from '../../../components/ui';
import { useDataChanged, useQuery } from '../../../hooks/useData';
import { paiseToInput } from '../../../lib/money';
import { getTransaction, updateTransaction } from '../../../services/transactions';

export default function EditTransaction() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const txId = Number(id);
  const notify = useDataChanged();
  // Load once; don't reload while the user is editing.
  const { data: tx, loading, error, reload } = useQuery(() => getTransaction(txId), [txId]);

  if (error) return <Screen edges={[]}><ErrorState message={error} onRetry={reload} /></Screen>;
  if (loading && tx === undefined) return <Screen edges={[]}><LoadingState /></Screen>;
  if (!tx) return <Screen edges={[]}><EmptyState icon="search" title="Transaction not found" /></Screen>;

  return (
    <TransactionForm
      key={tx.id}
      initial={{
        type: tx.type,
        amount: paiseToInput(tx.amount),
        categoryId: tx.categoryId,
        date: tx.date,
        description: tx.description,
        paymentMethod: tx.paymentMethod,
      }}
      submitLabel="Save changes"
      onSubmit={async (input) => {
        await updateTransaction(txId, input);
        notify();
        router.back();
      }}
    />
  );
}
