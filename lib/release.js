// Game có ngày phát hành ở tương lai thì chỉ xem được, chưa cho mua
export function isUnreleased(game, now = new Date()) {
  return !!game?.releaseDate && new Date(game.releaseDate) > now;
}