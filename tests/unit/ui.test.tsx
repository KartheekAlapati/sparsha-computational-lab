import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import App from '../../src/App';

describe('SPARSHA UI, Keyboard Shortcuts, and Startup Without API Keys', () => {
  it('renders without any API keys or environment variables and completes BST flow via accessible input', () => {
    render(<App />);

    expect(screen.getByRole('heading', { name: 'SPARSHA' })).toBeInTheDocument();

    const input = screen.getByLabelText(/Accessible Command Input/i);
    const submit = screen.getByRole('button', { name: /Run Command/i });

    fireEvent.change(input, {
      target: { value: 'Create a tree with fifty, thirty, seventy, twenty, forty, sixty and eighty.' },
    });
    fireEvent.click(submit);

    expect(screen.getByRole('region', { name: /Pending Confirmation/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
    expect(screen.getByRole('status')).toHaveTextContent(/Binary search tree created with 7 nodes/i);

    fireEvent.change(input, { target: { value: 'Search for forty, one step at a time.' } });
    fireEvent.click(submit);
    expect(screen.getByRole('status')).toHaveTextContent(/Currently at 50\. Is 40 smaller or greater\?/i);

    fireEvent.change(input, { target: { value: 'Smaller' } });
    fireEvent.click(submit);
    expect(screen.getByRole('status')).toHaveTextContent(/Correct\. Moving left to 30\./i);

    fireEvent.change(input, { target: { value: 'Greater' } });
    fireEvent.click(submit);
    expect(screen.getByRole('status')).toHaveTextContent(/Found 40! Search path: 50, 30, 40\. Total comparisons: 3\./i);
  });

  it('supports Eyes-Free mode and keyboard shortcuts (Alt+E, Alt+Z, Alt+Y)', () => {
    render(<App />);

    // Toggle Eyes-Free mode via Alt+E
    fireEvent.keyDown(window, { key: 'e', altKey: true });
    expect(screen.getByText(/Visual Representation Hidden \(Eyes-Free Mode\)/i)).toBeInTheDocument();

    // Toggle back off
    fireEvent.keyDown(window, { key: 'e', altKey: true });
    expect(screen.getByText(/Binary Search Tree Visualization/i)).toBeInTheDocument();

    // Insert a node and test Alt+Z (Undo) and Alt+Y (Redo)
    const input = screen.getByLabelText(/Accessible Command Input/i);
    fireEvent.change(input, { target: { value: 'Insert 50' } });
    fireEvent.submit(input.closest('form')!);
    expect(screen.getByRole('status')).toHaveTextContent(/Inserted 50 as the root/i);

    fireEvent.keyDown(window, { key: 'z', altKey: true });
    expect(screen.getByRole('status')).toHaveTextContent(/Undid step 1/i);

    fireEvent.keyDown(window, { key: 'y', altKey: true });
    expect(screen.getByRole('status')).toHaveTextContent(/Inserted 50 as the root/i);
  });
});
