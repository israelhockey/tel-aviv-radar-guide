# Project rules

- Keep bilingual address parsing and street ranking in `src/lib/live/addressMatching.ts`, shared by city address lookup; normalize user input against official Hebrew/English names independently of UI language.
- Never substitute a street midpoint when a requested house number is unavailable; it would misrepresent nearby construction results.