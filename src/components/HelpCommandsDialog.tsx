import { useEffect, useRef } from 'react';

interface HelpCommandsDialogProps {
  open: boolean;
  onClose: () => void;
}

export function HelpCommandsDialog({ open, onClose }: HelpCommandsDialogProps) {
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    closeBtnRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="dialog-backdrop" role="presentation" onClick={onClose}>
      <div
        className="dialog-box"
        role="dialog"
        aria-modal="true"
        aria-labelledby="help-dialog-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
          <h2 id="help-dialog-title" style={{ margin: 0 }}>
            Supported Voice Commands &amp; Keyboard Shortcuts
          </h2>
          <button ref={closeBtnRef} type="button" className="btn" onClick={onClose}>
            Close Help
          </button>
        </div>

        <h3>Keyboard Shortcuts</h3>
        <ul>
          <li><kbd>Alt</kbd> + <kbd>M</kbd>: Start or stop microphone listening</li>
          <li><kbd>Alt</kbd> + <kbd>R</kbd>: Repeat last spoken feedback</li>
          <li><kbd>Alt</kbd> + <kbd>N</kbd>: Execute next step</li>
          <li><kbd>Alt</kbd> + <kbd>Z</kbd>: Undo last step</li>
          <li><kbd>Alt</kbd> + <kbd>Y</kbd>: Redo step</li>
          <li><kbd>Alt</kbd> + <kbd>E</kbd>: Toggle Eyes-Free Mode</li>
        </ul>

        <h3>Supported Voice Commands (English, Telugu &amp; Mixed)</h3>
        <table className="commands-table">
          <thead>
            <tr>
              <th>Intent</th>
              <th>Example Phrases</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Open Laboratory</td>
              <td>&ldquo;Open tree laboratory&rdquo;, &ldquo;Open sorting laboratory&rdquo;, &ldquo;Open linked list laboratory&rdquo;</td>
            </tr>
            <tr>
              <td>Create BST</td>
              <td>&ldquo;Create a tree with fifty, thirty, seventy, twenty, forty, sixty and eighty&rdquo;</td>
            </tr>
            <tr>
              <td>Confirm / Cancel</td>
              <td>&ldquo;Confirm&rdquo;, &ldquo;Avunu&rdquo;, &ldquo;Cancel&rdquo;, &ldquo;Vaddu&rdquo;</td>
            </tr>
            <tr>
              <td>Insert into BST</td>
              <td>&ldquo;Tree lo forty insert cheyyi&rdquo;, &ldquo;Insert 40&rdquo;</td>
            </tr>
            <tr>
              <td>Search BST</td>
              <td>&ldquo;Search for forty, one step at a time&rdquo;, &ldquo;Search for nalabhai&rdquo;</td>
            </tr>
            <tr>
              <td>Predict BST / Sort</td>
              <td>&ldquo;Smaller&rdquo;, &ldquo;Greater&rdquo;, &ldquo;Swap&rdquo;, &ldquo;No swap&rdquo;</td>
            </tr>
            <tr>
              <td>Explore BST</td>
              <td>&ldquo;Left side ki vellu&rdquo;, &ldquo;Right child&rdquo;, &ldquo;Parent&rdquo;, &ldquo;Current position&rdquo;, &ldquo;Inorder traversal&rdquo;</td>
            </tr>
            <tr>
              <td>Sorting Lab</td>
              <td>&ldquo;Array lo five, two, four, one pettu&rdquo;, &ldquo;Bubble sort step by step&rdquo;, &ldquo;Insertion sort&rdquo;</td>
            </tr>
            <tr>
              <td>Linked List Lab</td>
              <td>&ldquo;Create list with 10, 20, 30&rdquo;, &ldquo;Insert 40 at head&rdquo;, &ldquo;Delete 20&rdquo;, &ldquo;Next node&rdquo;, &ldquo;Traverse list&rdquo;</td>
            </tr>
            <tr>
              <td>History &amp; Audio</td>
              <td>&ldquo;Oka step venakki vellu&rdquo;, &ldquo;Undo&rdquo;, &ldquo;Redo&rdquo;, &ldquo;Repeat cheyyi&rdquo;, &ldquo;Pause&rdquo;, &ldquo;Restart&rdquo;</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
