import { HONEYPOT_FIELD } from "@/lib/honeypot";

/**
 * The honeypot (src/lib/honeypot.ts): a text field placed off-screen, hidden from screen readers
 * and skipped by Tab, so people leave it empty and form-filling bots don't. Not display:none,
 * which bots skip.
 */
export function HoneypotField() {
  return (
    <div aria-hidden="true" className="absolute -left-[10000px] size-px overflow-hidden">
      <label>
        Leave this empty
        <input type="text" name={HONEYPOT_FIELD} tabIndex={-1} autoComplete="off" defaultValue="" />
      </label>
    </div>
  );
}
