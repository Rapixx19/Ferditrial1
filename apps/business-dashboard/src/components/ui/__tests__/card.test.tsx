import { render, screen } from '@testing-library/react';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from '../card';

describe('Card', () => {
  describe('Card component', () => {
    it('renders children correctly', () => {
      render(<Card>Card content</Card>);
      expect(screen.getByText('Card content')).toBeInTheDocument();
    });

    it('applies default padding (md)', () => {
      render(<Card>Content</Card>);
      const card = screen.getByText('Content').closest('div');
      expect(card).toHaveClass('p-6');
    });

    it('applies small padding', () => {
      render(<Card padding="sm">Content</Card>);
      const card = screen.getByText('Content').closest('div');
      expect(card).toHaveClass('p-4');
    });

    it('applies large padding', () => {
      render(<Card padding="lg">Content</Card>);
      const card = screen.getByText('Content').closest('div');
      expect(card).toHaveClass('p-8');
    });

    it('applies no padding', () => {
      render(<Card padding="none">Content</Card>);
      const card = screen.getByText('Content').closest('div');
      expect(card).not.toHaveClass('p-4');
      expect(card).not.toHaveClass('p-6');
      expect(card).not.toHaveClass('p-8');
    });

    it('has base styling', () => {
      render(<Card>Content</Card>);
      const card = screen.getByText('Content').closest('div');
      expect(card).toHaveClass('bg-white', 'rounded-lg', 'border', 'border-gray-200');
    });

    it('applies custom className', () => {
      render(<Card className="custom-class">Content</Card>);
      const card = screen.getByText('Content').closest('div');
      expect(card).toHaveClass('custom-class');
    });

    it('passes through HTML attributes', () => {
      render(<Card data-testid="test-card">Content</Card>);
      expect(screen.getByTestId('test-card')).toBeInTheDocument();
    });
  });

  describe('CardHeader', () => {
    it('renders children correctly', () => {
      render(<CardHeader>Header content</CardHeader>);
      expect(screen.getByText('Header content')).toBeInTheDocument();
    });

    it('has border and margin styling', () => {
      render(<CardHeader>Header</CardHeader>);
      const header = screen.getByText('Header').closest('div');
      expect(header).toHaveClass('pb-4', 'border-b', 'border-gray-200', 'mb-4');
    });

    it('applies custom className', () => {
      render(<CardHeader className="custom-header">Header</CardHeader>);
      const header = screen.getByText('Header').closest('div');
      expect(header).toHaveClass('custom-header');
    });
  });

  describe('CardTitle', () => {
    it('renders as h3 element', () => {
      render(<CardTitle>Title</CardTitle>);
      const title = screen.getByRole('heading', { level: 3 });
      expect(title).toHaveTextContent('Title');
    });

    it('has correct styling', () => {
      render(<CardTitle>Title</CardTitle>);
      const title = screen.getByRole('heading');
      expect(title).toHaveClass('text-lg', 'font-semibold', 'text-gray-900');
    });

    it('applies custom className', () => {
      render(<CardTitle className="custom-title">Title</CardTitle>);
      const title = screen.getByRole('heading');
      expect(title).toHaveClass('custom-title');
    });
  });

  describe('CardDescription', () => {
    it('renders as paragraph element', () => {
      render(<CardDescription>Description text</CardDescription>);
      const description = screen.getByText('Description text');
      expect(description.tagName).toBe('P');
    });

    it('has correct styling', () => {
      render(<CardDescription>Description</CardDescription>);
      const description = screen.getByText('Description');
      expect(description).toHaveClass('text-sm', 'text-gray-500', 'mt-1');
    });

    it('applies custom className', () => {
      render(<CardDescription className="custom-desc">Description</CardDescription>);
      const description = screen.getByText('Description');
      expect(description).toHaveClass('custom-desc');
    });
  });

  describe('CardContent', () => {
    it('renders children correctly', () => {
      render(<CardContent>Content area</CardContent>);
      expect(screen.getByText('Content area')).toBeInTheDocument();
    });

    it('applies padding when specified', () => {
      render(<CardContent padding="md">Content</CardContent>);
      const content = screen.getByText('Content').closest('div');
      expect(content).toHaveClass('p-6');
    });

    it('does not apply padding by default', () => {
      render(<CardContent>Content</CardContent>);
      const content = screen.getByText('Content').closest('div');
      expect(content).not.toHaveClass('p-4');
      expect(content).not.toHaveClass('p-6');
      expect(content).not.toHaveClass('p-8');
    });

    it('applies custom className', () => {
      render(<CardContent className="custom-content">Content</CardContent>);
      const content = screen.getByText('Content').closest('div');
      expect(content).toHaveClass('custom-content');
    });
  });

  describe('CardFooter', () => {
    it('renders children correctly', () => {
      render(<CardFooter>Footer content</CardFooter>);
      expect(screen.getByText('Footer content')).toBeInTheDocument();
    });

    it('has correct styling', () => {
      render(<CardFooter>Footer</CardFooter>);
      const footer = screen.getByText('Footer').closest('div');
      expect(footer).toHaveClass('pt-4', 'border-t', 'border-gray-200', 'mt-4', 'flex', 'items-center', 'gap-2');
    });

    it('applies custom className', () => {
      render(<CardFooter className="custom-footer">Footer</CardFooter>);
      const footer = screen.getByText('Footer').closest('div');
      expect(footer).toHaveClass('custom-footer');
    });
  });

  describe('Card composition', () => {
    it('renders full card with all subcomponents', () => {
      render(
        <Card>
          <CardHeader>
            <CardTitle>Test Card</CardTitle>
            <CardDescription>This is a test card description</CardDescription>
          </CardHeader>
          <CardContent>Main content area</CardContent>
          <CardFooter>Footer with actions</CardFooter>
        </Card>
      );

      expect(screen.getByRole('heading')).toHaveTextContent('Test Card');
      expect(screen.getByText('This is a test card description')).toBeInTheDocument();
      expect(screen.getByText('Main content area')).toBeInTheDocument();
      expect(screen.getByText('Footer with actions')).toBeInTheDocument();
    });
  });
});
