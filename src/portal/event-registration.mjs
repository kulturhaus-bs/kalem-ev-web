export const whatsappChannel='https://whatsapp.com/channel/0029VbACQQT05MUhsqski038';

export function isWhatsAppRegistration(url) {
  try {
    const parsed=new URL(url);
    return parsed.protocol==='https:' && ['whatsapp.com','www.whatsapp.com'].includes(parsed.hostname) &&
      parsed.pathname.startsWith('/channel/');
  } catch { return false; }
}
