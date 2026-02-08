# 🏥 AI Therapy Platform

A production-ready therapy platform with AI-assisted clinical documentation. Built for safety, compliance, and therapist control.

[![License](https://img.shields.io/badge/license-Proprietary-red.svg)]()
[![NestJS](https://img.shields.io/badge/NestJS-11.0-E0234E?logo=nestjs)]()
[![Next.js](https://img.shields.io/badge/Next.js-16.1.6-000000?logo=next.js)]()
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0-3178C6?logo=typescript)]()

---

## ⚡ Quick Start

```bash
# 1. Clone and install
git clone <your-repo>
cd AIthearpist
npm install

# 2. Set up database
createdb therapy_platform

# 3. Configure environment
cp apps/api/.env.example apps/api/.env
# Edit apps/api/.env (set DATABASE_URL, JWT_SECRET, AI_PROVIDER_KEY)

# 4. Run migrations
cd apps/api
npx prisma migrate dev
npx prisma generate

# 5. Start servers
npm run dev  # Backend on :3000, Frontend on :3001
```

**[→ Full Setup Guide](docs/QUICK_START.md)**

---

## 🎯 Core Features

### For Therapists
- 📝 **AI-Assisted Notes** — Generate session summaries, treatment plans, progress reports
- ✅ **Approval Workflow** — Review and approve every AI output before saving
- 🎛️ **Full Control** — 4-level kill switches (global, region, therapist, client)
- 📊 **Metrics Dashboard** — Track time saved, approval rates, client engagement
- 🔒 **Compliance Built-In** — GDPR, COPPA, HIPAA considerations

### For Clients
- 📊 **Mood Tracking** — Log daily moods and patterns
- 📔 **Journaling** — Private reflection space
- 🏋️ **Exercises** — Therapist-assigned homework
- 🆘 **Crisis Resources** — Region-aware hotlines and support

### For Admins
- 🚨 **Emergency Controls** — One-click AI shutdown at multiple levels
- 📈 **System Metrics** — Real-time usage and performance data
- 🛡️ **Safety Monitoring** — Crisis detection and audit logs
- 🌍 **Multi-Region Support** — US, EU, UK, CA, AU, JP

---

## 🏗️ Architecture

### Technology Stack

**Backend:**
- NestJS 11 — Modular Node.js framework
- PostgreSQL — Relational database
- Prisma ORM — Type-safe database access
- JWT — Authentication

**Frontend:**
- Next.js 16.1.6 — React framework
- TypeScript — Type safety
- Tailwind CSS — Styling
- App Router — Routing

**AI Integration:**
- OpenAI / Anthropic — Configurable providers
- 4 Specialized Agents — Session analysis, treatment planning, progress tracking, safety screening

### Monorepo Structure

```
AIthearpist/
├── apps/
│   ├── api/              # NestJS backend
│   │   ├── src/
│   │   │   ├── modules/  # Core modules (agents, sessions, approvals)
│   │   │   ├── auth/     # Authentication
│   │   │   ├── region/   # Regional compliance
│   │   │   ├── consent/  # Consent management
│   │   │   ├── kill-switch/ # Emergency controls
│   │   │   ├── metrics/  # Analytics
│   │   │   └── beta/     # Beta invites
│   │   └── prisma/       # Database schema
│   └── web/              # Next.js frontend
│       ├── app/
│       │   ├── therapist/  # Therapist dashboard
│       │   ├── client/     # Client portal
│       │   └── admin/      # Admin controls
│       └── components/
├── packages/
│   └── shared/           # Shared types and utilities
├── docs/                 # Documentation
└── scripts/              # Deployment scripts
```

**[→ Full System Overview](docs/SYSTEM_OVERVIEW.md)**

---

## 🔐 Security & Compliance

### Security Features
- ✅ HTTPS enforcement in production
- ✅ Rate limiting (100 regular, 20 AI requests per 15 min)
- ✅ Security headers (CSP, HSTS, XSS protection)
- ✅ Password hashing (bcrypt)
- ✅ JWT authentication with role-based access control
- ✅ Audit logging for all AI actions

### Compliance
- 🇪🇺 **GDPR** (EU) — Data export, right to erasure, explicit consent
- 🇺🇸 **COPPA** (US) — Parental consent for users <13
- 🇨🇦 **PIPEDA** (CA) — Breach notification
- 🇦🇺 **APPs** (AU) — Privacy principles
- 🏥 **HIPAA** Considerations — Audit trails, access controls, encryption

---

## 🛡️ Safety & Control

### 4-Level Kill Switches

Emergency AI shutdown at multiple granularity levels:

1. **Global** — Entire platform
   - `GLOBAL_AI_ENABLED=false`
   - Nuclear option for critical issues

2. **Region** — Specific region (e.g., EU)
   - `DISABLED_REGIONS=EU,UK`
   - For compliance or regional issues

3. **Therapist** — Individual therapist
   - AI mode: `disabled` / `assist` / `full`
   - Self-controlled by therapist

4. **Client** — Specific client
   - `client.aiAllowed = false`
   - Per-client AI toggle

**Any level OFF → AI disabled for that scope**

### Human-in-the-Loop Design

- ✅ AI suggests, therapist decides
- ✅ Nothing auto-saves without approval
- ✅ Every AI output is labeled
- ✅ Safety flags escalate to therapist
- ✅ Users can opt out without penalty

**[→ Admin Dashboard Guide](docs/ADMIN_DASHBOARD.md)**

---

## 📊 Metrics & Analytics

### Therapist Metrics
- Sessions completed
- AI drafts generated / approved / rejected / edited
- Approval rate (target: >70%)
- Average review time
- Estimated time saved (10 min per approved draft)

### Client Metrics
- Mood logs submitted
- Journal entries created
- Exercises completed
- AI engagement count
- Dropoff risk (low / medium / high)

### System Metrics
- Total/active therapists and clients
- Global AI approval rate
- Average session duration
- Active regions

**Access:** `/admin/dashboard`

---

## 🚀 MVP Launch Process

### Pre-Launch Checklist

```bash
# Run automated validation
./scripts/launch-checklist.sh
```

Validates:
- ✅ Environment variables
- ✅ Security configuration
- ✅ Feature flags
- ✅ Database setup
- ✅ Red lines compliance

### Beta Onboarding

1. **Invite 5-10 Therapists** (handpicked)
   ```bash
   POST /beta/invite/therapist
   {"email": "therapist@example.com"}
   ```

2. **One-on-One Onboarding** (30 min per therapist)
   - Explain AI labeling
   - Demo approval workflow
   - Show kill switches
   - Set expectations

3. **Weekly Check-Ins** (15 min)
   - Review metrics
   - Gather feedback
   - Adjust AI behavior

4. **Clients Invited by Therapists** (no public signup)
   ```bash
   POST /beta/invite/client
   {"email": "client@example.com"}
   ```

**[→ Full Launch Guide](docs/MVP_LAUNCH_GUIDE.md)**

---

## 🚫 Red Lines (Never Cross)

1. **No AI Diagnosis**
   - AI describes, doesn't diagnose
   - No "you have X disorder" language

2. **No Auto-Save**
   - Every AI output requires explicit approval
   - Audit trail for every save

3. **Everything Labeled**
   - "✨ AI-Assisted" visible everywhere
   - No hidden AI usage

4. **Safety = Human Review**
   - Crisis flags go to therapist
   - AI cannot block clients

5. **Explicit Consent**
   - Users know when AI is used
   - Can opt out without penalty

---

## 📖 Documentation

- **[Quick Start Guide](docs/QUICK_START.md)** — Get running in 10 minutes
- **[System Overview](docs/SYSTEM_OVERVIEW.md)** — Complete architecture reference
- **[MVP Launch Guide](docs/MVP_LAUNCH_GUIDE.md)** — Beta launch checklist
- **[Admin Dashboard Guide](docs/ADMIN_DASHBOARD.md)** — Control center usage

---

## 🛠️ Development

### Commands

```bash
# Install dependencies
npm install

# Run backend (port 3000)
cd apps/api
npm run dev

# Run frontend (port 3001)
cd apps/web
npm run dev

# Database migrations
cd apps/api
npx prisma migrate dev

# Prisma Studio (database GUI)
npx prisma studio

# Launch validation
./scripts/launch-checklist.sh
```

### Testing

```bash
# Test kill switches
curl -X POST http://localhost:3000/kill-switch/global/disable \
  -H "Authorization: Bearer $JWT" \
  -d '{"reason": "Testing"}'

# Test metrics
curl http://localhost:3000/metrics/system?period=week \
  -H "Authorization: Bearer $JWT"

# Test beta invite
curl -X POST http://localhost:3000/beta/invite/therapist \
  -H "Authorization: Bearer $JWT" \
  -d '{"email": "test@example.com"}'
```

---

## 🌍 Supported Regions

- 🇺🇸 **US** — United States
- 🇪🇺 **EU** — European Union (GDPR compliant)
- 🇬🇧 **UK** — United Kingdom
- 🇨🇦 **CA** — Canada (PIPEDA compliant)
- 🇦🇺 **AU** — Australia (APPs compliant)
- 🇯🇵 **JP** — Japan

Each region has:
- Specific consent requirements
- Localized crisis resources
- Tailored AI behavior
- Feature flags (parental consent, recording, etc.)

**Configuration:** `apps/api/config/regions/`

---

## 📦 Environment Variables

### Required

```bash
DATABASE_URL="postgresql://..."
JWT_SECRET="random-64-char-string"
AI_PROVIDER="openai"  # or "anthropic"
AI_PROVIDER_KEY="sk-..."
FRONTEND_URL="http://localhost:3001"
CORS_ORIGIN="http://localhost:3001"
```

### Optional

```bash
BETA_MODE="true"  # Invite-only access
GLOBAL_AI_ENABLED="true"  # Master kill switch
DISABLED_REGIONS=""  # e.g., "EU,UK"
RATE_LIMIT_MAX_REQUESTS="100"
RATE_LIMIT_AI_MAX_REQUESTS="20"
```

**Templates:**
- Development: `apps/api/.env.example`
- Production: `apps/api/.env.production.example`

---

## 🎯 Roadmap

### Phase 1: MVP (Current)
- ✅ Core AI agents (4 types)
- ✅ Approval workflow
- ✅ Kill switches (4 levels)
- ✅ Metrics tracking
- ✅ Multi-region support
- ✅ Beta invite system
- ✅ Admin dashboard

### Phase 2: Post-Beta
- [ ] Video session integration
- [ ] Voice transcription
- [ ] Mobile app (iOS/Android)
- [ ] Insurance billing
- [ ] Advanced analytics
- [ ] Multi-language support

### Phase 3: Scale
- [ ] Kubernetes deployment
- [ ] Redis caching
- [ ] Message queue
- [ ] CDN integration
- [ ] Real-time collaboration

---

## 📄 License

Proprietary — All rights reserved

---

## 🤝 Support

- **Documentation:** [docs/](docs/)
- **Email:** support@yourplatform.com
- **Security:** security@yourplatform.com

---

## ⚠️ Important Notes

### This is a BETA

- Expect bugs and issues
- Focus on learning, not perfection
- Gather feedback from therapists
- Iterate based on real usage

### Feature Freeze

- NO new features during beta
- Fix bugs only
- Improve existing features based on feedback
- Maintain focus on core workflow

### Success Metrics

- Therapists use AI 3+ times per week
- AI approval rate >70%
- Zero safety incidents
- Positive therapist feedback

---

**Built with ❤️ for therapists who want to spend more time with clients and less time on paperwork.**

🚀 **[Get Started](docs/QUICK_START.md)**
