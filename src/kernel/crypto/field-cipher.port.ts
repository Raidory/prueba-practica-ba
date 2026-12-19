export interface FieldCipher {
  encrypt(plaintext: string): string;
  decrypt(payload: string): string;
}
