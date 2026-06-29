'use client';

const navItems = [
  { label: 'Chat', href: '/chat' },
  { label: 'Agents', href: '/agents' },
  { label: 'Documents', href: '/documents' },
  { label: 'Analytics', href: '/analytics' },
  { label: 'Settings', href: '/settings' },
];

export function Sidebar() {
  return (
    <aside className="hidden h-full w-72 flex-col gap-6 border-r border-slate-800 bg-slate-950/90 p-6 text-slate-200 lg:flex">
      <div className="space-y-1">
        <p className="text-sm uppercase tracking-[0.28em] text-cyan-400">SynapseAI</p>
        <h2 className="text-2xl font-semibold text-white">Workspace</h2>
      </div>
      <nav className="space-y-1">
        {navItems.map((item) => (
          <a
            key={item.href}
            href={item.href}
            className="block rounded-2xl px-4 py-3 text-sm font-medium text-slate-300 transition hover:bg-slate-800 hover:text-white"
          >
            {item.label}
          </a>
        ))}
      </nav>
      <div className="mt-auto rounded-3xl border border-slate-800 bg-slate-900/80 p-4">
        <p className="text-sm text-slate-400">Workspace</p>
        <h3 className="mt-2 text-lg font-semibold text-white">Synapse Labs</h3>
      </div>
    </aside>
  );
}
