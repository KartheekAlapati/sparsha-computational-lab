# SPARSHA — 3-Minute Demo Script

**Target Duration**: 2 minutes 45 seconds

## 0:00 – 0:30 | Problem & Core Principle
- "In India, hundreds of thousands of blind and low-vision students study computer science, yet data structures and algorithms are taught almost exclusively through silent visual diagrams."
- "SPARSHA is an eyes-free computational laboratory. Every algorithm runs on a deterministic TypeScript engine—no AI guesses the answer—while voice, stereo audio cues, and screen-reader-safe feedback let students build, predict, and debug algorithms independently."

## 0:30 – 1:15 | Live BST Creation & Eyes-Free Mode
- Activate **Eyes-Free Mode (`Alt+E`)** so visual diagrams are hidden.
- Speak (or dictate via Wispr Flow): `"Open tree laboratory."` → App responds: *"Binary search tree laboratory opened. Tell me the values."*
- Speak: `"Create a tree with fifty, thirty, seventy, twenty, forty, sixty and eighty."` → App asks: *"I heard 7 values: 50, 30, 70, 20, 40, 60, and 80. Confirm?"*
- Say: `"Confirm."` → Tree is constructed deterministically.

## 1:15 – 2:10 | Step-by-Step Search, Prediction & Audio Cues
- Speak: `"Search for forty, one step at a time."` → *"Currently at 50. Is 40 smaller or greater?"*
- Intentionally predict wrong: `"Greater."` → App plays a gentle warning tone and explains why 40 is smaller than 50 without corrupting the tree.
- Predict `"Smaller."` → Left-channel audio cue plays; moves to 30.
- Predict `"Greater."` → Found chime plays; announces *"Found 40! Search path: 50, 30, 40. Total comparisons: 3."*

## 2:10 – 2:45 | Indian-Language Mixed Speech, Undo & Architecture
- Speak mixed Telugu-English: `"Oka step venakki vellu."` → Reverses the step deterministically.
- Briefly show **Sorting Lab** (`"Array lo five, two, four, one pettu"`), **Guided Sensory Tutorial**, and **Mono / Screen Reader Mode**.
- "Zero API keys, runs locally via `docker compose up`, and works with both browser speech and Wispr Flow."
