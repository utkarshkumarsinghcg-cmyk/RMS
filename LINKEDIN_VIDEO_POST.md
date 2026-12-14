🎥 Watch a full live demo of the Omnichannel Restaurant Operating System (RMS + KDS) I built from scratch!

In this video, you'll see how a Customer QR Menu, Waiter Floor App, Kitchen Display System, and Manager Dashboard work together in real time—with zero paper tickets.

Most restaurant software is disconnected:
❌ Waiters check in without proof they're on the floor
❌ Paper KOTs get lost or soaked in oil during rush hours
❌ Anonymous QR menus lead to fake prank orders
❌ Dark-mode kitchen screens glare under bright overhead lights
❌ Floating-point math causes billing & tax rounding drift

Here is how our platform solves it — step by step in the demo 👇

1️⃣ Waiter Handheld App (React Native / Expo SDK 58 / Web)
• Shift Verified Gate: Waiters capture a photo + GPS coordinates & timestamp before starting duty
• Interactive Live Floor Plan: Color-coded tables (Free, Occupied, Bill Requested) across zones (T-01 to T-08)
• Instant KOT firing & cross-platform sign-out

2️⃣ Contactless Customer QR Portal (Next.js 15)
• Scan tabletop QR code -> Mandatory phone number check blocks prank orders
• Rich photo menu cards ("ORDER | Table T-02") with dietary badges & prep times
• One-tap "CALL STAFF" button, live order ETA tracker, UPI QR checkout & waiting mini-game

3️⃣ Commercial Kitchen Display System - KDS (Next.js 15)
• High-contrast pure white theme engineered for bright commercial kitchens
• Zero-login wall display with digital mm:ss timers & audio chimes
• Station filtering (Main Kitchen, Bar & Drinks, Dessert) + item checklists & status buttons

4️⃣ Manager Operations Dashboard
• Live staff attendance cards with punch-in photos, GPS location & assigned work zones
• Manager AI Sidekick assistant & strict integer paise accounting (₹1.00 = 100 paise) for 0% rounding error

🛠️ Tech Stack:
• Web: Next.js 15 (App Router), React 19, Tailwind CSS, Lucide React
• Mobile & Web App: React Native 0.88, Expo SDK 58, Expo Router, Expo ImagePicker, TanStack React Query
• Backend & Realtime: Node.js, Express, Socket.io, MongoDB & Mongoose, Zod, JWT, bcryptjs
• Architecture: pnpm Workspaces Monorepo + TypeScript 5.8 (shared @rms/types, @rms/constants, @rms/validators)

Would love your feedback on the UI/UX and architecture! Which screen in the demo stands out the most to you? Drop your thoughts below 👇

#FullStack #SoftwareEngineering #ReactNative #Nextjs #Nodejs #SocketIO #MongoDB #TypeScript #RestaurantTech #SaaS #Expo #SystemDesign #BuildInPublic
