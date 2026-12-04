type Listener<T> = (value: T) => void;

export interface Channel<T> {
  emit: (value: T) => void;
  subscribe: (listener: Listener<T>) => () => void;
}

export function createChannel<T>(): Channel<T> {
  const listeners = new Set<Listener<T>>();
  return {
    emit(value) {
      for (const listener of listeners) listener(value);
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export interface CursorPosition {
  line: number;
  column: number;
}

export const cursorChannel = createChannel<CursorPosition>();
export const editorScrollChannel = createChannel<number>();
export const previewScrollChannel = createChannel<number>();
export const jumpChannel = createChannel<number>();

let lockUntil = 0;

/** Prevent the echo of a programmatic scroll from bouncing back. */
export function lockSync(milliseconds = 140) {
  lockUntil = performance.now() + milliseconds;
}

export function syncLocked(): boolean {
  return performance.now() < lockUntil;
}
