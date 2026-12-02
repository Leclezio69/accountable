import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Field } from './Field';

describe('Field', () => {
  it('ties the input to its visible label and marks it as required for a screen reader', () => {
    render(
      <Field label="Name" required>
        {(control) => <input {...control} />}
      </Field>,
    );
    const input = screen.getByRole('textbox', { name: /^Name/ });
    expect(input).toHaveAccessibleName(/\(required\)$/);
    expect(input).toBeRequired();
    expect(input).not.toHaveAccessibleDescription();
    expect(input).not.toHaveAttribute('aria-invalid');
  });

  it('reads out the hint and the error with the input, and marks it invalid', () => {
    render(
      <Field label="Value" error="Enter 0 or more" hint="In whole dollars">
        {(control) => <input {...control} />}
      </Field>,
    );
    const input = screen.getByRole('textbox', { name: 'Value' });
    expect(input).not.toBeRequired();
    expect(input).toBeInvalid();
    expect(input).toHaveAccessibleDescription('Enter 0 or more In whole dollars');
    expect(screen.getByText('In whole dollars')).toBeInTheDocument();
    expect(screen.getByText('Enter 0 or more')).toBeInTheDocument();
  });
});
