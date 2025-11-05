# BITS Whispers - Anonymous Chat Platform

A production-ready, anonymous chat platform designed for students of BITS Goa. The app provides a safe space for **confessions, venting, and emotional support** with a strong focus on **simplicity, privacy, and trust**.

---

## 🚀 Features
- **Anonymous Posting** – Ephemeral usernames, no sign-up, no personal data collection
- **Real-time Chat** – Instant message updates across all channels
- **Multi-Channel Support**:
  - General (campus-wide discussions)
  - Confessions (venting & secrets)
  - Support (emotional/mental health support)
  - Location-based channels (Food outlets, Lecture halls, etc.)
- **Advanced Spam Protection**:
  - Message validation (length, repetition, line breaks)
  - Rate limiting with persistent cooldowns
  - Honeypot bot detection
  - Client-side and server-side validation
- **Message Features**:
  - Reply to messages
  - Report inappropriate content
  - Pagination (25 messages per load)
  - Auto-scroll to latest messages
- **Privacy & Security**:
  - No personal identifiers stored
  - Session-based authentication
  - Row Level Security (RLS) policies
  - Single unified database for all channels

---

## 🛠️ Tech Stack
- **Frontend:** React 18 + TypeScript + Vite
- **UI Components:** Radix UI + Tailwind CSS
- **Database:** Supabase PostgreSQL
- **Real-time:** Supabase Realtime subscriptions
- **Authentication:** Session-based (no external auth required)
- **Storage:** PostgreSQL with Supabase

---

## 📦 Installation

```bash
npm install
```

## 🔧 Setup

1. **Copy environment variables template:**
   ```bash
   cp .env.example .env
   ```

2. **Fill in your Supabase credentials:**
   - Go to [Supabase Dashboard](https://app.supabase.com)
   - Navigate to your project → Settings → API
   - Copy your Project URL and anon key
   - Paste them into `.env`

3. **Set up Supabase database:**
   - Create tables: `messages` and `username_reservations`
   - Enable Row Level Security (RLS)
   - Create RLS policies for public access
   - Enable Realtime for `messages` table
   - See detailed instructions in the project documentation

## 🏃 Development

```bash
npm run dev
```

## 🏗️ Build

```bash
npm run build
```

## 🔒 Security Notes

- **Never commit `.env` file** - it's already in `.gitignore`
- The `anon` key is safe to expose (designed for client-side use)
- Database security relies on Row Level Security (RLS) policies
- Always keep your `service_role` key secret (never use in client code)

## 📂 Project Structure
