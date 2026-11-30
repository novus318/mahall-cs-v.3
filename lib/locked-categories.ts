// Categories managed automatically by the system.
//
// "Security Deposit" receipts are generated when a tenant deposit is collected and
// "Security Deposit Refund" payments are generated when a contract is terminated.
// Both are linked to the contract deposit ledger, so edit/delete actions for
// those entries (and for the categories themselves) must stay disabled.

export const LOCKED_CATEGORY_NAMES = ['Security Deposit', 'Security Deposit Refund'];

export const LOCKED_CATEGORY_MESSAGE =
    'Security deposit entries are managed automatically and cannot be edited or deleted.';

export const isLockedCategory = (name?: string | null): boolean => {
    if (!name) return false;
    const normalized = name.trim().toLowerCase();
    return LOCKED_CATEGORY_NAMES.some((locked) => locked.toLowerCase() === normalized);
};
