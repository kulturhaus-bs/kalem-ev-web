export const coverLogo = 'images/logo.png';

export function eventCoverPhoto(event) {
  return [event.image,...(event.gallery??[])].find(file=>
    file?.startsWith('images/veranstaltungen/') || file?.startsWith('images/blog/'));
}
