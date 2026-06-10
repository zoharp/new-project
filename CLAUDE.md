# Cold Call Guide Tool

**Version:** 0.2.0  
**Status:** In Development (Phase 3: Complete — Admin Panel, Decision Tree, Narration)  
**Timeline:** 10 business days (2 weeks)  
**Team:** 1 Full-Stack Engineer  
**Repository:** https://github.com/zoharp/cold-call

---

## Project Overview

Interactive web-based cold call script guide for Orcanos sales reps. Helps navigate the 7-step founder cold call script, manage objection handling, and track call outcomes.

**Stack:** React 18 + Vite + Supabase + Tailwind CSS  
**Hosting:** Vercel (frontend) + Supabase (backend)  
**Auth:** Supabase Email/Password  
**TTS:** ElevenLabs (professional narration)

---

## Current Status — Phase 3: Complete ✅

### All Features Implemented ✅

1. **Design Phase** ✅
   - ✅ Specification created (call_guide_spec.md)
   - ✅ Spec reviewed and approved (spec-review.md)
   - ✅ Implementation plan created (implementation-plan.md)
   - ✅ Plan validated (implementation-plan-review.md)
   - ✅ PDF scripts integrated (QA_Manager_Cold_Call_Scripts_Covaris.pdf)

2. **Infrastructure** ✅
   - ✅ Project scaffolded (Vite + React + Tailwind)
   - ✅ Supabase client configured
   - ✅ Git repository initialized
   - ✅ .env created with Supabase + ElevenLabs credentials

3. **Core Components** ✅
   - ✅ AuthContext (user state management)
   - ✅ CallContext (call state management)
   - ✅ useAuth hook (login/signup/logout)
   - ✅ useScripts hook (load scripts & handlers)
   - ✅ useCall hook (CRUD operations on calls)
   - ✅ ProtectedRoute component
   - ✅ Header component with Admin link
   - ✅ LoginForm & SignupForm components
   - ✅ Home page with prospect/company name capture
   - ✅ App.jsx with all routes
   - ✅ Tailwind CSS configuration

4. **Call Screen Components** ✅
   - ✅ CallScreen (main call interface with navigation + sidebar context)
   - ✅ ScriptDisplay (renders script, delivery tips, narration button with stop control)
   - ✅ Drawer (sidebar for help tips & resistance handlers)
   - ✅ BranchingScreen (Path A/B selection at Step 4)
   - ✅ PostCallCapture (end-of-call form with validation)
   - ✅ DecisionScreen (dynamic branching with step_options)

5. **Dashboard Components** ✅
   - ✅ Dashboard (metrics display)
   - ✅ MetricsCard (KPI cards)
   - ✅ CallHistory (call records table)
   - ✅ CallDetailModal (view/edit/delete calls)

6. **Admin Panel** ✅
   - ✅ AdminPage (manage scripts, options, handlers, narration)
   - ✅ EditScriptModal (edit step content, tips, timers)
   - ✅ EditOptionModal (edit step decision options)
   - ✅ CreateOptionModal (create new step options with branching)
   - ✅ EditHandlerModal (edit resistance handler responses)
   - ✅ Dynamic Voice Selector (loads voices from ElevenLabs API)
   - ✅ Narration buttons with individual state management
   - ✅ Live database updates

7. **Database** ✅
   - ✅ Schema: 5 tables (users, calls, call_scripts, resistance_handlers, step_options)
   - ✅ RLS policies for security
   - ✅ Indexes for performance
   - ✅ Seed data (7 scripts + 3 handlers from PDF)
   - ✅ Decision tree support (step_options)

8. **Pages** ✅
   - ✅ LoginPage (authentication)
   - ✅ Home (start call with prospect/company)
   - ✅ CallPage (main call interface)
   - ✅ DashboardPage (call analytics)
   - ✅ AdminPage (configuration & narration)

### Phase 3 Highlights ✅

- ✅ **Decision Tree System** — Flexible branching with step_options table
- ✅ **Dynamic Step Options** — Any step can have multiple options converging to same/different steps
- ✅ **Admin Option Management** — Create, edit, delete step options in-app
- ✅ **ElevenLabs TTS Integration** — Professional narration
- ✅ **Dynamic Voice Selector** — All available voices loaded from ElevenLabs API
- ✅ **Narration in App** — 🔊 button in admin and during calls with proper stop control
- ✅ **Individual Button States** — Only active voice button shows ⏹️, others show 🔊
- ✅ **Side Context Sidebar** — Previous/Next steps with full script text
- ✅ **Natural Text Wrapping** — Scripts display with proper formatting
- ✅ **7-Step Cold Call Flow** — Complete from introduction to close

