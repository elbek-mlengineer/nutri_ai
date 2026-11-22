# UX & Design Specification

## 1. Brand Identity & Visual Language: "Modern Food Experience"

Recipe Finder's visual language evokes warmth, natural freshness, culinary craft, and effortless digital utility.

### 1.1 Color Palette & Design Tokens
- **Primary / Natural Green**:
  - Light mode: `#2E7D32` (Sage / Basil Green)
  - Dark mode: `#4CAF50` / `#81C784`
- **Secondary / Warm Cream Background**:
  - Light mode: `#FDFBF7` (Alabaster / Warm Flour Cream)
  - Dark mode: `#121212` (Deep Charcoal)
- **Accent / Terracotta & Culinary Gold**:
  - Warm Amber: `#F59E0B` (Saffron / Zirak)
  - Terracotta: `#E65100` (Clay Tandoor Accent)
- **Neutral Cards & Borders**:
  - Light mode: `#FFFFFF` surface with `#E5E7EB` border and subtle elevation (`shadow-sm`)
  - Dark mode: `#1E1E1E` surface with `#2A2A2A` border

### 1.2 Typography
- Headings: Clean, modern sans-serif with subtle editorial warmth (`Inter` / `Outfit` / `Plus Jakarta Sans`).
- Body: High-legibility grotesque font tuned for recipe quantities and fractions (`Inter`).

---

## 2. Information Architecture & Navigation

### 2.1 The Five Core Consumer Navigation Items
1. **Home**: Welcome hero, quick ingredient jump, popular Uzbek cuisine highlights, popular international dishes, recent activity.
2. **Search**: The centerpiece Hybrid Smart Ingredient Selector, active selection tray, and deterministic matching results.
3. **My Recipes**: Private culinary notebook with 5-stage creation wizard, autosave indicators, and draft lifecycle management.
4. **Favorites**: Bookmarked public recipes with search, sorting, and tag filters.
5. **Profile**: Account management, connected providers (Google/Telegram), active sessions, language toggle, theme toggle, privacy controls.

*Navigation Layouts*:
- **Desktop**: Left fixed sidebar (collapsible or persistent icons + labels) with quick-access notification bell at the top right.
- **Mobile**: Fixed bottom navigation bar with 5 primary touch targets (minimum 44x44px touch area), floating search action.

---

## 3. Key UX Flows & Component Specifications

### 3.1 Hybrid Smart Ingredient Selector
- **Live Search & Transliteration**: Instant debounced search matching Uzbek, Russian, and English ingredient aliases (e.g., typing "piyoz", "luk", or "onion" resolves to the same canonical `onion` chip).
- **Category Browsing**: Visual category tabs (Vegetables, Meats, Dairy, Grains, Herbs & Spices, etc.).
- **Commonly Used Staples**: One-click quick-add chips for high-frequency pantry items (Salt, Onion, Potato, Tomato, Egg, Beef).
- **Selection Tray & Chips**:
  - Selected ingredients appear as removable chips with count badge.
  - "Clear All" action.
  - Prominent "Find Recipes (X ingredients)" action button.

### 3.2 Informative Smart Recipe Cards
- High-quality food photography with graceful blur placeholder.
- **Match Indicator Badge**:
  - `Full Match` (Solid emerald badge: *"Ready to cook!"*).
  - `Partial Match` (Amber badge: *"Missing 1 ingredient"* / *"Missing 2 ingredients"*).
- Missing ingredient chips displayed explicitly on partial match cards (e.g. `Missing: Carrots`).
- Preparation/cooking time with clock icon.
- Difficulty tag (`Easy`, `Medium`, `Hard`).
- Star rating and rating count.
- One-click Favorite heart icon.
- "Not interested" feedback action (hides recipe with instant Undo banner).

### 3.3 Recipe Detail & Dynamic Servings Adjustment
- **Overview Banner**: Title, high-res image, cuisine tag, total time, difficulty, rating.
- **Serving Stepper**: Accessible `[-]` and `[+]` controls adjusting serving count relative to base recipe.
  - Ingredient quantities re-calculate instantly using clean unit formatting (e.g. `400 g` at 4 servings becomes `200 g` at 2 servings; "to taste" remains qualitative).
- **Structured Ingredients List**: Grouped by Primary vs Auxiliary, with clear badges for required vs optional.
- **Action Toolbar**: "Start Cooking" (prominent primary button), Favorite toggle, Share recipe, Report error.

### 3.4 Kitchen-Friendly Cooking Mode
- **Distraction-Free Fullscreen View**: Distracting global navigation is minimized.
- **Large Step Card**: Prominently highlights the current step number with large, high-contrast instruction text readable from 1.5 meters away on a kitchen counter.
- **Step Navigation**: Giant Previous / Next buttons, "Mark Step Done" checkbox with undo capability.
- **Screen Wake Lock**: Toggleable "Keep Screen On" button using the browser Screen Wake Lock API.
- **Integrated Step Timer**:
  - Displays countdown timer linked to step duration.
  - Start / Pause / Reset / +1m / -1m controls.
  - Audio/visual chime when countdown concludes.
- **Cooking Completion Flow**: Celebratory screen, session marked `COMPLETED`, optional 5-star rating, and quick return to catalog.

### 3.5 Step-by-Step Recipe Creation Wizard (My Recipes)
1. **Stage 1 (Basics)**: Title, description, cuisine type, difficulty, prep & cook time, base servings.
2. **Stage 2 (Ingredients)**: Dynamic ingredient row adder (name, quantity, unit, required/optional toggle).
3. **Stage 3 (Cooking Steps)**: Ordered instruction steps with optional step duration.
4. **Stage 4 (Media & Notes)**: Photo upload, chef's secret tips.
5. **Stage 5 (Preview & Finalize)**: Live preview of the recipe card and full detail layout before marking `READY`.
- **Autosave Banner**: Shows "Saved locally", "Saving to server...", or "Saved 2 minutes ago".
