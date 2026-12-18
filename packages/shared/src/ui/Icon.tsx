import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { colors } from '../theme';

export type IconName =
  | 'home' | 'list' | 'chart' | 'calendar' | 'chat' | 'user' | 'glove' | 'dumbbell' | 'bolt' | 'play'
  | 'pause' | 'reset' | 'stop' | 'skip' | 'music' | 'mute' | 'bell' | 'users' | 'card' | 'settings'
  | 'plus' | 'check' | 'close' | 'clipboard' | 'camera' | 'back';

/** Iconografía minimalista de trazo fino propia de FARRACH PERFORMANCE. */
export function Icon({ name, size = 22, color = colors.gold, strokeWidth = 1.8 }: {
  name: IconName; size?: number; color?: string; strokeWidth?: number;
}) {
  const p = { stroke: color, strokeWidth, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {(() => {
        switch (name) {
          case 'home': return <Path {...p} d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" />;
          case 'list': return <Path {...p} d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01" />;
          case 'chart': return <Path {...p} d="M3 21h18M6 17V11M11 17V6M16 17v-4M20 17V8" />;
          case 'calendar': return <><Rect {...p} x={3} y={5} width={18} height={16} rx={2} /><Path {...p} d="M3 10h18M8 3v4M16 3v4" /></>;
          case 'chat': return <Path {...p} d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1.1-4.5A8 8 0 1 1 21 12z" />;
          case 'user': return <><Circle {...p} cx={12} cy={8} r={4} /><Path {...p} d="M4 21a8 8 0 0 1 16 0" /></>;
          case 'users': return <><Circle {...p} cx={9} cy={8} r={3.5} /><Path {...p} d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6" /></>;
          case 'glove': return <Path {...p} d="M7 10V7a4 4 0 0 1 4-4h3a4 4 0 0 1 4 4v6a5 5 0 0 1-5 5H9a4 4 0 0 1-4-4v-2a2 2 0 0 1 2-2h4M8 18v3h8v-3" />;
          case 'dumbbell': return <Path {...p} d="M6 7v10M3 9.5v5M18 7v10M21 9.5v5M6 12h12" />;
          case 'bolt': return <Path {...p} d="M13 2L4 14h7l-1 8 9-12h-7z" />;
          case 'play': return <Path {...p} fill={color} d="M7 4.5v15l12-7.5z" />;
          case 'pause': return <Path {...p} d="M8 5v14M16 5v14" strokeWidth={strokeWidth + 1.2} />;
          case 'reset': return <Path {...p} d="M4 4v6h6M4.6 15a8 8 0 1 0 1.9-8.3L4 10" />;
          case 'stop': return <Rect {...p} x={6} y={6} width={12} height={12} rx={1.5} />;
          case 'skip': return <Path {...p} d="M5 5l10 7-10 7zM19 5v14" />;
          case 'music': return <><Path {...p} d="M9 18V5l12-2v13" /><Circle {...p} cx={6} cy={18} r={3} /><Circle {...p} cx={18} cy={16} r={3} /></>;
          case 'mute': return <Path {...p} d="M11 5L6 9H2v6h4l5 4zM23 9l-6 6M17 9l6 6" />;
          case 'bell': return <Path {...p} d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0" />;
          case 'card': return <><Rect {...p} x={2} y={5} width={20} height={14} rx={2} /><Path {...p} d="M2 10h20M6 15h4" /></>;
          case 'settings': return <><Circle {...p} cx={12} cy={12} r={3} /><Path {...p} d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></>;
          case 'plus': return <Path {...p} d="M12 5v14M5 12h14" />;
          case 'check': return <Path {...p} d="M4 12.5l5 5L20 6.5" />;
          case 'close': return <Path {...p} d="M6 6l12 12M18 6L6 18" />;
          case 'clipboard': return <><Rect {...p} x={5} y={4} width={14} height={18} rx={2} /><Path {...p} d="M9 4V2.5h6V4M9 11h6M9 15h6" /></>;
          case 'camera': return <><Path {...p} d="M3 8a2 2 0 0 1 2-2h2l2-3h6l2 3h2a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><Circle {...p} cx={12} cy={13} r={4} /></>;
          case 'back': return <Path {...p} d="M15 5l-7 7 7 7" />;
        }
      })()}
    </Svg>
  );
}
