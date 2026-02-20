import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import LoginPage from '../../app/(auth)/login/page';

// Mock next/navigation
const mockPush = jest.fn();
const mockReplace = jest.fn();
jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
    replace: mockReplace,
    prefetch: jest.fn(),
    back: jest.fn(),
  }),
}));

// Mock the admin auth hook
const mockLogin = jest.fn();
const mockLogout = jest.fn();

let mockAuthState = {
  user: null as null | { id: string; email: string; name: string; role: string },
  isAuthenticated: false,
  isLoading: false,
};

jest.mock('@/lib/hooks/use-admin-auth', () => ({
  useAdminAuth: () => ({
    ...mockAuthState,
    login: mockLogin,
    logout: mockLogout,
  }),
}));

// Mock the client module for isDemoMode
let mockIsDemoMode = false;
jest.mock('@/lib/api/client', () => ({
  get isDemoMode() {
    return mockIsDemoMode;
  },
  apiClient: {
    setAccessToken: jest.fn(),
    getAccessToken: jest.fn(),
    refreshAccessToken: jest.fn(),
  },
}));

// Mock the UI components minimally so they render
jest.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { isLoading?: boolean }) => (
    <button {...props} disabled={props.disabled || (props as { isLoading?: boolean }).isLoading}>
      {children}
    </button>
  ),
}));

jest.mock('@/components/ui/input', () => ({
  Input: ({ label, ...props }: React.InputHTMLAttributes<HTMLInputElement> & { label?: string }) => (
    <div>
      {label && <label htmlFor={props.id || label}>{label}</label>}
      <input id={props.id || label} aria-label={label} {...props} />
    </div>
  ),
}));

jest.mock('@/components/ui/card', () => ({
  Card: ({ children, className }: { children: React.ReactNode; className?: string }) => (
    <div data-testid="card" className={className}>{children}</div>
  ),
}));

describe('LoginPage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAuthState = {
      user: null,
      isAuthenticated: false,
      isLoading: false,
    };
    mockIsDemoMode = false;
  });

  describe('rendering', () => {
    it('renders the login form with title and fields', () => {
      render(<LoginPage />);

      expect(screen.getByText('Admin Portal')).toBeInTheDocument();
      expect(screen.getByText('Platform administration access only')).toBeInTheDocument();
      expect(screen.getByLabelText('Email address')).toBeInTheDocument();
      expect(screen.getByLabelText('Password')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument();
    });

    it('renders the business dashboard link', () => {
      render(<LoginPage />);

      expect(screen.getByText('Business Dashboard')).toBeInTheDocument();
      expect(screen.getByText('Business Dashboard').closest('a')).toHaveAttribute('href', 'http://localhost:4000');
    });

    it('shows loading spinner when auth is loading', () => {
      mockAuthState.isLoading = true;

      const { container } = render(<LoginPage />);

      // Should render the spinner, not the form
      const spinner = container.querySelector('.animate-spin');
      expect(spinner).toBeInTheDocument();
      expect(screen.queryByText('Admin Portal')).not.toBeInTheDocument();
    });
  });

  describe('form interaction', () => {
    it('updates email and password fields', () => {
      render(<LoginPage />);

      const emailInput = screen.getByLabelText('Email address');
      const passwordInput = screen.getByLabelText('Password');

      fireEvent.change(emailInput, { target: { value: 'admin@vecterai.com' } });
      fireEvent.change(passwordInput, { target: { value: 'securepassword' } });

      expect(emailInput).toHaveValue('admin@vecterai.com');
      expect(passwordInput).toHaveValue('securepassword');
    });

    it('calls login on form submission', async () => {
      mockLogin.mockResolvedValue(undefined);
      render(<LoginPage />);

      const emailInput = screen.getByLabelText('Email address');
      const passwordInput = screen.getByLabelText('Password');
      const submitButton = screen.getByRole('button', { name: /sign in/i });

      fireEvent.change(emailInput, { target: { value: 'admin@vecterai.com' } });
      fireEvent.change(passwordInput, { target: { value: 'password123' } });
      fireEvent.click(submitButton);

      await waitFor(() => {
        expect(mockLogin).toHaveBeenCalledWith('admin@vecterai.com', 'password123');
      });
    });

    it('redirects to dashboard after successful login', async () => {
      mockLogin.mockResolvedValue(undefined);
      render(<LoginPage />);

      const emailInput = screen.getByLabelText('Email address');
      const passwordInput = screen.getByLabelText('Password');
      const submitButton = screen.getByRole('button', { name: /sign in/i });

      fireEvent.change(emailInput, { target: { value: 'admin@vecterai.com' } });
      fireEvent.change(passwordInput, { target: { value: 'password123' } });
      fireEvent.click(submitButton);

      await waitFor(() => {
        expect(mockPush).toHaveBeenCalledWith('/dashboard');
      });
    });

    it('displays error message on login failure', async () => {
      mockLogin.mockRejectedValue(new Error('Invalid credentials'));
      render(<LoginPage />);

      const emailInput = screen.getByLabelText('Email address');
      const passwordInput = screen.getByLabelText('Password');
      const submitButton = screen.getByRole('button', { name: /sign in/i });

      fireEvent.change(emailInput, { target: { value: 'wrong@example.com' } });
      fireEvent.change(passwordInput, { target: { value: 'badpassword' } });
      fireEvent.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText('Invalid credentials')).toBeInTheDocument();
      });
    });

    it('displays generic error for non-Error throws', async () => {
      mockLogin.mockRejectedValue('something went wrong');
      render(<LoginPage />);

      const emailInput = screen.getByLabelText('Email address');
      const passwordInput = screen.getByLabelText('Password');
      const submitButton = screen.getByRole('button', { name: /sign in/i });

      fireEvent.change(emailInput, { target: { value: 'test@example.com' } });
      fireEvent.change(passwordInput, { target: { value: 'password' } });
      fireEvent.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText('Login failed')).toBeInTheDocument();
      });
    });
  });

  describe('authentication redirect', () => {
    it('redirects to dashboard when already authenticated', () => {
      mockAuthState.isAuthenticated = true;

      render(<LoginPage />);

      expect(mockPush).toHaveBeenCalledWith('/dashboard');
    });

    it('redirects to dashboard in demo mode', () => {
      mockIsDemoMode = true;

      render(<LoginPage />);

      expect(mockPush).toHaveBeenCalledWith('/dashboard');
    });
  });

  describe('demo mode', () => {
    it('shows demo login button when demo mode is enabled', () => {
      mockIsDemoMode = true;
      render(<LoginPage />);

      expect(screen.getByText('Continue with Demo Mode')).toBeInTheDocument();
    });

    it('does not show demo login button in production mode', () => {
      mockIsDemoMode = false;
      render(<LoginPage />);

      expect(screen.queryByText('Continue with Demo Mode')).not.toBeInTheDocument();
    });

    it('navigates to dashboard on demo login click', () => {
      mockIsDemoMode = true;
      render(<LoginPage />);

      fireEvent.click(screen.getByText('Continue with Demo Mode'));

      expect(mockPush).toHaveBeenCalledWith('/dashboard');
    });
  });
});
