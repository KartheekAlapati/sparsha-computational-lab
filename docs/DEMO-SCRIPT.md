# SPARSHA — 3-Minute YouTube Demonstration Script

**Target Duration**: ~2 minutes 45 seconds

## 0:00 – 0:30 | Vision & Core Problem
- "Conventional image descriptions give blind and low-vision users a flat list of words—'table, chair, window'—without letting them independently explore where objects sit, how they relate, or what their boundaries feel like."
- "SPARSHA—Experience beyond sight—is an interactive nonvisual spatial exploration environment built for India using voice, directional Web Audio, and accessible keyboard or touch exploration."

## 0:30 – 1:20 | Explore a Scene (Voice + Directional Sound)
- On the landing page (*Experience beyond sight*), click **Start exploring** (or say `"Start exploring"`).
- Enable **Eyes-Free Mode (`Alt+E`)** so the visual canvas is replaced by the nonvisual explorer running on the exact same scene model.
- Say: `"What is in this scene?"` → SPARSHA lists the table, chair, window, floor lamp, and rug.
- Say: `"Take me to the table."` → *"Table selected. It is near the centre of the scene."*
- Say: `"What is to its left?"` → Plays a left-panned sound cue and announces: *"A chair is located to the left of the table."*
- Say: `"Explore the boundary."` → Traces the rectangular outline with corner detection pulses.
- Say: `"What is above it?"` → *"A window is located above the table."*

## 1:20 – 2:10 | Experience Shapes & Spatial Discovery
- Switch to **Experience Shapes**: select the Triangle, trace corners, and say `"Rotate 45"` to hear real geometric recalculation.
- Switch to **Spatial Discovery**: *"Find the object located above the circle and to the right of the rectangle."* Navigate to Triangle and say `"Check answer"` → celebratory chime confirms success.

## 2:10 – 2:45 | Error Recovery, Accessibility & Architecture
- Intentionally say an incomplete command like `"Find"` → SPARSHA preserves state and asks which object you want, with keyboard and **Wispr Flow** fallback.
- Highlight Mono Audio Mode, Screen Reader Mode (no duplicate speech), and zero API keys required.
