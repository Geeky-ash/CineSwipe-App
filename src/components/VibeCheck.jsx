import { useRef, useState } from 'react';
import { useVibe } from '../contexts/useVibe';

const QUESTIONS = [
  {
    text: "How are you feeling today?",
    options: [
      { label: '🔥 Pumped up!', value: 'energetic' },
      { label: '😌 Chill & Relaxed', value: 'relaxed' },
      { label: '🤔 Thoughtful', value: 'thoughtful' },
    ],
  },
  {
    text: "Nice! What's the vibe you're craving?",
    variants: {
      energetic: [
        { label: '💥 Action-Packed', vibe: 'action-packed' },
        { label: '🌑 Spooky & Dark', vibe: 'spooky' },
      ],
      relaxed: [
        { label: '🍃 Relaxed & Chill', vibe: 'relaxed' },
        { label: '🌈 Feel-Good', vibe: 'feel-good' },
      ],
      thoughtful: [
        { label: '🥺 Emotional', vibe: 'emotional' },
        { label: '🌑 Spooky & Dark', vibe: 'spooky' },
      ],
    },
  },
];

export default function VibeCheck() {
  const { currentVibe, selectVibe, resetVibe } = useVibe();
  const dialog = useRef(null);
  const [mood, setMood] = useState(null);
  const question = QUESTIONS[mood ? 1 : 0];
  const options = mood ? question.variants[mood] : question.options;

  function choose(option) {
    if (option.value) {
      setMood(option.value);
      return;
    }
    dialog.current.close();
    selectVibe(option.vibe);
  }

  return (
    <div className="flex items-center gap-2">
      {currentVibe && (
        <button onClick={resetVibe} aria-label="Reset mood" className="grid place-items-center w-9 h-9 rounded-full bg-white/10 hover:bg-white/20">
          <span className="material-symbols-outlined text-lg">restart_alt</span>
        </button>
      )}
      <button
        id="vibe-check-bubble"
        onClick={() => dialog.current.showModal()}
        aria-haspopup="dialog"
        className="flex items-center max-w-[43vw] truncate gap-1 px-2 h-10 rounded-full text-xs font-bold bg-primary/10 text-primary hover:bg-primary/20"
      >
        <span className="material-symbols-outlined text-lg" aria-hidden="true">tune</span>
        <span className="truncate">{currentVibe ? currentVibe.label : 'Choose mood'}</span>
      </button>

      <dialog
        ref={dialog}
        aria-labelledby="mood-question"
        onClose={() => setMood(null)}
        className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl border border-white/10 bg-surface-container-low p-6 text-on-surface backdrop:bg-black/80"
      >
        <div className="flex items-center justify-between mb-5">
          <span className="uppercase tracking-widest font-bold text-xs text-primary">
            Mood &middot; {mood ? '2' : '1'} of 2
          </span>
          <button
            aria-label="Close mood picker"
            onClick={() => dialog.current.close()}
            className="grid place-items-center w-10 h-10 rounded-full bg-white/5 hover:bg-white/10"
          >
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>
        <h2 id="mood-question" aria-live="polite" className="font-headline text-2xl font-bold mb-5">
          {question.text}
        </h2>
        <div className="space-y-3">
          {options.map(option => (
            <button
              key={option.label}
              onClick={() => choose(option)}
              className="w-full p-4 rounded-xl bg-white/5 hover:bg-primary/10 text-left font-bold transition-colors"
            >
              {option.label}
            </button>
          ))}
        </div>
        {mood && (
          <button onClick={() => setMood(null)} className="mt-4 px-2 py-2 text-sm text-primary font-bold">Back</button>
        )}
      </dialog>
    </div>
  );
}
