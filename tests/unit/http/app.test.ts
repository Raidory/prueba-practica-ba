import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createApp } from '../../../src/app';
import type { AppDependencies } from '../../../src/config/routes';
import { JwtTokenService } from '../../../src/modules/auth/adapters/jwt-token.service';
import { AuthenticateUseCase } from '../../../src/modules/auth/use-cases/authenticate.use-case';
import { LoginUseCase } from '../../../src/modules/auth/use-cases/login.use-case';
import { LogoutUseCase } from '../../../src/modules/auth/use-cases/logout.use-case';
import type { User } from '../../../src/modules/users/entities/user.entity';
import { CreateUserUseCase } from '../../../src/modules/users/use-cases/create-user.use-case';
import { DeleteUserUseCase } from '../../../src/modules/users/use-cases/delete-user.use-case';
import { GetUserUseCase } from '../../../src/modules/users/use-cases/get-user.use-case';
import { ListUsersUseCase } from '../../../src/modules/users/use-cases/list-users.use-case';
import { UpdateUserUseCase } from '../../../src/modules/users/use-cases/update-user.use-case';
import { FakePasswordHasher, InMemoryUserRepository } from '../modules/users/fakes';

// Real app, routes and middlewares; only the DB and bcrypt are replaced by fakes.

const PASSWORD = 'Admin12345';

