export const yen = (n: number): string => `${n < 0 ? '-' : ''}¥${Math.abs(Math.round(n)).toLocaleString('zh-CN')}`;
export const stars = (n: number): string => '★'.repeat(n) + '☆'.repeat(4 - n);
export const tone = (n: number): 'good' | 'mid' | 'bad' => (n >= 70 ? 'good' : n >= 45 ? 'mid' : 'bad');
