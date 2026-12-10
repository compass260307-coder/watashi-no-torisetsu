export type CoreKpiUserFact = {
  id: string;
  diagnosisCompletedAt: string | null;
  fullAccessAt: string | null;
  sourceUserId: string | null;
};

export type CoreKpiFriendFact = {
  targetUserId: string;
  createdAt: string;
};

export type CoreKpiPaymentFact = {
  stripeSessionId: string;
  userId: string;
  paidAt: string;
  currency: string;
  amountMinor: number;
  refundedAmountMinor: number;
};

type DatabaseErrorLike = {
  code?: string | null;
  details?: string | null;
  message?: string | null;
};

const databaseErrorText = (error: DatabaseErrorLike | null | undefined) =>
  [error?.code, error?.message, error?.details]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

/**
 * During the deploy-before-migration window, PostgREST can report a missing
 * column either as PostgreSQL 42703 or as PGRST204 (schema cache). Keep user
 * flows operational while the dashboard clearly reports that the KPI schema is
 * not ready.
 */
export function isMissingCoreKpiColumn(
  error: DatabaseErrorLike | null | undefined,
  column: "diagnosis_completed_at" | "amount_refunded_minor",
): boolean {
  const text = databaseErrorText(error);
  return (
    text.includes(column) &&
    (text.includes("42703") ||
      text.includes("pgrst204") ||
      text.includes("does not exist") ||
      text.includes("schema cache"))
  );
}

/** Old production schemas also reject the new full_access payment kind check. */
export function isCoreKpiPaymentSchemaPending(
  error: DatabaseErrorLike | null | undefined,
): boolean {
  const text = databaseErrorText(error);
  return (
    isMissingCoreKpiColumn(error, "amount_refunded_minor") ||
    (text.includes("23514") &&
      (text.includes("payment_history_payment_kind_check") ||
        text.includes("payment_kind")))
  );
}

export type CoreKpiCurrency = {
  currency: string;
  grossRevenueMinor: number;
  refundedMinor: number;
  netRevenueMinor: number;
  arpuMinor: number;
  purchases: number;
  payers: number;
};
