import { env } from '@/lib/env';

const DEMO_ACCOUNTS = [
  { label: 'Admin', email: 'admin@example.com', password: 'Admin@123' },
  { label: 'Alice', email: 'alice@example.com', password: 'User@123' },
  { label: 'Bob', email: 'bob@example.com', password: 'User@123' },
] as const;

interface DemoAccountsProps {
  onPick: (account: { email: string; password: string }) => void;
}

/** The seeded accounts, offered in development only to speed up a demo. */
export function DemoAccounts({ onPick }: DemoAccountsProps) {
  if (!env.isDev) return null;
  return (
    <div className="mt-6 rounded-2xl bg-sky-wash p-4">
      <p className="text-center text-xs font-medium text-slate-600">
        Demo accounts (development only)
      </p>
      <ul className="mt-3 flex justify-center gap-2">
        {DEMO_ACCOUNTS.map((account) => (
          <li key={account.email}>
            <button
              type="button"
              title={account.email}
              onClick={() => {
                onPick(account);
              }}
              className="rounded-full border border-slate-200 bg-white px-4 py-1.5 text-sm font-medium text-ink transition-colors hover:border-ink hover:bg-ink hover:text-white focus-visible:outline-ink"
            >
              {account.label}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
