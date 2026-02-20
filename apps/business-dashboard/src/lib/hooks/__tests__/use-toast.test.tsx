import { renderHook, act } from '@testing-library/react';
import { useToast, toast, dismissToast, dismissAllToasts } from '../use-toast';

describe('useToast', () => {
  // Clean up toasts between tests
  beforeEach(() => {
    act(() => {
      dismissAllToasts();
    });
  });

  it('should start with empty toasts array', () => {
    const { result } = renderHook(() => useToast());
    expect(result.current.toasts).toHaveLength(0);
  });

  it('should show toast when toast function is called', () => {
    const { result } = renderHook(() => useToast());

    act(() => {
      result.current.toast({ title: 'Test Toast', type: 'success' });
    });

    expect(result.current.toasts).toHaveLength(1);
    expect(result.current.toasts[0].title).toBe('Test Toast');
    expect(result.current.toasts[0].type).toBe('success');
  });

  it('should dismiss a specific toast', () => {
    const { result } = renderHook(() => useToast());

    let toastId: string;
    act(() => {
      toastId = result.current.toast({ title: 'Test Toast', type: 'info' });
    });

    expect(result.current.toasts).toHaveLength(1);

    act(() => {
      result.current.dismiss(toastId);
    });

    expect(result.current.toasts).toHaveLength(0);
  });

  it('should dismiss all toasts', () => {
    const { result } = renderHook(() => useToast());

    act(() => {
      result.current.toast({ title: 'Toast 1', type: 'success' });
      result.current.toast({ title: 'Toast 2', type: 'error' });
      result.current.toast({ title: 'Toast 3', type: 'warning' });
    });

    expect(result.current.toasts).toHaveLength(3);

    act(() => {
      result.current.dismissAll();
    });

    expect(result.current.toasts).toHaveLength(0);
  });

  it('should support convenience methods', () => {
    const { result } = renderHook(() => useToast());

    act(() => {
      toast.success('Success message');
    });
    expect(result.current.toasts[0].type).toBe('success');

    act(() => {
      dismissAllToasts();
    });

    act(() => {
      toast.error('Error message');
    });
    expect(result.current.toasts[0].type).toBe('error');

    act(() => {
      dismissAllToasts();
    });

    act(() => {
      toast.warning('Warning message');
    });
    expect(result.current.toasts[0].type).toBe('warning');

    act(() => {
      dismissAllToasts();
    });

    act(() => {
      toast.info('Info message');
    });
    expect(result.current.toasts[0].type).toBe('info');
  });

  it('should include description when provided', () => {
    const { result } = renderHook(() => useToast());

    act(() => {
      result.current.toast({
        title: 'Test Toast',
        type: 'success',
        description: 'This is a description',
      });
    });

    expect(result.current.toasts[0].description).toBe('This is a description');
  });

  it('should generate unique ids for each toast', () => {
    const { result } = renderHook(() => useToast());

    act(() => {
      result.current.toast({ title: 'Toast 1', type: 'success' });
      result.current.toast({ title: 'Toast 2', type: 'success' });
    });

    const ids = result.current.toasts.map((t) => t.id);
    expect(new Set(ids).size).toBe(2);
  });
});
