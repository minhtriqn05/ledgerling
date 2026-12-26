// Things that never belong in a public repository, whoever they are about: e-mail addresses of real people, Vietnamese
// phone numbers and paths of a personal computer.

const EMAIL = /[\w.+-]+@([\w-]+(?:\.[\w-]+)+)/g;
// Addresses for examples: the reserved names of RFC 2606 and the no-reply addresses of services
const isExample = (domain, address) =>
  /(^|\.)example(\.|$)/.test(domain) || /\.(test|invalid|localhost)$/.test(domain) || /noreply|no-reply/.test(address);
// A version of a package written like an address: swagger-ui@5.17.14
const isVersion = (domain) => /^v?\d+(?:\.\d+)+(?:-[\w.-]+)?$/.test(domain);

// Not the middle of a longer number, of a list like 1,2,3 or of a date like 12/2026
const PHONE = /(?<![\w.-]|\d[,/])(?:\(\+84\)|\+?84|0)[ .-]?[35789](?:[ .-]?\d){8}(?![\w/-]|[.,]\d)/g;
// Windows (with / or \), Git Bash and WSL (/c/Users, /mnt/c/Users), macOS and Linux. "Users" with its capital letter:
// /users/me is a route of the API.
const COMPUTER_PATH = /[A-Za-z]:[\\/]+[Uu]sers[\\/]+[^\\/\s"'`<>]+|(?<![\w.])(?:file:\/\/|\/mnt)?(?:\/[a-z])?\/(?:Users|home)\/(?!(?:runner|node)\b)[A-Za-z][\w.-]*/g;

export function privateParts(text) {
  const found = [];
  text.split('\n').forEach((line, index) => {
    const add = (kind, value) => found.push({ line: index + 1, kind, value });
    for (const [address, domain] of line.matchAll(EMAIL)) {
      if (!isExample(domain.toLowerCase(), address) && !isVersion(domain)) add('e-mail address', address);
    }
    for (const [number] of line.matchAll(PHONE)) add('phone number', number);
    for (const [path] of line.matchAll(COMPUTER_PATH)) add('path of a computer', path);
  });
  return found;
}
