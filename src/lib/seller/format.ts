/** 'yyyy-MM-dd' → 'MM.dd' (#temporals.format(d, 'MM.dd')) */
export const md = (d: string) => d.slice(5, 7) + "." + d.slice(8, 10);
