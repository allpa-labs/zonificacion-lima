// Three days that stand for the year: the lowest sun, the highest, and the one in between.
export type Season = 'mar' | 'jun' | 'dic';
export const SEASONS: { id: Season; month: number; day: number; text: string }[] = [{ id: 'mar', month: 3, day: 21, text: '21 de marzo' }, { id: 'jun', month: 6, day: 21, text: '21 de junio' }, { id: 'dic', month: 12, day: 21, text: '21 de diciembre' }];
export const seasonOf = (id: Season) => SEASONS.find((s) => s.id === id)!;
