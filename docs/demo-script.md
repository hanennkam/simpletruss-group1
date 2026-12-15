# Demo script (about 5 minutes)

Before you start: `npm run demo`, open http://localhost:5173. Restarting the server resets the data.
Demo accounts and their password are in the [README](../README.md#demo-accounts); the login page fills the email for you.

| # | Who | Do | Say |
|---|---|---|---|
| 1 | — | Show the problem | "IT requests arrive by WhatsApp, calls and walk-ins. They get lost and nobody knows who is handling them." |
| 2 | **Liam** (Staff) | Report issue: *Laptop screen is broken* / *The screen stays blank after it crashed this morning.* | "Staff only type a title and a description. The AI suggests the category." |
| 3 | Liam | Show **My tickets** | "Staff see only their own tickets." |
| 4 | **Maya** (Manager) | On **Needs triage**, open the new ticket, **Confirm Bug**, assign **Aisyah** | "AI suggests, the manager decides, and picks who does it." |
| 5 | **Aisyah** (IT Support) | On **Assigned to me**, open it, **Send reply**: *Please bring it to the IT counter at 3pm.* Then **Start work** and **Resolve** | "Only the assigned person can reply and change the status. It moves one step at a time." |
| 6 | Liam | Open the ticket | "Liam sees the reply and that it is solved." |

## If there is time: the AI fails
Stop the app, then run:

```bash
AI_MODE=fail npm run demo
```

Report a ticket as Liam: it is still saved, as **Uncategorized**. Maya then picks the category.
"A broken AI never stops staff from reporting a problem."

## Likely questions
| Question | Answer |
|---|---|
| Is the AI a real model? | It is a keyword classifier behind an interface (`AiClassifier`), so an LLM can replace it without touching the rest. |
| Which framework? | None on the backend: Java's built-in HTTP server with our own router and JSON code. React on the frontend. |
| Where is the data? | In memory for this MVP. The repository layer lets a database replace it. |
| What stops staff calling the API directly? | The service checks the role on every request and returns 403. The tests cover it. |
