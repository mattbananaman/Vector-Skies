# ✈️ Vector Skies

Welcome to **Vector Skies** — a 3D airplane & fighter jet game you can play right in your web browser on **PC, Mac, Phone, or iPad**!

Pick your favorite plane from **6 countries** and **5 tiers** — from classic World War II propeller planes to super-fast stealth jets — customize it with cool stickers in the Hangar, pick your difficulty (or **Flight Mode** to test planes freely), and take to the skies!

---

## 🎮 How to Play

### Play Online (PC, Phone & iPad!)
Open the game right in Safari, Chrome, or Edge:
👉 **https://mattbananaman.github.io/Vector-Skies/**

### Play on Your Computer
1. Download or open the `Vector Skies` folder.
2. Double-click **`index.html`** to open it in your browser.
3. Click **Play**, choose a mode, and fly!

---

## 🏆 Game Modes

Press **PLAY** on the main menu to choose how you want to fly:

- **🟢 Easy** — Relaxed enemy pilots, fewer tanks & AA guns (great for beginners!).
- **🔵 Normal** — Balanced dogfights and moderate ground defenses.
- **🟡 Hard** — Smarter Ace pilots, more enemies, and heavier tanks & AA guns.
- **🔴 Insane** — Pure chaos! Huge enemy waves, relentless missiles, and AA everywhere!
- **☁️ Flight Mode** — Free flight to test out any plane peacefully — **no enemies, tanks, or AA guns**!

---

## 📱 Phone & iPad Touch Controls

Playing on a phone or iPad? Touch controls appear **automatically** when you start flying (and you can switch them between **Auto / Always On / Off** anytime in **Settings → Controls**):

| Touch Control | What It Does |
| :--- | :--- |
| **Drag anywhere on screen** | Steer your plane smoothly |
| **Hold `ATTACK`** *(bottom-right)* | Fire your plane's guns |
| **Tap `MISSILE` twice** *(next to Attack)* | **1st tap** selects missiles · **2nd tap** shoots! |
| **Left Throttle Bar (`0%` – `WEP`)** | Slide up/down to control speed & Afterburner (**WEP**) |
| **`GEAR` / `FLAPS` / `FLARES` / `EJECT` / `PAUSE`** *(top-center)* | Quick one-tap flight buttons |

---

## 🖥️ Computer Controls (Keyboard & Mouse)

*(You can also check these anytime in-game under **Settings → Controls**!)*

| Key / Button | What It Does |
| :--- | :--- |
| **Mouse** (or **Arrow Keys**) | Steer your plane up, down, left, and right |
| **Left Click** | Fire guns *(don't hold too long or they overheat!)* |
| **Space** | Fire a homing missile *(wait for the box to flash red!)* |
| **1** / **2** | Switch between **Guns (1)** and **Missiles (2)** |
| **W** / **S** | Speed up (Afterburner!) / Slow down & Brake |
| **A** / **D** | Roll left and right |
| **X** | Pop **Flares & Chaff** to dodge incoming missiles |
| **Z** | Zoom in for a closer look |
| **C** | Hold to look around your plane |
| **F** | Toggle **Flaps** *(great for smooth landings)* |
| **G** | Put **Landing Gear** up or down |
| **I** | Sweep the wings on the **F-14 Tomcat** *(3 stages!)* |
| **N** | **Missile Cam** — watch your missile fly! |
| **E** | **Eject!** Jump out with a parachute |
| **Pause Button** | Pause the game |

---

## 🛩️ Cool Features

- **45+ Playable Planes across 6 Nations:** Fly for the **USA, Soviet Union, China, Japan, Sweden, and Germany**!
- **5 Tiers of Aircraft:**
  - **Tier 1:** Classic WWII propeller planes (P-51 Mustang, F4U Corsair, Zero, Bf 109, and more!)
  - **Tier 2:** Early jet fighters (F-86 Sabre, MiG-15, and more!)
  - **Tier 3–4:** Supersonic missile jets (F-14 Tomcat, F-4 Phantom, MiG-21, Viggen, and more!)
  - **Tier 5:** Modern stealth fighters (F-22 Raptor, Su-57 Felon, F-35, J-20, and more!)
- **Live 3D Hangar Main Menu & Paint Shop:** See your equipped plane parked on its landing gear inside the hangar, and customize it with camo, trim colors, and stickers like **Shark Mouth**, **Lightning Bolt**, **Tiger Stripes**, **Invasion Stripes**, or **Su-57 Blue/White Checkered**!
- **Random Maps & Weather:** Every match picks a random map (**Temperate, Desert, Tundra, or City**) and random weather (**Sunny, Sunset, Foggy, Rainy, or Thunderstorm**).
- **Sonic Booms & Water Trails:** Break Mach 1 for a sonic boom cone, or skim over rivers to kick up water spray!
- **Beat Your High Score:** Each plane saves your personal **BEST** score!

---

## 💡 Pro Pilot Tips

1. **Wait for the Red Lock!** Missiles need a moment to lock onto enemy jets and work best from medium-to-long range.
2. **Watch for "MISSILE INCOMING"!** Press **X** (or tap **FLARES** on mobile) and turn sharply to shake off enemy missiles.
3. **Need Repairs?** Fly back to your **Allied Airbase** runway, put your gear down (**G**), slow down, and land to repair and reload!
4. **Forgot Your Landing Gear?** Flying slower than **500 km/h** and staying level lets you pull off a sparking belly landing!
5. **Want to Practice?** Pick **Flight Mode** when pressing Play to test takeoffs, landings, and new planes with no enemies.

---

## 🛠️ Project Structure (For Developers)

Vector Skies uses a modular, SOLID-oriented architecture that runs directly on **GitHub Pages** (zero build step) and also supports optional self-hosting with **SQLite + Nginx**:

- `styles/` — Modular CSS (`base.css`, `menu.css`, `hangar.css`, `mobile.css`)
- `src/config/` — Data-driven difficulty, map, weather, and settings modules
- `src/render/` — Hardware WebGL depth & weathering renderer (`depthRenderer.js`)
- `src/audio/` — Procedural Web Audio engine, SFX & menu soundtrack (`soundEngine.js`)
- `src/input/` — Dedicated mobile/iPad touch controller (`mobileControls.js`)
- `src/services/` — Hybrid high-score service (`localStorage` on GitHub Pages, auto-syncs with `/api/scores` when self-hosted)
- `backend/` — Optional zero-dependency Node.js + SQLite leaderboard API
- `nginx/` — Optional Nginx reverse-proxy & security headers configuration

---

Have fun flying, pilot! 🛫✨
