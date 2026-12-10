import { useState, type FormEvent } from 'react';
import { X, Send, CheckCircle2, Github } from 'lucide-react';

interface ContactModalProps {
  open: boolean;
  onClose: () => void;
}

export function ContactModal({ open, onClose }: ContactModalProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);

  if (!open) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim()) return;
    setSubmitted(true);
  };

  const handleResetAndClose = () => {
    setSubmitted(false);
    setName('');
    setEmail('');
    setMessage('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="contact-modal-title"
    >
      <div className="relative w-full max-w-md rounded-2xl border border-white/10 bg-[#111318] p-6 shadow-2xl">
        <button
          type="button"
          onClick={handleResetAndClose}
          aria-label="Close contact dialog"
          className="absolute right-4 top-4 rounded-lg p-1.5 text-zinc-400 transition hover:bg-white/5 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>

        {submitted ? (
          <div className="py-6 text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-400" />
            <h3 className="mt-3 font-display text-xl font-semibold text-white">
              Message Recorded
            </h3>
            <p className="mt-2 text-sm text-zinc-400">
              Thanks, {name}. For direct collaboration or California GovOps inquiries,
              reach out on GitHub as well.
            </p>
            <div className="mt-6 flex items-center justify-center gap-3">
              <a
                href="https://github.com/Marqlo-C/Embergency"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-4 py-2 text-xs font-medium text-zinc-200 transition hover:bg-white/10"
              >
                <Github className="h-3.5 w-3.5" />
                View Repository
              </a>
              <button
                type="button"
                onClick={handleResetAndClose}
                className="rounded-lg bg-[#FF5420] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#e54819]"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <>
            <h3
              id="contact-modal-title"
              className="font-display text-xl font-semibold text-white"
            >
              Contact the Embergency Team
            </h3>
            <p className="mt-1 text-xs text-zinc-400">
              Built at HackDavis 2025 for the California GovOps challenge.
            </p>

            <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">
                  Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Rivera"
                  className="w-full rounded-xl border border-white/10 bg-[#171A21] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 outline-none transition focus:border-[#FF5420]/60 focus:ring-2 focus:ring-[#FF5420]/20"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">
                  Email
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="alex@example.com"
                  className="w-full rounded-xl border border-white/10 bg-[#171A21] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 outline-none transition focus:border-[#FF5420]/60 focus:ring-2 focus:ring-[#FF5420]/20"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">
                  Message
                </label>
                <textarea
                  rows={4}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Share feedback, API ideas, or emergency response use cases..."
                  className="w-full resize-none rounded-xl border border-white/10 bg-[#171A21] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 outline-none transition focus:border-[#FF5420]/60 focus:ring-2 focus:ring-[#FF5420]/20"
                />
              </div>
              <button
                type="submit"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#FF5420] px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-[#FF5420]/20 transition hover:bg-[#e54819]"
              >
                <Send className="h-4 w-4" />
                Send Message
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
