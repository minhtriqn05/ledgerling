export type ToastType = 'success' | 'warning' | 'error';
export interface ToastOptions {
  duration?: number;
  action?: { label: string; onClick: () => void };
}
export interface ToastMessage extends ToastOptions {
  id: number;
  type: ToastType;
  message: string;
}
