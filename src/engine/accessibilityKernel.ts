export interface AccessibilityAnnouncement {
  id: string;
  message: string;
  priority: 'polite' | 'assertive';
  timestamp: number;
}

class AccessibilityKernel {
  private announcements: AccessibilityAnnouncement[] = [];
  private listeners: ((announcements: AccessibilityAnnouncement[]) => void)[] = [];

  public announce(message: string, priority: 'polite' | 'assertive' = 'polite'): void {
    const item: AccessibilityAnnouncement = {
      id: `ann_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      message,
      priority,
      timestamp: Date.now(),
    };
    this.announcements.unshift(item);
    if (this.announcements.length > 30) this.announcements.pop();

    this.notifyListeners();

    // Also dispatch custom DOM event for ARIA live region
    if (typeof window !== 'undefined') {
      const event = new CustomEvent('gaia-accessibility-announce', { detail: item });
      window.dispatchEvent(event);
    }
  }

  public subscribe(listener: (announcements: AccessibilityAnnouncement[]) => void): () => void {
    this.listeners.push(listener);
    listener(this.announcements);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  private notifyListeners(): void {
    for (const listener of this.listeners) {
      listener(this.announcements);
    }
  }

  public getRecentAnnouncements(): AccessibilityAnnouncement[] {
    return this.announcements;
  }
}

export const globalAccessibilityKernel = new AccessibilityKernel();
