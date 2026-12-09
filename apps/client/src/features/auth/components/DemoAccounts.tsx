import { env } from '@/lib/env';

const DEMO_ACCOUNTS = [
  { label: 'Admin', email: 'admin@example.com', password: 'Admin@123' },
  { label: 'User', email: 'alice@example.com', password: 'User@123' },
  { label: 'User', email: 'bob@example.com', password: 'User@123' },
] as const;

interface DemoAccountsProps {
  onPick: (account: { email: string; password: string }) => void;
}

/** The seeded accounts, offered in development only to speed up a demo. */
export function DemoAccounts({ onPick }: DemoAccountsProps) {
  if (!env.isDev) return null;
  return (
    <div className="mt-6 rounded-control border border-dashed border-slate-300 bg-slate-50 p-3">
      <p className="text-xs font-medium text-slate-600">Demo accounts (development only)</p>
      <ul className="mt-2 flex flex-wrap gap-2">
        {DEMO_ACCOUNTS.map((account) => (
          <li key={account.email}>
            <button
              type="button"
              onClick={() => {
                onPick(account);
              }}
              className="rounded-control border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700 hover:border-brand-300 hover:text-brand-700"
            >
              {account.label}: {account.email}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
