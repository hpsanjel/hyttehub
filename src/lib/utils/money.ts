import { DEFAULT_CURRENCY, type SupportedCurrency } from "@/constants";

/**
 * Parses a decimal string or number into integer minor currency units (e.g. øre/cents).
 * Avoids floating point precision issues by splitting on decimal separator.
 */
export function parseToMinorUnits(value: string | number): number {
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw new Error("Invalid monetary amount");
    }
    return parseToMinorUnits(value.toFixed(2));
  }

  const normalized = value.trim().replace(/\s+/g, "").replace(",", ".");
  if (!/^-?\d+(\.\d{1,2})?$/.test(normalized)) {
    throw new Error("Amount must be a valid number with up to 2 decimal places");
  }

  const negative = normalized.startsWith("-");
  const unsigned = negative ? normalized.slice(1) : normalized;
  const [wholePart, fracPart = ""] = unsigned.split(".");
  const minor =
    Number.parseInt(wholePart, 10) * 100 +
    Number.parseInt(fracPart.padEnd(2, "0"), 10);

  if (!Number.isSafeInteger(minor)) {
    throw new Error("Monetary amount exceeds safe integer range");
  }

  return negative ? -minor : minor;
}

export function formatMinorToMajorString(amountMinor: number): string {
  const negative = amountMinor < 0;
  const abs = Math.abs(Math.trunc(amountMinor));
  const whole = Math.floor(abs / 100);
  const frac = abs % 100;
  return `${negative ? "-" : ""}${whole}.${frac.toString().padStart(2, "0")}`;
}

export function formatCurrency(
  amountMinor: number,
  currency: SupportedCurrency | string = DEFAULT_CURRENCY
): string {
  const negative = amountMinor < 0;
  const abs = Math.abs(Math.trunc(amountMinor));
  const whole = Math.floor(abs / 100);
  const frac = abs % 100;
  const wholeFormatted = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  const sign = negative ? "-" : "";
  return `${sign}${wholeFormatted}.${frac.toString().padStart(2, "0")} ${currency}`;
}

/**
 * Splits totalMinor equally among participantIds using integer math.
 * Any remainder minor units are distributed 1 per participant from the start.
 */
export function calculateEqualSplit(
  totalMinor: number,
  participantIds: string[]
): Array<{ userId: string; amountMinor: number }> {
  if (participantIds.length === 0) {
    throw new Error("At least one participant is required");
  }
  if (!Number.isInteger(totalMinor) || totalMinor < 0) {
    throw new Error("Total minor amount must be a non-negative integer");
  }

  const count = participantIds.length;
  const base = Math.floor(totalMinor / count);
  const remainder = totalMinor % count;

  return participantIds.map((userId, idx) => ({
    userId,
    amountMinor: base + (idx < remainder ? 1 : 0),
  }));
}

/**
 * Splits totalMinor by percentage (basis points or numeric percentages summing to 100).
 * Uses largest-remainder (Hamilton) method so sum(shares) === totalMinor.
 */
export function calculatePercentageSplit(
  totalMinor: number,
  shares: Array<{ userId: string; percentage: number }>
): Array<{ userId: string; amountMinor: number; percentage: number }> {
  if (shares.length === 0) {
    throw new Error("At least one participant is required");
  }
  if (!Number.isInteger(totalMinor) || totalMinor < 0) {
    throw new Error("Total minor amount must be a non-negative integer");
  }

  const basisPointsList = shares.map((s) => ({
    userId: s.userId,
    percentage: s.percentage,
    bps: Math.round(s.percentage * 100),
  }));

  const totalBps = basisPointsList.reduce((acc, item) => acc + item.bps, 0);
  if (totalBps !== 10000) {
    throw new Error("Percentages must sum to exactly 100%");
  }

  const provisional = basisPointsList.map((item, idx) => {
    const exactNumerator = totalMinor * item.bps;
    const floorAmount = Math.floor(exactNumerator / 10000);
    const remainderNumerator = exactNumerator % 10000;
    return {
      idx,
      userId: item.userId,
      percentage: item.percentage,
      amountMinor: floorAmount,
      remainderNumerator,
    };
  });

  const allocated = provisional.reduce((acc, item) => acc + item.amountMinor, 0);
  const remaining = totalMinor - allocated;

  const sortedByRemainder = [...provisional].sort(
    (a, b) => b.remainderNumerator - a.remainderNumerator || a.idx - b.idx
  );

  for (let i = 0; i < remaining; i++) {
    sortedByRemainder[i].amountMinor += 1;
  }

  return provisional.map((item) => ({
    userId: item.userId,
    amountMinor: item.amountMinor,
    percentage: item.percentage,
  }));
}

