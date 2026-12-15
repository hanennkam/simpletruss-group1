# Demo script (about 5 minutes)

Before you start: `npm run demo`, open http://localhost:5173. The demo puts the sample tickets back every time it starts.
Demo accounts and their password are in the [README](../README.md#demo-accounts); the login page fills the email for you.

| # | Who | Do | Say |
|---|---|---|---|
| 1 | — | Show the problem | "IT requests arrive by WhatsApp, calls and walk-ins. They get lost and nobody knows who is handling them." |
| 2 | **Liam** (Staff) | **Submit ticket**: *Laptop screen is broken* / *The screen stays blank after it crashed this morning.* Pause so **AI suggestion** shows | "Staff only type a title and a description. The AI suggests the type while they type." |
| 3 | Liam | **My tickets** (top right) | "Staff see only their own tickets." |
| 4 | **Maya** (Manager) | Click **Needs triage**, open the new ticket, **Confirm Bug**, choose **Aisyah**, **Assign** | "The AI suggests, the manager decides and picks who does it." |
| 5 | Maya | **AI Summary** (top right) | "The manager sees what is coming in and who is busy." |
| 6 | **Aisyah** (IT Support) | Open the ticket. Under **Progress update** send *Please bring it to the IT counter at 3pm.* Then **Start work** | "Only the assigned person can reply and change the status, one step at a time." |
| 7 | **Liam** | Open the ticket. Under **Reply to IT Support** answer *Thanks, I will be there.* | "Liam sees the reply and can answer back while the ticket is open." |
| 8 | **Aisyah** | Open the ticket, read Liam's answer, **Mark completed** | "Once it is completed, the ticket is locked." |

On any ticket list, the two buttons next to the tabs switch between **table** and **card** view.

To switch person: click the name at the top right, then **Log out**. The sun/moon button switches light and dark.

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
| Where is the data? | In a MySQL database called `smartdesk`: users, tickets, categories and replies, linked by foreign keys. |
| What stops staff calling the API directly? | The service checks the role on every request and returns 403. The tests cover it. |
