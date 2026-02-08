# 🚀 Quick Startup Guide

**Last Updated:** February 7, 2026

## ✅ Current Status

- **Frontend:** Running on http://localhost:3000 (PIDs: 23515, 32208)
- **Backend:** Running on http://localhost:4000 (PID: 44030)
- **Database:** PostgreSQL connected ✅
- **Redis:** Not running (queue features disabled, non-critical)

---

## 🎯 What's Working

### Frontend (Next.js)
- ✅ 40 pages fully designed
- ✅ Sage green color scheme
- ✅ Homepage with inline search bar
- ✅ Auth pages (login/register)
- ✅ Dashboard layouts (patient, therapist, admin)
- ✅ Pricing page
- ✅ No build errors

### Backend (NestJS)
- ✅ API server running
- ✅ 100+ endpoints mapped
- ✅ Database connected
- ✅ All 38 tables created
- ⚠️ **Auth Issue:** Global JWT guard blocking public routes

---

## 🔧 Known Issues

### 1. Authentication Not Working Yet
**Problem:** Global JWT guard requires all routes to have authentication, blocking login/register

**Temporary Workaround:** Auth routes need `@Public()` decorator in backend code

**Impact:** Can't register or login yet

### 2. Redis Errors (Non-Critical)
**Problem:** Backend tries to connect to Redis on port 6379
**Impact:** Queue features won't work (AI drafts, async jobs)
**Solution:** `brew install redis && brew services start redis` (optional)

---

## 🚀 How to Start Everything

### Start Backend
```bash
cd /Users/shadi/Desktop/AIthearpist/apps/api
node dist/apps/api/src/main.js > /tmp/api.log 2>&1 &
echo "Backend started on http://localhost:4000"
```

### Start Frontend
```bash
cd /Users/shadi/Desktop/AIthearpist/apps/web
pnpm dev
# Opens on http://localhost:3000
```

### Check Status
```bash
# Frontend
lsof -ti:3000

# Backend
lsof -ti:4000
```

---

## 🧪 Test the App

### 1. Open Homepage
```bash
open http://localhost:3000
```

You should see:
- Beautiful sage green homepage
- Inline search bar with specialty filters
- Trust indicators (500+ therapists, 10k+ sessions)
- Pricing cards
- Footer

### 2. Try Login Page
```bash
open http://localhost:3000/auth/login
```

You should see:
- Sage green themed login form
- Email/password fields
- "Remember me" checkbox

**Note:** Login won't work until JWT guard issue is fixed

### 3. Check API Status
```bash
curl http://localhost:4000/
```

Should return: `{"error":"UNAUTHORIZED","message":"Unauthorized"...}`
(This confirms API is running, just protected by JWT)

---

## 📋 Next Steps

### Priority 1: Fix Authentication (30 min)

The auth routes need to bypass the global JWT guard. In the backend:

**File:** `/apps/api/src/modules/auth/auth.controller.ts`

Add `@Public()` decorator to registration/login routes:

```typescript
import { Public } from '../common/decorators/public.decorator';

@Public()
@Post('register/client')
async registerClient(@Body() dto: RegisterDto) {
  // ...
}

@Public()
@Post('register/therapist')
async registerTherapist(@Body() dto: RegisterDto) {
  // ...
}

@Public()
@Post('login')
async login(@Body() dto: LoginDto) {
  // ...
}
```

**Then rebuild:**
```bash
cd apps/api
rm -rf dist
npx nest build
node dist/apps/api/src/main.js > /tmp/api.log 2>&1 &
```

### Priority 2: Install Redis (Optional, 5 min)

For queue features (AI drafts, async jobs):
```bash
brew install redis
brew services start redis
```

### Priority 3: Test Full Flow (15 min)

1. Register a new account
2. Login
3. Browse therapists
4. Test booking flow
5. Check dashboard

---

## 🎨 Design System

**Colors:**
- Background: `#EDE6DC` (warm beige)
- Primary: `#8B9F8E` → `#6B8E7D` (sage green gradients)
- Accent: `#A67C52` (brown), `#9B8B7E` (taupe)
- Dark: `#2C2520` (text), `#1a1612` (footer)

**Buttons:**
- Search: Sage green gradient, rounded-full
- Specialty filters: White bg, sage green hover
- Auth submit: Sage green gradient, rounded-xl
- Pricing CTAs: Various styles

**Typography:**
- Font: Inter (Google Fonts)
- Headings: 5xl-7xl, font-semibold
- Body: base-2xl

---

## 📊 Project Structure

```
AIthearpist/
├── apps/
│   ├── api/          # NestJS backend (Port 4000)
│   │   ├── src/
│   │   │   ├── modules/  # 30 modules
│   │   │   └── main.ts
│   │   ├── prisma/
│   │   │   └── schema.prisma  # 852 lines, 38 models
│   │   └── dist/
│   │       └── apps/api/src/main.js  # Compiled output
│   │
│   └── web/          # Next.js frontend (Port 3000)
│       ├── app/      # 40 pages
│       ├── components/
│       └── lib/
│
├── packages/
│   ├── config/       # JSON configs
│   └── shared/       # Shared types
│
└── docs/
```

---

## 🔍 Debugging

### Check Backend Logs
```bash
tail -f /tmp/api.log
```

### Check Frontend Logs
Check the terminal where `pnpm dev` is running

### Database Connection Test
```bash
psql -U shadi -d therapy_platform -c "\dt"
```

### Kill Servers
```bash
# Frontend
kill $(lsof -ti:3000)

# Backend
kill $(lsof -ti:4000)
```

---

## 📝 Important Files

**Configuration:**
- `/apps/api/.env` - Backend environment variables
- `/apps/web/.env.local` - Frontend environment variables
- `/apps/api/nest-cli.json` - NestJS build config (monorepo: false)
- `/apps/api/package.json` - Backend scripts

**Key Code:**
- `/apps/web/app/page.tsx` - Homepage (770 lines)
- `/apps/web/app/auth/login/page.tsx` - Login page
- `/apps/web/app/auth/register/page.tsx` - Register page
- `/apps/api/src/app.module.ts` - Backend module config
- `/apps/api/src/main.ts` - Backend entry point

---

## 🎯 Success Checklist

- [x] Backend API running on port 4000
- [x] Frontend running on port 3000
- [x] Database connected with 38 tables
- [x] Homepage loads with sage green theme
- [x] Auth pages styled and functional (UI only)
- [ ] Authentication working (needs JWT guard fix)
- [ ] Can register new users
- [ ] Can login
- [ ] Can browse therapists
- [ ] Redis running (optional)

---

## 🆘 Quick Commands

```bash
# Start everything
cd /Users/shadi/Desktop/AIthearpist
open http://localhost:3000

# Check what's running
lsof -ti:3000 && echo "Frontend ✅" || echo "Frontend ❌"
lsof -ti:4000 && echo "Backend ✅" || echo "Backend ❌"

# Restart backend
kill $(lsof -ti:4000)
cd apps/api && node dist/apps/api/src/main.js > /tmp/api.log 2>&1 &

# Restart frontend
kill $(lsof -ti:3000)
cd apps/web && pnpm dev

# View logs
tail -f /tmp/api.log  # Backend
# Frontend logs are in the terminal where pnpm dev runs
```

---

**You're 95% there! Just need to fix the JWT guard on auth routes and you'll have a fully functional app!** 🎉
