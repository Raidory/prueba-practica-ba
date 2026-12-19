import jwt from 'jsonwebtoken';
import { UnauthorizedError } from '../../../../src/kernel/errors/app-errors';
import { JwtTokenService } from '../../../../src/modules/auth/adapters/jwt-token.service';

const SECRET = 'test-secret-with-at-least-32-characters!!';

describe('JwtTokenService', () => {
  const service = new JwtTokenService(SECRET, '1h');

  it('verifies a token it signed', () => {
    const token = service.sign({ sub: 'user-id', rol: 'ADMIN', ver: 0 });

    expect(service.verify(token)).toEqual({ sub: 'user-id', rol: 'ADMIN', ver: 0 });
  });

  it('adds an expiration to the token', () => {
    const decoded = jwt.decode(service.sign({ sub: 'user-id', rol: 'USER', ver: 0 })) as jwt.JwtPayload;

    expect(decoded.exp).toBeGreaterThan(decoded.iat!);
  });

  it('rejects an expired token', () => {
    const expired = jwt.sign({ rol: 'USER', exp: Math.floor(Date.now() / 1000) - 10 }, SECRET, {
      subject: 'user-id',
    });

    expect(() => service.verify(expired)).toThrow(new UnauthorizedError('Token expired'));
  });

  it('rejects a token signed with another secret', () => {
    const token = new JwtTokenService('another-secret-with-at-least-32-chars!!', '1h').sign({
      sub: 'user-id',
      rol: 'ADMIN',
      ver: 0,
    });

    expect(() => service.verify(token)).toThrow(new UnauthorizedError('Invalid token'));
  });

  it('rejects a token with a modified payload', () => {
    const [header, , signature] = service.sign({ sub: 'user-id', rol: 'USER', ver: 0 }).split('.');
    const forgedPayload = Buffer.from(JSON.stringify({ sub: 'user-id', rol: 'ADMIN', ver: 0 })).toString(
      'base64url',
    );

    expect(() => service.verify(`${header}.${forgedPayload}.${signature}`)).toThrow(
      UnauthorizedError,
    );
  });

  it('rejects an unsigned token (alg none)', () => {
    const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
    const unsigned = `${encode({ alg: 'none', typ: 'JWT' })}.${encode({ sub: 'user-id', rol: 'ADMIN', ver: 0 })}.`;

    expect(() => service.verify(unsigned)).toThrow(UnauthorizedError);
  });

  it('rejects a token with an unknown rol', () => {
    const token = jwt.sign({ rol: 'ROOT', ver: 0 }, SECRET, { subject: 'user-id', expiresIn: '1h' });

    expect(() => service.verify(token)).toThrow(new UnauthorizedError('Invalid token'));
  });
});
