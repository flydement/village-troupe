import type { Role } from '../engine/types';

const BG: Record<Role, string> = { 小生: '#9fb7c9', 花旦: '#e8a3b0', 老生: '#a9a07c', 丑角: '#e0b86c', 武生: '#c46a55' };

export function Portrait({ role, size = 64, mood = 60, name }: { role: Role; size?: number; mood?: number; name?: string }) {
  const sad = mood < 35;
  const mouth = sad ? 'M44 69 q6 -4 12 0' : 'M44 66 q6 5 12 0';
  return (
    <svg className="portrait" viewBox="0 0 100 100" width={size} height={size} role="img" aria-label={name ? `${name}（${role}）` : role}>
      <circle cx="50" cy="50" r="49" fill={BG[role]} />
      <path d="M14 100 q4 -26 36 -26 q32 0 36 26z" fill={role === '花旦' ? '#c0392b' : role === '老生' ? '#2f3e46' : role === '小生' ? '#456b8c' : role === '武生' ? '#7a1f1f' : '#d9a441'} />
      <path d="M40 74 h20 l-4 8 h-12z" fill="#f4e6c8" />
      <ellipse cx="50" cy="50" rx="22" ry="25" fill={role === '老生' ? '#e6c49b' : role === '武生' ? '#e8b99a' : role === '花旦' ? '#fbe3d0' : '#f6dfc4'} stroke="#3b2418" strokeWidth="1.5" />
      {role === '花旦' && (
        <>
          <ellipse cx="38" cy="56" rx="6" ry="4" fill="#e4606d" opacity=".7" />
          <ellipse cx="62" cy="56" rx="6" ry="4" fill="#e4606d" opacity=".7" />
          <path d="M33 43 q6 -7 13 -1 M54 42 q7 -6 13 1" stroke="#c0392b" strokeWidth="2.4" fill="none" />
          <path d="M20 32 q30 -34 60 0 q-6 -4 -30 -4 q-24 0 -30 4z" fill="#1d1410" />
          <path d="M26 30 q24 -22 48 0" stroke="#d9a441" strokeWidth="3" fill="none" />
          {[30, 40, 50, 60, 70].map((x) => (
            <circle key={x} cx={x} cy={x === 50 ? 14 : 20 + Math.abs(x - 50) / 4} r="3.2" fill={x % 20 === 0 ? '#e0707a' : '#f2d27a'} />
          ))}
          <path d="M72 30 q8 12 2 26" stroke="#d9a441" strokeWidth="2" fill="none" />
        </>
      )}
      {role === '小生' && (
        <>
          <path d="M32 44 q7 -4 12 0 M56 44 q6 -4 12 0" stroke="#1d1410" strokeWidth="2" fill="none" />
          <path d="M28 34 q22 -22 44 0 l-3 4 q-19 -10 -38 0z" fill="#1d1410" />
          <path d="M70 26 q18 -22 24 -2 M30 26 q-18 -22 -24 -2" stroke="#b22" strokeWidth="2.5" fill="none" />
          <circle cx="50" cy="22" r="4" fill="#d9a441" />
        </>
      )}
      {role === '老生' && (
        <>
          <path d="M33 44 q6 -3 12 0 M55 44 q6 -3 12 0" stroke="#1d1410" strokeWidth="2.2" fill="none" />
          <path d="M30 36 h40 l-2 -16 h-36z" fill="#1d1410" />
          <path d="M34 62 q16 36 32 0 q-16 8 -32 0z" fill="#f2f0e8" stroke="#3b2418" strokeWidth="1" />
        </>
      )}
      {role === '丑角' && (
        <>
          <rect x="40" y="44" width="20" height="20" rx="9" fill="#fff" stroke="#3b2418" strokeWidth="1" />
          <path d="M33 42 l9 -3 M67 42 l-9 -3" stroke="#1d1410" strokeWidth="2.4" />
          <circle cx="50" cy="55" r="2.6" fill="#c0392b" />
          <path d="M34 34 q16 -14 32 0z" fill="#1d1410" />
          <circle cx="50" cy="19" r="3.5" fill="#c0392b" />
        </>
      )}
      {role === '武生' && (
        <>
          <path d="M31 44 l14 -6 M69 44 l-14 -6" stroke="#b22" strokeWidth="4" strokeLinecap="round" />
          <path d="M26 36 q24 -16 48 0 l-2 6 q-22 -12 -44 0z" fill="#b22" />
          <path d="M30 26 q-16 -18 -10 -22 M70 26 q16 -18 10 -22" stroke="#d9a441" strokeWidth="2.5" fill="none" />
        </>
      )}
      <circle cx="41" cy="50" r="2.2" fill="#1d1410" />
      <circle cx="59" cy="50" r="2.2" fill="#1d1410" />
      <path d={mouth} stroke="#a3262a" strokeWidth="2.4" fill="none" strokeLinecap="round" />
    </svg>
  );
}
