import { useState, type FormEvent } from 'react';
import { ApiError, askAdvisor } from '@/api/client';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import type { AdvisorAnswer } from '@/domain/aiContract';
import type { CarModel } from '@/domain/schemas';
import { AdvisorAnswerCard } from './AdvisorAnswerCard';

const EXAMPLES = [
  'If I add a cat-back exhaust, how will it change performance?',
  'Is a cold air intake worth it on my car?',
  'What does a stage 1 tune do?',
  'Would lowering springs help handling?',
];

interface Exchange {
  id: number;
  question: string;
  answer?: AdvisorAnswer;
  error?: string;
}

interface ModAdvisorProps {
  specs: CarModel;
  /** Names of mods already bought or installed (context for the AI). */
  ownedMods: string[];
  onAddToWishlist: (answer: AdvisorAnswer) => void;
}

/** "Ask about a mod" chat. Answers live only in this page's memory (not saved). */
export function ModAdvisor({ specs, ownedMods, onAddToWishlist }: ModAdvisorProps) {
  const [question, setQuestion] = useState('');
  const [exchanges, setExchanges] = useState<Exchange[]>([]);
  const [loading, setLoading] = useState(false);

  async function ask(text: string) {
    const q = text.trim();
    if (q.length < 3 || loading) return;
    const id = Date.now();
    setLoading(true);
    setQuestion('');
    setExchanges((all) => [{ id, question: q }, ...all].slice(0, 5));
    try {
      const answer = await askAdvisor({ question: q, car: specs, ownedMods });
      setExchanges((all) => all.map((e) => (e.id === id ? { ...e, answer } : e)));
    } catch (error) {
      const message =
        error instanceof ApiError ? error.message : 'Something went wrong. Please try again.';
      setExchanges((all) => all.map((e) => (e.id === id ? { ...e, error: message } : e)));
    } finally {
      setLoading(false);
    }
  }

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    void ask(question);
  };

  return (
    <Card className="p-4 sm:p-5">
      <h2 className="text-lg font-semibold text-white">
        <span aria-hidden="true">🤖</span> Mod advisor
      </h2>
      <p className="mt-1 text-sm text-slate-400">
        Ask how a part would change your {specs.year} {specs.model} {specs.trim}. Answers are{' '}
        <strong className="text-slate-200">AI estimates</strong>, not dyno results.
      </p>

      <form onSubmit={onSubmit} className="mt-4 flex flex-col gap-2 sm:flex-row">
        <label htmlFor="advisor-question" className="sr-only">
          Your question
        </label>
        <input
          id="advisor-question"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          maxLength={500}
          placeholder="e.g. If I add a cat-back exhaust…"
          className="h-11 min-w-0 flex-1 rounded-lg border border-line bg-surface px-3 text-base text-slate-100 placeholder:text-slate-500 focus:border-accent focus:ring-1 focus:ring-accent focus:outline-none sm:text-sm"
        />
        <Button type="submit" variant="primary" disabled={loading || question.trim().length < 3}>
          {loading ? 'Thinking…' : 'Ask'}
        </Button>
      </form>

      {exchanges.length === 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {EXAMPLES.map((example) => (
            <button
              key={example}
              type="button"
              onClick={() => void ask(example)}
              className="rounded-full border border-line px-3 py-1.5 text-left text-xs text-slate-300 hover:border-slate-500 hover:text-white"
            >
              {example}
            </button>
          ))}
        </div>
      )}

      <div aria-live="polite" className="mt-4 space-y-4">
        {exchanges.map((exchange) => (
          <article key={exchange.id} className="rounded-xl border border-line p-4">
            <p className="mb-3 text-sm text-slate-400">
              <span className="font-medium text-slate-300">You asked:</span> {exchange.question}
            </p>
            {exchange.answer ? (
              <AdvisorAnswerCard
                answer={exchange.answer}
                stockHp={specs.engine.horsepower}
                stockTorque={specs.engine.torqueLbFt}
                onAddToWishlist={() => onAddToWishlist(exchange.answer!)}
              />
            ) : exchange.error ? (
              <p role="alert" className="text-sm text-red-300">
                {exchange.error}
              </p>
            ) : (
              <div className="space-y-2" aria-label="Loading answer">
                <div className="h-4 w-1/3 animate-pulse rounded bg-surface" />
                <div className="h-16 animate-pulse rounded bg-surface" />
              </div>
            )}
          </article>
        ))}
      </div>

      {exchanges.length > 0 && (
        <p className="mt-4 text-xs text-slate-500">
          Estimates from AI for a stock car, not measured results. Check fitment, warranty and local
          emissions and noise rules before buying.
        </p>
      )}
    </Card>
  );
}
