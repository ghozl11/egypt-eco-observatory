# Project TODO - Egypt Climate & Environmental Ecosystem Observatory

## Completed Features
- [x] Set up Mapbox integration (API key, map component, GL JS styles)
- [x] Create database schema (organizations, public_profiles, private_data)
- [x] Build database query helpers in server/db.ts
- [x] Create tRPC procedures for all features
- [x] Design global theme (violet-to-teal gradient, typography, color palette)
- [x] Build public landing page with hero section, ecosystem stats, and CTAs
- [x] Build interactive Mapbox map as centerpiece with clustered markers
- [x] Implement category-based color coding (5 types) with distinct canvas icons
- [x] Build sidebar panel showing entity details on marker click
- [x] Implement filter and search controls (category, governorate, keyword)
- [x] Build public entity registration form with validation, loading/error/success states
- [x] Implement annual renewal system with expiry dates
- [x] Build admin dashboard (role-gated) with DashboardLayout
- [x] Admin approval workflow (approve/reject pending submissions)
- [x] Admin analytics (total entities, category breakdown, monthly registrations)
- [x] Admin entity management (view/edit/delete listings)
- [x] Automated email notifications (approval, rejection, renewal reminders)
- [x] Write vitest tests for core procedures (12 tests passing)
- [x] Frontend role gating for /admin route
- [x] Category icons: 5 distinct canvas-rendered emoji markers (NGO 🌿 green, Eco-Startup 🚀 blue, Research & Academia 🔬 purple, Government Body 🏛️ amber, Student Activity 🎓 orange)
- [x] Submitter email notifications via Forge Data API (falls back to owner notification)
- [x] Automatic renewal reminder emails via cron/heartbeat scheduled tasks

## Notes
- Map renders correctly in real browsers (verified via MapboxTest page showing tiles)
- Screenshot tool cannot capture WebGL canvas content - blank appearance is a headless capture limitation
- Email system uses Forge Data API to find email services; falls back to owner notifications
- Renewal reminders are automated via Heartbeat scheduled cron jobs

## Migration to GitHub + Cloudflare Pages
- [x] Export project to GitHub repository
- [x] Add Cloudflare Pages build configuration (output directory)
- [x] Deliver GitHub repo link and setup instructions to user

## Cloudflare Workers Migration
- [ ] Create Hono-based Workers API (organizations, registration, admin, renewal)
- [ ] Update wrangler.toml for full Pages + Workers setup
- [ ] Update frontend to call Workers API endpoints
- [ ] Set up GitHub Actions for auto-deployment to Cloudflare
- [ ] Test and deliver deployment instructions

## Cloudflare Workers Migration
- [ ] Create Hono-based Workers API (organizations, registration, admin, renewal)
- [ ] Update wrangler.toml for full Pages + Workers setup
- [ ] Update frontend to call Workers API endpoints
- [ ] Set up GitHub Actions for auto-deployment to Cloudflare
- [ ] Test and deliver deployment instructions
