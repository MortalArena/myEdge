import Link from 'next/link';

const PLANS = [
  {
    name: 'Free',
    price: '$0',
    features: ['Leaderboard & markets', 'Follow 5 experts', '2 free groups', '50 AI messages/day'],
  },
  {
    name: 'Pro',
    price: '$29/mo',
    features: ['Unlimited follows', 'Full dashboard', '10 paid groups (10% off)', 'Unlimited AI chat', 'Live alerts'],
    highlight: true,
  },
  {
    name: 'Elite',
    price: '$99/mo',
    features: ['Unlimited bots & agents', 'API access', 'Priority AI models', 'Custom workflows', 'Priority support'],
  },
];

export default function PricingPage() {
  return (
    <div className="min-h-screen bg-[#030712] text-white px-6 py-12">
      <div className="mx-auto max-w-4xl text-center">
        <Link href="/" className="text-xs text-zinc-500 hover:text-white">← Home</Link>
        <h1 className="mt-6 text-3xl font-bold">Plans</h1>
        <p className="mt-2 text-zinc-400">Prediction market intelligence for every trader tier.</p>
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {PLANS.map((plan) => (
            <div
              key={plan.name}
              className={`rounded-2xl border p-6 text-left ${
                plan.highlight ? 'border-emerald-500 bg-emerald-500/10' : 'border-zinc-800 bg-zinc-900/40'
              }`}
            >
              <h2 className="text-lg font-bold">{plan.name}</h2>
              <p className="mt-2 text-2xl font-mono">{plan.price}</p>
              <ul className="mt-4 space-y-2 text-sm text-zinc-400">
                {plan.features.map((f) => (
                  <li key={f}>✓ {f}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <p className="mt-8 text-xs text-zinc-600">
          Platform commissions: 20% paid groups · 15% paid bots. Not financial advice.
        </p>
      </div>
    </div>
  );
}
