import { X } from 'lucide-react';

export function RulesSheetModal({ onClose }: { onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="animate-floatIn glass-panel max-h-[85vh] w-full max-w-md overflow-y-auto rounded-3xl p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="font-display text-2xl font-bold text-white">No Mercy Rules</h3>
          <button
            onClick={onClose}
            className="rounded-xl p-1 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="space-y-3 text-xs leading-relaxed text-slate-300">
          <p>
            <strong className="text-amber-300">Stacking:</strong> When facing a draw stack, play any draw card of equal or higher value (+2, +4, Wild Rev +4, +6, +10). Otherwise draw the entire stack!
          </p>
          <p>
            <strong className="text-red-400">Mercy Rule (25 Cards):</strong> Hit 25+ cards and you’re immediately KNOCKED OUT. Last player standing wins if everyone else gets KO’d.
          </p>
          <p>
            <strong className="text-cyan-300">7–0 Rule:</strong> Playing a <strong>7</strong> swaps your hand with a player you pick. Playing a <strong>0</strong> rotates every active player’s hand in turn order.
          </p>
          <p>
            <strong className="text-emerald-300">Discard All:</strong> Dumps every card in your hand matching that card’s color together.
          </p>
          <p>
            <strong className="text-orange-300">Skip Everyone:</strong> Skips every other player so you immediately go again.
          </p>
          <p>
            <strong className="text-purple-300">Wild Color Roulette:</strong> Next player names a color and draws until they pull a card of that exact color (Wilds don’t stop it!), then their turn is skipped.
          </p>
          <p>
            <strong className="text-yellow-300">UNO! & Catch:</strong> Press UNO when down to 1 card (or 2 on your turn). After a 3-second grace window, opponents can Catch you for +2 cards.
          </p>
        </div>
      </div>
    </div>
  );
}
