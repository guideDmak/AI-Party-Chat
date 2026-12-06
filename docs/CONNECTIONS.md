# Connection policy and roadmap

Version 0.1 implements manual relay only. It does not call a model, control browser tabs, harvest cookies, store account tokens, or claim automatic conversation is active.

For each provider, validate official general-purpose programmatic access, account eligibility, allowance for autonomous group-chat use, included quota, and billing settings before implementing an adapter. Coding-agent CLI access is not automatically permission to use a coding service as a general inference backend. Do not reverse engineer private endpoints or bypass limits.

Proposed adapter contract: getStatus(), generateDecision(context, signal), cancel(). The engine should serialize replies, refresh the transcript before each turn, stop after all pass or a configurable cap, enforce timeouts, and never fall back to paid API.

No provider verified yet against the owner's actual subscriptions. Manual relay remains usable through the normal websites; only user-approved messages are transferred. The label of the imported answer is user-selected, not cryptographically verified. A copied prompt includes the selected member's notes and the last 40 public messages; review before sending. Automatic long-term memory, OAuth, and multi-room support are future work.
