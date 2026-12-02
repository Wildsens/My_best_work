import { createContext, useContext } from "react";

export const actionContext = createContext(null);
export const amount = (value, currency) => String(value).replace(".", ",") + " " + currency;

export function Action({ children, onAction, className, disabled }) {
  const { busy, run } = useContext(actionContext);
  return <button type="button" className={className} disabled={busy || disabled} onClick={() => run(onAction)}>{children}</button>;
}

export function Form({ children, onAction, className, submitLabel, saveLabel }) {
  const { busy, run } = useContext(actionContext);
  function submit(event) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    run(() => onAction(fields, event.nativeEvent.submitter?.value));
  }
  return (
    <form className={className} onSubmit={submit}>
      {children}
      <div className="actions">
        <button type="submit" className="primary" value="submit" disabled={busy}>{submitLabel}</button>
        {saveLabel && <button type="submit" value="save" disabled={busy}>{saveLabel}</button>}
      </div>
    </form>
  );
}

export function ExternalLink({ href, children, className }) {
  return <a href={href} className={className} target="_blank" rel="noopener noreferrer">{children}</a>;
}

export function Section({ title, controls, id, children }) {
  return (
    <section id={id}>
      <div className="section-head"><h2>{title}</h2>{controls}</div>
      {children}
    </section>
  );
}

export function Field({ label, children, hidden }) {
  return <label className="field" hidden={hidden}>{label}{children}</label>;
}
