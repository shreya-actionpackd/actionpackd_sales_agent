"use client";

import { openInteractions } from "eve/events";
import { useEveAgent } from "eve/react";
import { useState } from "react";

export function AgentLive({ model, starter }: { model: string; starter: string }) {
  const agent = useEveAgent();
  const [text, setText] = useState(starter);
  const pending = agent.view
    ? openInteractions(agent.view).filter((item) => item.request.kind !== "sign-in" && item.answer === undefined)
    : [];
  const busy = agent.status === "busy" || agent.status === "resuming";

  return (
    <div className="chat">
      <p className="label">OpenRouter · {model}. Approvals pause the turn until you answer.</p>
      {agent.messages.length === 0 ? (
        <div className="card">
          <h2>Ask the desk</h2>
          <div className="chips" style={{ marginTop: 10 }}>
            {[
              "Who should we approach today, and which product do we pitch?",
              "Draft a WhatsApp intro for the hottest lead. Do not send it.",
              "Estimate a Shopify storefront, WABA setup, and a shopping agent at 80 hours.",
              "Write this week's report.",
            ].map((prompt) => (
              <button key={prompt} className="chip" type="button" onClick={() => setText(prompt)}>
                {prompt}
              </button>
            ))}
          </div>
        </div>
      ) : null}
      {agent.messages.map((message) => (
        <article key={message.id} className={message.role === "user" ? "bubble user" : "bubble"}>
          {message.parts.map((part, index) => {
            if (part.type === "text") return <p key={part.id ?? index}>{part.text}</p>;
            if (part.type === "tool") {
              return (
                <p key={part.callId} className="label">
                  {part.label || part.name} · {part.state}
                </p>
              );
            }
            return null;
          })}
        </article>
      ))}
      {pending.map(({ interactionId, request }) => (
        <fieldset key={interactionId} className="card">
          <legend>{request.kind === "approval" ? "Approval required" : "Question"}</legend>
          <p>{request.prompt}</p>
          <div className="row">
            {request.options?.map((option) => (
              <button key={option.id} className="primary" type="button" disabled={agent.status === "resuming"} onClick={() => void agent.respond([{ interactionId, optionId: option.id }])}>
                {option.label}
              </button>
            ))}
          </div>
        </fieldset>
      ))}
      {agent.error ? <p className="error">{typeof agent.error === "string" ? agent.error : "The agent could not finish that turn."}</p> : null}
      <form
        className="row"
        onSubmit={(event) => {
          event.preventDefault();
          const message = text.trim();
          if (!message || busy) return;
          setText("");
          void agent.send(message);
        }}
      >
        <label className="field" style={{ flex: 1 }}>
          Message
          <input value={text} onChange={(event) => setText(event.target.value)} disabled={agent.status === "resuming"} />
        </label>
        <button className="primary" type="submit" disabled={busy || text.trim().length === 0}>
          {busy ? "Working…" : "Send"}
        </button>
      </form>
    </div>
  );
}
