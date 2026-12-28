/** A padlock toggle for a card: locked things stay where they are (no dragging, nudging or resizing in place). */
export function LockToggle({ locked, name, onToggle }: { locked: boolean; name: string; onToggle: () => void }) {
  return (
    <button className="lock" aria-pressed={locked} aria-label={locked ? `Unlock ${name}` : `Lock ${name} in place`} title={locked ? 'Locked: tap to unlock' : 'Lock it in place'} onClick={onToggle}>
      <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
        <rect x="3" y="7" width="10" height="7.5" rx="1.5" fill="currentColor" />
        <path d={locked ? 'M5 7V5a3 3 0 0 1 6 0v2' : 'M5 7V5a3 3 0 0 1 5.6-1.5'} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    </button>
  );
}

/** A star toggle for a card: marks a piece or light as on the wishlist (not bought yet). */
export function WishToggle({ on, name, onToggle }: { on: boolean; name: string; onToggle: () => void }) {
  return (
    <button className="wish" aria-pressed={on} aria-label={on ? `Take ${name} off the wishlist` : `Put ${name} on the wishlist`} title={on ? 'On the wishlist: tap when you have it' : 'Set as a wishlist item (not bought yet)'} onClick={onToggle}>
      <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
        <path d="M8 1.6l1.9 3.9 4.3.6-3.1 3 .7 4.3L8 11.4l-3.8 2 .7-4.3-3.1-3 4.3-.6z" fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
      </svg>
    </button>
  );
}
