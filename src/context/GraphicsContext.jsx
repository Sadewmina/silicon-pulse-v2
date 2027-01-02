import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

const STORAGE_KEY = 'sp_graphics_level';
export const GRAPHICS_LEVELS = [
  { value: 'high', label: 'High' },
  { value: 'balanced', label: 'Balanced' },
  { value: 'lite', label: 'Lite' },
];

const VALID_LEVELS = new Set(['high', 'balanced', 'lite']);

function readInitialGraphicsLevel() {
  if (typeof window === 'undefined') return 'high';
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved && VALID_LEVELS.has(saved)) {
      return saved;
    }
  } catch {
    // Ignore storage restriction
  }
  return 'high';
}

const GraphicsContext = createContext({
  graphicsLevel: 'high',
  setGraphicsLevel: () => {},
});

export function GraphicsProvider({ children }) {
  const [graphicsLevel, setGraphicsLevelState] = useState(readInitialGraphicsLevel);

  const setGraphicsLevel = useCallback((nextLevel) => {
    if (!VALID_LEVELS.has(nextLevel)) return;
    setGraphicsLevelState(nextLevel);
    try {
      window.localStorage.setItem(STORAGE_KEY, nextLevel);
    } catch {
      // Ignore storage restriction
    }
  }, []);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-graphics', graphicsLevel);
    }
  }, [graphicsLevel]);

  const value = useMemo(
    () => ({ graphicsLevel, setGraphicsLevel }),
    [graphicsLevel, setGraphicsLevel]
  );

  return (
    <GraphicsContext.Provider value={value}>
      {children}
    </GraphicsContext.Provider>
  );
}

export function useGraphicsLevel() {
  return useContext(GraphicsContext);
}
