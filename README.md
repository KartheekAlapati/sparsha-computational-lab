# SPARSHA — Experience beyond sight.

**SPARSHA** is an India-wide accessible sensory computing platform that enables blind and low-vision people to independently explore spatial information—scenes, geometric shapes, boundaries, and spatial relationships—through voice, directional Web Audio, and accessible keyboard/touch interaction.

Built for the **Scaler × Wispr Flow India Runs on Voice Hackathon**.

> **Important Scope Notice**: SPARSHA is designed for exploring digital spatial information (2D normalized scene models and geometric canvases). It is **not** a real-world obstacle avoidance, navigation, or personal safety device, and does not claim to restore eyesight or measure physical depth.

---

## Core Experiences

1. **Explore a Scene**: Navigate 5 curated, richly annotated spatial scenes (*Living Room*, *Geometric Composition*, *Classroom Arrangement*, *Simple Architectural Floor Plan*, *Everyday Object Arrangement*) via voice, keyboard, or touch. Ask *"What is in this scene?"*, *"Take me to the table"*, *"What is to its left?"*, *"Explore the boundary"*, or *"What is above it?"*.
2. **Experience Shapes**: Explore circles, rectangles, triangles, and curved arches; trace boundaries and detect corners; compare relative sizes; move and rotate shapes with real geometric calculations.
3. **Spatial Discovery**: Guided spatial reasoning challenges (e.g., *"Find the object located above the circle and to the right of the rectangle"*) verified against actual scene coordinates.

---

## Quick Start (Zero API Keys Required)

### Docker Compose (Recommended)

```bash
docker compose up --build
```

Open **http://localhost:8080** in Google Chrome or Microsoft Edge. Health check: `http://localhost:8080/health`.

### Local Development

```bash
npm install
npm run dev
```

Open **http://localhost:5173**.

---

## Testing

```bash
npm run typecheck   # TypeScript strict check
npm test            # Vitest geometry & voice exploration suite
npm run test:e2e    # Playwright E2E + axe-core WCAG 2.2 AA audit
```

See [docs/TEST-RESULTS.md](docs/TEST-RESULTS.md) and [docs/USER-TESTING.md](docs/USER-TESTING.md) for verified automated checks and pending human microphone/NVDA testing.

---

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Accessibility](docs/ACCESSIBILITY.md)
- [Supported Voice Commands](docs/VOICE-COMMANDS.md)
- [Dependencies, Privacy & Risks](docs/DEPENDENCIES-AND-RISKS.md)
- [Manual & NVDA Testing Protocol](docs/USER-TESTING.md)
- [Test Results](docs/TEST-RESULTS.md)
- [3-Minute Demo Script](docs/DEMO-SCRIPT.md)
- [Pitch Deck Content](docs/PITCH-DECK-CONTENT.md)
- [Pitch Deck PDF](docs/SPARSHA-Pitch-Deck.pdf)
