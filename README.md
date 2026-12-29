# BriefReady

From vague requests to actionable project briefs.

Team Sigma · CodePulse 48 Hackathon · Round 2

[Open the live demo](https://briefready-team-sigma.metricchart16.chatgpt.site) · [Frontend guide](frontend/README.md) · [API handoff](frontend/API.md)

BriefReady helps teams trace requirements back to client messages, explore dependencies, prioritise clarification questions and edit a project brief. The public demo includes three sample projects and a manual editor. Live request analysis requires a configured backend.

## Try the restaurant example

Select **Restaurant website**, inspect a highlighted quotation and compare the booking scenarios in **Dependency graph**. Choose **Apply sample reply** to see readiness move from 4 of 8 decisions confirmed (50%) to 6 of 8 (75%).

## Run locally

Use Node.js 22.19 or later and npm.

```sh
cd frontend
npm ci
npm run dev
```

Run `npm run build` in the frontend directory to create the production files in `frontend/dist`. The [frontend guide](frontend/README.md) covers testing, environment configuration and deployment.

## Hackathon materials

- [Round 1 team proposal](BriefReady_Round1_Team.pdf)
- [G. Karthik Goud’s contribution report](frontend/KARTHIK_CONTRIBUTIONS.md)
- [Round 2 frontend slides](output/pdf/Karthik_Round2.pdf)
- [Round 2 frontend package with production build](output/BriefReady_Round2_Frontend.zip)