describe('HTTP API', () => {
  let server: Server;
  let baseUrl: string;
  let repository: InMemoryUserRepository;
  let admin: User;
  let user: User;
  let adminToken: string;
  let userToken: string;

  beforeEach(async () => {
    jest.spyOn(console, 'log').mockImplementation(() => undefined);
    jest.spyOn(console, 'error').mockImplementation(() => undefined);

    repository = new InMemoryUserRepository();
    const hasher = new FakePasswordHasher();
    const tokenService = new JwtTokenService('test-secret-with-at-least-32-characters!!', '1h');
    const deps: AppDependencies = {
      auth: {
        login: new LoginUseCase(repository, hasher, tokenService, '1h'),
        logout: new LogoutUseCase(repository),
        authenticate: new AuthenticateUseCase(tokenService, repository),
      },
      users: {
        createUser: new CreateUserUseCase(repository, hasher),
        getUser: new GetUserUseCase(repository),
        listUsers: new ListUsersUseCase(repository),
        updateUser: new UpdateUserUseCase(repository, hasher),
        deleteUser: new DeleteUserUseCase(repository),
      },
      checkDb: async () => true,
    };

    admin = await repository.seed({ email: 'admin@example.com', rol: 'ADMIN', passwordHash: `hashed:${PASSWORD}` });
    user = await repository.seed({ email: 'user@example.com', passwordHash: `hashed:${PASSWORD}` });
    adminToken = tokenService.sign({ sub: admin.id, rol: 'ADMIN', ver: 0 });
    userToken = tokenService.sign({ sub: user.id, rol: 'USER', ver: 0 });

    server = createApp(deps).listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterEach(async () => {
    jest.restoreAllMocks();
    await new Promise((resolve) => server.close(resolve));
  });

  async function call(method: string, path: string, options: { token?: string; body?: unknown; raw?: string } = {}) {
    const headers: Record<string, string> = { 'content-type': 'application/json' };
    if (options.token) headers['authorization'] = `Bearer ${options.token}`;
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      body: options.raw ?? (options.body === undefined ? undefined : JSON.stringify(options.body)),
    });
    // any on purpose: each test checks the shape of the body it expects.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const body = (await response.json()) as any;
    return { status: response.status, headers: response.headers, body };
  }

  describe('POST /auth/login', () => {
    it('returns a token that works on protected routes', async () => {
      const login = await call('POST', '/auth/login', { body: { email: 'USER@example.com', password: PASSWORD } });

      expect(login.status).toBe(200);
      expect(login.body.entity.tokenType).toBe('Bearer');

      const me = await call('GET', `/users/${user.id}`, { token: login.body.entity.accessToken });
      expect(me.status).toBe(200);
    });

    it('answers 401 with the same message for a wrong password or unknown email', async () => {
      const wrongPassword = await call('POST', '/auth/login', { body: { email: 'user@example.com', password: 'nope-nope' } });
      const unknownEmail = await call('POST', '/auth/login', { body: { email: 'nadie@example.com', password: PASSWORD } });

      expect(wrongPassword.status).toBe(401);
      expect(unknownEmail.status).toBe(401);
      expect(wrongPassword.body).toEqual(unknownEmail.body);
    });

    it('answers 400 listing the invalid fields', async () => {
      const response = await call('POST', '/auth/login', { body: { email: 'not-an-email' } });

      expect(response.status).toBe(400);
      expect(response.body.error).toBe('VALIDATION_ERROR');
      expect(response.body.details.map((d: { field: string }) => d.field)).toEqual(['email', 'password']);
    });
  });

  describe('POST /users', () => {
    const newUser = { nombre: 'Nuevo Usuario', email: 'nuevo@example.com', password: 'Password123' };

    it('creates a user as ADMIN and never returns the password', async () => {
      const response = await call('POST', '/users', { token: adminToken, body: newUser });

      expect(response.status).toBe(201);
      expect(response.body.entity).toMatchObject({ email: 'nuevo@example.com', rol: 'USER', estatus: 'ACTIVO' });
      expect(response.body.entity).not.toHaveProperty('password');
      expect(response.body.entity).not.toHaveProperty('passwordHash');
      expect(response.body.entity).not.toHaveProperty('tokenVersion');
    });

    it('keeps accents and ñ of a UTF-8 body', async () => {
      const response = await call('POST', '/users', { token: adminToken, body: { ...newUser, nombre: 'José Ñúñez' } });

      expect(response.body.entity.nombre).toBe('José Ñúñez');
    });

    it('answers 401 without a token and 403 for a USER', async () => {
      expect((await call('POST', '/users', { body: newUser })).status).toBe(401);
      expect((await call('POST', '/users', { token: userToken, body: newUser })).status).toBe(403);
    });

    it('answers 409 for a duplicated email', async () => {
      const response = await call('POST', '/users', { token: adminToken, body: { ...newUser, email: 'user@example.com' } });

      expect(response.status).toBe(409);
    });

    it('answers 400 for unknown fields', async () => {
      const response = await call('POST', '/users', { token: adminToken, body: { ...newUser, isAdmin: true } });

      expect(response.status).toBe(400);
    });
  });

  describe('GET /users', () => {
    it('paginates and filters by estatus', async () => {
      await repository.seed({ email: 'inactivo@example.com', estatus: 'INACTIVO' });

      const response = await call('GET', '/users?page=1&limit=1&estatus=ACTIVO', { token: adminToken });

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({ total: 2, page: 1, limit: 1 });
      expect(response.body.entities).toHaveLength(1);
    });

    it('answers 400 for an invalid limit', async () => {
      expect((await call('GET', '/users?limit=500', { token: adminToken })).status).toBe(400);
    });
  });

  describe('GET and PATCH /users/:id', () => {
    it('lets a USER read itself but not another user', async () => {
      expect((await call('GET', `/users/${user.id}`, { token: userToken })).status).toBe(200);
      expect((await call('GET', `/users/${admin.id}`, { token: userToken })).status).toBe(403);
    });

    it('answers 400 for a malformed id and 404 for a missing one', async () => {
      expect((await call('GET', '/users/abc', { token: adminToken })).status).toBe(400);
      expect((await call('GET', '/users/ffffffffffffffffffffffff', { token: adminToken })).status).toBe(404);
    });

    it('does not let a USER change its own rol', async () => {
      const response = await call('PATCH', `/users/${user.id}`, { token: userToken, body: { rol: 'ADMIN' } });

      expect(response.status).toBe(403);
    });

    it('lets a USER update its own nombre', async () => {
      const response = await call('PATCH', `/users/${user.id}`, { token: userToken, body: { nombre: 'Nombre Nuevo' } });

      expect(response.status).toBe(200);
      expect(response.body.entity.nombre).toBe('Nombre Nuevo');
    });
  });

  describe('DELETE /users/:id and revocation', () => {
    it('deactivates the user and its token stops working', async () => {
      const response = await call('DELETE', `/users/${user.id}`, { token: adminToken });

      expect(response.status).toBe(200);
      expect((await repository.findById(user.id))?.estatus).toBe('INACTIVO');
      expect((await call('GET', `/users/${user.id}`, { token: userToken })).status).toBe(401);
    });

    it('rejects the token after logout', async () => {
      expect((await call('POST', '/auth/logout', { token: userToken })).status).toBe(200);
      expect((await call('GET', `/users/${user.id}`, { token: userToken })).status).toBe(401);
    });
  });

  describe('errors and infrastructure', () => {
    it('answers 400 for malformed JSON', async () => {
      const response = await call('POST', '/auth/login', { raw: '{"email":' });

      expect(response.status).toBe(400);
      expect(response.body.message).toBe('Malformed JSON body');
    });

    it('answers 500 without leaking the internal error', async () => {
      jest.spyOn(repository, 'findMany').mockRejectedValue(new Error('connection string mongodb://secret'));

      const response = await call('GET', '/users', { token: adminToken });

      expect(response.status).toBe(500);
      expect(response.body).toEqual({ code: 500, error: 'INTERNAL_ERROR', message: 'An unexpected error occurred' });
    });

    it('answers 404 for an unknown route', async () => {
      expect((await call('GET', '/nope')).status).toBe(404);
    });

    it('returns a correlation id, reusing the one the client sends', async () => {
      const response = await fetch(`${baseUrl}/health`, { headers: { 'x-correlation-id': 'abc-123' } });

      expect(response.headers.get('x-correlation-id')).toBe('abc-123');
    });
  });
});
