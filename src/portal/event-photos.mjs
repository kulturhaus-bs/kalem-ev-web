const club = 'images/vereinsgebaeude.webp';
const learning = 'images/coach-by-whiteboard.jpg';
const gathering = 'images/people-discussing.jpg';
export const photoFiles = [club, learning, gathering];
export function fallbackPhoto(category) {
  if (/bildung/i.test(category)) return learning;
  if (/kultur|begegnung/i.test(category)) return gathering;
  return club;
}
