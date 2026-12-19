/** Show / Hide for a password field: a 44px target with a visible word (no
 *  eye icon to decode), and a name that matches what is on screen. */
export function PasswordToggle({ shown, onToggle }: { shown: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      className="inline-flex min-h-tap items-center rounded-tag px-3 text-label text-primary press focus-ring hover:bg-fill"
    >
      {shown ? 'Hide' : 'Show'}
      <span className="sr-only"> password</span>
    </button>
  )
}
