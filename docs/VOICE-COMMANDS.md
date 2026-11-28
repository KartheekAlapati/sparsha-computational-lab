# Supported Voice Commands (Indian English, Telugu & Mixed)

SPARSHA uses a deterministic, schema-validated voice compiler (`src/compiler/voiceCompiler.ts` and `src/compiler/numberParser.ts`). Ambiguous inputs (e.g., `"forty or fifty"`) trigger clarification instead of silent guessing.

## Spoken Number Support

- **English**: `zero`–`nineteen`, `twenty`–`ninety`, `hundred`, `thousand`, compound numbers (`forty two`, `one hundred twenty`), and digits (`40`, `50`).
- **Telugu (Transliterated)**: `sunna` (0), `okati` (1), `rendu` (2), `mudu` (3), `nalugu` (4), `aidu` (5), `aaru` (6), `edu` (7), `enimidi` (8), `tommidi` (9), `padi` (10), `iravai` (20), `muppai` (30), `nalabhai` (40), `yabhai` (50), `aravai` (60), `debbai` (70), `enabhai` (80), `tombhai` (90), `vanda` (100).
- **Telugu (Unicode)**: `సున్నా`–`తొంభై`, `వంద`, and Telugu digits `౦`–`౯`.

## Command Reference

### Laboratory Navigation & Transport
- `"Open tree laboratory"` / `"Open sorting laboratory"` / `"Open linked list laboratory"`
- `"Confirm"` / `"Avunu"` / `"అవును"`
- `"Cancel"` / `"Vaddu"` / `"వద్దు"`
- `"Undo"` / `"Oka step venakki vellu"` / `"Venakki vellu"`
- `"Redo"` / `"Munduku vellu"`
- `"Next step"`
- `"Repeat"` / `"Repeat cheyyi"` / `"Malli cheppu"`
- `"Pause"` / `"Aapu"`
- `"Restart"`
- `"Help"`

### Binary Search Tree (BST) Laboratory
- `"Create a tree with fifty, thirty, seventy, twenty, forty, sixty and eighty"`
- `"Tree lo forty insert cheyyi"` / `"Insert 40"`
- `"Search for forty, one step at a time"` / `"Search for nalabhai"`
- `"Smaller"` / `"Chinnadi"` / `"Greater"` / `"Peddadi"`
- `"Left side ki vellu"` / `"Left child"` / `"Right child"` / `"Parent"` / `"Root"` / `"Current position"`
- `"Inorder traversal"` / `"Preorder traversal"` / `"Postorder traversal"`

### Sorting Laboratory
- `"Array lo five, two, four, one pettu"`
- `"Bubble sort step by step"` / `"Bubble sort"`
- `"Insertion sort step by step"` / `"Insertion sort"`
- `"Swap"` / `"Marcheyyi"` / `"No swap"` / `"Stay"` / `"Maroddu"`

### Linked List Laboratory
- `"Create list with 10, 20, 30"`
- `"Insert 40 at head"` / `"Insert 40 at tail"`
- `"Delete 20"`
- `"Head"` / `"Tail"` / `"Next node"` / `"Traverse list"`
