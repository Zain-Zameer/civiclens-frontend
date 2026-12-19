/** Show / Hide for a password field: a 44px target with a visible word (no
 *  eye icon to decode), and a name that matches what is on screen. */
export function PasswordToggle({ shown, onToggle }: { shown: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      className="inline-flex min-h-tap items-center rounded-full px-3 text-callout font-semibold text-foreground underline-offset-4 press focus-ring hover:bg-card"
    >
      {shown ? 'Hide' : 'Show'}
      <span className="sr-only"> password</span>
    </button>
  )
}
