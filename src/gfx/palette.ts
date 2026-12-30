/** 作品全体の色。温かい真鍮・銅・すすの茶に、熱源の赤とガラスの水色だけが光る、という配色 */
export const PAL = {
  ink: '#17131a', soot: '#241e26', shadow: '#332a33',
  iron0: '#3b3a45', iron1: '#5a5a68', iron2: '#85868f', iron3: '#b4b5b8',
  copper0: '#5b2c22', copper1: '#8d4a2f', copper2: '#c2703f', copper3: '#e8a067',
  brass0: '#6b4a1e', brass1: '#a3762c', brass2: '#d9a741', brass3: '#f7dc86',
  wood0: '#3d2a23', wood1: '#6a4632', wood2: '#94664a',
  brick0: '#4a2b2c', brick1: '#74413a', brick2: '#9c5b48',
  stone0: '#3f3b42', stone1: '#5d5658', stone2: '#7f7670', stone3: '#a49a8c',
  moss: '#5d6b45',
  skin0: '#b9714f', skin1: '#e7a67c', skin2: '#fbd0a4',
  hot0: '#7c1420', hot1: '#c9262b', hot2: '#ff4b3a', hot3: '#ff9350', hot4: '#ffe08a',
  glass0: '#1f4b62', glass1: '#3f8ba6', glass2: '#7fd0e2', glass3: '#b9f0f5', glass4: '#f0ffff',
  steam: '#efe9df', cream: '#f8efd8', white: '#ffffff',
  volt: '#ffe45c', ok: '#9be07a',
} as const;
export const hex = (c: string): number => parseInt(c.slice(1), 16);
