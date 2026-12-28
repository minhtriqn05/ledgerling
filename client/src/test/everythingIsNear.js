// jsdom has no window that things could be in. With vi.stubGlobal('IntersectionObserver', EverythingIsNear) everything is near.
export class EverythingIsNear {
  constructor(tell) {
    this.tell = tell;
  }
  observe() {
    this.tell([{ isIntersecting: true }]);
  }
  disconnect() {}
}
