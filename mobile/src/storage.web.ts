// Browser previews keep the active session in api.ts memory only.
export async function readToken(_service: string) {
  return undefined;
}
export async function writeToken(_service: string, _value?: string) {}

export async function readLanguage() {
  return localStorage.getItem('loopify.language');
}
export async function saveLanguage(value: string) {
  localStorage.setItem('loopify.language', value);
}