---

## Admin Panel Features

The Admin Panel (`/admin`) allows editing all scripts, options, handlers, and configuring narration in real-time.

### Voice Selection
- Dynamic dropdown showing all ElevenLabs voices
- Select any voice to use for narration
- Only the active voice button shows stop icon
- Settings saved to localStorage

### Edit Scripts
- View all 7 call steps
- Edit: title, goal, script text, delivery tip, timers
- Changes saved immediately to database

### Manage Step Options
- View options for each step
- Create new options with label, content, next step
- Edit existing options
- Delete options
- Options can converge to same next step (decision tree)

### Edit Resistance Handlers
- View 3 resistance handler templates
- Edit: title and response text
- Changes saved immediately

---

## Key Design Decisions

1. **State Management:** React Context (simple, effective)
2. **Database:** Supabase PostgreSQL with RLS for security
3. **Auth:** Supabase email/password
4. **Styling:** Tailwind CSS (utility-first)
5. **Routing:** React Router v6
6. **TTS:** ElevenLabs API (professional quality)
7. **Branching:** Flexible decision tree via step_options table
8. **Error Handling:** Try/catch + user feedback

---

## Environment Variables

Create `.env` file with:
```
# Supabase
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key

# ElevenLabs
VITE_ELEVENLABS_API_KEY=sk_your-api-key
```

---

## Documentation Files

- `CLAUDE.md` — This file (project overview)
- `SCHEMA.md` — Database schema documentation
- `ARCHITECTURE.md` — System architecture & components
- `SECURITY.md` — Security guidelines & RLS policies
- `DEPLOYMENT.md` — Deployment to Vercel
- `TESTING.md` — Testing strategy
- `/design/call_guide_spec.md` — Original specification
- `/design/database-setup.md` — Executable SQL

---

## Quick Start

### 1. Install dependencies
```bash
npm install
```

### 2. Create .env file
```bash
cp .env.example .env
# Add Supabase and ElevenLabs credentials
```

### 3. Setup database in Supabase
```bash
# Copy SQL from /design/database-setup.md
# Run in Supabase SQL editor
```

### 4. Start dev server
```bash
npm run dev
# Open http://localhost:3000
```

### 5. Build for production
```bash
npm run build
```

---

## Next Steps

- [x] Phase 3: Admin Panel + Decision Tree + Narration ✅ COMPLETE
- [ ] Phase 4: Code review & polish
- [ ] Phase 5: Automated tests
- [ ] Phase 6: Vercel deployment
- [ ] Phase 7: QA & launch

---

## Project Structure

```
cold-call/
├── src/
│   ├── components/
│   │   ├── Auth/ (LoginForm, SignupForm)
│   │   ├── Call/ (CallScreen, ScriptDisplay, Drawer, BranchingScreen, PostCallCapture, DecisionScreen)
│   │   ├── Dashboard/ (Dashboard, MetricsCard, CallHistory, CallDetailModal)
│   │   └── Layout/ (Header, ProtectedRoute)
│   ├── context/ (AuthContext, CallContext)
│   ├── hooks/ (useAuth, useCall, useScripts)
│   ├── lib/ (supabase.js)
│   ├── pages/ (LoginPage, Home, CallPage, DashboardPage, AdminPage)
│   ├── App.jsx
│   ├── main.jsx
│   └── index.css
├── supabase/
│   └── functions/
│       └── tts/ (disabled - using client-side ElevenLabs)
├── design/
│   ├── call_guide_spec.md
│   ├── implementation-plan.md
│   └── database-setup.md
├── .env.example
├── package.json
├── vite.config.js
├── tailwind.config.js
├── index.html
├── CLAUDE.md
├── SCHEMA.md
├── ARCHITECTURE.md
├── SECURITY.md
├── DEPLOYMENT.md
└── TESTING.md
```

---

## Version History

### v0.2.0 (Current)
- ✅ Decision tree system with step_options
- ✅ Admin panel for full configuration
- ✅ ElevenLabs TTS integration
- ✅ Dynamic voice selector
- ✅ All 7 steps complete

### v0.1.0 (Initial)
- Core components and auth
- Database setup
- Basic call flow

---

**Last Updated:** 2026-06-09  
**Project Lead:** Claude AI  
**Repository:** https://github.com/zoharp/cold-call
