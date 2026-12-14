'use client';

import { useFormStatus } from 'react-dom';

export default function SubmitButton({ children, busyText, ...props }) {
  const { pending, action } = useFormStatus();
  const busy = pending && (!props.formAction || action === props.formAction);
  return (
    <button {...props} type="submit" disabled={pending} aria-live="polite">
      {busy ? busyText : children}
    </button>
  );
}