export function validateCustomSplit(
  totalMinor: number,
  shares: Array<{ userId: string; amountMinor: number }>
): Array<{ userId: string; amountMinor: number }> {
  if (shares.length === 0) {
    throw new Error("At least one participant is required");
  }
  for (const s of shares) {
    if (!Number.isInteger(s.amountMinor) || s.amountMinor < 0) {
      throw new Error("Split amounts must be non-negative integers");
    }
  }
  const sum = shares.reduce((acc, s) => acc + s.amountMinor, 0);
  if (sum !== totalMinor) {
    throw new Error(
      `Split total (${formatMinorToMajorString(sum)}) must match expense amount (${formatMinorToMajorString(totalMinor)})`
    );
  }
  return shares;
}

export interface ExpenseLedgerEntry {
  currency: string;
  paidBy: string;
  amountMinor: number;
  splits: Array<{ userId: string; amountMinor: number }>;
}

export interface SettlementLedgerEntry {
  currency: string;
  fromUserId: string;
  toUserId: string;
  amountMinor: number;
}

export interface MemberBalance {
  userId: string;
  paidMinor: number;
  owedMinor: number;
  settledPaidMinor: number;
  settledReceivedMinor: number;
  netBalanceMinor: number; // positive = owed money by group, negative = owes money to group
}

export interface DebtSuggestion {
  fromUserId: string;
  toUserId: string;
  amountMinor: number;
}

/**
 * Calculates member balances and minimal settlement transfers for a single currency.
 * Rejects mixed-currency inputs to prevent silent currency bugs.
 */
export function calculateBalancesAndSettlements(
  memberIds: string[],
  expenses: ExpenseLedgerEntry[],
  settlements: SettlementLedgerEntry[],
  currency: string
): {
  balances: MemberBalance[];
  suggestions: DebtSuggestion[];
} {
  const balanceMap = new Map<string, MemberBalance>();

  const ensureMember = (userId: string): MemberBalance => {
    let entry = balanceMap.get(userId);
    if (!entry) {
      entry = {
        userId,
        paidMinor: 0,
        owedMinor: 0,
        settledPaidMinor: 0,
        settledReceivedMinor: 0,
        netBalanceMinor: 0,
      };
      balanceMap.set(userId, entry);
    }
    return entry;
  };

  for (const id of memberIds) {
    ensureMember(id);
  }

  for (const exp of expenses) {
    if (exp.currency !== currency) {
      throw new Error(
        `Cannot combine currencies (${exp.currency} vs ${currency}) in settlement calculation`
      );
    }
    const payer = ensureMember(exp.paidBy);
    payer.paidMinor += exp.amountMinor;

    for (const split of exp.splits) {
      const participant = ensureMember(split.userId);
      participant.owedMinor += split.amountMinor;
    }
  }

  for (const s of settlements) {
    if (s.currency !== currency) {
      throw new Error(
        `Cannot combine currencies (${s.currency} vs ${currency}) in settlement calculation`
      );
    }
    const from = ensureMember(s.fromUserId);
    const to = ensureMember(s.toUserId);
    from.settledPaidMinor += s.amountMinor;
    to.settledReceivedMinor += s.amountMinor;
  }

  const balances: MemberBalance[] = [];
  const creditors: Array<{ userId: string; amount: number }> = [];
  const debtors: Array<{ userId: string; amount: number }> = [];

  for (const b of balanceMap.values()) {
    b.netBalanceMinor =
      b.paidMinor - b.owedMinor + b.settledPaidMinor - b.settledReceivedMinor;
    balances.push(b);

    if (b.netBalanceMinor > 0) {
      creditors.push({ userId: b.userId, amount: b.netBalanceMinor });
    } else if (b.netBalanceMinor < 0) {
      debtors.push({ userId: b.userId, amount: -b.netBalanceMinor });
    }
  }

  creditors.sort((a, b) => b.amount - a.amount || a.userId.localeCompare(b.userId));
  debtors.sort((a, b) => b.amount - a.amount || a.userId.localeCompare(b.userId));

  const suggestions: DebtSuggestion[] = [];
  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const debtor = debtors[i];
    const creditor = creditors[j];
    const transfer = Math.min(debtor.amount, creditor.amount);

    if (transfer > 0) {
      suggestions.push({
        fromUserId: debtor.userId,
        toUserId: creditor.userId,
        amountMinor: transfer,
      });
    }

    debtor.amount -= transfer;
    creditor.amount -= transfer;

    if (debtor.amount === 0) i++;
    if (creditor.amount === 0) j++;
  }

  return { balances, suggestions };
}
