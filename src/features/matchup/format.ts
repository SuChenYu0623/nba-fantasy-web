/** 預期勝類數（spec 範例 6.4 : 4.6）；對手未定為 null。 */
export const formatWins = (w: number | null) => (w === null ? "—" : w.toFixed(1));
