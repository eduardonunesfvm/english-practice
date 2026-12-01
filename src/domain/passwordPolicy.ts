export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_MAX_LENGTH = 128;

export const PASSWORD_POLICY_ERROR = 'Confira o e-mail e use uma senha de 12 a 128 caracteres, com ao menos uma letra maiúscula e um caractere especial.';

const uppercaseLetter = /\p{Lu}/u;
const specialCharacter = /[^\p{L}\p{N}\s]/u;

export function getPasswordRequirements(password: string) {
  return [
    {
      id: 'length',
      label: `Entre ${PASSWORD_MIN_LENGTH} e ${PASSWORD_MAX_LENGTH} caracteres`,
      met: password.length >= PASSWORD_MIN_LENGTH && password.length <= PASSWORD_MAX_LENGTH,
    },
    {
      id: 'uppercase',
      label: 'Ao menos uma letra maiúscula',
      met: uppercaseLetter.test(password),
    },
    {
      id: 'special',
      label: 'Ao menos um caractere especial',
      met: specialCharacter.test(password),
    },
  ] as const;
}

export function meetsPasswordRequirements(password: string): boolean {
  return getPasswordRequirements(password).every((requirement) => requirement.met);
}
