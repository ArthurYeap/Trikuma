# Trikuma
### Plan smarter. Celebrate better.

Trikuma is an AI-powered event planning assistant designed to make event preparation easier, more organized, and less stressful.

It uses multiple AI agents to help users break down event requirements, create actionable plans, and review potential problems before the event takes place.

## Features

- **AI Event Planning** – Generate structured event plans based on user requirements.
- **Mastermind** – Breaks an event into strategic workstreams and identifies dependencies.
- **Workhorse** – Converts the strategy into schedules, budgets, and preparation checklists.
- **Devil's Advocate** – Reviews the plan, identifies potential risks, and recommends improvements.
- **Event Plan Export** – Download event plans as PDF documents.
- **Event Team & Staffing** – Organize team members, roles, and responsibilities.

## AI Agent Workflow

Trikuma uses a three-agent workflow:

1. Mastermind creates the strategic plan.
2. Workhorse develops the detailed event plan.
3. Devil's Advocate reviews the results and suggests improvements.

The goal is to produce a practical event plan rather than simply generate text.

## Technology Stack

- React
- Node.js
- Google Gemini API
- [Add other technologies confirmed in the project]

## Getting Started

### Prerequisites

- Node.js
- npm
- Google Gemini API key

### Installation

Clone the repository:

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
cd trikuma
```

Install dependencies:

```bash
npm install
```

Configure your environment variables using the provided `.env.example` file.

Start the development server:

```bash
npm run dev
```

*Note: The exact setup instructions may need adjustment after reviewing the exported project.*

## Security Notes

- Never commit API keys, passwords, or private credentials.
- Keep the Gemini API key on the server side.
- This project is still under development. Authentication and user-specific data protection may not yet be implemented.

## Project Status

Developed for the PromptWars x Syntax Squad hackathon, December 2026.

---

**Trikuma — Plan smarter. Celebrate better.**