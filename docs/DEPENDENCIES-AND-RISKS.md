# Dependencies, Browser Object Detection Evaluation, Privacy & Risks

## Runtime Dependencies

- **Production**: `react`, `react-dom` (served as static assets via `nginx:1.27-alpine` in Docker).
- **Zero Backend / Zero Database / Zero Paid APIs**: All spatial geometry, audio synthesis, and voice command compilation run 100% locally in the browser.

## Browser-Based Object Detection Evaluation

We evaluated open-source browser-compatible vision models (e.g., `@tensorflow-models/coco-ssd` ~5–7 MB weights + TF.js runtime; `@huggingface/transformers` DETR ~160 MB):
- **Inference Latency & Mobile**: 300ms–2000ms+ on mobile devices plus external model-weight downloads from CDNs.
- **Accuracy**: Coarse bounding boxes only (80 COCO classes), not accurate segmentation masks or physical depth.
- **Decision**: Rather than shipping slow external model downloads or simulating detections, SPARSHA provides **5 carefully annotated curated spatial scenes** that work offline in Docker with zero API keys and zero fabricated object detections.

## External Service Availability & Browser Compatibility

- **Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`)**: Supported best in Google Chrome and Microsoft Edge on `localhost` or `HTTPS`; routes audio through browser-managed cloud services (requiring internet connectivity).
- **Wispr Flow / External Dictation**: Supported across all browsers via the accessible command input (`#accessible-command-input`).

## Privacy & Safety Disclosures

- No microphone recordings, transcripts, or images are stored on any server.
- SPARSHA explores normalized 2D spatial models and **must not** be used for real-world obstacle avoidance, navigation, or medical/depth claims.
- Mobile vibration support varies by device/browser and cannot reproduce detailed tactile surfaces.

## Estimated Operating Costs

- **Docker / Local**: **\$0 / month**.
- **Static HTTPS Hosting (Vercel)**: **\$0 / month** on free static tier.
