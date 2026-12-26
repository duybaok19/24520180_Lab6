import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { FeedDemo } from './FeedDemo';

describe('FeedDemo', () => {
  it('has one main landmark and a single h1', () => {
    render(<FeedDemo />);
    expect(screen.getAllByRole('main')).toHaveLength(1);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  });

  it('shows the stories strip, the upload form and the post stream with fictional data', () => {
    render(<FeedDemo />);
    expect(screen.getByRole('region', { name: 'Dòng sự việc' })).toBeInTheDocument();
    expect(screen.getByLabelText('Ảnh bằng chứng')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Dòng bằng chứng' })).toBeInTheDocument();
    expect(screen.getAllByRole('article').length).toBeGreaterThanOrEqual(2);
  });

  it('gives every button an accessible name', () => {
    render(<FeedDemo />);
    for (const button of screen.getAllByRole('button')) {
      expect(button).toHaveAccessibleName();
    }
  });
});
