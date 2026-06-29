'use client';

import { useState } from 'react';

export function ChatShell() {
  const [messages, setMessages] = useState([
    { role: 'assistant', text: 'Welcome to SynapseAI. Ask me anything.' },
  ]);
  const [input, setInput] = useState('');

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!input.trim()) return;
    setMessages((prev) => [...prev, { role: 'user', text: input }]);
    setInput('');
    setTimeout(() => {
      setMessages((prev) => [...prev, { role: 'assistant', text: `Echo: ${input}` }]);
    }, 500);
  }

  return (
    <div className="flex h-full min-h-[600px] flex-col rounded-3xl border border-slate-800 bg-slate-900/90 p-6 shadow-2xl shadow-slate-950/30">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <p className="text-sm text-cyan-400">Live chat</p>
          <h3 className="text-xl font-semibold text-white">Assistant conversation</h3>
        </div>
        <div className="rounded-full border border-slate-700 px-3 py-1 text-sm text-slate-400">GPT + Claude</div>
      </div>
      <div className="flex-1 space-y-4 overflow-y-auto pr-2 pb-2 text-sm text-slate-200">
        {messages.map((message, index) => (
          <div key={index} className={message.role === 'user' ? 'text-right' : 'text-left'}>
            <div className={`inline-block max-w-[85%] rounded-3xl px-4 py-3 text-slate-100 ${
              message.role === 'user' ? 'bg-cyan-500/15 text-cyan-100' : 'bg-slate-800/90'
            }`}>
              {message.text}
            </div>
          </div>
        ))}
      </div>
      <form onSubmit={handleSubmit} className="mt-6 flex gap-3">
        <input
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder="Send a message..."
          className="flex-1 rounded-2xl border border-slate-700 bg-slate-950/70 px-4 py-3 text-slate-100 outline-none transition focus:border-cyan-400"
        />
        <button type="submit" className="rounded-2xl bg-cyan-500 px-6 py-3 font-semibold text-slate-950 transition hover:bg-cyan-400">
          Send
        </button>
      </form>
    </div>
  );
}
